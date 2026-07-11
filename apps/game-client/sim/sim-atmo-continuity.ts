/**
 * sim-atmo-continuity.ts — AUDITORÍA HEADLESS (no toca fuentes): ¿la cadena
 * bioma→pesos de cielo→preset→params puede dar un ESCALÓN visible entre dos
 * frames mientras el jugador camina (sin cambio de clima)?
 *
 * Replica EXACTAMENTE la lógica de Atmosphere.tsx + biomeTracker.ts:
 *  - biomeTracker: muestrea skyWeightsAt a ~5 Hz (SAMPLE_S = 0.2 s) y lo mantiene.
 *  - Atmosphere: cada frame mezcla resolveAtmosphere de cada cielo con peso ≥ SKY_MIX_MIN (0.01),
 *    escribe scene.background/hemi (skyHorizon), toneMappingExposure, fog niebla, etc.
 *
 * Corre una caminata recta y compara dos modos:
 *  - 'frame' : pesos re-muestreados CADA frame (lo espacialmente continuo, el ideal)
 *  - '5hz'   : pesos re-muestreados cada 0.2 s y CONGELADOS entre muestras (lo que hace el juego)
 * Reporta los deltas máximos ENTRE FRAMES CONSECUTIVOS de los valores que llegan al render.
 *
 * Ejecutar: pnpm exec tsx apps/game-client/sim/sim-atmo-continuity.ts
 */

import { skyWeightsAt, SKY_IDS } from '@polyheim/terrain';
import {
  resolveAtmosphere,
  skyCycleById,
  lerpParams,
  applyWeather,
  type AtmosphereParams,
  type WeatherState,
} from '@polyheim/atmosphere';

const SEED = 1337; // DEFAULT_WORLD_SEED (packages/shared/src/net/constants.ts)
const SKY_MIX_MIN = 0.01; // Atmosphere.tsx
const EXPO_NIGHT_LIFT = 0.22; // Atmosphere.tsx
const FOG_NIEBLA = { strengthDay: 0.28, strengthNight: 0.7 }; // weatherConfig.ts
const SAMPLE_S = 0.2; // biomeTracker.ts
const DT = 1 / 60;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerpN = (a: number, b: number, k: number) => a + (b - a) * k;

type RGB = readonly [number, number, number];

/** Mezcla de presets EXACTAMENTE como el useFrame de Atmosphere.tsx (S4.2-H2.5). */
function mixParams(weights: Float64Array, tod: number): { p: AtmosphereParams; mask: number } {
  let resolved: AtmosphereParams | null = null;
  let acc = 0;
  let mask = 0;
  for (let i = 0; i < SKY_IDS.length; i++) {
    const w = weights[i]!;
    if (w < SKY_MIX_MIN) continue;
    mask |= 1 << i;
    const pi = resolveAtmosphere(tod, skyCycleById(SKY_IDS[i]!));
    resolved =
      resolved === null
        ? pi
        : ({
            ...lerpParams(resolved, pi, w / (acc + w)),
            sunDir: resolved.sunDir,
            moonDir: resolved.moonDir,
          } as AtmosphereParams);
    acc += w;
  }
  if (resolved === null) resolved = resolveAtmosphere(tod, skyCycleById(SKY_IDS[0]!));
  return { p: resolved, mask };
}

/** Lo que LLEGA al render este frame (bg, exposición, fog, luces), como Atmosphere.tsx. */
type FrameOut = {
  bg: RGB; // scene.background = skyHorizon (post clima)
  top: RGB; // SkyDome cenit
  expo: number; // gl.toneMappingExposure
  fogS: number; // fogU.strength (solo clima niebla)
  fogC: RGB; // fogU.color (= skyHorizon en niebla)
  sunI: number;
  ambI: number; // p.ambientIntensity (antes de pisos nocturnos, que son continuos en estos params)
  mask: number; // qué cielos entraron a la mezcla (para detectar cruces de SKY_MIX_MIN)
};

function outputsFor(weights: Float64Array, tod: number, weather: WeatherState): FrameOut {
  const { p: base, mask } = mixParams(weights, tod);
  const p = applyWeather(base, weather);
  const nightAmt = clamp01(p.starsIntensity);
  const expo = p.exposure * (1 + EXPO_NIGHT_LIFT * nightAmt);
  let fogS = 0;
  if (weather.kind === 'niebla')
    fogS = lerpN(FOG_NIEBLA.strengthDay, FOG_NIEBLA.strengthNight, nightAmt) * weather.intensity;
  return {
    bg: p.skyHorizon,
    top: p.skyTop,
    expo,
    fogS,
    fogC: p.skyHorizon,
    sunI: p.sunIntensity,
    ambI: p.ambientIntensity,
    mask,
  };
}

const d255 = (a: RGB, b: RGB) =>
  Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])) * 255;

type Stats = {
  frames: number;
  maxBg: number; // delta máx entre frames consecutivos, canales sRGB en niveles de 8 bits
  maxBgAtM: number; // dónde (m recorridos)
  maxTop: number;
  maxExpoPct: number; // delta relativo % de toneMappingExposure
  maxFogS: number; // delta absoluto de fogU.strength
  maxFogC: number;
  maxSunIPct: number;
  maxAmbIPct: number;
  bgGe05: number; // # frames con salto de bg ≥ 0.5 niveles de 8 bits
  bgGe1: number; // ≥ 1 nivel
  bgGe2: number; // ≥ 2 niveles
  maskChanges: number; // cruces del umbral SKY_MIX_MIN (un cielo entra/sale de la mezcla)
  maxBgAtMaskChange: number; // delta de bg justo en un cruce de umbral
  maxWeightJump: number; // Linf del vector de pesos entre 2 muestras consecutivas del tracker (5hz)
};

function runWalk(
  mode: 'frame' | '5hz',
  speed: number,
  tod: number,
  weather: WeatherState,
  dirX: number,
  dirZ: number,
  startX: number,
  startZ: number,
  distM: number,
): Stats {
  const step = speed * DT;
  const nFrames = Math.floor(distM / step);
  const w = new Float64Array(SKY_IDS.length);
  const wPrevSample = new Float64Array(SKY_IDS.length);
  let accum = 0;
  let havePrevSample = false;

  const s: Stats = {
    frames: nFrames,
    maxBg: 0,
    maxBgAtM: 0,
    maxTop: 0,
    maxExpoPct: 0,
    maxFogS: 0,
    maxFogC: 0,
    maxSunIPct: 0,
    maxAmbIPct: 0,
    bgGe05: 0,
    bgGe1: 0,
    bgGe2: 0,
    maskChanges: 0,
    maxBgAtMaskChange: 0,
    maxWeightJump: 0,
  };

  let prev: FrameOut | null = null;
  for (let f = 0; f < nFrames; f++) {
    const x = startX + dirX * f * step;
    const z = startZ + dirZ * f * step;
    if (mode === 'frame') {
      skyWeightsAt(SEED, x, z, w);
    } else {
      accum += DT;
      if (f === 0 || accum >= SAMPLE_S) {
        accum = 0;
        if (f > 0) {
          // medir el salto de pesos entre muestras consecutivas del tracker
          wPrevSample.set(w);
          havePrevSample = true;
        }
        skyWeightsAt(SEED, x, z, w);
        if (havePrevSample) {
          let jump = 0;
          for (let i = 0; i < w.length; i++) jump = Math.max(jump, Math.abs(w[i]! - wPrevSample[i]!));
          s.maxWeightJump = Math.max(s.maxWeightJump, jump);
        }
      }
    }
    const o = outputsFor(w, tod, weather);
    if (prev) {
      const dBg = d255(o.bg, prev.bg);
      const dTop = d255(o.top, prev.top);
      const dExpo = (Math.abs(o.expo - prev.expo) / Math.max(prev.expo, 1e-9)) * 100;
      const dFogS = Math.abs(o.fogS - prev.fogS);
      const dFogC = d255(o.fogC, prev.fogC);
      const dSun = (Math.abs(o.sunI - prev.sunI) / Math.max(prev.sunI, 1e-9)) * 100;
      const dAmb = (Math.abs(o.ambI - prev.ambI) / Math.max(prev.ambI, 1e-9)) * 100;
      if (dBg > s.maxBg) {
        s.maxBg = dBg;
        s.maxBgAtM = f * step;
      }
      s.maxTop = Math.max(s.maxTop, dTop);
      s.maxExpoPct = Math.max(s.maxExpoPct, dExpo);
      s.maxFogS = Math.max(s.maxFogS, dFogS);
      s.maxFogC = Math.max(s.maxFogC, dFogC);
      s.maxSunIPct = Math.max(s.maxSunIPct, dSun);
      s.maxAmbIPct = Math.max(s.maxAmbIPct, dAmb);
      if (dBg >= 0.5) s.bgGe05++;
      if (dBg >= 1) s.bgGe1++;
      if (dBg >= 2) s.bgGe2++;
      if (o.mask !== prev.mask) {
        s.maskChanges++;
        s.maxBgAtMaskChange = Math.max(s.maxBgAtMaskChange, dBg);
      }
    }
    prev = o;
  }
  return s;
}

/** Busca el rayo desde (0,0) que más fronteras de CIELO cruza en `dist` m (para auditar el peor caso). */
function findBestRay(dist: number): { dirX: number; dirZ: number; changes: number; angleDeg: number } {
  const w = new Float64Array(SKY_IDS.length);
  let best = { dirX: 1, dirZ: 0, changes: -1, angleDeg: 0 };
  for (let a = 0; a < 48; a++) {
    const ang = (a / 48) * Math.PI * 2;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    let prevWin = -1;
    let changes = 0;
    for (let d = 0; d <= dist; d += 5) {
      skyWeightsAt(SEED, dx * d, dz * d, w);
      let win = 0;
      for (let i = 1; i < w.length; i++) if (w[i]! > w[win]!) win = i;
      if (prevWin >= 0 && win !== prevWin) changes++;
      prevWin = win;
    }
    if (changes > best.changes) best = { dirX: dx, dirZ: dz, changes, angleDeg: (a / 48) * 360 };
  }
  return best;
}

const fmt = (n: number, d = 3) => n.toFixed(d);

/**
 * PARTE 2 — ¿el gate `p.sunIntensity > 0.001` de duskAmt (Atmosphere.tsx:158) da un salto de LUZ
 * en un solo frame cuando el sol interpolado cruza 0.001 (anochecer/amanecer)? Posición FIJA
 * (sin caminar), reloj real (CYCLE_SECONDS=1800 → dtod por frame = DT/1800). Se replican
 * hemi.intensity y ambient.intensity EXACTAMENTE como Atmosphere.tsx.
 */
function sweepDuskGate(): void {
  const DUSK_SUN_ELEVATION = 0.45;
  const AMBIENT_NIGHT_BASE = 0.19;
  const AMBIENT_NIGHT_GAIN = 0.46;
  const AMBIENT_DUSK_BOOST = 0.7;
  const HEMI_DAY = 0.4;
  const HEMI_NIGHT_GAIN = 0.48;
  const HEMI_DUSK_GAIN = 0.55;
  const CYCLE_SECONDS = 1800;
  const dtod = DT / CYCLE_SECONDS;

  const w = new Float64Array(SKY_IDS.length);
  skyWeightsAt(SEED, 0, 0, w); // parado en el claro-origen (celeste puro)

  let prevHemi = NaN;
  let prevAmb = NaN;
  let maxHemiPct = 0;
  let maxAmbPct = 0;
  let atTod = 0;
  let prevDusk = NaN;
  let maxDuskJump = 0;
  for (let tod = 0; tod < 1; tod += dtod) {
    const { p } = mixParams(w, tod);
    const nightAmt = clamp01(p.starsIntensity);
    const sunLow = clamp01(1 - p.sunDir[1] / DUSK_SUN_ELEVATION);
    const duskAmt = p.sunIntensity > 0.001 ? Math.min(sunLow, 1 - nightAmt) : 0;
    const ambI =
      Math.max(p.ambientIntensity, AMBIENT_NIGHT_BASE + AMBIENT_NIGHT_GAIN * nightAmt) *
      (1 + AMBIENT_DUSK_BOOST * duskAmt);
    const hemiI = HEMI_DAY + HEMI_NIGHT_GAIN * nightAmt + HEMI_DUSK_GAIN * duskAmt;
    if (!Number.isNaN(prevHemi)) {
      const dh = (Math.abs(hemiI - prevHemi) / prevHemi) * 100;
      const da = (Math.abs(ambI - prevAmb) / prevAmb) * 100;
      if (dh > maxHemiPct) {
        maxHemiPct = dh;
        atTod = tod;
      }
      maxAmbPct = Math.max(maxAmbPct, da);
      maxDuskJump = Math.max(maxDuskJump, Math.abs(duskAmt - prevDusk));
    }
    prevHemi = hemiI;
    prevAmb = ambI;
    prevDusk = duskAmt;
  }
  console.log(
    `PARTE 2 · gate duskAmt (sunIntensity>0.001), quieto en origen, ciclo real 30 min:\n` +
      `  salto máx duskAmt entre 2 frames = ${fmt(maxDuskJump, 4)}  ` +
      `hemiΔmax = ${fmt(maxHemiPct, 3)}%  ambΔmax = ${fmt(maxAmbPct, 3)}%  @tod=${fmt(atTod, 4)} ` +
      `(hora ≈ ${fmt(atTod * 24, 2)}h)`,
  );
}

/**
 * PARTE 3 — ¿el escalón 5 Hz es ESCALERA (monótono) u OSCILA (flicker de ida y vuelta)?
 * Cuenta REVERSIONES de dirección de la luminancia del bg entre muestras consecutivas del
 * tracker con magnitud ≥ 0.5 niveles de 8 bits (una reversión = sube y luego baja → parpadeo real).
 */
function oscillationCheck(tod: number, speed: number, dirX: number, dirZ: number): void {
  const step = speed * DT;
  const w = new Float64Array(SKY_IDS.length);
  const lum = (c: RGB) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) * 255;
  let prevL = NaN;
  let prevD = 0;
  let reversals = 0;
  let samples = 0;
  const framesPerSample = Math.ceil(SAMPLE_S / DT); // 12
  const nSamples = Math.floor(2000 / (step * framesPerSample));
  for (let sIdx = 0; sIdx < nSamples; sIdx++) {
    const d = sIdx * framesPerSample * step;
    skyWeightsAt(SEED, dirX * d, dirZ * d, w);
    const { p } = mixParams(w, tod);
    const L = lum(p.skyHorizon);
    if (!Number.isNaN(prevL)) {
      const dL = L - prevL;
      if (Math.abs(dL) >= 0.5) {
        if (prevD !== 0 && Math.sign(dL) !== prevD) reversals++;
        prevD = Math.sign(dL);
      }
      samples++;
    }
    prevL = L;
  }
  console.log(
    `PARTE 3 · oscilación del bg a 5 Hz (tod=${tod}, ${speed} m/s, 2 km): ` +
      `${reversals} reversiones ≥0.5 niveles entre ${samples} muestras del tracker ` +
      `(cada reversión = subida+bajada visible → parpadeo, no escalera)`,
  );
}

function main(): void {
  console.log(`SKY_IDS = [${SKY_IDS.join(', ')}]  seed=${SEED}`);
  const ray = findBestRay(2600);
  console.log(
    `rayo elegido: ${fmt(ray.angleDeg, 1)}°  (${fmt(ray.dirX)}, ${fmt(ray.dirZ)})  cambios de cielo ganador en 2.6 km: ${ray.changes}\n`,
  );

  const DESPEJADO: WeatherState = { kind: 'despejado', intensity: 0 };
  const NIEBLA: WeatherState = { kind: 'niebla', intensity: 1 };

  const scenarios: Array<{ name: string; tod: number; weather: WeatherState }> = [
    { name: 'día pleno (tod 0.45), despejado ', tod: 0.45, weather: DESPEJADO },
    { name: 'atardecer  (tod 0.74), despejado ', tod: 0.74, weather: DESPEJADO },
    { name: 'día pleno (tod 0.45), NIEBLA i=1 ', tod: 0.45, weather: NIEBLA },
    { name: 'noche      (tod 0.95), despejado ', tod: 0.95, weather: DESPEJADO },
  ];
  const speeds = [
    { name: 'sprint 7.04 m/s', v: 7.04 },
    { name: 'caminar 4.4 m/s', v: 4.4 },
  ];

  for (const sc of scenarios) {
    for (const sp of speeds) {
      for (const mode of ['frame', '5hz'] as const) {
        const st = runWalk(mode, sp.v, sc.tod, sc.weather, ray.dirX, ray.dirZ, 0, 0, 2000);
        console.log(
          `${sc.name}| ${sp.name} | ${mode.padEnd(5)} | ` +
            `bgΔmax=${fmt(st.maxBg)}/255 @${fmt(st.maxBgAtM, 0)}m  topΔmax=${fmt(st.maxTop)}  ` +
            `expoΔmax=${fmt(st.maxExpoPct, 4)}%  fogSΔmax=${fmt(st.maxFogS, 5)}  fogCΔmax=${fmt(st.maxFogC)}  ` +
            `sunIΔmax=${fmt(st.maxSunIPct, 3)}%  ambIΔmax=${fmt(st.maxAmbIPct, 3)}%`,
        );
        console.log(
          `${' '.repeat(sc.name.length)}|                 |       | ` +
            `frames bgΔ≥0.5: ${st.bgGe05}  ≥1: ${st.bgGe1}  ≥2: ${st.bgGe2}  ` +
            `cruces SKY_MIX_MIN: ${st.maskChanges} (bgΔ ahí max ${fmt(st.maxBgAtMaskChange)})  ` +
            `saltoPesos(5hz) Linf=${fmt(st.maxWeightJump, 4)}`,
        );
      }
    }
    console.log('');
  }

  sweepDuskGate();
  console.log('');
  oscillationCheck(0.45, 7.04, ray.dirX, ray.dirZ);
  oscillationCheck(0.74, 7.04, ray.dirX, ray.dirZ);
  oscillationCheck(0.45, 4.4, ray.dirX, ray.dirZ);

  // PARTE 4 — costo de skyWeightsAt (¿se puede muestrear POR FRAME sin dolor?)
  const w = new Float64Array(SKY_IDS.length);
  for (let i = 0; i < 5000; i++) skyWeightsAt(SEED, i * 0.1, i * 0.07, w); // warmup + memo caliente
  const t0 = performance.now();
  const N = 60000;
  for (let i = 0; i < N; i++) skyWeightsAt(SEED, 5000 + i * 0.117, i * 0.117, w);
  const t1 = performance.now();
  console.log(`\nPARTE 4 · costo skyWeightsAt: ${(((t1 - t0) / N) * 1000).toFixed(2)} µs/llamada (${N} llamadas seguidas, memo de celda caliente)`);
}

main();
