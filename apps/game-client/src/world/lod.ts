/**
 * LOD DEL MUNDO (D137 · D142) — fuente ÚNICA del umbral de DETALLE por distancia, ahora GOBERNADO POR EL
 * JUGADOR (menú Escape → `settingsStore.detailDistance`, persistido en su PC). A esta distancia el mundo
 * pierde su detalle «vivo»: los ÁRBOLES se desvanecen (ScatterManager) y el AGUA se congela (olas→0,
 * reflejo→mate, espuma/destellos→0, malla gruesa — waterMaterial.ts / Water.tsx).
 *
 * ⭐ REGLA VINCULANTE (D142, CLAUDE.md): TODO sistema futuro con detalle-por-distancia (vegetación nueva,
 * props, VFX ambientales, fauna…) DEBE leer ESTE módulo — los uniforms para shaders, `detailFade` para
 * lógica de CPU — y JAMÁS hardcodear metros. Un solo número del jugador mueve el mundo entero.
 *
 * La banda de fundido es fija (45 m): start = end − 45 → la transición siempre es igual de suave.
 */

import { uniform } from 'three/tsl';
import { getSettings, subscribeSettings } from '../settings/settingsStore';

/** Ancho de la banda de fundido (m): el detalle se desvanece de start→end con esta suavidad constante. */
export const DETAIL_FADE_BAND = 45;

/** Valores VIVOS para lógica de CPU (gates, radios de carga, culling). Leer SIEMPRE en el momento de uso
 *  (no copiar a constantes locales): el menú los cambia en runtime. */
export const detailFade = { start: 120, end: 165 };

/** Uniforms COMPARTIDOS para shaders (scatter, agua): se actualizan en vivo al mover el slider — los
 *  materiales NO necesitan rebuild por el cambio de distancia. */
export const uDetailFadeStart = uniform(120);
export const uDetailFadeEnd = uniform(165);

function apply(end: number): void {
  detailFade.end = end;
  detailFade.start = Math.max(20, end - DETAIL_FADE_BAND);
  uDetailFadeEnd.value = detailFade.end;
  uDetailFadeStart.value = detailFade.start;
}

apply(getSettings().detailDistance);
subscribeSettings(() => apply(getSettings().detailDistance));
