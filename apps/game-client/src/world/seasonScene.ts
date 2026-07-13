'use client';

import * as THREE from 'three';
import { resolveSeasonTints, SEASON_STRENGTH, type SeasonSurface, type SeasonTints } from '@polyheim/atmosphere';
import { worldClock } from './worldClockRuntime';

/**
 * Tinte estacional de la ESCENA (S2-B1). Cualquier mesh del mundo (suelo, árboles, y lo que se
 * agregue a futuro: más pasto, arbustos, props…) "respira" la estación con UNA línea en su
 * useFrame. La estación se deriva del reloj (worldClock.toy), igual que el cielo → coherente.
 *
 * Uso (en un useFrame):
 *   const base = useMemo(() => new THREE.Color('#1d2a24'), []); // color natural, sin estación
 *   useFrame(() => tintBySeason(material, base, 'ground'));
 *
 * Para teñir varios materiales (p. ej. todas las copas de un InstancedMesh), pasa el mismo
 * `surface`. Las superficies viven en @polyheim/atmosphere (SeasonSurface); agregar una es un dato.
 */

const TMP = new THREE.Color();

// La estación cambia lentísimo (un "año" dura días reales), así que CUANTIZAMOS el timeOfYear para la
// clave de caché: el reloj avanza un float distinto cada frame, pero re-resolver los tintes (asigna
// objeto + arrays vía lerpRGB) por un cambio imperceptible viola §7 «cero asignaciones en el hot
// path». Con este paso se re-resuelve ~cada minuto real de juego; el color sigue cambiando continuo.
const TOY_CACHE_QUANTUM = 1e-4; // ~0.04 días de juego por paso (imperceptible)

let cachedQuantum = Number.NaN;
let cached: SeasonTints | null = null;

/** Tintes de la estación vigente, cacheados (una resolución por paso de tiempo, no por frame). */
export function currentSeasonTints(): SeasonTints {
  const q = Math.round(worldClock.toy / TOY_CACHE_QUANTUM);
  if (q !== cachedQuantum || cached === null) {
    cached = resolveSeasonTints(worldClock.toy);
    cachedQuantum = q;
  }
  return cached;
}

/**
 * NÚCLEO del patrón «elemento natural respira la estación» (D117). Escribe en `out` (THREE.Color) el color
 * natural `base` (que lo pone el BIOMA) mezclado hacia el tinte de la estación de esa `surface`, con la
 * fuerza SEASON_STRENGTH[surface], en el espacio de mezcla CANÓNICO (LINEAL, ver seasons.ts). Se aplica
 * SIEMPRE (es color, no movimiento: no se congela con prefers-reduced-motion).
 *
 * Out-param (no retorna Color nuevo) → CERO asignaciones en el hot path (§7). Sirve para CUALQUIER destino:
 * un `material.color` (vía `tintBySeason`) o un THREE.Color que luego se sube a un uniform de node material
 * (el AGUA). **Todo elemento natural nuevo (arbustos, nieve, props, ríos…) usa ESTE helper con su color base
 * de bioma — no reimplementa la mezcla ni hardcodea colores (regla dura, ver CLAUDE.md).**
 */
export function composeSeasonTint(base: THREE.Color, surface: SeasonSurface, out: THREE.Color): void {
  const tint = currentSeasonTints()[surface];
  TMP.setRGB(tint[0], tint[1], tint[2], THREE.SRGBColorSpace);
  out.copy(base).lerp(TMP, SEASON_STRENGTH[surface]);
}

/**
 * Azúcar de `composeSeasonTint` para materiales con `.color` (una línea por mesh en su useFrame):
 *   useFrame(() => tintBySeason(material, biomeBase, 'foliage'));
 */
export function tintBySeason(
  // Estructural a propósito: solo toca `.color`, así sirve igual para MeshStandardMaterial y los
  // node materials (pasto con fade GPU, copas instanciadas) sin acoplarse a una clase concreta.
  material: { color: THREE.Color },
  base: THREE.Color,
  surface: SeasonSurface,
): void {
  composeSeasonTint(base, surface, material.color);
}
