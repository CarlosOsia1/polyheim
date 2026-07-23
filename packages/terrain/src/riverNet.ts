/**
 * Red de RÍOS TRAZADA (Fase B del rework D125 — reemplaza el río-por-RUIDO «look Minecraft» de D124).
 *
 * De DÓNDE sale: del grafo de drenaje ya validado (`drainage.ts`: Priority-Flood + acumulación de caudal,
 * método mapgen4/Red Blob). Aquí se TRAZAN las polilíneas de río caminando el puntero `receptor` (celda aguas
 * abajo) desde cada celda con caudal ≥ umbral hasta un outlet/confluencia, se les da ANCHO ∝ √caudal
 * (geometría hidráulica de Leopold-Maddock) y se SUAVIZAN con Chaikin (corner-cutting) para matar la escalera
 * D8 de 24 m → ríos continuos y serpenteantes en vez de los cuadrados del ruido. Confluencias GRATIS: cada
 * celda tiene UN solo receptor («dos ríos se unen, uno nunca se divide»). Invariante Dorfromantik: toda
 * polilínea termina en un outlet de borde o en una confluencia — jamás colgando en medio del piso.
 *
 * QUIÉN la consume: el TALLADO del cauce en `surfaceHeightAt` (Fase C, `composeRiver`) y el RENDER de la
 * superficie (Fase D, cuerpos de agua con footprint de CORREDOR). Es PURA (feed de física de nado + predicción
 * + render), así que el trazado y la geometría deben ser bit-exactos cliente=servidor.
 *
 * DETERMINISMO BIT A BIT (la razón de cada regla):
 *  · Solo operaciones IEEE-754 correctamente redondeadas: + − * / y Math.sqrt. PROHIBIDO Math.hypot/sin/cos/
 *    pow/exp (implementation-defined → divergen entre V8, JSC y x64/ARM: el desync clásico cliente≠servidor).
 *  · El drenaje que alimenta esto YA es determinista (heap por enteros + hashNode). El caudal es entero (lluvia
 *    1/celda) → √caudal y las mezclas de Chaikin (pesos 1/4, 3/4) son deterministas cross-plataforma.
 *  · Orden de construcción FIJO (celdas en índice ascendente) → las polilíneas y los segmentos salen en un
 *    orden estable → el fingerprint dorado es reproducible.
 * PURO: sin Three, sin red, sin Math.random, sin Date.now. Cacheado por semilla (como `drainageMap`/`lakeLevel`).
 */

import { drainageMap, riverCellCenter, RIVER_DOMAIN_HALF } from './drainage';
import { heightAt } from './height';

/** Umbral de caudal acumulado (nº de celdas aguas arriba) para «aquí hay río». Calibrado con Carlos (Fase A: Q≥50). */
export const RIVER_MIN_FLOW = 50;
/** Iteraciones de Chaikin: 3 → curvas MÁS redondas (menos triángulos inclinados, más «lago», pedido de Carlos).
 *  Pesos 1/4,3/4 → bit-exacto. Cada iteración ~2× vértices; 3 es el equilibrio suavidad/coste. */
const CHAIKIN_ITERS = 3;
/** Semiancho del cauce (m): half = clamp(HALF_MIN + HALF_K·√caudal, HALF_MIN, HALF_MAX). Agua ~5–6 m de ancho (2·half),
 *  pedido de Carlos: ríos angostos (−50% vs 4–6). Rango 2–3 → agua 4–6 m (arroyo → río tronco, look low-poly).
 *  EXPORTADOS para el test-guardián del invariante lámina-uniforme (ver `riverWaterLevel`). */
export const HALF_MIN = 2;
const HALF_K = 0.05;
export const HALF_MAX = 3;
/** Inset de la cota de REFERENCIA del cauce bajo el terreno del thalweg. De esta referencia cuelga el TALLADO
 *  del valle (`riverFloorAt`). La LÁMINA de agua es OTRA capa (D126.8, directiva de Carlos «solo bajar el agua,
 *  sin tocar los valles»): se HORNEA por vértice como piso REAL del valle + `RIVER_WATER_FILL` (`wlevel`). */
export const RIVER_SURFACE_INSET = 0.3;
/** Radio de influencia del río para las consultas puntuales (m): fuera de esto `nearestRiverAt` devuelve null. */
export const RIVER_REACH = 48;
// ⭐ CIERRE REDONDO de extremos (D144 v4, dirección de Carlos: «que venga recto y termine en una curva, a la
// misma altura consistente con el valle»): la GENERACIÓN no cambia NADA (lámina plana con su fill completo
// hasta el último vértice — goldens originales intactos). El cierre vive en el RENDER: la cinta se EXTIENDE
// recto más allá del extremo ROMO a nivel constante, y el CUENCO con el que el valle se cierra (el dip decae
// radialmente tras el último segmento) recorta la orilla en CURVA vía depth-clip (como la orilla de un lago).
// `RiverChain.startsAtSource` marca qué arranques son romos (los de confluencia los cubre la unión).
// (v1 «lift» = sábanas en ladera · v2 «cuña de ancho» = punta afilada · v3 «lámina hundida» = el agua se metía
// al terreno — las tres rechazadas por los ojos de Carlos.)
/** Distancia (m) para mezclar el nivel del 2º río más cercano en el eje medial → sin escalón/acantilado entre ríos vecinos. */
const RIVER_MEDIAL_BLEND = 6;

/** Una polilínea de río suavizada: arrays paralelos por vértice (posición mundo + semiancho + cota de REFERENCIA). */
export type RiverChain = {
  xs: Float64Array;
  zs: Float64Array;
  /** Semiancho del cauce en cada vértice (∝ √caudal). */
  half: Float64Array;
  /** Cota de REFERENCIA del cauce por vértice (= `heightAt − RIVER_SURFACE_INSET`: PEGADA al terreno, D125 —
   *  puede subir/bajar con él). De aquí cuelga el TALLADO; el agua usa `wlevel`. */
  level: Float64Array;
  /** Cota de la LÁMINA de agua por vértice (D126.8): piso REAL del valle tallado en el eje + RIVER_WATER_FILL —
   *  el agua REPOSA en el fondo del valle tal cual quedó tallado (los valles NO se tocan, directiva de Carlos). */
  wlevel: Float64Array;
  /** ¿La cadena TERMINA en una confluencia (vs morir en el borde del piso)? (D128): el render ADELGAZA la cinta
   *  tributaria en sus últimos metros → sin solape feo de 3 sábanas en la unión (la cinta del río que CONTINÚA
   *  cubre la junta). Solo afecta la malla visual; física/tallado intactos. */
  endsInConfluence: boolean;
  /** ¿La cadena ARRANCA en un nacimiento (indeg=0)? (D144 v4): ese extremo es ROMO y el render EXTIENDE la
   *  cinta recto para que el cuenco del valle recorte la orilla en curva. Los arranques de confluencia no. */
  startsAtSource: boolean;
};

/** Muestra puntual del río más cercano en (x,z): distancia al eje, semiancho y cota de LÁMINA de agua AHÍ. */
export type RiverPoint = {
  /** Distancia (m) al eje del cauce más cercano. */
  dist: number;
  /** Semiancho del cauce en el punto proyectado. */
  half: number;
  /** Cota Y de la LÁMINA de agua en el punto proyectado (interpolada de `wlevel`, D126.8: piso real + fill).
   *  Plana a lo ancho; a lo largo sigue el FONDO tallado del valle. */
  level: number;
};

/** Red de ríos del piso: las polilíneas (para el render) + un índice espacial de segmentos (para las consultas). */
export type RiverNet = {
  chains: RiverChain[];
  // Segmentos aplanados (extremos A→B) con semiancho/nivel por extremo — para la consulta puntual.
  ax: Float64Array;
  az: Float64Array;
  bx: Float64Array;
  bz: Float64Array;
  aHalf: Float64Array;
  bHalf: Float64Array;
  aLevel: Float64Array;
  bLevel: Float64Array;
  /** Lámina de agua por extremo de segmento (D126.8, horneada del piso real + fill×taper D144 v3). */
  aW: Float64Array;
  bW: Float64Array;
  segCount: number;
  // Índice espacial: por cada celda de la rejilla gruesa (n×n), los índices de segmento que la cruzan (+margen).
  buckets: number[][];
  n: number;
  cell: number;
  half: number;
};

/** Punto mutable durante la construcción de una polilínea (antes de aplanar a typed arrays). */
type Pt = { x: number; z: number; flow: number };

/** smoothstep no se usa aquí; el semiancho es una rampa √. Clamp escalar simple (sin ramas transcendentales). */
function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Chaikin (corner-cutting) sobre una polilínea, ANCLANDO extremos (para no desconectar confluencias). Cada
 * iteración parte cada segmento en Q=¾P+¼R y R=¼P+¾R. Pesos 1/4,3/4 (exactos en binario) + × y + → bit-exacto.
 * Interpola también el caudal → el semiancho (∝√caudal) queda suave. ≤2 puntos: se devuelve tal cual (nada que cortar).
 */
function chaikin(pts: Pt[]): Pt[] {
  let cur = pts;
  for (let it = 0; it < CHAIKIN_ITERS; it++) {
    if (cur.length < 3) break;
    const out: Pt[] = [cur[0]!];
    for (let i = 0; i < cur.length - 1; i++) {
      const p = cur[i]!;
      const q = cur[i + 1]!;
      out.push({ x: p.x * 0.75 + q.x * 0.25, z: p.z * 0.75 + q.z * 0.25, flow: p.flow * 0.75 + q.flow * 0.25 });
      out.push({ x: p.x * 0.25 + q.x * 0.75, z: p.z * 0.25 + q.z * 0.75, flow: p.flow * 0.25 + q.flow * 0.75 });
    }
    out.push(cur[cur.length - 1]!);
    cur = out;
  }
  return cur;
}

/** Índice de bucket (celda gruesa) de una coord de mundo; clamp a la rejilla. */
function bucketIndex(w: number, n: number, cell: number, half: number): number {
  const i = Math.floor((w + half) / cell);
  return i < 0 ? 0 : i >= n ? n - 1 : i;
}

/**
 * Computa la red de ríos (PURA, SIN caché). Traza polilíneas por el grafo de drenaje, las suaviza, les asigna
 * ancho y nivel, y construye el índice espacial. Orden de construcción FIJO → salida bit-exacta reproducible.
 */
export function computeRiverNet(seed: number): RiverNet {
  const m = drainageMap(seed);
  const n = m.n;
  const cell = m.cell;
  const half = m.half;
  const size = n * n;
  const { receptor, flow } = m;

  // Celdas-río: caudal ≥ umbral. Como el caudal solo CRECE aguas abajo, el receptor de una celda-río es otra
  // celda-río (o un outlet de borde) → los ríos forman un bosque que muere en el borde. In-grado = nº de
  // contribuyentes RÍO (para hallar nacimientos indeg=0 y confluencias indeg≥2).
  const isRiver = new Uint8Array(size);
  for (let c = 0; c < size; c++) if (flow[c]! >= RIVER_MIN_FLOW) isRiver[c] = 1;
  const indeg = new Int32Array(size);
  for (let c = 0; c < size; c++) {
    if (!isRiver[c]) continue;
    const r = receptor[c]!;
    if (r >= 0 && isRiver[r]) indeg[r] = indeg[r]! + 1;
  }

  // Arranques de cadena: nacimientos (indeg=0) y confluencias (indeg≥2). Desde cada uno se camina aguas abajo
  // hasta el SIGUIENTE nodo (confluencia) o un outlet de borde → el bosque queda partido en polilíneas que se
  // tocan en las confluencias. Orden de arranque = índice ascendente (determinista).
  const chains: RiverChain[] = [];
  const aX: number[] = [];
  const aZ: number[] = [];
  const bX: number[] = [];
  const bZ: number[] = [];
  const aH: number[] = [];
  const bH: number[] = [];
  const aL: number[] = [];
  const bL: number[] = [];

  for (let s = 0; s < size; s++) {
    if (!isRiver[s]) continue;
    if (!(indeg[s] === 0 || indeg[s]! >= 2)) continue; // solo nacimientos y confluencias arrancan cadena
    const startsAtSource = indeg[s] === 0; // nacimiento → su ARRANQUE es romo y se AFINA (D144)
    // Camina la cadena cruda (centros de celda) desde s hacia el mar.
    const raw: Pt[] = [];
    let c = s;
    let endsInConfluence = false;
    for (;;) {
      const ix = c % n;
      const iz = (c / n) | 0;
      raw.push({ x: riverCellCenter(ix), z: riverCellCenter(iz), flow: flow[c]! });
      const r = receptor[c]!;
      if (r < 0 || !isRiver[r]) break; // outlet de borde (o cae por debajo del umbral): fin de cadena
      if (r !== s && indeg[r]! >= 2) {
        // confluencia aguas abajo: incluirla como último punto y cerrar la cadena ahí (empalme continuo).
        const rx = r % n;
        const rz = (r / n) | 0;
        raw.push({ x: riverCellCenter(rx), z: riverCellCenter(rz), flow: flow[r]! });
        endsInConfluence = true; // tributaria: el render la adelgaza al llegar a la unión (D128)
        break;
      }
      c = r;
    }
    if (raw.length < 2) continue; // una sola celda no es un tramo dibujable

    // SUAVIZADO: quita la escalera D8 de 24 m. Los extremos quedan anclados (siguen tocando las confluencias).
    const sm = chaikin(raw);

    // Bake por vértice: semiancho ∝ √caudal (Leopold-Maddock), y cota de lámina = altura del TERRENO (`heightAt`)
    // − inset → la lámina va PEGADA AL TERRENO (paso 2 de Carlos: «los ríos siguen el terreno sin importar la
    // inclinación»). NO se usa `filled` (despegaba el agua hasta el derrame → muros flotantes) NI running-min (el
    // caos de confluencias era el running-min POR-TRAMO, no `heightAt`: `heightAt` en una celda compartida da el
    // MISMO valor a los 3 ríos → confluencias consistentes por construcción). Zonas inclinadas: aceptadas (Carlos).
    const k = sm.length;
    const xs = new Float64Array(k);
    const zs = new Float64Array(k);
    const hs = new Float64Array(k);
    const ls = new Float64Array(k);
    const ws = new Float64Array(k); // lámina: se HORNEA al final (necesita la red completa, D126.8)
    for (let i = 0; i < k; i++) {
      const p = sm[i]!;
      xs[i] = p.x;
      zs[i] = p.z;
      hs[i] = clamp(HALF_MIN + HALF_K * Math.sqrt(p.flow), HALF_MIN, HALF_MAX);
      ls[i] = heightAt(seed, p.x, p.z) - RIVER_SURFACE_INSET;
    }

    chains.push({ xs, zs, half: hs, level: ls, wlevel: ws, endsInConfluence, startsAtSource });

    // Aplana a segmentos para el índice/consulta.
    for (let i = 0; i < k - 1; i++) {
      aX.push(xs[i]!);
      aZ.push(zs[i]!);
      bX.push(xs[i + 1]!);
      bZ.push(zs[i + 1]!);
      aH.push(hs[i]!);
      bH.push(hs[i + 1]!);
      aL.push(ls[i]!);
      bL.push(ls[i + 1]!);
    }
  }

  const segCount = aX.length;
  const ax = Float64Array.from(aX);
  const az = Float64Array.from(aZ);
  const bx = Float64Array.from(bX);
  const bz = Float64Array.from(bZ);
  const aHalf = Float64Array.from(aH);
  const bHalf = Float64Array.from(bH);
  const aLevel = Float64Array.from(aL);
  const bLevel = Float64Array.from(bL);
  const aW = new Float64Array(segCount); // lámina por extremo: se llena tras el horneado (D126.8)
  const bW = new Float64Array(segCount);

  // Índice espacial: por cada segmento, se registra en los buckets de una caja (bbox + margen de alcance) sobre
  // la rejilla gruesa. La consulta mira el bucket del punto y sus vecinos → candidatos O(1) en la práctica.
  const buckets: number[][] = new Array(size);
  const marginCells = Math.ceil((RIVER_REACH + HALF_MAX) / cell) + 1;
  for (let sIdx = 0; sIdx < segCount; sIdx++) {
    let i0 = bucketIndex(Math.min(ax[sIdx]!, bx[sIdx]!), n, cell, half) - marginCells;
    let i1 = bucketIndex(Math.max(ax[sIdx]!, bx[sIdx]!), n, cell, half) + marginCells;
    let j0 = bucketIndex(Math.min(az[sIdx]!, bz[sIdx]!), n, cell, half) - marginCells;
    let j1 = bucketIndex(Math.max(az[sIdx]!, bz[sIdx]!), n, cell, half) + marginCells;
    if (i0 < 0) i0 = 0;
    if (j0 < 0) j0 = 0;
    if (i1 >= n) i1 = n - 1;
    if (j1 >= n) j1 = n - 1;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const bi = j * n + i;
        (buckets[bi] ?? (buckets[bi] = [])).push(sIdx);
      }
    }
  }

  const net: RiverNet = {
    chains,
    ax,
    az,
    bx,
    bz,
    aHalf,
    bHalf,
    aLevel,
    bLevel,
    aW,
    bW,
    segCount,
    buckets,
    n,
    cell,
    half,
  };

  // ── HORNEADO de la LÁMINA (D126.8, directiva de Carlos «solo bajar el agua, sin tocar los valles»): por
  // vértice de cadena, lámina = piso REAL del valle tallado en el eje (`riverFloorOn` sobre ESTA red — el
  // MISMO fold del tallado, bit a bit) + `RIVER_WATER_FILL`. El agua REPOSA en el fondo del valle tal cual
  // es (profundo o no) y JAMÁS flota metros sobre él; y si el tallado cambia algún día (P-A3), la lámina lo
  // sigue SOLA. Determinista: mismo orden de cadenas/vértices, solo ops bit-exactas.
  for (const ch of chains) {
    const kv = ch.xs.length;
    for (let i = 0; i < kv; i++) {
      const f = riverFloorOn(net, ch.xs[i]!, ch.zs[i]!);
      // En el eje SIEMPRE hay piso (su propio segmento está en alcance); el fallback es un guardia inerte.
      ch.wlevel[i] = (f !== null ? f : ch.level[i]! - riverBed(ch.half[i]!)) + RIVER_WATER_FILL;
    }
  }
  // NIVELACIÓN de confluencia (D131): los brazos que MUEREN en una unión mezclan su lámina hacia la del nodo
  // en los últimos RIVER_JOIN_BLEND m → los 3 llegan a LA MISMA altura (la del nodo, compartida bit a bit).
  // Smoothstep C1, solo ± × ÷ → determinista. Se aplica ANTES de aplanar a aW/bW (física y render lo heredan).
  for (const ch of chains) {
    if (!ch.endsInConfluence) continue;
    const kv = ch.xs.length;
    const wEnd = ch.wlevel[kv - 1]!;
    let dist = 0;
    for (let i = kv - 2; i >= 0; i--) {
      const dx = ch.xs[i + 1]! - ch.xs[i]!;
      const dz = ch.zs[i + 1]! - ch.zs[i]!;
      dist += Math.sqrt(dx * dx + dz * dz);
      if (dist >= RIVER_JOIN_BLEND) break;
      const t = 1 - dist / RIVER_JOIN_BLEND; // 1 en la unión → 0 a JOIN_BLEND m aguas arriba
      const s = t * t * (3 - 2 * t);
      ch.wlevel[i] = ch.wlevel[i]! * (1 - s) + wEnd * s;
    }
  }
  // Aplana la lámina a extremos de segmento (MISMO orden que el aplanado de posiciones de arriba).
  let sw = 0;
  for (const ch of chains) {
    const kv = ch.xs.length;
    for (let i = 0; i < kv - 1; i++) {
      aW[sw] = ch.wlevel[i]!;
      bW[sw] = ch.wlevel[i + 1]!;
      sw++;
    }
  }
  return net;
}

// Caché por semilla (como `drainageMap`): la red se computa UNA vez y se reusa. El cliente re-hornea al llegar
// la semilla real en el WELCOME (D121) → se pasa `seed` explícito.
let _seed: number | null = null;
let _net: RiverNet | null = null;

/** Red de ríos del piso, cacheada por semilla. FUENTE del río para el tallado (Fase C) y el render (Fase D). */
export function riverNet(seed: number): RiverNet {
  if (_seed !== seed || _net === null) {
    _net = computeRiverNet(seed);
    _seed = seed;
  }
  return _net;
}

/**
 * Muestra del río más cercano en (x,z), o `null` si no hay cauce dentro de `RIVER_REACH`. Proyecta el punto al
 * segmento más cercano (buscando en el bucket del punto y sus vecinos) e interpola semiancho y cota de lámina en
 * el parámetro `t` proyectado → la lámina es plana a lo ancho y desciende a lo largo. Solo + − * / sqrt (bit-exacto).
 */
export function nearestRiverAt(seed: number, x: number, z: number): RiverPoint | null {
  if (Math.abs(x) >= RIVER_DOMAIN_HALF || Math.abs(z) >= RIVER_DOMAIN_HALF) return null; // fuera del piso hidrológico
  const net = riverNet(seed);
  const { n, cell, half } = net;
  const bi = bucketIndex(x, n, cell, half);
  const bj = bucketIndex(z, n, cell, half);
  // Radio de búsqueda en CELDAS que cubre TODO el alcance (`RIVER_REACH`): con ±1 fijo se perdían segmentos entre
  // `cell` y `RIVER_REACH` → valles/agua cortados. Ahora el vecindario ⊇ alcance ⇒ jamás pierde el segmento cercano.
  const R = Math.ceil(RIVER_REACH / cell);
  // MEMO-REPLAY (D126.9): las repeticiones por buckets AFECTAN el rastreo del 2º más cercano, así que la
  // secuencia de comparaciones se conserva TAL CUAL; solo se evita recomputar la proyección (salida idéntica).
  ensureMemo(net.segCount);
  const stamp = _memoStamp!;
  const memoD = _memoD!;
  const memoH = _memoHalf!;
  const memoL = _memoLvl!;
  _memoToken++;
  const token = _memoToken;
  // Se rastrean los DOS segmentos más cercanos: mezclar sus niveles en el EJE MEDIAL (entre dos ríos vecinos)
  // suaviza el SALTO de cota que —al cambiar de segmento— creaba un ACANTILADO en esquinas/confluencias (D125, medido).
  let bestD = Infinity;
  let bestHalf = 0;
  let bestLevel = 0;
  let best2D = Infinity;
  let best2Half = 0;
  let best2Level = 0;
  for (let j = bj - R; j <= bj + R; j++) {
    if (j < 0 || j >= n) continue;
    for (let i = bi - R; i <= bi + R; i++) {
      if (i < 0 || i >= n) continue;
      const list = net.buckets[j * n + i];
      if (!list) continue;
      for (let li = 0; li < list.length; li++) {
        const s = list[li]!;
        let d: number;
        let hlfS: number;
        let lvlS: number;
        if (stamp[s] === token) {
          d = memoD[s]!; // REPLAY: mismos valores, sin recomputar (la comparación de abajo corre igual)
          hlfS = memoH[s]!;
          lvlS = memoL[s]!;
        } else {
          stamp[s] = token;
          const ax = net.ax[s]!;
          const az = net.az[s]!;
          const abx = net.bx[s]! - ax;
          const abz = net.bz[s]! - az;
          const apx = x - ax;
          const apz = z - az;
          const ab2 = abx * abx + abz * abz;
          let t = ab2 > 0 ? (apx * abx + apz * abz) / ab2 : 0;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const cx = ax + abx * t;
          const cz = az + abz * t;
          const dx = x - cx;
          const dz = z - cz;
          d = Math.sqrt(dx * dx + dz * dz);
          hlfS = net.aHalf[s]! + (net.bHalf[s]! - net.aHalf[s]!) * t;
          lvlS = net.aW[s]! + (net.bW[s]! - net.aW[s]!) * t; // LÁMINA horneada (D126.8 · fill×taper D144 v3)
          memoD[s] = d;
          memoH[s] = hlfS;
          memoL[s] = lvlS;
        }
        if (d < bestD) {
          best2D = bestD;
          best2Half = bestHalf;
          best2Level = bestLevel;
          bestD = d;
          bestHalf = hlfS;
          bestLevel = lvlS;
        } else if (d < best2D) {
          best2D = d;
          best2Half = hlfS;
          best2Level = lvlS;
        }
      }
    }
  }
  if (bestD > RIVER_REACH) return null;
  // Mezcla con el 2º más cercano si está a distancia comparable: t=0.5 en el eje medial (distancias iguales) → 0
  // cuando el 2º está a ≥ RIVER_MEDIAL_BLEND. Sin transcendentales (smoothstep polinómico) → bit-exacto.
  let lvl = bestLevel;
  let hlf = bestHalf;
  if (best2D < Infinity) {
    const g = (best2D - bestD) / RIVER_MEDIAL_BLEND;
    const gc = g < 0 ? 0 : g > 1 ? 1 : g;
    const tt = 0.5 * (1 - gc * gc * (3 - 2 * gc));
    lvl = bestLevel * (1 - tt) + best2Level * tt;
    hlf = bestHalf * (1 - tt) + best2Half * tt;
  }
  // `lvl` YA es la lámina (horneada por vértice, D126.8); la mezcla medial la deja continua entre ríos vecinos.
  return { dist: bestD, half: hlf, level: lvl };
}

// ── TALLADO del valle (movido de water.ts, D125 «arreglo pesado»). El valle se cava combinando con smooth-min
//    TODOS los ríos cercanos (no solo el más cercano) → el escalón de cota entre segmentos/confluencias se FUNDE
//    suave = mata el acantilado de raíz. Solo HUNDE (el smin final contra el terreno vive en `composeRiver`). PURO.
// lecho nominalmente ∝ semiancho — ⚠️ HOY SATURADO: con half ∈ [2,3], half·K = 0.64…0.96 < BED_MIN → el clamp
// inferior gana SIEMPRE y bed ≡ 1.2 (troncos y arroyos tallan igual; BED_MAX inalcanzable). Anotado en P-A5.
const RIVER_BED_K = 0.32;
const RIVER_BED_MIN = 1.2; //      m — hondo mínimo (hoy: EL hondo, por la saturación de arriba)
const RIVER_BED_MAX = 4.6; //      m — hondo máximo
/** m — semiancho del valle (depresión suave) tras el semiancho del agua. EXPORTADO: el corredor de agua (física
 *  `riverAt` + malla del render) cubre TODO el pie del valle — el agua es el PASO FINAL sobre el valle (D126). */
export const RIVER_VALLEY_HALF = 10;
const RIVER_BANK_SLOPE = 0.35; //  pendiente LINEAL acotada del talud (~19°) → sin cliff
// ── CAUCE ENCAJADO (D126, «el agua va EN el valle»): en el FONDO del valle amplio se cava un canal angosto
//    (semiancho ≈ el del agua) y la LÁMINA se hunde ahí → desde el valle se ven ORILLAS SECAS y el agua abajo,
//    en vez de la lámina al ras del borde que AHOGABA el valle (la «v1» que Carlos rechazó). Calibrar con ojos.
const RIVER_CHANNEL_DEPTH = 1.0; //   m — hondo del canal bajo el piso del valle
const RIVER_CHANNEL_SHOULDER = 1.5; // m — hombro del canal tras el semiancho del agua (talud C1 del canal)
/** m de agua SOBRE el piso REAL del valle (D126.8, directiva de Carlos «solo bajar el agua, sin tocar los
 *  valles»): la lámina se hornea por vértice como `riverFloorOn(eje) + FILL` → el agua REPOSA en el fondo del
 *  valle TAL CUAL quedó tallado (profundo o no), nunca flota sobre él. Nadable (> umbral de nado 1.1).
 *  1.2 → 1.8 (D126.9, pedido de Carlos «anchar los ríos un poco más»): subir el nivel dentro del cuenco
 *  ENSANCHA la franja mojada — ESTA es la perilla de ancho/nivel del agua. */
export const RIVER_WATER_FILL = 1.8;
/** m de NIVELACIÓN de confluencia (D131, reporte de Carlos: «los 3 ríos llegan a diferentes alturas y no
 *  existe la combinación perfecta»): cada brazo que muere en una unión MEZCLA su lámina hacia la del NODO en
 *  sus últimos metros (smoothstep C1). En el nodo las láminas de los 3 brazos son IDÉNTICAS por construcción
 *  (se hornean del mismo punto) → los brazos llegan A LA MISMA altura, suave. Física y render comparten el dato. */
export const RIVER_JOIN_BLEND = 24;
/** CONTENCIÓN NATURAL (D126, fix del «agua en el aire»): hay agua SOLO donde el terreno ORIGINAL podía
 *  contenerla — `heightAt ≥ lámina − slack`. En laderas/bordes de meseta el terreno natural cae bajo la lámina
 *  y el corredor seguía de largo → sábanas flotando (screenshots de Carlos). El slack chico tolera la
 *  ondulación natural en la orilla (el borde puede flotar ≤ este valor, lectura de socavón de ribera).
 *  MISMA regla en la física (`riverAt`) y en la malla del render (colapso de fila) — C=S y VES=INTERACTÚAS. */
export const RIVER_CONTAIN_SLACK = 0.25;
/** Radio del smooth-min (m): funde ríos vecinos y la unión valle↔terreno sin quiebre. Lo usa también `composeRiver`. */
export const RIVER_RIM_SOFT = 5;

/** smoothstep C1 (local, para no cruzar el ciclo con water.ts). */
function sstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Hondo del lecho (m) — nominalmente ∝ semiancho, hoy CONSTANTE 1.2 por la saturación del clamp (ver arriba). */
function riverBed(half: number): number {
  const b = half * RIVER_BED_K;
  return b < RIVER_BED_MIN ? RIVER_BED_MIN : b > RIVER_BED_MAX ? RIVER_BED_MAX : b;
}

/** smin polinómico (Inigo Quilez): mínimo SUAVE (C1) con solo + − * / → determinista. `smin ≤ min(a,b)` → nunca sube. */
export function smin(a: number, b: number, k: number): number {
  const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return b * (1 - h) + a * h - k * h * (1 - h);
}

/** Perfil COMPUESTO del valle de UN río RELATIVO a su nivel (D126): el VALLE amplio (−bed en el eje → 0 en
 *  rValley, U suave) + el CANAL encajado en su fondo (−CHANNEL_DEPTH extra dentro de half+SHOULDER) → talud
 *  LINEAL acotado fuera. Suma de smoothsteps → sigue C1 (normal continua). */
function riverDip(dist: number, half: number): number {
  const rValley = half + RIVER_VALLEY_HALF;
  const rChannel = half + RIVER_CHANNEL_SHOULDER;
  const channel = dist <= rChannel ? -RIVER_CHANNEL_DEPTH * (1 - sstep(0, rChannel, dist)) : 0;
  if (dist <= rValley) return -riverBed(half) * (1 - sstep(0, rValley, dist)) + channel;
  return (dist - rValley) * RIVER_BANK_SLOPE;
}


// ── MEMO-REPLAY (D126.9 — optimización SIN cambio de salida): el índice registra cada segmento en TODOS los
// buckets de su bbox+margen, así que la iteración del fold procesa el MISMO segmento hasta ~25 veces por
// consulta. Esa REPETICIÓN es parte de la forma aprobada de los valles (P-A3: el smin no es idempotente), así
// que la secuencia smin NO se toca; lo que se elimina es RE-COMPUTAR la proyección/distancia (sqrt) del mismo
// segmento: se memoiza por consulta (stamp+token) y las repeticiones REUSAN el valor → salida BIT-IDÉNTICA,
// ~25× menos trabajo caro en el camino caliente (cada vértice de terreno cerca de un río al construir chunks —
// los bajones de fps al caminar). NaN = «fuera de alcance» (NaN≠NaN → replay del skip). Mono-hilo (§7).
let _memoStamp: Int32Array | null = null;
let _memoToken = 0;
let _memoDesigned: Float64Array | null = null; // riverFloorOn: piso diseñado por segmento
let _memoD: Float64Array | null = null; //        nearestRiverAt: distancia por segmento
let _memoHalf: Float64Array | null = null; //     nearestRiverAt: semiancho interpolado
let _memoLvl: Float64Array | null = null; //      nearestRiverAt: lámina interpolada

/** Garantiza los scratches del memo-replay para una red de `segCount` segmentos (comparten stamp+token). */
function ensureMemo(segCount: number): void {
  if (_memoStamp === null || _memoStamp.length !== segCount) {
    _memoStamp = new Int32Array(segCount);
    _memoDesigned = new Float64Array(segCount);
    _memoD = new Float64Array(segCount);
    _memoHalf = new Float64Array(segCount);
    _memoLvl = new Float64Array(segCount);
    _memoToken = 0;
  }
}

/**
 * Piso del valle COMBINADO (multi-río) sobre una red DADA (D126.8): el fold smooth-min ORIGINAL de D125,
 * INTACTO bit a bit — este fold ES la forma de los valles que Carlos aprobó con ojos («los valles NO se
 * tocan»); su sobre-tallado conocido queda documentado en P-A3 como decisión futura. Se extrajo a función
 * interna para poder REUSARLO en el horneado de la lámina (`computeRiverNet` la llama con la red LOCAL antes
 * de cachear — llamar `riverFloorAt(seed)` ahí recursaría en `riverNet`).
 */
function riverFloorOn(net: RiverNet, x: number, z: number): number | null {
  const { n, cell, half } = net;
  const bi = bucketIndex(x, n, cell, half);
  const bj = bucketIndex(z, n, cell, half);
  const R = Math.ceil(RIVER_REACH / cell);
  ensureMemo(net.segCount);
  const stamp = _memoStamp!;
  const memo = _memoDesigned!;
  _memoToken++;
  const token = _memoToken;
  let floor = 0;
  let found = false;
  for (let j = bj - R; j <= bj + R; j++) {
    if (j < 0 || j >= n) continue;
    for (let i = bi - R; i <= bi + R; i++) {
      if (i < 0 || i >= n) continue;
      const list = net.buckets[j * n + i];
      if (!list) continue;
      for (let li = 0; li < list.length; li++) {
        const s = list[li]!;
        let designed: number;
        if (stamp[s] === token) {
          designed = memo[s]!; // REPLAY: mismo valor, sin recomputar la proyección
        } else {
          stamp[s] = token;
          const ax = net.ax[s]!;
          const az = net.az[s]!;
          const abx = net.bx[s]! - ax;
          const abz = net.bz[s]! - az;
          const ab2 = abx * abx + abz * abz;
          let t = ab2 > 0 ? ((x - ax) * abx + (z - az) * abz) / ab2 : 0;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const dx = x - (ax + abx * t);
          const dz = z - (az + abz * t);
          const d = Math.sqrt(dx * dx + dz * dz);
          if (d > RIVER_REACH) {
            memo[s] = NaN; // fuera de alcance: el replay repite el skip
            designed = NaN;
          } else {
            const halfS = net.aHalf[s]! + (net.bHalf[s]! - net.aHalf[s]!) * t;
            const levelS = net.aLevel[s]! + (net.bLevel[s]! - net.aLevel[s]!) * t;
            // (D144 v2: el tallado del valle NO se toca — el cap redondo vive SOLO en el ancho del agua.)
            designed = levelS + riverDip(d, halfS);
            memo[s] = designed;
          }
        }
        if (designed !== designed) continue; // NaN = fuera de alcance (idéntico al `continue` original)
        floor = found ? smin(floor, designed, RIVER_RIM_SOFT) : designed;
        found = true;
      }
    }
  }
  return found ? floor : null;
}

/**
 * Piso del valle COMBINADO (multi-río) en (x,z): smooth-min del piso diseñado de TODOS los segmentos dentro del
 * alcance → los valles de ríos vecinos/confluencias se FUNDEN sin escalón (mata el acantilado). Devuelve la cota
 * ABSOLUTA del piso, o `null` si no hay río en el alcance. Orden de combinación FIJO (buckets/índice) → bit-exacto.
 */
export function riverFloorAt(seed: number, x: number, z: number): number | null {
  if (Math.abs(x) >= RIVER_DOMAIN_HALF || Math.abs(z) >= RIVER_DOMAIN_HALF) return null;
  return riverFloorOn(riverNet(seed), x, z);
}

/** Nº total de vértices de la red (para tests/diagnóstico). */
export function riverVertexCount(net: RiverNet): number {
  let v = 0;
  for (const ch of net.chains) v += ch.xs.length;
  return v;
}
