'use client';

import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  waterLevelAt,
  waterBaseLinearAt,
  nearestRiverAt,
  heightAt,
  hashNode,
  hashToUnit,
  RIVER_WATER_MARGIN,
  RIVER_CONTAIN_SLACK,
  riverNet,
  type RiverNet,
} from '@polyheim/terrain';
import { SEASON_STRENGTH } from '@polyheim/atmosphere';
import { useWorldSeed } from '../net/useNet';
import { tintBySeason, currentSeasonTints } from './seasonScene';
import { atmo } from './atmosphereRuntime';
import { createWaterMaterial, WATER_REFLECT_MAX_DIST } from './waterMaterial';
import { SPECIES } from './chunks/scatterSpecies';
import { detailFade } from './lod';
import { getSettings, subscribeSettings, type ReflectionQuality } from '../settings/settingsStore';

/**
 * Water (S5 REBUILD #2 · D145: SOLO RÍOS por decisión de Carlos — los lagos se eliminaron) — la SUPERFICIE
 * del agua de los RÍOS por drenaje, con el cierre redondo de extremos (D144). La malla es SOLO geometría
 * plana: el COLOR, la ORILLA y la ESPUMA se derivan del DEPTH-BUFFER dentro de `waterMaterial.ts`. El color
 * respira BIOMA (`waterBaseAt` por vértice) + ESTACIÓN (superficie 'water' — patrón D117). Coord ABSOLUTA
 * (D112). La generación (red/valles/lámina) vive en `@polyheim/terrain` (puro/determinista).
 */

/** REFLEJOS PLANARES (D143): los gobierna el MENÚ (`settings.waterReflections` + `reflectionQuality`) — ON por
 *  defecto (decisión de Carlos; su costo por frame quedó domado por el gate de 50 m D138 + el LOD D137/D140).
 *  La tabla mapea la calidad a la escala del render target del RÍO (se mira a distancia/rasante con olas — la
 *  nitidez no se aprecia y su reflector era el más caro, D134). `waterReflections=false` → reflectRes 0 = sin
 *  reflector (el término degrada al color de bajío, mate). */
const RIVER_REFLECT_RES: Record<ReflectionQuality, number> = { baja: 0.25, media: 0.35, alta: 0.5 };

/** ⭐ LOD DEL AGUA POR DISTANCIA (D137, umbral COMPARTIDO con los árboles: `lod.ts` — y VIVO desde el menú,
 *  D142). El material ya congela olas/reflejo/espuma/destellos en esa banda (waterMaterial.ts); aquí va la
 *  mitad de CPU/geometría: (a) malla GRUESA para cuerpos lejanos (las olas allá son 0 → plana: la fina no
 *  aporta NADA), (b) el reflector de un cuerpo lejano NO re-renderiza la escena (el costo dominante del agua,
 *  D134). Histéresis del swap de malla: entra a FINO bajo IN, sale a GRUESO sobre OUT (banda muerta
 *  anti-parpadeo; en la banda ambas mallas son planas y de silueta casi idéntica → swap invisible).
 *  Se leen COMO FUNCIONES (no constantes): `detailFade.end` lo mueve el slider en runtime. */
const lodNearIn = (): number => detailFade.end - 5;
const lodNearOut = (): number => detailFade.end + 10;


/**
 * Malla de CORREDOR del agua de ríos (Fase D del rework D125 · TILES D135): barre una cinta a lo largo de cada
 * polilínea de `riverNet` (izquierda/derecha por la perpendicular a la tangente, semiancho = `half + margen`) a
 * la cota de la LÁMINA. NO es una malla de forma exacta: SOBRE-cubre el corredor y el DEPTH-BUFFER del material
 * la RECORTA al cauce real → reusa el material del lago TAL CUAL. Color de bioma por vértice (D117).
 * ⭐ D135 (fps, dato limpio de Carlos): la cinta ya NO es un solo mesh que cruza el mapa (invisible al frustum
 * culling: TODOS sus vértices se procesaban cada frame) — se parte en TILES de `RIVER_TILE` m, cada uno con su
 * esfera envolvente → el frustum culling descarta lo fuera de pantalla y un culling por DISTANCIA descarta lo
 * lejano (la niebla ya lo escondía). CERO cambio visual dentro del alcance. Coord relativa a `baseY`.
 */
// Parche de CONFLUENCIA (D131 — v3 de la «intersección triple», con la aclaración de Carlos: «los 3 ríos se
// cortan y llegan a diferentes alturas»): v3 = los brazos llegan COMPLETOS (sin recorte NI taper) y NIVELADOS
// (RIVER_JOIN_BLEND en el paquete: los 3 traen la lámina del nodo, idéntica bit a bit) + el río escribe depth
// (los solapes no se pintan doble) + este disco apenas HUNDIDO rellena las esquinas exteriores de la junta.
const RIVER_JUNCTION_R = 1.15; //    radio del disco = (half final + margen) × esto
const RIVER_JUNCTION_SINK = 0.02; // m que el disco se hunde bajo la lámina → jamás se pinta doble sobre una cinta
const RIVER_MESH_STEP = 2.5; // m — resolución de la malla (FINA como el lago): las olas Gerstner y las facetas se
//                              RESUELVEN (con triángulos gigantes el material queda plano y muerto). El agua VIVE aquí.
//                              (El 3.5 de D129 se REVIRTIÓ en D136: «agua full, como estaba» — Carlos.)
// m — la malla se pasa este poco del semiancho. IDÉNTICO al de la FÍSICA (`RIVER_WATER_MARGIN`) → lo que VES es
// con lo que INTERACTÚAS (sin agua fantasma tomada como suelo). El depth-buffer afina la orilla exacta dentro.
const RIVER_MESH_MARGIN = RIVER_WATER_MARGIN;
/** Tamaño de TILE del corredor (m, D135): cada tile es un mesh con su esfera → frustum + distancia lo cullean. */
const RIVER_TILE = 192;
/** LOD lejano del río (D137): 1 fila de malla de cada N (2.5 m → 10 m); las columnas colapsan a 3
 *  (orilla–eje–orilla) → «prácticamente un solo quad» de ancho. Más allá del umbral de detalle las olas son 0
 *  (material) → la cinta es plana y la densidad fina no aporta nada. */
const RIVER_LOD_ROW_STRIDE = 4;
// Alcance de render del agua de ríos (m): AJUSTE DEL MENÚ desde D143 (`settings.riverWaterDistance`, default
// 320 = D136). Se lee EN VIVO en el culling por frame — moverlo no reconstruye nada (los tiles ya existen).
/** Acumulador de geometría de UNA resolución durante el build. */
type GeoAcc = { position: number[]; aWaterBase: number[]; index: number[]; vb: number };
/** Un tile acumula DOS resoluciones (D137): FINA (cerca) y GRUESA (lejos). Toda emisión escribe ambas. */
type TileAcc = { fine: GeoAcc; coarse: GeoAcc };
/** Un punto de la línea central RE-MUESTREADA a paso fino (para teselar el corredor como una rejilla 2D densa).
 *  `wlevel` = LÁMINA horneada (D126.8: piso real del valle + fill) — la cota a la que se posa el agua. */
type DensePt = { x: number; z: number; half: number; level: number; wlevel: number };
function buildRiverCorridorTiles(
  net: RiverNet,
  seed: number,
  baseY: number,
): { fine: THREE.BufferGeometry; coarse: THREE.BufferGeometry }[] {
  const tiles = new Map<string, TileAcc>();
  const accOf = (x: number, z: number): TileAcc => {
    const key = `${Math.floor(x / RIVER_TILE)},${Math.floor(z / RIVER_TILE)}`;
    let t = tiles.get(key);
    if (t === undefined) {
      t = {
        fine: { position: [], aWaterBase: [], index: [], vb: 0 },
        coarse: { position: [], aWaterBase: [], index: [], vb: 0 },
      };
      tiles.set(key, t);
    }
    return t;
  };
  const tmp = new Float32Array(3);
  for (const ch of net.chains) {
    const k = ch.xs.length;
    if (k < 2) continue;

    // 1) RE-MUESTREO por longitud de arco a paso RIVER_MESH_STEP (interpola semiancho, referencia y LÁMINA) →
    //    línea central densa.
    const dense: DensePt[] = [
      { x: ch.xs[0]!, z: ch.zs[0]!, half: ch.half[0]!, level: ch.level[0]!, wlevel: ch.wlevel[0]! },
    ];
    let acc = 0;
    for (let i = 0; i < k - 1; i++) {
      const x0 = ch.xs[i]!;
      const z0 = ch.zs[i]!;
      const dx = ch.xs[i + 1]! - x0;
      const dz = ch.zs[i + 1]! - z0;
      const segLen = Math.sqrt(dx * dx + dz * dz);
      if (segLen < 1e-6) continue;
      let d = RIVER_MESH_STEP - acc;
      while (d < segLen) {
        const t = d / segLen;
        dense.push({
          x: x0 + dx * t,
          z: z0 + dz * t,
          half: ch.half[i]! + (ch.half[i + 1]! - ch.half[i]!) * t,
          level: ch.level[i]! + (ch.level[i + 1]! - ch.level[i]!) * t,
          wlevel: ch.wlevel[i]! + (ch.wlevel[i + 1]! - ch.wlevel[i]!) * t, // misma lerp que la física (aW/bW)
        });
        d += RIVER_MESH_STEP;
      }
      acc = segLen - (d - RIVER_MESH_STEP);
    }
    const last = dense[dense.length - 1]!;
    if (Math.abs(last.x - ch.xs[k - 1]!) > 1e-6 || Math.abs(last.z - ch.zs[k - 1]!) > 1e-6) {
      dense.push({
        x: ch.xs[k - 1]!,
        z: ch.zs[k - 1]!,
        half: ch.half[k - 1]!,
        level: ch.level[k - 1]!,
        wlevel: ch.wlevel[k - 1]!,
      });
    }
    // ⭐ CIERRE REDONDO (D144 v4, dirección de Carlos: «que venga recto y termine en una curva, a la misma
    // altura consistente con el valle»): en los extremos ROMOS (nacimiento indeg=0 · final sin confluencia) la
    // cinta se EXTIENDE recto, a NIVEL CONSTANTE (la lámina del extremo, sin rampa), más allá del último
    // vértice. El CUENCO con el que el valle se CIERRA (el dip decae radialmente tras el último segmento)
    // recorta la orilla en CURVA vía el depth-clip — la misma mecánica de la orilla de los lagos. El largo
    // cubre el radio del cuenco (semiancho + pie del valle) + la cola del smin (k/pendiente ≈ 15 m).
    const extendEnd = (start: boolean): void => {
      const p0 = dense[start ? 0 : dense.length - 1]!;
      const p1 = dense[start ? 1 : dense.length - 2]!;
      let dx = p0.x - p1.x;
      let dz = p0.z - p1.z;
      const l = Math.sqrt(dx * dx + dz * dz);
      if (l < 1e-6) return;
      dx /= l;
      dz /= l;
      const extLen = p0.half + RIVER_MESH_MARGIN + 18;
      const steps = Math.ceil(extLen / RIVER_MESH_STEP);
      for (let s = 1; s <= steps; s++) {
        const q = {
          x: p0.x + dx * s * RIVER_MESH_STEP,
          z: p0.z + dz * s * RIVER_MESH_STEP,
          half: p0.half,
          level: p0.level,
          wlevel: p0.wlevel, // PLANA: el nivel del extremo, consistente con el valle (sin hundirse)
        };
        if (start) dense.unshift(q); // s creciente → el más lejano queda de primero (orden de la cinta)
        else dense.push(q);
      }
    };
    if (ch.startsAtSource) extendEnd(true);
    if (!ch.endsInConfluence) extendEnd(false);

    const D = dense.length;
    if (D < 2) continue;

    // D131: SIN recorte de tributaria («los 3 ríos se cortan» — Carlos): los brazos llegan COMPLETOS al nodo.
    // La nivelación de lámina (RIVER_JOIN_BLEND, en el paquete) los trae a la MISMA altura, y el depthWrite
    // evita el doble-pintado del solape. El disco solo rellena las esquinas exteriores de la junta.
    const Dend = D;

    // 2) Nº de vértices A LO ANCHO (fijo por cadena, por el semiancho máx) → rejilla regular sin costuras.
    let maxHalf = 0;
    for (const p of dense) if (p.half > maxHalf) maxHalf = p.half;
    const spanW = 2 * (maxHalf + RIVER_MESH_MARGIN);
    const across = Math.min(31, Math.max(3, Math.ceil(spanW / RIVER_MESH_STEP) + 1));

    // 3) Precomputa las FILAS (posiciones locales + color) — la emisión va después, por RUNS de tile (D135).
    const rowPos: number[][] = [];
    const rowCol: number[][] = [];
    for (let a = 0; a < Dend; a++) {
      const rp: number[] = [];
      const rc: number[] = [];
      const p = dense[a]!;
      const pn = dense[Math.min(a + 1, D - 1)]!;
      const pp = dense[Math.max(a - 1, 0)]!;
      let tx = pn.x - pp.x;
      let tz = pn.z - pp.z;
      const tl = Math.sqrt(tx * tx + tz * tz) || 1;
      tx /= tl;
      tz /= tl;
      const perpX = -tz;
      const perpZ = tx;
      const hw = p.half + RIVER_MESH_MARGIN;
      // Cota de la LÁMINA (D126.8): la HORNEADA por vértice (piso real del valle + fill), interpolada IGUAL
      // que la física (`nearestRiverAt` con aW/bW) → lo que VES es donde NADAS. El depth-buffer pone la orilla.
      const lamAbs = p.wlevel;
      const y = lamAbs - baseY;
      // CONTENCIÓN NATURAL (D126.6, fix «agua en el aire» lateral): la fila se CIERRA por cada lado en el
      // primer VÉRTICE cuyo terreno ORIGINAL queda > slack bajo la lámina (misma regla que `riverAt`) — los
      // vértices de más afuera COLAPSAN a ese borde (quads degenerados = sin píxeles) → la sábana no sigue de
      // largo sobre laderas/bordes de meseta. Contigüidad desde el eje: pasado el corte, el lado queda cerrado.
      const cLo = lamAbs - RIVER_CONTAIN_SLACK;
      const mid = (across - 1) / 2;
      let cutL = 0;
      for (let j = Math.floor(mid); j >= 0; j--) {
        const off = (-1 + (2 * j) / (across - 1)) * hw;
        if (off >= 0) continue; // solo lado izquierdo (t<0)
        if (heightAt(seed, p.x + perpX * off, p.z + perpZ * off) < cLo) break; // sin contención natural
        cutL = off;
      }
      let cutR = 0;
      for (let j = Math.ceil(mid); j < across; j++) {
        const off = (-1 + (2 * j) / (across - 1)) * hw;
        if (off <= 0) continue; // solo lado derecho (t>0)
        if (heightAt(seed, p.x + perpX * off, p.z + perpZ * off) < cLo) break;
        cutR = off;
      }
      for (let j = 0; j < across; j++) {
        const t = -1 + (2 * j) / (across - 1); // −1 (orilla izq) … +1 (orilla der)
        let off = t * hw;
        if (off < cutL) off = cutL; // colapsa al borde contenido (izq): quad degenerado, sin píxeles
        if (off > cutR) off = cutR; // colapsa al borde contenido (der)
        const wx = p.x + perpX * off;
        const wz = p.z + perpZ * off;
        rp.push(wx, y, wz);
        waterBaseLinearAt(seed, wx, wz, tmp, 0);
        rc.push(tmp[0]!, tmp[1]!, tmp[2]!);
      }
      rowPos.push(rp);
      rowCol.push(rc);
    }
    if (Dend < 2) continue;

    // 4) EMISIÓN POR RUNS DE TILE (D135): los quads consecutivos que caen en el mismo tile se emiten como una
    // sub-cinta (filas q0..q1+1 duplicadas solo en la costura entre tiles). WINDING con normal +Y (cara de
    // ARRIBA front-facing) → el material pinta `aboveCol`, NO `belowCol` (el bug de D125), invirtiendo cada
    // triángulo como la rejilla del lago.
    // Emite una sub-rejilla (filas × columnas elegidas por ÍNDICE sobre rowPos/rowCol) en un acumulador: la
    // resolución FINA pasa todas; la GRUESA (D137) pasa subconjuntos. Mismo winding (normal +Y) que siempre.
    const emit = (g: GeoAcc, rows: number[], cols: number[]): void => {
      const start = g.vb;
      const nc = cols.length;
      for (const a of rows) {
        const rp = rowPos[a]!;
        const rc = rowCol[a]!;
        for (const j of cols) {
          g.position.push(rp[j * 3]!, rp[j * 3 + 1]!, rp[j * 3 + 2]!);
          g.aWaterBase.push(rc[j * 3]!, rc[j * 3 + 1]!, rc[j * 3 + 2]!);
        }
        g.vb += nc;
      }
      for (let a = 0; a < rows.length - 1; a++) {
        for (let j = 0; j < nc - 1; j++) {
          const v = start + a * nc + j;
          const vr = v + 1;
          const vd = v + nc;
          const vdr = vd + 1;
          g.index.push(v, vr, vd, vr, vdr, vd);
        }
      }
    };
    const allCols: number[] = [];
    for (let j = 0; j < across; j++) allCols.push(j);
    // Columnas del LOD grueso: orilla–eje–orilla (las orillas CONSERVAN el colapso de contención calculado
    // arriba; el eje mantiene un vértice sobre el cauce) → «prácticamente un solo quad» de ancho.
    const farCols = across <= 3 ? allCols : [0, (across - 1) >> 1, across - 1];
    const flush = (q0: number, q1: number, acc: TileAcc): void => {
      const rowsAll: number[] = [];
      for (let a = q0; a <= q1 + 1; a++) rowsAll.push(a);
      emit(acc.fine, rowsAll, allCols);
      // LOD grueso: filas cada RIVER_LOD_ROW_STRIDE, SIEMPRE con la primera y la ÚLTIMA del run → las COSTURAS
      // entre tiles comparten fila EXACTA con el vecino (mismos vértices) → sin grietas entre tiles del mismo LOD.
      const rowsFar: number[] = [];
      for (let a = q0; a <= q1 + 1; a += RIVER_LOD_ROW_STRIDE) rowsFar.push(a);
      if (rowsFar[rowsFar.length - 1] !== q1 + 1) rowsFar.push(q1 + 1);
      emit(acc.coarse, rowsFar, farCols);
    };
    let runStart = 0;
    let runAcc = accOf(dense[0]!.x, dense[0]!.z);
    for (let q = 1; q < Dend - 1; q++) {
      const acc = accOf(dense[q]!.x, dense[q]!.z);
      if (acc !== runAcc) {
        flush(runStart, q - 1, runAcc);
        runStart = q;
        runAcc = acc;
      }
    }
    flush(runStart, Dend - 2, runAcc);
  }

  // ── PARCHES DE CONFLUENCIA (D129): un DISCO de agua por nodo de unión, a la lámina del nodo − SINK — una
  // superficie ÚNICA cubre la junta (no puede auto-solaparse) y, por estar apenas hundida, donde hay cinta
  // gana la cinta (early-Z: el material del río escribe depth) y el disco solo RELLENA los huecos. Nodos =
  // último vértice de cada cadena tributaria, dedup por posición (varias tributarias comparten nodo).
  const nodes = new Map<string, { x: number; z: number; w: number; r: number }>();
  for (const ch of net.chains) {
    if (!ch.endsInConfluence) continue;
    const kEnd = ch.xs.length - 1;
    const key = `${Math.round(ch.xs[kEnd]! * 4)},${Math.round(ch.zs[kEnd]! * 4)}`;
    const r = (ch.half[kEnd]! + RIVER_MESH_MARGIN) * RIVER_JUNCTION_R;
    const prev = nodes.get(key);
    if (!prev) nodes.set(key, { x: ch.xs[kEnd]!, z: ch.zs[kEnd]!, w: ch.wlevel[kEnd]!, r });
    else if (r > prev.r) prev.r = r;
  }
  const SEG = 14; //     segmentos del disco (fan) en la resolución FINA: junta chica, 14 basta y es barato
  const SEG_FAR = 6; //  segmentos en la GRUESA (D137): a >165 m la junta es sub-píxel
  for (const nd of nodes.values()) {
    const acc = accOf(nd.x, nd.z); // el disco entero va al tile de su centro (D135)
    const y = nd.w - RIVER_JUNCTION_SINK - baseY;
    // El disco existe en AMBAS resoluciones (el LOD elegido debe cubrir la junta completo, sin huecos).
    const pushDisc = (g: GeoAcc, seg: number): void => {
      const center = g.vb;
      g.position.push(nd.x, y, nd.z);
      waterBaseLinearAt(seed, nd.x, nd.z, tmp, 0);
      g.aWaterBase.push(tmp[0]!, tmp[1]!, tmp[2]!);
      g.vb++;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        const wx = nd.x + Math.cos(a) * nd.r;
        const wz = nd.z + Math.sin(a) * nd.r;
        g.position.push(wx, y, wz);
        waterBaseLinearAt(seed, wx, wz, tmp, 0);
        g.aWaterBase.push(tmp[0]!, tmp[1]!, tmp[2]!);
        g.vb++;
      }
      // Winding (centro, i+1, i) → normal +Y (cara de ARRIBA front-facing, como las cintas y la rejilla del lago).
      for (let i = 0; i < seg; i++) g.index.push(center, center + 2 + i, center + 1 + i);
    };
    pushDisc(acc.fine, SEG);
    pushDisc(acc.coarse, SEG_FAR);
  }

  // Cierra cada tile en DOS BufferGeometry (fina/gruesa, D137), cada una con su esfera envolvente (frustum +
  // distancia + LOD las eligen por frame en RiverWater).
  const geoOf = (g: GeoAcc): THREE.BufferGeometry => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(g.position), 3));
    geo.setAttribute('aWaterBase', new THREE.BufferAttribute(new Float32Array(g.aWaterBase), 3));
    geo.setIndex(g.index);
    geo.computeBoundingSphere();
    return geo;
  };
  const geos: { fine: THREE.BufferGeometry; coarse: THREE.BufferGeometry }[] = [];
  for (const t of tiles.values()) {
    if (t.fine.vb === 0) continue; // fina vacía ⇒ gruesa vacía (toda emisión escribe ambas)
    geos.push({ fine: geoOf(t.fine), coarse: geoOf(t.coarse) });
  }
  return geos;
}

/** Nivel MEDIANO de la red (m) → plano de reposo del reflector planar. Un río abarca cotas; el reflejo es exacto
 *  cerca de este nivel y aproximado en los tramos lejanos/altos (a distancia, la niebla lo disimula). */
function medianRiverLevel(net: RiverNet): number {
  const levels: number[] = [];
  for (const ch of net.chains) for (let i = 0; i < ch.wlevel.length; i++) levels.push(ch.wlevel[i]!);
  if (levels.length === 0) return 0;
  levels.sort((a, b) => a - b);
  return levels[levels.length >> 1]!;
}

/**
 * Agua de los RÍOS (Fase D del rework D125): UNA cinta de corredor por toda la red, con el MATERIAL DEL LAGO tal
 * cual (color por bioma+estación, olas faceteadas, espuma de orilla, refracción, reflejo de cielo/sendero lunar).
 * Radios GRANDES → sin amortiguación radial ni recorte de disco: la orilla la talla SOLO el depth-buffer (el río
 * es un corredor, no un disco). Solo ESTÉTICO: no mueve al jugador, sin corriente. Reactiva a la semilla (WELCOME).
 */
function RiverWater() {
  const worldSeed = useWorldSeed();
  const cfg = useSyncExternalStore(subscribeSettings, getSettings);
  // D142/D143: SOLO los ajustes que cambian el MATERIAL re-hornean (deps primitivas). El alcance del agua
  // (`riverWaterDistance`) se lee EN VIVO en el culling — cambiarlo no reconstruye nada.
  const { waterWaves, waterFoam, waterRefraction, waterReflections, reflectionQuality, reflectionMode } = cfg;
  const sunDirVec = useRef(new THREE.Vector3()).current;
  const sunColVec = useRef(new THREE.Color()).current;
  const moonDirVec = useRef(new THREE.Vector3()).current;
  const moonColVec = useRef(new THREE.Color()).current;
  const seasonTintVec = useRef(new THREE.Color()).current;

  const body = useMemo(() => {
    const seed = worldSeed;
    const net = riverNet(seed);
    const baseY = medianRiverLevel(net);
    // Radios enormes → `waveDamp`≈1 (olas plenas, sin orilla radial) y `radialOk`≈1 (sin recorte de disco): el
    // ÚNICO recorte es el depth-buffer (terrainEdge) → conforma la lámina al cauce tallado, como el lago.
    // Reflector del RÍO: ON por defecto (D143, decisión de Carlos) — su costo quedó domado por el gate de
    // 50 m (D138: a más de eso NO re-renderiza la escena) + el LOD D137/D140. El menú lo apaga/gradúa.
    // D150 (C6, BETA): en modo SSPR el reflejo va por espacio de pantalla — reflectRes 0 (SIN reflector,
    // cero re-render de escena) y el flag `sspr` enciende el raymarch en el shader. Clásico = como siempre.
    const ssprOn = waterReflections && reflectionMode === 'sspr';
    const { material, tick, setSeason, reflector, setReflectorActive } = createWaterMaterial(
      1e5,
      1e5,
      waterReflections && !ssprOn ? RIVER_REFLECT_RES[reflectionQuality] : 0,
      // menú de gráficos (D142) + fin del agua por píxel (D144: el río muere en un arco de distancia, no en tiles)
      { waves: waterWaves, foam: waterFoam, refraction: waterRefraction, viewFade: true, sspr: ssprOn },
    );
    // ⭐ MATERIAL BARATO LEJANO (D140) para los tiles GRUESOS (>165 m) — la MAYORÍA del área de río visible.
    // Sin refracción (cero copia/lectura de framebuffer), sin espuma/worley, sin destellos, sin olas, sin
    // reflector: los términos que D137 ya fundía a 0 allá dejan de COMPUTARSE por píxel (el acantilado de
    // ocupación del bisector D139). Conserva depthRead → la orilla sigue tallada por el depth, pixel-perfect.
    const far = createWaterMaterial(1e5, 1e5, 0, { waves: false, foam: false, glints: false, viewFade: true });
    // D129: el agua del RÍO escribe depth → los solapes (cinta↔cinta, disco↔cinta) no se PINTAN DOBLE (early-Z:
    // gana el primero/más cercano) — mata los parches claros/oscuros de las confluencias. Bonus: la lluvia ya no
    // se dibuja sobre la lámina desde abajo (artefacto anotado en D122). Los LAGOS conservan depthWrite=false.
    // ⚠️ Vigilar con ojos la línea de agua submarina (AtmosphereFX lee depth y ahora el río escribe el suyo).
    material.depthWrite = true;
    far.material.depthWrite = true; // D140: el barato también (los solapes de confluencia tampoco se pintan doble lejos)
    // ⭐ TILES (D135): un mesh por tile de RIVER_TILE m, todos con el MISMO material (1 instancia). El grupo se
    // posa en (0, baseY, 0); cada tile tiene su esfera envolvente → frustum culling real, y el useFrame además
    // los culléa por DISTANCIA (RIVER_VIEW_DIST: la niebla ya escondía el río lejano). CERO cambio visual cerca.
    const geos = buildRiverCorridorTiles(net, seed, baseY);
    const group = new THREE.Group();
    group.position.set(0, baseY, 0);
    // ⭐ D137: DOS meshes por tile (fino/grueso, MISMO material compartido) — el useFrame elige uno por distancia
    // (histéresis) y apaga ambos pasado RIVER_VIEW_DIST. `near` es el estado de histéresis del tile.
    const pairs: { fine: THREE.Mesh; coarse: THREE.Mesh; near: boolean }[] = [];
    for (const geo of geos) {
      const mf = new THREE.Mesh(geo.fine, material);
      const mc = new THREE.Mesh(geo.coarse, far.material); // D140: la malla gruesa lleva el material BARATO
      for (const m of [mf, mc]) {
        m.renderOrder = 1; // transparente, tras el terreno opaco (igual que los lagos)
        m.userData.isWaterSurface = true; // se OCULTA del reflector planar (evita el feedback del framebuffer)
        group.add(m);
      }
      mc.visible = false;
      pairs.push({ fine: mf, coarse: mc, near: true });
    }
    if (reflector !== null) {
      reflector.target.rotation.x = -Math.PI / 2; // plano espejo horizontal; su y la ajusta el useFrame (cota local)
      group.add(reflector.target);
    }
    return {
      group,
      pairs,
      tick,
      setSeason,
      tickFar: far.tick,
      setSeasonFar: far.setSeason,
      matFar: far.material,
      reflector,
      setReflectorActive,
      baseY,
      seed,
    };
  }, [worldSeed, waterWaves, waterFoam, waterRefraction, waterReflections, reflectionQuality, reflectionMode]);

  useFrame((state) => {
    const p = atmo.current;
    sunDirVec.set(p.sunDir[0], p.sunDir[1], p.sunDir[2]);
    sunColVec.setRGB(p.sunColor[0], p.sunColor[1], p.sunColor[2], THREE.SRGBColorSpace);
    moonDirVec.set(p.moonDir[0], p.moonDir[1], p.moonDir[2]);
    moonColVec.setRGB(p.moonColor[0], p.moonColor[1], p.moonColor[2], THREE.SRGBColorSpace);
    body.tick(sunDirVec, p.sunIntensity, sunColVec, moonDirVec, moonColVec, p.moonIntensity);
    body.tickFar(sunDirVec, p.sunIntensity, sunColVec, moonDirVec, moonColVec, p.moonIntensity); // D140: hora
    const t = currentSeasonTints().water;
    seasonTintVec.setRGB(t[0], t[1], t[2], THREE.SRGBColorSpace);
    body.setSeason(seasonTintVec, SEASON_STRENGTH.water);
    body.setSeasonFar(seasonTintVec, SEASON_STRENGTH.water); // D140: estación (D117)
    // ⭐ REFLEJO PLANAR QUE SIGUE LA COTA LOCAL: un río abarca muchas cotas, así que UN plano-espejo fijo no sirve
    // (el reflejo saldría en el nivel equivocado → no se ven árboles/montañas). El plano se ancla a la cota del río
    // BAJO la cámara cada frame → el reflejo es correcto donde el jugador mira; los tramos lejanos los disimula la
    // niebla. `target` es hijo del mesh (en y=baseY) → su y LOCAL = nivelLocal − baseY. Solo se mueve si hay río cerca.
    if (body.reflector !== null) {
      const hit = nearestRiverAt(body.seed, state.camera.position.x, state.camera.position.z);
      if (hit) body.reflector.target.position.y = hit.level - body.baseY;
    }
    // CULLING por DISTANCIA + LOD de los tiles (D135 · D137): cada tile elige su malla — FINA si su borde queda
    // a menos del umbral de detalle (con histéresis anti-parpadeo), GRUESA más allá — y ambas se apagan pasado
    // RIVER_VIEW_DIST (la niebla ya lo escondía). Comparación en XZ (centros de esfera en coord absoluta; la y
    // del grupo no afecta). Además, si NINGÚN tile queda a alcance del REFLEJO (50 m, D138), el reflector del
    // río deja de re-renderizar la escena (el shader ya fundió su reflejo a 0 ahí). ~decenas de tiles → barato.
    const cam = state.camera.position;
    const viewDist = getSettings().riverWaterDistance; // D143: alcance del agua desde el menú, en vivo
    let minEdge = Infinity;
    for (const p of body.pairs) {
      const s = p.fine.geometry.boundingSphere!;
      const dx = cam.x - s.center.x;
      const dz = cam.z - s.center.z;
      const dEdge = Math.sqrt(dx * dx + dz * dz) - s.radius;
      if (dEdge < minEdge) minEdge = dEdge;
      if (p.near ? dEdge > lodNearOut() : dEdge < lodNearIn()) p.near = !p.near;
      const within = dEdge < viewDist;
      p.fine.visible = within && p.near;
      p.coarse.visible = within && !p.near;
    }
    body.setReflectorActive(minEdge < WATER_REFLECT_MAX_DIST);
  });

  useEffect(
    () => () => {
      for (const p of body.pairs) {
        p.fine.geometry.dispose();
        p.coarse.geometry.dispose();
      }
      if (body.pairs.length > 0) (body.pairs[0]!.fine.material as THREE.Material).dispose(); // material COMPARTIDO: 1 sola vez
      body.matFar.dispose(); // D140: el material barato lejano (compartido por los tiles gruesos): 1 sola vez
      body.reflector?.dispose(); // null = reflejo apagado (D131/D134)
    },
    [body],
  );

  return <primitive object={body.group} />;
}

/**
 * Rocas cosméticas EN LOS RÍOS (la FIRMA low-poly del lago, D125): asoman sobre la lámina y el material
 * (depth-buffer) las ENVUELVE con espuma automáticamente. DETERMINISTAS (posición/offset/escala por `hashNode`,
 * sin RNG), SOLO-cliente y SIN colisión (decoración). Se siembran a lo largo del cauce (fracción de vértices de
 * `riverNet` con offset lateral dentro del canal), ancladas DESDE LA SUPERFICIE (cima en `level+poke`). Reusan la
 * especie `roca` del mundo y RESPIRAN la estación (superficie 'ground', D117). Tope de instancias por perf.
 */
const RIVER_ROCK_SALT = 0x9a1b2c3d; // sub-stream de hash propio (rocas de río ⟂ resto)
const RIVER_ROCK_DENSITY = 0.05; //   fracción de vértices candidatos que reciben roca (sparse)
const RIVER_ROCK_MAX = 240; //        tope de instancias (1 draw call; con sombras). Restaurado D136 («agua full»)
function RiverRocks() {
  const worldSeed = useWorldSeed();
  const rockBase = useRef(new THREE.Color(SPECIES.find((s) => s.id === 'roca')!.base)).current;

  const mesh = useMemo(() => {
    const seed = worldSeed;
    const roca = SPECIES.find((s) => s.id === 'roca')!; // canto rodado facetado del mundo (base en y=0)
    const geo = roca.geometry();
    const mat = new THREE.MeshStandardMaterial({ color: roca.base, flatShading: true, roughness: 0.92, metalness: 0 });
    const TOP = 0.68; // cima de la geometría `roca` por unidad de escala (dodeca 0.5·0.7 + translate 0.34)
    const poke = 0.4; // m que la CIMA asoma sobre la lámina
    const net = riverNet(seed);
    const live: { wx: number; wz: number; py: number; scale: number; rotY: number }[] = [];
    for (let c = 0; c < net.chains.length && live.length < RIVER_ROCK_MAX; c++) {
      const ch = net.chains[c]!;
      const k = ch.xs.length;
      for (let i = 0; i < k; i++) {
        if (live.length >= RIVER_ROCK_MAX) break;
        if (hashToUnit(hashNode((seed ^ RIVER_ROCK_SALT) >>> 0, c, i)) > RIVER_ROCK_DENSITY) continue; // sparse
        const ip = Math.min(i + 1, k - 1);
        const im = Math.max(i - 1, 0);
        let tx = ch.xs[ip]! - ch.xs[im]!;
        let tz = ch.zs[ip]! - ch.zs[im]!;
        const tl = Math.sqrt(tx * tx + tz * tz) || 1;
        tx /= tl;
        tz /= tl;
        const u1 = hashToUnit(hashNode((seed ^ 0x51ed270b) >>> 0, c * 7 + 1, i)); // offset lateral en el canal
        const off = (u1 * 2 - 1) * ch.half[i]! * 0.55; // dentro de ~±55% del semiancho → asoma en agua, no en el banco
        const wx = ch.xs[i]! + -tz * off;
        const wz = ch.zs[i]! + tx * off;
        const w = waterLevelAt(seed, wx, wz);
        if (!w) continue; // solo donde hay agua (evita seco/claro/lago)
        const u2 = hashToUnit(hashNode((seed ^ 0x27d4eb2f) >>> 0, c, i * 3 + 2));
        const scale = 0.7 + u2 * 0.9; // 0.7…1.6 — cantos variados
        live.push({ wx, wz, py: w.level + poke - TOP * scale, scale, rotY: u1 * Math.PI * 2 });
      }
    }
    const inst = new THREE.InstancedMesh(geo, mat, live.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pp = new THREE.Vector3();
    const ss = new THREE.Vector3();
    live.forEach((r, idx) => {
      e.set(0, r.rotY, 0);
      q.setFromEuler(e);
      pp.set(r.wx, r.py, r.wz); // anclada desde la superficie (coord ABSOLUTA, D112)
      ss.setScalar(r.scale);
      inst.setMatrixAt(idx, m.compose(pp, q, ss));
    });
    inst.instanceMatrix.needsUpdate = true;
    return inst;
  }, [worldSeed, rockBase]);

  useFrame(() => {
    tintBySeason(mesh.material as THREE.MeshStandardMaterial, rockBase, 'ground'); // respira la estación como todo lo natural
  });

  useEffect(
    () => () => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    },
    [mesh],
  );

  return <primitive object={mesh} />;
}

export default function Water() {
  // Agua del piso = SOLO RÍOS por drenaje (D145, decisión de Carlos: «quitemos todos los lagos, quedémonos
  // con los ríos y el cierre redondo D144»). Pipeline (D126): drenaje → líneas → valles tallados
  // (surfaceHeightAt) → lámina encima. SIEMPRE activa; las opciones viven en el menú Escape (D142).
  return (
    <>
      <RiverWater />
      <RiverRocks />
    </>
  );
}
