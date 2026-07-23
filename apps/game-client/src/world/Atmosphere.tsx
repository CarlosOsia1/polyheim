'use client';

import { useRef, useMemo, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { fog, positionView, positionWorld, uniform } from 'three/tsl';
import {
  resolveAtmosphere,
  applyWeather,
  applySeason,
  lerpParams,
  skyCycleById,
  type AtmosphereParams,
} from '@polyheim/atmosphere';
import { SKY_IDS, surfaceHeightAt } from '@polyheim/terrain';
import { WORLD_COLORS } from './worldColors';
import { atmo, world, tickWeatherDisplay } from './atmosphereRuntime';
import { worldClock, tickWorldClock } from './worldClockRuntime';
import { biomeTracker, tickBiomeTracker } from './biomeTracker';
import { currentSeasonTints } from './seasonScene';
import { tickAtmoHud } from './atmoHudBus';
import { FOG } from './weatherConfig';
import { localPlayer } from './localPlayer';
import { getNetClient } from '../net/useNet';
import { getSettings } from '../settings/settingsStore';

/**
 * Atmosphere (S0.7 v3) — el cielo vivo. Cada frame: avanza el reloj, resuelve el
 * preset del BIOMA según la hora, aplica el CLIMA, y lo traduce al render (cielo,
 * niebla, sol, luna, ambiente, exposición). Escribe el bus `atmo`. Provee las luces.
 *
 * NIEBLA = HEIGHT FOG volumétrico (TSL, scene-wide vía `scene.fogNode`). En vez del
 * fog lineal por distancia (que sobre un suelo PLANO deja una "línea" dura en el
 * horizonte: piso oscuro vs cielo claro), la niebla llena el AIRE por altura: densa
 * pegada al suelo, se aclara hacia arriba. Así ENVUELVE al jugador como una esfera,
 * sin costura, y se funde con el cielo (el color del fog = horizonte del cielo).
 * Solo aparece con clima de niebla/arena; en despejado la fuerza ≈ 0 (mundo limpio).
 */

const SUN_DIST = 70;
const MOON_DIST = 70;
/** Medio-lado del frustum ortográfico de la sombra del sol (m); debe coincidir con shadow-camera-left/right. Se
 *  amplió de 24 a 64 m (D-sombras) para que el scatter cercano (árboles/rocas) proyecte sombra alrededor del
 *  jugador, no solo el claro — por debajo de FADE_START (120 m) para no meter el dither del fade en la sombra.
 *  D129 probó 48 (menos casters, más nitidez) y D130 lo REVIRTIÓ a 64 por decisión de Carlos con ojos
 *  («dibujemos las sombras a 64 m alrededor»): el alcance de sombra vale más que ese fps. */
const SHADOW_ORTHO = 64;
/** Tamaño del shadow map (px); debe coincidir con shadow-mapSize. Para el snapping a téxel. */
const SHADOW_MAP_SIZE = 2048;
// D142: el semiancho REAL lo gobierna el MENÚ (settings.shadowDistance, default 64 = D130); se aplica en vivo
// en el useFrame (frustum + téxel del snapping). SHADOW_ORTHO queda como valor INICIAL del JSX.

// Color del height fog para climas de BAJA altura (no llegan al horizonte, así que
// pueden tener color propio sin costura): lluvia gris, nieve blanca. (Ver weatherConfig.)
const FOG_RAIN = new THREE.Color(FOG.rain.color);
const FOG_SNOW = new THREE.Color(FOG.snow.color);
// Relleno ambiente azul-lunar: de noche el ambientColor del preset es casi negro, así
// que subir solo la intensidad no alcanza; lo lerpeamos hacia este tono para "ver".
const MOONLIT = new THREE.Color('#41507a');
// Rebote cálido del SUELO para el relleno hemisférico (cielo desde arriba / suelo desde abajo).
// Derivado del token champán (atenuado) → sin hex suelto y dentro de la familia de marca.
const HEMI_GROUND = new THREE.Color(WORLD_COLORS.champan).multiplyScalar(0.16);

// — Legibilidad (Tier 1). Afinables con el ojo de Carlos in-app; ortogonales a la transición
//   de clima (que no se toca). Todo es render-only (no viaja por red, no rompe determinismo). —
//
// DÍA · la sombra del sol NO bloquea el 100% de la luz directa (shadow.intensity < 1): detrás
// de un objeto se sigue viendo, en vez de un agujero negro. El color del relleno lo da el
// hemisférico (cielo azul desde arriba) en vez del ambiente plano.
const SUN_SHADOW_INTENSITY = 0.52;
// NOCHE · ADAPTACIÓN OCULAR. El ojo sube la ganancia de noche; subimos la exposición (no la
// bajamos, como hacían los presets) según lo "noche" que sea. Es ganancia GLOBAL: necesita luz
// real que escalar (de ahí los pisos de luna/ambiente/hemisférico) — un píxel negro sigue negro.
const EXPO_NIGHT_LIFT = 0.22;
// Pisos de luz lunar: noche JUGABLE (decisión de Carlos, M5: «jugabilidad antes que realismo» —
// oscura pero legible; la mitad del tiempo se pasa de noche). Nada cae a negro puro.
const MOON_NIGHT_FLOOR = 1.05;
const AMBIENT_NIGHT_BASE = 0.19;
const AMBIENT_NIGHT_GAIN = 0.46;
const MOONLIT_MIX_NIGHT = 0.72; // cuánto tira el relleno (ambiente + cielo del hemisférico) al azul lunar
// Relleno hemisférico: leve de día (rellena sombras sin lavar al sol), bastante más de noche. La noche
// sube el skylight (no la luna, que ya gusta) para sacar del negro las caras que la luna no toca —
// preservando el modelado (arriba cielo / abajo rebote), sin el aplanado de la ambiente plana.
const HEMI_DAY = 0.4;
const HEMI_NIGHT_GAIN = 0.48;
// Umbral de inclusión de un cielo en la mezcla (S4.2-H2.5): en el interior de una región los otros
// cielos pesan una miseria; por debajo de esto no los resolvemos (evita asignar por algo imperceptible,
// §7). El residuo al cruzarlo es ≤1% del color → invisible, muy por debajo del salto que evita.
const SKY_MIX_MIN = 0.01;
// CREPÚSCULO JUGABLE (M5): con el sol bajo, mirar HACIA el sol dejaba árboles/pasto en negro
// (las caras en sombra solo reciben relleno, y el relleno usaba los colores oscuros del preset).
// Cuando el sol está cerca del horizonte sube el relleno frío — contraluz legible, look clásico
// cálido/frío del atardecer. Se apaga de noche (ahí mandan los pisos lunares).
const DUSK_SUN_ELEVATION = 0.45; // por debajo de esta altura del sol empieza el refuerzo (más alto = el
// contraluz engancha antes en el descenso → el atardecer se oscurece más suave, no cae de golpe a negro)
const DUSK_FILL_MIX = 0.5; // cuánto tira el relleno al azul (color, no solo intensidad)
const AMBIENT_DUSK_BOOST = 0.7; // multiplicador extra del ambiente en el contraluz
const HEMI_DUSK_GAIN = 0.55;

export default function Atmosphere() {
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const net = useRef(getNetClient()).current; // semilla del mundo → altura para anclar la sombra al jugador
  const sun = useRef<THREE.DirectionalLight>(null);
  const moon = useRef<THREE.DirectionalLight>(null);
  // D142/D143: último semiancho y tamaño de mapa de sombra APLICADOS (para re-proyectar/re-crear el RT solo
  // cuando el menú los cambia).
  const shadowOrthoApplied = useRef(SHADOW_ORTHO);
  const shadowMapApplied = useRef(SHADOW_MAP_SIZE);
  /** D149 (A3): alternador del re-render de sombras (media tasa — frame por medio). */
  const shadowFrameFlip = useRef(false);
  const ambient = useRef<THREE.AmbientLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const bg = useRef(new THREE.Color()).current;

  // Uniforms del height fog (se crean una vez; se animan cada frame).
  const fogU = useMemo(
    () => ({
      color: uniform(new THREE.Color(0xffffff)),
      strength: uniform(0), // 0 despejado → 1 niebla/arena
      height: uniform(38), // hasta qué altura (m) llega la niebla; se aclara arriba
      dist: uniform(24), // a cuántos m alcanza fog pleno hacia el frente
    }),
    [],
  );

  // Monta el fogNode volumétrico una sola vez.
  useEffect(() => {
    const depth = positionView.z.negate(); // distancia al frente (view-space, +)
    const distFactor = depth.div(fogU.dist).saturate(); // 0 cerca → 1 a `dist` m
    // Denso pegado al suelo (y=0 → 1), se aclara hacia arriba (y=height → 0). Al
    // cuadrado: concentra la niebla abajo sin hacer una pared plana.
    const heightBase = fogU.height.sub(positionWorld.y).div(fogU.height).saturate();
    const factor = heightBase.mul(heightBase).mul(distFactor).mul(fogU.strength).saturate();
    scene.fogNode = fog(fogU.color, factor);
    scene.fog = null; // el fogNode reemplaza al fog lineal
    return () => {
      scene.fogNode = null;
    };
  }, [scene, fogU]);

  useFrame((_, delta) => {
    tickWorldClock(delta);
    tickWeatherDisplay(delta); // rampa suave del clima hacia el objetivo (override ?? server)
    tickBiomeTracker(delta); // ~5 Hz: bioma bajo el jugador → cielo (S4.2-H2.5)

    // CIELO POR BIOMA (S4.2-H2.5): el bioma bajo el jugador da los PESOS de cada cielo; se promedia el
    // preset de CADA cielo con peso ≥ umbral (mezcla CONTINUA, sin costura — como el relieve; sin
    // salto ni en los puntos triples). En el interior de una región solo pesa 1 cielo → 1 resolución
    // (mismo coste que antes). sunDir/moonDir son analíticas por hora (idénticas en todos los ciclos).
    const weights = biomeTracker.skyWeights;
    let resolved: AtmosphereParams | null = null;
    let acc = 0;
    for (let i = 0; i < SKY_IDS.length; i++) {
      // Feather del umbral (D109, ATMO-3): en vez de un corte DURO en SKY_MIX_MIN (que metía/sacaba un
      // preset entero de la mezcla en un frame al cruzar 0.01), la contribución del cielo se desvanece a
      // 0 con smoothstep → entra y sale de la mezcla sin pop, sin costo perceptible.
      const raw = weights[i]!;
      const w = raw * THREE.MathUtils.smoothstep(raw, SKY_MIX_MIN * 0.5, SKY_MIX_MIN * 2);
      if (w < 1e-5) continue;
      const pi = resolveAtmosphere(worldClock.tod, skyCycleById(SKY_IDS[i]!));
      resolved =
        resolved === null
          ? pi
          : { ...lerpParams(resolved, pi, w / (acc + w)), sunDir: resolved.sunDir, moonDir: resolved.moonDir };
      acc += w;
    }
    if (resolved === null) resolved = resolveAtmosphere(worldClock.tod, skyCycleById(SKY_IDS[0]!));
    // Pipeline: preset por hora (ya por bioma) → tinte lento de la ESTACIÓN (S2-B1) → CLIMA efímero. La
    // estación se deriva del mismo reloj (worldClock.toy); no toca la transición de clima. El
    // tinte del SUELO/VEGETACIÓN lo aplica la escena (Scene) con el mismo timeOfYear.
    const base = applySeason(resolved, currentSeasonTints().sky);
    const p = applyWeather(base, world.weather);
    atmo.current = p;
    tickAtmoHud(p, performance.now()); // el HUD respira el cielo (S2-A1); throttled, sin re-render

    // Piso de luz LUNAR: la noche nunca es oscuridad TOTAL — la luna ilumina un poco
    // (no mucho). Sube la luna direccional y el relleno ambiente según lo "noche" que sea.
    const nightAmt = THREE.MathUtils.clamp(p.starsIntensity, 0, 1); // 0 día → 1 noche
    // Contraluz: 1 cuando el sol está pegado al horizonte (y aún prendido), 0 a pleno día o de noche.
    const sunLow = THREE.MathUtils.clamp(1 - p.sunDir[1] / DUSK_SUN_ELEVATION, 0, 1);
    // Encendido SUAVE del sol (D109, ATMO-2): el gate duro `sunIntensity > 0.001 ? … : 0` hacía saltar
    // duskAmt 0→0.18 en un frame al cruzar el umbral (amanecer/anochecer) → un "blink" de iluminación
    // dos veces por ciclo. smoothstep lo rampa (misma técnica que ya usa nightAmt/sunLow).
    const sunOn = THREE.MathUtils.smoothstep(p.sunIntensity, 0, 0.05);
    const duskAmt = sunOn * Math.min(sunLow, 1 - nightAmt);
    const moonI = Math.max(p.moonIntensity, MOON_NIGHT_FLOOR * nightAmt);
    const ambI =
      Math.max(p.ambientIntensity, AMBIENT_NIGHT_BASE + AMBIENT_NIGHT_GAIN * nightAmt) *
      (1 + AMBIENT_DUSK_BOOST * duskAmt);

    bg.setRGB(p.skyHorizon[0], p.skyHorizon[1], p.skyHorizon[2], THREE.SRGBColorSpace);
    scene.background = bg;

    // Volumen de height fog por clima:
    //  · niebla/arena → ALTO, color = horizonte del cielo (cero costura)
    //  · lluvia → gris y MUY baja · nieve → blanca y baja · despejado → nada
    const wk = world.weather.kind;
    const wi = world.weather.intensity;
    // Igual que niebla/arena: el fog de lluvia/nieve se oscurece de noche (no glow).
    const day = 0.45 + 0.55 * (1 - THREE.MathUtils.clamp(p.starsIntensity, 0, 1));
    if (wk === 'lluvia') {
      fogU.strength.value = FOG.rain.strength * wi;
      fogU.height.value = FOG.rain.height; // súper baja: neblina gris pegada al suelo
      fogU.color.value.copy(FOG_RAIN).multiplyScalar(day);
    } else if (wk === 'nieve') {
      fogU.strength.value = FOG.snow.strength * wi;
      fogU.height.value = FOG.snow.height; // baja: bruma blanca de nevada
      fogU.color.value.copy(FOG_SNOW).multiplyScalar(day);
    } else if (wk === 'niebla') {
      // color = horizonte del cielo (= fondo) → cero costura. Densidad que se DEGRADA
      // suave de día (0.4) a medianoche (1.0) según `nightAmt` (más espesa de madrugada).
      fogU.strength.value =
        THREE.MathUtils.lerp(FOG.niebla.strengthDay, FOG.niebla.strengthNight, nightAmt) * wi;
      fogU.height.value = FOG.niebla.height;
      fogU.color.value.setRGB(p.skyHorizon[0], p.skyHorizon[1], p.skyHorizon[2], THREE.SRGBColorSpace);
    } else if (wk === 'tormenta-arena') {
      fogU.strength.value = FOG.sand.strength * wi;
      fogU.height.value = FOG.sand.height;
      fogU.color.value.setRGB(p.skyHorizon[0], p.skyHorizon[1], p.skyHorizon[2], THREE.SRGBColorSpace);
    } else {
      // despejado — sin niebla.
      fogU.strength.value = 0;
    }

    if (sun.current) {
      // ⭐ D142/D143: distancia + CALIDAD de sombras del MENÚ aplicadas EN VIVO — frustum ortográfico, tamaño
      // del shadow map (el RT viejo se libera y el siguiente pase lo re-crea al nuevo tamaño) y téxel del
      // snapping derivados del valor actual (solo se tocan cuando cambian).
      const { shadowDistance: ortho, shadowMapSize: mapSize } = getSettings();
      if (shadowOrthoApplied.current !== ortho) {
        const cam = sun.current.shadow.camera;
        cam.left = -ortho;
        cam.right = ortho;
        cam.top = ortho;
        cam.bottom = -ortho;
        cam.updateProjectionMatrix();
        shadowOrthoApplied.current = ortho;
        sun.current.shadow.needsUpdate = true; // D149: cambio del menú → re-render inmediato (sin frame viejo)
      }
      if (shadowMapApplied.current !== mapSize) {
        sun.current.shadow.mapSize.set(mapSize, mapSize);
        sun.current.shadow.map?.dispose(); // ⚠️ vigilar con ojos: dispose de RT en vivo (lección D133)
        sun.current.shadow.map = null;
        shadowMapApplied.current = mapSize;
        sun.current.shadow.needsUpdate = true; // D149: ídem — el RT nuevo se hornea ya
      }
      // ⭐ SOMBRAS A MEDIA TASA (D149, A3 — aprobado por Carlos): el shadow map se re-renderiza
      // frame por medio (`autoUpdate=false` en la luz + `needsUpdate` alternado) — el sol se mueve
      // tan lento que a 30 Hz el borde es idéntico al ojo, y se ahorra un pase de sombras frame por
      // medio. Si el backend ignorara los flags, degrada al comportamiento de siempre (60 Hz).
      shadowFrameFlip.current = !shadowFrameFlip.current;
      if (shadowFrameFlip.current) sun.current.shadow.needsUpdate = true;
      const shadowTexel = (2 * ortho) / mapSize;
      // SOMBRA ANCLADA AL JUGADOR (RD-3): el frustum ortográfico de sombra SIGUE al jugador. Se
      // centra la luz Y su target en el jugador (coord ABSOLUTA, D112 — sin floating-origin). Snapping a
      // téxel: el centro se redondea a la rejilla del shadow map para que el borde NO "hierva" al caminar.
      const pxr = localPlayer.x; // jugador en coord ABSOLUTA
      const pzr = localPlayer.z;
      const py = surfaceHeightAt(net.worldSeed, localPlayer.x, localPlayer.z);
      const cx = Math.round(pxr / shadowTexel) * shadowTexel;
      const cz = Math.round(pzr / shadowTexel) * shadowTexel;
      sun.current.target.position.set(cx, py, cz);
      sun.current.target.updateMatrixWorld(); // el target no está en la escena → actualizar su matriz a mano
      sun.current.position.set(
        cx + p.sunDir[0] * SUN_DIST,
        py + p.sunDir[1] * SUN_DIST,
        cz + p.sunDir[2] * SUN_DIST,
      );
      sun.current.color.setRGB(p.sunColor[0], p.sunColor[1], p.sunColor[2], THREE.SRGBColorSpace);
      sun.current.intensity = p.sunIntensity;
      sun.current.visible = p.sunIntensity > 0.001;
    }
    if (moon.current) {
      moon.current.position.set(p.moonDir[0] * MOON_DIST, p.moonDir[1] * MOON_DIST, p.moonDir[2] * MOON_DIST);
      moon.current.color.setRGB(p.moonColor[0], p.moonColor[1], p.moonColor[2], THREE.SRGBColorSpace);
      moon.current.intensity = moonI;
      moon.current.visible = moonI > 0.001;
    }
    if (ambient.current) {
      ambient.current.color.setRGB(p.ambientColor[0], p.ambientColor[1], p.ambientColor[2], THREE.SRGBColorSpace);
      // De noche, relleno azul lunar; en el CONTRALUZ del atardecer también levanta hacia el frío
      // (el color del preset es oscuro: subir solo la intensidad no saca las sombras del negro).
      ambient.current.color.lerp(MOONLIT, Math.max(nightAmt * MOONLIT_MIX_NIGHT, duskAmt * DUSK_FILL_MIX));
      ambient.current.intensity = ambI;
    }
    if (hemi.current) {
      // Relleno DIRECCIONAL (skylight barato): caras hacia arriba reciben el azul del cielo,
      // hacia abajo el rebote cálido del suelo. Levanta el INTERIOR de las sombras (de día) y
      // da un piso azul de noche, en vez del relleno plano del ambiente. Cielo = horizonte del
      // preset; de noche tira al azul lunar como el ambiente (sigue siendo noche, no "día azul").
      hemi.current.color.setRGB(p.skyHorizon[0], p.skyHorizon[1], p.skyHorizon[2], THREE.SRGBColorSpace);
      hemi.current.color.lerp(MOONLIT, nightAmt * MOONLIT_MIX_NIGHT);
      hemi.current.groundColor.copy(HEMI_GROUND);
      hemi.current.intensity = HEMI_DAY + HEMI_NIGHT_GAIN * nightAmt + HEMI_DUSK_GAIN * duskAmt;
    }
    // Exposición con ADAPTACIÓN OCULAR: de noche SUBE (no baja). Ganancia global que aclara la
    // escena tenue manteniendo el tinte; verificado que llega al frame pese al PostProcessing.
    gl.toneMappingExposure = p.exposure * (1 + EXPO_NIGHT_LIFT * nightAmt);
  });

  return (
    <>
      <ambientLight ref={ambient} />
      <hemisphereLight ref={hemi} />
      <directionalLight
        ref={sun}
        castShadow
        shadow-autoUpdate={false}
        shadow-intensity={SUN_SHADOW_INTENSITY}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-camera-near={0.5}
        shadow-camera-far={200}
        shadow-camera-left={-SHADOW_ORTHO}
        shadow-camera-right={SHADOW_ORTHO}
        shadow-camera-top={SHADOW_ORTHO}
        shadow-camera-bottom={-SHADOW_ORTHO}
      />
      <directionalLight ref={moon} />
    </>
  );
}
