'use client';

import * as THREE from 'three';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import {
  uniform,
  float,
  vec2,
  vec3,
  vec4,
  mix,
  max,
  min,
  saturate,
  smoothstep,
  length,
  sin,
  cos,
  pow,
  oneMinus,
  cross,
  normalize,
  dot,
  sign,
  step,
  cameraPosition,
  cameraNear,
  cameraFar,
  cameraViewMatrix,
  cameraProjectionMatrix,
  Loop,
  If,
  dFdx,
  dFdy,
  mx_noise_float,
  mx_worley_noise_float,
  screenUV,
  viewportSharedTexture,
  linearDepth,
  frontFacing,
  positionLocal,
  positionWorld,
  viewportDepthTexture,
  perspectiveDepthToViewZ,
  depth,
  time,
  attribute,
  reflector,
} from 'three/tsl';
import type { FloatNode, Vec2Node, Vec3Node } from './scatter/nodeTypes';
import { uDetailFadeStart, uDetailFadeEnd } from './lod';
import { atmo } from './atmosphereRuntime';
import { edgeFogMix } from './edgeFog';
import { getSettings, subscribeSettings } from '../settings/settingsStore';

// Umbral de detalle VIVO (D142): uniforms compartidos de lod.ts — el slider del menú los mueve sin rebuild.
const lodStart = uDetailFadeStart as unknown as FloatNode;
const lodEnd = uDetailFadeEnd as unknown as FloatNode;

// ⭐ FIN DEL AGUA DE RÍOS POR PÍXEL (D144, fix de los «cortes bruscos + pedazo faltante» que reportó Carlos):
// el agua de río FUNDE su opacidad a 0 en la banda [alcance−40, alcance] midiendo la distancia REAL de cada
// fragmento → el río termina en un arco de distancia exacta (como el fade de los árboles), NO en el borde duro
// de un tile de 192 m. (El bug D135: el culling por-tile apagaba tiles ENTEROS — línea recta — y la prueba con
// esferas envolventes era inconsistente: un tile chico cercano se culleaba mientras uno grande lejano pasaba
// por su radio → hueco en el medio. El culling por tile SIGUE, pero ahora solo apaga píxeles ya invisibles.)
// Uniforms VIVOS (slider «alcance del agua de ríos» del menú). Solo materiales con `opts.viewFade` (el río;
// los lagos son finitos y no lo necesitan).
const RIVER_VIEW_FADE_BAND = 40;
const uRiverViewEnd = uniform(getSettings().riverWaterDistance);
const uRiverViewStart = uniform(getSettings().riverWaterDistance - RIVER_VIEW_FADE_BAND);
subscribeSettings(() => {
  uRiverViewEnd.value = getSettings().riverWaterDistance;
  uRiverViewStart.value = uRiverViewEnd.value - RIVER_VIEW_FADE_BAND;
});

/**
 * Material del AGUA LOW-POLY (S5 — REBUILD #2, clon del asset «Low Poly Water | 100% GPU» de Unity que eligió
 * Carlos). La investigación D114 halló que el look ES el depth-buffer; el «todo blanco» de los 3 intentos
 * previos eran DOS bugs: (a) `linearDepth()` da [0,1] NORMALIZADO, no metros → se saturaba a 1; (b) MSAA → el
 * depth de escena era multisample e ilegible con `textureSample`. FIX (a): ruta viewZ (`perspectiveDepthToViewZ`).
 * FIX (b): `pass(..., {samples:0})` en AtmosphereFX.
 *
 * ⭐ CORRECCIÓN CLAVE (el «gran problema» que reportó Carlos con líneas rojas): la ORILLA del agua se define
 * por el DEPTH-BUFFER (el MISMO terreno poligonal que se ve en pantalla), NO por una fórmula analítica. Antes
 * el agua se recortaba con un disco orgánico analítico que NO casa con la malla del terreno (dos aproximaciones
 * distintas del mismo campo) → cortes RECTOS donde un triángulo del terreno «se comía» el agua y la espuma no
 * envolvía la intrusión. Ahora: el depth-test oculta el agua tras el terreno alto y el borde se desvanece justo
 * donde el terreno alcanza la superficie (waterMeters→0) → la silueta del agua == la silueta del terreno,
 * pixel-perfect. La generación (nivel/cuenca) NO se toca: sigue siendo `surfaceHeightAt`/`waterLevelAt` (D116).
 *
 * Frontera de determinismo INTACTA: el NIVEL/profundidad para la FÍSICA vive en `waterLevelAt` (puro, bit-exacto
 * cliente=servidor). TODO lo de aquí es COSMÉTICO y solo-cliente → lee libremente el framebuffer (color+depth).
 *
 * Material UNLIT (`MeshBasicNodeMaterial`): el color sale del gradiente de profundidad + la escena refractada
 * (que ya trae la luz), NO de la iluminación directa → no se enturbia de noche. Receta:
 *   PROFUNDIDAD en METROS: waterMeters = fragViewZ − sceneViewZ (ruta viewZ verificada).
 *   REFRACCIÓN: ⛔ QUITADA AL 100 % (D141, decisión de Carlos tras el bisector D139/D140): la copia+lectura del
 *   framebuffer (`viewportSharedTexture`) era el peso nº 1 del acantilado de ocupación (−~30 fps). El «fondo»
 *   es ahora el color de agua del bioma. (Si se quisiera re-ver el fondo: alpha real, sin framebuffer — anotado.)
 *   FOAM DE INTERSECCIÓN (Roystan): línea blanca donde waterMeters→0 = orilla real Y contorno de cada roca.
 *   COLOR por profundidad (cian somero → teal hondo, teñido por BIOMA+ESTACIÓN D117) + olas calmas.
 */

// ── DEBUG (gate observable D114): true → pinta waterMeters en GRIS para confirmar que el depth se lee en metros.
const DEBUG_DEPTH = false;

// ── Olas Gerstner (GPU, en vertex). Calmas (referencia = estanque gentil). ──
// Espectro de olas: 2 ONDAS GRANDES y lentas (ZONAS del lago que suben y bajan — movimiento VISIBLE) + 2 de
// detalle. Pocas y gentiles (lago pequeño). El movimiento se VE en las facetas (flatShading tilta con la ola)
// y se REFLEJA en la espuma (la banda se empuja con `waveY`, abajo).
const WAVES = [
  { dx: 0.9, dz: 0.44, lambda: 15.0, amp: 0.3, speed: 0.5 }, //   ondulación grande (zona sube/baja, visible)
  { dx: -0.44, dz: 0.9, lambda: 9.0, amp: 0.16, speed: 0.62 }, //  segunda dirección
  { dx: 0.71, dz: -0.71, lambda: 5.0, amp: 0.06, speed: 0.85 }, // detalle medio
  { dx: -0.89, dz: -0.45, lambda: 2.8, amp: 0.028, speed: 1.1 }, // rizo fino
] as const;
const WAVE_SCALE = 0.2; // amplitud global del oleaje; ↑ marcado · ↓ estanque de espejo
const STEEP = 0.45; // pico de cresta low-poly (0 seno suave → 1 cresta pinchada; ΣQ·w·A ≤ 1 = sin auto-corte)
// Amortiguación del oleaje hacia la ORILLA: en el centro las olas son plenas; cerca de rWater se calman a este
// residual → las crestas NUNCA trepan la playa ni sobrepasan el labio del terreno (pedido de Carlos), pero la
// orilla sigue con un latido gentil (para que la espuma se mueva). El pico central (~0.5 m) << labio (rim 1.5 m).
const WAVE_SHORE = 0.35;

// ── Color por profundidad. Cianes brillantes del asset, TEÑIDOS por el color de bioma+estación (D117). ──
// COLOR REALISTA POR BIOMA + ESTACIÓN/CLIMA (D117), IGUAL QUE LOS ÁRBOLES: el bajío y el hondo DERIVAN de la
// base del bioma (`waterBaseAt` + tinte de estación 'water', que llega por `setWaterColor` cada frame) — NO de
// cianes fijos. Así cada bioma da su agua realista: templado teal · tundra azul-gris glacial · desierto turbio
// verde-teal · y respira con la estación. Perillas: cuánto aclara el bajío / oscurece el hondo esa base.
const SHALLOW_LIFT = 1.55; // el bajío ACLARA la base del bioma (agua somera, clara y viva)
const DEEP_DARK = 0.5; //     el hondo OSCURECE la base del bioma (agua profunda)
const SAT_BOOST = 1.2; //     realce de SATURACIÓN modesto (los WATER_BASES distintos hacen la variación; esto solo aviva)
const DEPTH_MAX = 3.5; // m — a esta profundidad el COLOR llega a «hondo»
// ⭐ Rampa de OPACIDAD DESACOPLADA del color (S6): la opacidad llega a «hondo» MUCHO antes que el color. Así el
// cuerpo sumergido se VELA cerca de la superficie (el avatar pálido flota a ~1.25 m → antes se veía a través, como
// NO sumergido, mientras las rocas oscuras/hondas sí velaban). La orilla (waterMeters→0) sigue clara; color intacto.
const OPACITY_DEPTH_MAX = 1.5; // m — ↓ vela más agresivo lo poco profundo (avatar) · ↑ más transparente
const TINT_MIN = 0.15; // opacidad del tinte de agua en la orilla (casi transparente → se ve el fondo)
const TINT_MAX = 0.9; //  opacidad del tinte de agua en lo hondo (casi opaco al color de agua)
// Opacidad GLOBAL de la superficie: <1 → toda la lámina es más TRANSPARENTE (se ve más el fondo refractado a
// través). 0.9 = «10% menos opaca» (pedido de Carlos, S6). Escala el tinte de agua, no toca la orilla ni la espuma.
const SURFACE_OPACITY = 0.99;
// ⭐ VELADO POR ÁNGULO (inmersión, S6): la opacidad depende del CAMINO ÓPTICO, no solo de la profundidad vertical.
// En ángulo/rasante la vista cruza MÁS agua → vela más la escena sumergida (el cuerpo del jugador se ve DENTRO del
// agua, no a través). Vertical (desde arriba) sin cambio → el bajío sigue claro. Beer-Lambert simplificado: ∝ 1/cos.
const GRAZE_VEIL = 0.7; //  0 = sin velado por ángulo · 1 = velado pleno por camino óptico
const GRAZE_FLOOR = 0.2; // piso del cos (evita opacidad infinita exacta al rasante); ↓ = vela más agresivo al rasante


// ── Espuma de intersección CELULAR (banda de orilla por PROFUNDIDAD + burbujas WORLEY). El confinamiento lo hace
// la banda de orilla (`shoreProx`, va a 0 en agua honda → CERO espuma en el centro, invariante FOAM_NOISE/2 <
// FOAM_EDGE_LO); DENTRO de esa banda, el ruido WORLEY (F1 celular = disco por célula) da el look BURBUJEANTE del
// asset (antes simplex = línea ondulada). Todo se anima con `time` (D120).
const FOAM_DISTANCE = 0.05; // m — profundidad de agua hasta la que llega la banda (la ola la modula). Reusado por `shoreBand`.
const WAVE_FOAM_PUSH = 0.5; // cuánto EMPUJA la ola la banda (la cresta la extiende, el valle la retrae → late)
const FOAM_CELL_A = 1.2; //   celdas/m de la capa GRUESA (burbujas grandes) — subir = burbujas más chicas
const FOAM_CELL_B = 2.6; //   celdas/m de la capa FINA (burbujas pequeñas) — añade detalle
const FOAM_JITTER = 1; //   1 = puntos bien dispersos (células redondeadas irregulares; bajar = se ve la rejilla)
const FOAM_WARP = 0.35; //    domain-warp lento que rompe la regularidad del voronoi (si aparece patrón de rejilla → subir)
const FOAM_SCROLL = 0.04; //  deriva LENTA de las burbujas (subir = «hierve» feo, tipo estática de TV)
const FOAM_GAIN = 1.5; //     agranda los HUECOS entre células → burbujas SEPARADAS (subir = más chicas/dispersas)
const FOAM_NOISE = 0.5; //    cuánto MUERDEN las burbujas la banda (huecos hacia dentro). INVARIANTE: FOAM_NOISE/2 < FOAM_EDGE_LO
const FOAM_EDGE_LO = 0.7; // umbral bajo del borde (> FOAM_NOISE/2 = 0.3 → 0 espuma GARANTIZADO en agua honda)
const FOAM_EDGE_HI = 4.5; //  umbral alto (banda de AA del borde)
// COLOR de espuma: se TIÑE hacia el bajío del bioma (`shallow`, D117) — NO blanco puro. Blancura de DÍA vs NOCHE:
// de día casi blanca (lee bien); de noche mayormente color de agua (el blanco puro destacaba como anillo).
const FOAM_WHITE_DAY = 0.7; //   día: 70 % hacia blanco (teñida un 30 % de agua)
const FOAM_WHITE_NIGHT = 0.3; // noche: 30 % hacia blanco (mayormente color de agua)
// El GRADIENTE DE PROFUNDIDAD (bajío CLARO → hondo oscuro; el aro claro de la orilla que marcó Carlos) se PIERDE
// con la hora: pleno al MEDIODÍA, y de noche el lago queda UNIFORME (todo hondo/opaco) → sin la banda clara del
// bajío que de noche lo hacía parecer «otra cosa». Umbrales en ELEVACIÓN del sol (sunEl), NO en dayF (full casi
// todo el día → no serviría para el atardecer):
const DEPTH_DAY_LO = 0.12; // bajo esta elevación del sol el color es UNIFORME (atardecer entrado / noche → sin aro)
const DEPTH_DAY_HI = 0.5; //  sobre esta elevación el gradiente de profundidad es PLENO (mediodía)

// ── Recorte de orilla CONFORMADO al terreno (depth-buffer) ──
const EDGE_M = 0.02; // m — banda de desvanecimiento del borde: el agua se apaga donde el terreno llega a la
//                      superficie. Pequeño = orilla nítida. Mata el z-fighting de la línea de agua.
const RADIAL_FEATHER = 10; // m — suavizado del backstop radial (ver abajo)

// ── Refracción (OPT-IN, gráficos altos — D142) ──
const REFRACT_STR = 0.03; // desplazamiento en UV de pantalla por la normal de ola (0.02–0.05)

const FRESNEL_STR = 0.35; // «sheen» al rasante: cuánto se ACLARA el borde del agua hacia su color de bajío (no cielo)
// ⭐ REFLEXIÓN PLANAR ACOTADA (S6): la superficie refleja el ENTORNO real (terreno/rocas/árboles) — reflexión de
// verdad (nodo `reflector`, matemática de espejo correcta). ACOTADA para NO trabar: (1) media-res BAJA; (2) OCULTA
// SOL/halo/LUNA/estrellas del render de reflexión (D123, S7: mata el overdraw del sol que trababa; la luna se
// sintetiza aparte como moonglade). El CIELO (domo) SÍ se refleja ahora (D123 REABRE la cláusula «el agua no refleja
// el cielo» de D117: da qué reflejar día y noche). Ponderada por Fresnel: al rasante refleja el entorno, ~0 desde arriba.
// ── ⭐ SSR RAYMARCHEADO sobre superficie planar (D150/D151, C6) — reflejo en espacio de pantalla, estilo
//    three.js SSRNode (NO el SSPR real por compute de Ghost Recon Wildlands). Parámetros del raymarch. ──
const SSPR_STEPS = 24; //     pasos del march (con paso cuadrático: denso cerca, laxo lejos)
const SSPR_MAX_DIST = 48; //  alcance del rayo reflejado (m) ≈ el alcance del reflejo (50 m, D138)
const SSPR_BIAS = 0.08; //    sesgo anti-acné (m): no aceptar el golpe justo EN la superficie
const SSPR_EDGE = 0.08; //    fade del reflejo hacia el borde de pantalla (fracción de uv)
const SSPR_DISTORT = 0.5; //  desvío del rayo por la normal de ola (el rizado; análogo a REFLECT_DISTORT)
const SSPR_THICK = 1.5; //    ⭐ D151: grosor MÁX (m) tras la superficie para aceptar el golpe. Un cruce con
//                             hueco mayor = el rayo pasó DETRÁS de una silueta de primer plano (tronco/loma)
//                             → golpe falso «estela por grosor infinito». Si el hueco excede esto → miss→cielo.
const SSPR_REFINE = 5; //     ⭐ D151: bisecciones tras detectar el cruce → clava la intersección (nitidez del
//                             contacto lejano, donde el paso cuadrático es grande ~4 m). Estándar de SSR (KF2).
const REFLECT_STRENGTH = 0.9; //   cuánto pesa el reflejo al rasante (0 = sin reflejo · 1 = espejo pleno al rasante)
const REFLECT_VERTICAL_MIN = 0.35; // ⭐ piso del reflejo al mirar VERTICAL (S10, pedido de Carlos): 0 = física pura
//                                    (Fresnel se va a 0 desde arriba, lo de antes) · 1 = espejo pleno siempre. Afinable a ojos.
const REFLECT_DISTORT = 0.03; //   cuánto ondula el reflejo con la normal de ola (0.02–0.05)
const REFLECT_BIOME_TINT = 0.3; // cuánto TIÑE el reflejo hacia el color del agua del bioma (0 = espejo puro · 1 = teñido)
const REFLECT_RES = 0.75; //       resolución del render de reflexión (× drawingBuffer) — nítido (0.4 se veía pixelado)
// ⭐ ALCANCE PROPIO DEL REFLEJO PLANAR (D138, experimento de fps de Carlos: «podemos poner esto a solo 50 m a ver
// qué pasa»): el reflejo se funde 30→50 m — MUCHO más corto que el resto del detalle (165 m, lod.ts) — y más allá
// de WATER_REFLECT_MAX_DIST el reflector NO re-renderiza la escena (Water.tsx gatea con este mismo número: el
// fundido llega a 0 EXACTO en el gate → el RT congelado jamás se ve). Revertir = igualar ambos a DETAIL_FADE_*.
export const WATER_REFLECT_FADE_START = 30;
export const WATER_REFLECT_MAX_DIST = 50;
/** CÁMARA SUBMARINA (P3): oscurecimiento del TECHO visto desde dentro. Con nuestra cámara la lámina es 100 %
 *  REFLEXIÓN INTERNA TOTAL (ver `belowCol`): un ESPEJO oscuro del agua honda, NO una ventana al cielo. Perilla:
 *  cuánto «grita» la superficie desde abajo (↑ más clara/presente · ↓ más oscura). */
const TIR_DARK = 0.75;
const NIGHT_SHEEN = 0.7; //        fuerza del reflejo nocturno relativa al diurno (0 = agua muerta y plana de noche)

// Sombreado por FACETA (look low-poly): cada cara capta la luz según su inclinación. Es lo que HACE VISIBLE el
// oleaje en un material unlit (sin esto la superficie parece quieta aunque las olas la muevan). Rango sombra→luz.
const FACET_MIN = 0.72;
const FACET_MAX = 1.16;
// ⚠️ REGRESIÓN ARREGLADA: el término `facet` se añadió en «water v2» y en el MISMO commit se bajó WAVE_SCALE de
// 0.9 → 0.2 (estanque calmo). Con olas tan planas las facetas se inclinan ~2° → `dot(nFlat, keyLight)` casi no
// varía → el sombreado por faceta quedaba INVISIBLE: todos los triángulos del mismo tono, agua «lisa», sin la
// variación de color de los triángulos del look low-poly. FIX: para el SOMBREADO exageramos la inclinación de la
// normal (la GEOMETRÍA sigue calma → el oleaje no se toca). Solo afecta `facet`; refracción/fresnel/glint siguen
// usando la normal REAL. FACET_TILT es LA perilla de «cuánta variación de triángulos» (↑ = más marcada).
const FACET_TILT = 6;
// Nivel día/noche: el agua es UNLIT, así que se OSCURECE a mano de noche para no «brillar» sobre la escena
// oscura (pedido de Carlos). NIGHT_LEVEL = brillo mínimo nocturno (tenue pero visible por la luna).
const NIGHT_LEVEL = 0.22;
// ── Grado NOCTURNO del COLOR del agua. El ×dayLevel de arriba solo bajaba el BRILLO conservando hue+saturación →
//    un verde-lima (desierto) quedaba «ácido»/neón de noche en vez de leer como charca. De noche DESATURAMOS
//    (luma sesgada a bastones — el rojo pesa poco, efecto Purkinje) y ENFRIAMOS hacia un azul lunar. De día es
//    no-op exacto. Respeta D117: el color nace del bioma; el desplazamiento lo aporta la HORA (dato de atmósfera).
const NIGHT_DESAT = 0.35; // cuánto tira el color de agua hacia gris-luma de noche (bajo = conserva el color del agua)
const NIGHT_COOL = 0.6; //   cuánto tira el color de agua hacia el azul lunar de noche
// El agua debe RESPIRAR LA HORA como el terreno (antes: día/noche BINARIO + color de sol FIJO → se veía igual a
// toda hora). Se alimenta del sol REAL de la atmósfera (dir/color/intensidad + elevación de la luna). Perillas:
// ⚠️ REGRESIÓN DE DISEÑO ARREGLADA: la iluminación del agua era por BALDES (día / noche / amanecer / atardecer) y
// NO por hora — `saturate(sunEl * 2.5)` saturaba a 1 con el sol a solo ~24°, así que de ~8am a ~3pm el agua tenía
// EXACTAMENTE el mismo tono (elevación 8am=0.47 vs 1pm=0.91 → ambas saturaban a 1: se tiraba la señal). FIX: el
// brillo lo manda la ELEVACIÓN del sol, que sube y baja de forma CONTINUA toda la hora (`sunDirFor` = sin del ángulo).
const SUN_HORIZON = 0.08; // elevación a la que el sol cuenta como «arriba»: es el GATE día/noche, NO el brillo
// Curva del brillo diurno sobre la elevación. 1 = LAMBERT FÍSICO (irradiancia ∝ sin(elevación)) = lo «realista»
// que pidió Carlos: las 8am claramente más tenues que la 1pm. <1 levanta las mañanas (más artístico, menos contraste).
const DAY_CURVE = 1.0;
const SUN_TINT_STR = 0.35; // cuánto tiñe el COLOR del sol al agua (cálido al atardecer, neutro al mediodía)
// Brillo nocturno con la luna en el HORIZONTE, relativo a la luna en CENIT → la noche también varía con la hora:
// las 12 con la luna en el centro (elev. 0.94) es más clara que las 8pm con la luna saliendo (elev. 0.24).
const NIGHT_MOON_MIN = 0.35;

// ── Destello por FACETA del SOL y de la LUNA (el «brillo natural» del lago: unas caras captan la luz y otras no,
//    look low-poly). Es un DESTELLO, no un espejo: solo al RASANTE (`graze`) y solo donde la faceta apunta al
//    half-vector. El SOL manda de día; la LUNA de noche (antes el glint iba gateado por `sunOn` → la luna NUNCA se
//    reflejaba; ahora tiene su propio término). ⚠️ El glow se SUMA DESPUÉS de ×dayLevel, así que NO se atenúa de
//    noche: por eso la luna lleva una intensidad propia MÁS BAJA (si no, destellaría más que de día).
const GLINT_E0 = 0.95; //      umbral del destello (alto = destellos más escasos y puntuales)
const GLINT_BAND = 0.04; //    ancho del borde del destello
const GLINT_INT = 0.55; //     intensidad del destello del SOL (día)
// ── SENDERO LUNAR / moonglade (S7, investigación D114: RDR2/Sea of Thieves/Cox-Munk). NO es un disco reflejado:
//    es el especular de la LUNA (half-vector) ELONGADO hacia su azimut por la varianza de facetas → una FRANJA,
//    no una chispa. Se SINTETIZA analíticamente (el reflector no refleja la luna de forma confiable: SunMoon sigue
//    la cámara principal). Físico: largo ∝ rugosidad de ola; ancho/largo ∝ sin(elevación de la luna).
const MOONGLADE_LEN = 0.55; //   tolerancia especular A LO LARGO del azimut de la luna (↑ = sendero más largo)
const MOONGLADE_WID = 0.1; //    tolerancia A TRAVÉS del azimut (↓ = sendero más angosto/definido)
const MOONGLADE_SHARP = 1.4; //  nitidez del borde del sendero (↑ = borde más duro)
const MOONGLADE_INT = 0.5; //    intensidad del sendero lunar (0 = sin sendero)
// Fuerza del REFLEJO de entorno de noche SIN luna (con luna sube hasta NIGHT_SHEEN). El Fresnel es GEOMÉTRICO
// (igual día y noche): lo que baja de noche es la RADIANCIA reflejada; se atenúa, NO se apaga (queda el cielo).
const NIGHT_SHEEN_NOMOON = 0.4; // reflejo nocturno sin luna (piso: el cielo reflejado siempre se ve un poco)
const REFL_MOON_TINT = 0.3; //    cuánto tiñe el reflejo hacia el color REAL de la luna de noche (D117: modula, no reemplaza)
const SPARKLE_INT = 0.1; //    motas de brillo extra (solo de día, con el sol)
const SPARKLE_CUTOFF = 1.05;

/**
 * @param rWater radio (m) de la lámina de agua — amortigua el oleaje hacia la orilla (las crestas se quedan en
 *   el centro hondo; nunca trepan la playa ni sobrepasan el labio). Pasar `lake.rWater`.
 * @param rClip radio (m) del BACKSTOP radial — más allá se recorta el agua para que NO flote en las esquinas
 *   del grid (zona de fundido al terreno natural, fuera de la cuenca contenida). NO define la orilla (eso lo
 *   hace el depth); solo acota el disco muy por fuera de la orilla real. Pasar `lake.rRim`.
 */
/** Flags de FEATURES del material (nacieron como bisector D139; hoy los gobierna el MENÚ de gráficos, D142):
 *  una feature apagada NO se conecta al grafo de nodos → NO se compila (cero lecturas de framebuffer/depth y
 *  cero ALU — lo que un uniform en 0 no logra). Cambiar un ajuste re-hornea el material (Water.tsx). */
export type WaterMaterialOpts = {
  waves?: boolean;
  depthRead?: boolean;
  /** Espuma celular. ⭐ D141: APAGADA POR DEFECTO en producción (opción del menú de gráficos, D142): 2 worley
   *  + 2 warp por píxel era uno de los grandes pesos del acantilado de ocupación (D140). */
  foam?: boolean;
  /** Refracción (ver el fondo a través del agua: copia+lectura del framebuffer). ⭐ OPT-IN (default FALSE):
   *  D141 la quitó del default por el acantilado de GPU; D142 la trae de vuelta como OPCIÓN de gráficos
   *  altos en el menú (pedido de Carlos). */
  refraction?: boolean;
  /** Destellos (glint del sol + sparkle + sendero lunar): 4-5 ruidos por píxel. El material LEJANO (D140) los
   *  compila fuera (a >165 m el D137 ya los funde a 0 — quitarlos no cambia un píxel). */
  glints?: boolean;
  /** ⭐ SSPR (D150, C6 — BETA tras el toggle del menú): el reflejo se calcula en ESPACIO DE PANTALLA
   *  (raymarch contra el framebuffer) en vez del reflector planar → CERO re-render de escena. Con esto
   *  activo NO se crea reflector aunque `reflectRes > 0`. */
  sspr?: boolean;
  /** ⭐ D144 (solo RÍOS): FIN DEL AGUA POR PÍXEL — funde la opacidad a 0 en [alcance−40, alcance] con la
   *  distancia REAL del fragmento (uniforms vivos del slider). El río termina en un arco de distancia exacta,
   *  no en el borde duro de un tile. OPT-IN (los lagos son finitos y no lo necesitan). */
  viewFade?: boolean;
};

/** `reflectRes` (D128, P-A6): escala del render target del reflejo (× drawingBuffer). Default = lagos (0.75,
 *  nítido de cerca). Los RÍOS pasan una MÁS BAJA: su cinta cruza TODO el mapa (jamás se culléa → su reflector
 *  re-renderiza la escena CADA frame) y se mira a distancia/rasante con olas → la nitidez no se aprecia. */
export function createWaterMaterial(
  rWater: number,
  rClip: number,
  reflectRes: number = REFLECT_RES,
  opts?: WaterMaterialOpts,
): {
  material: MeshBasicNodeMaterial;
  tick: (
    sunDir?: THREE.Vector3,
    sunInt?: number,
    sunCol?: THREE.Color,
    moonDir?: THREE.Vector3,
    moonCol?: THREE.Color,
    moonInt?: number,
  ) => void;
  setSeason: (tintLinear: THREE.Color, strength: number) => void;
  /** Water.tsx ancla su `.target` al nivel del lago y lo dispose. `null` = reflejo APAGADO (reflectRes ≤ 0, D131). */
  reflector: ReturnType<typeof reflector> | null;
  /** ⭐ D137: gate del RE-RENDER del reflejo. `false` = el reflector NO re-renderiza la escena (su updateBefore
   *  retorna temprano; el RT queda congelado/negro). Water.tsx lo apaga cuando el cuerpo de agua entero está más
   *  allá de DETAIL_FADE_END: ahí el término de reflejo del shader ya pesa 0 (lodFrag) → el RT viejo jamás se ve.
   *  Es EL costo dominante del agua (D134: re-render de escena por frame y por reflector). */
  setReflectorActive: (on: boolean) => void;
} {
  // BISECTOR DEL AGUA (D139): features apagadas no se conectan al grafo → no se compilan. Default todo ON.
  const fWaves = opts?.waves !== false;
  const fDepth = opts?.depthRead !== false;
  const fFoam = opts?.foam !== false;
  const fGlints = opts?.glints !== false;
  const fRefr = opts?.refraction === true; // ⚠️ OPT-IN (los demás son opt-out): gráficos altos, D142
  const fViewFade = opts?.viewFade === true; // ⚠️ OPT-IN: solo los materiales del RÍO (D144)
  const fSspr = opts?.sspr === true; // ⚠️ OPT-IN (D150, BETA): reflejo en espacio de pantalla, sin reflector
  // Reloj de animación = el nodo `time` del renderer (auto-actualizado cada frame por el propio renderer, NO por
  // mi useFrame) → las olas/espuma/glint se mueven SIEMPRE, inmune a cualquier problema del update de uniforms.
  const rWaterU = uniform(rWater);
  const rClipU = uniform(rClip);
  // Color base INICIALIZADO con el color real del bioma+estación del lago (no un placeholder): así el color es
  // correcto desde el frame 1 aunque el update por-frame fallara. `setWaterColor` lo refina con la estación.
  // ⭐ COLOR DE AGUA POR VÉRTICE (S6): la BASE sale de un ATRIBUTO por-vértice (`aWaterBase`, LINEAR), que
  // `Water.tsx` hornea con `waterBaseLinearAt` en la posición de MUNDO de cada vértice → el color MEZCLA por bioma
  // y DEGRADA a lo largo de la lámina (natural, sin cortes; clave para ríos que cruzan biomas, P4). La ESTACIÓN
  // la aplica el shader por-fragmento: `mix(base, tinte, fuerza)` = el mismo `composeSeasonTint`, pero interpolado.
  const aWaterBase = attribute('aWaterBase', 'vec3') as unknown as Vec3Node;
  const seasonTintU = uniform(new THREE.Color('#ffffff')); // tinte de estación 'water' (LINEAR), set por frame
  const seasonStrU = uniform(0); //                          fuerza SEASON_STRENGTH.water (0 = sin estación)
  const waterColNode = mix(
    aWaterBase,
    seasonTintU as unknown as Vec3Node,
    seasonStrU as unknown as FloatNode,
  ) as unknown as Vec3Node;
  const sunDirU = uniform(new THREE.Vector3(0, 1, 0));
  const sunColU = uniform(new THREE.Color('#fff3d8')); // COLOR REAL del sol (set por frame desde `atmo`) → tinte de hora
  const sunIntU = uniform(1);
  // LUNA real de la atmósfera (set por frame): su ELEVACIÓN varía el brillo nocturno con la hora, y su dirección +
  // color dan el REFLEJO de la luna en el lago (el mismo destello por faceta que el sol, pero de noche).
  const moonDirU = uniform(new THREE.Vector3(0, 1, 0));
  const moonColU = uniform(new THREE.Color('#cfd8ff'));
  const moonIntU = uniform(0);
  // ⭐ SSPR (D150 v3): colores del CIELO del bus `atmo` (los MISMOS del domo) — el fallback analítico
  // del rayo fuera de pantalla. Solo los alimenta el tick en modo SSPR; en clásico quedan sin uso.
  const skyTopU = uniform(new THREE.Color('#14120f'));
  const skyHorU = uniform(new THREE.Color('#1b1814'));

  // ⭐ REFLEXIÓN PLANAR (S6): nodo `reflector` — renderiza la escena desde una cámara ESPEJO al plano del agua a un
  // render target y lo muestrea. Se auto-actualiza en el ciclo de nodos → coexiste con el post de AtmosphereFX sin
  // tocarlo. `bounces:false` = 1 render/frame. Su `.target` (el plano espejo) lo ancla `Water.tsx` al nivel del lago.
  // `reflectRes <= 0` (D131, experimento de Carlos «quitemos todo el reflejo a ver cuántos fps suben»): SIN
  // reflector — ni nodo ni re-render de escena; el término de reflejo cae al color de bajío del bioma (mate).
  const refl = reflectRes > 0 && !fSspr ? reflector({ resolutionScale: reflectRes, bounces: false, generateMipmaps: false, samples: 0 }) : null;
  // ⭐⭐ FIX DEL FREEZE (raíz CONFIRMADA con el código de three@0.184.0): el reflector solo excluye SU PROPIO mesh
  // (`ReflectorNode.js:544/578`), NO los otros lagos. Así, el reflejo del lago A dibujaba la SUPERFICIE del lago B
  // adentro; y esa superficie muestrea el framebuffer en vivo (`viewportSharedTexture`/`viewportDepthTexture`) para
  // su refracción → leer el framebuffer MIENTRAS el RT del reflejo está activo = FEEDBACK HAZARD en WebGPU = se
  // traba. Solo con 2 lagos a la vista (con 1, su propio mesh ya estaba excluido → nunca había agua en su reflejo).
  // Solución (lo que pidió Carlos): OCULTAR TODA superficie de agua durante el render del reflejo. Monkey-patch del
  // `updateBefore`: barato (2 meshes), reasignado ANTES del build → el sistema de updates llama esta versión.
  // (Los god rays / niebla submarina son nodos del POST, no de la escena → nunca entran al reflejo: nada que hacer.)
  // ⭐ S7 (D123): el MISMO monkey-patch oculta además SOL/halo/LUNA/estrellas (marcados `hideFromReflection` en
  // SunMoon/Starfield) → el reflejo lleva CIELO + terreno, sin los astros (mata el overdraw del sol; la luna se
  // sintetiza como moonglade). El domo NO se marca → el cielo sí se refleja.
  // ⭐ D137: gate de ACTIVIDAD del reflector (set por Water.tsx según la distancia del cuerpo de agua a la
  // cámara). Inactivo → updateBefore retorna temprano (misma convención `false` del guard `bounces` del propio
  // ReflectorNode) → CERO re-render de escena para ese reflejo. El shader ya fundió el reflejo a 0 a esa distancia.
  let reflectorActive = true;
  if (refl !== null) {
    const base = refl.reflector as unknown as {
      updateBefore: (frame: { scene: THREE.Scene }) => unknown;
    };
    const orig = base.updateBefore.bind(base);
    const hidden: THREE.Object3D[] = [];
    base.updateBefore = (frame) => {
      if (!reflectorActive) return false; // D137: cuerpo lejano → sin re-render (el RT congelado pesa 0 en shader)
      hidden.length = 0;
      frame.scene.traverse((o) => {
        if ((o.userData.isWaterSurface === true || o.userData.hideFromReflection === true) && o.visible) {
          o.visible = false;
          hidden.push(o);
        }
      });
      const r = orig(frame);
      for (const o of hidden) o.visible = true;
      return r;
    };
  }

  // UNLIT: el color final ES el colorNode. transparent → cae en el pase tras los opacos, así
  // `viewportSharedTexture`/`viewportDepthTexture` ya tienen el terreno+rocas pintados. depthWrite=false: el
  // agua no se ocluye a sí misma; depthTest (default true) SÍ → el terreno alto oculta el agua = orilla real.
  const mat = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    // ⭐ DoubleSide (D151 — alineado con la realidad; antes el comentario decía FrontSide pero el código
    // ya era DoubleSide, contradicción que detectó la auditoría). El nado P3 (✅ confirmado por Carlos)
    // requiere que la lámina se vea DESDE ABAJO al cruzar un río nadando → DoubleSide. Con DoubleSide la
    // cara trasera SÍ se dibuja y `frontFacing.select(aboveCol, belowCol)` (más abajo) evalúa `belowCol`
    // cuando se mira la superficie desde abajo. AtmosphereFX sigue siendo la autoridad GLOBAL del velo
    // submarino (analítico, por-píxel); `belowCol` es solo el color de la lámina vista desde el agua, no
    // el techo. ⚠️ Si al nadar se ve un doble-teñido en la superficie, revisar este solape belowCol↔post.
    side: THREE.DoubleSide,
  });

  // ── OLAS GERSTNER (suma de 4). La fase usa la posición LOCAL SIN desplazar. ──
  const px = positionLocal.x;
  const pz = positionLocal.z;
  // Amortiguación hacia la orilla: 1 en el centro hondo → WAVE_SHORE cerca de rWater → las crestas se quedan en
  // el centro y NUNCA sobrepasan el hueco del terreno; la orilla mantiene un latido gentil (la espuma se mueve).
  const rVert = length(vec2(px, pz)) as unknown as FloatNode;
  const waveDamp = mix(float(WAVE_SHORE), float(1), smoothstep(rWaterU, rWaterU.mul(0.55), rVert)) as unknown as FloatNode;
  let dispX = float(0) as unknown as FloatNode;
  let dispZ = float(0) as unknown as FloatNode;
  let waveY = float(0) as unknown as FloatNode;
  // BISECTOR (D139): sin olas no se emite `positionNode` (vertex plano, cero Gerstner) y `waveY` queda 0.
  if (fWaves) {
    for (const wv of WAVES) {
      const w = (2 * Math.PI) / wv.lambda;
      const a = wv.amp * WAVE_SCALE;
      const q = STEEP / (w * a * WAVES.length);
      const phase = px
        .mul(wv.dx * w)
        .add(pz.mul(wv.dz * w))
        .add(time.mul(wv.speed * w));
      dispX = dispX.add(cos(phase).mul(q * a * wv.dx));
      dispZ = dispZ.add(cos(phase).mul(q * a * wv.dz));
      waveY = waveY.add(sin(phase).mul(a));
    }
    // ── ⭐ LOD POR DISTANCIA (D137): el agua comparte la línea de detalle de los ÁRBOLES (lod.ts, 120→165 m).
    // En el VERTEX, `positionWorld` se evalúa DENTRO del subBuild 'POSITION' (NodeMaterial asigna positionNode
    // sobre positionLocal DESPUÉS; Position.js le da instancia propia vía `.once(['POSITION'])`) → es la posición
    // SIN desplazar: sin ciclo con positionNode y estable frente a la propia ola. Más allá de DETAIL_FADE_END las
    // olas son CERO → el agua lejana queda QUIETA y PLANA (y con ella el facet titilante y la refracción ondulada:
    // la normal por derivadas sale vertical). El fundido 120→165 hace la transición invisible, como los árboles.
    const lodVert = oneMinus(
      smoothstep(lodStart, lodEnd, length(positionWorld.xz.sub(cameraPosition.xz))),
    ) as unknown as FloatNode;
    // Aplica la amortiguación de orilla + el LOD de distancia a TODO el desplazamiento (geometría + `waveY` que
    // empuja la espuma).
    const damp = waveDamp.mul(lodVert) as unknown as FloatNode;
    dispX = dispX.mul(damp);
    dispZ = dispZ.mul(damp);
    waveY = waveY.mul(damp);
    mat.positionNode = positionLocal.add(vec3(dispX, waveY, dispZ));
  }

  // ── Normal PLANA por faceta (de la superficie OLADA, por derivadas) + vista + gate de sol ──
  const pw = positionWorld;
  const nRaw = normalize(cross(dFdy(pw), dFdx(pw)));
  const nFlat = nRaw.mul(sign(nRaw.y)); // fuerza .y>0 (el signo del cross depende del winding en pantalla)
  // Normal de SOMBREADO exagerada (ver FACET_TILT): con el estanque calmo (WAVE_SCALE 0.2) la normal REAL es casi
  // vertical en TODAS las caras → fresnel y sombreado uniformes = agua «lisa», sin variación entre triángulos (lo
  // que el agua original SÍ tenía con WAVE_SCALE 0.9). Exagerar la inclinación SOLO para el shading devuelve esa
  // variación SIN tocar la geometría (el oleaje sigue calmo). `nFlat` sale de derivadas → es CONSTANTE dentro de
  // cada triángulo, así que el resultado es PLANO por cara = facetas low-poly nítidas, no un degradado suave.
  // La usan `facet` y el FRESNEL (la variación de color fuerte). La REFRACCIÓN se queda con la normal REAL: ×8
  // sacaría el desplazamiento del rango seguro (0.02–0.05) y devolvería el «psicodélico bajo el agua» de S5.
  const nShade = normalize(vec3(nFlat.x.mul(FACET_TILT), nFlat.y, nFlat.z.mul(FACET_TILT)));
  const viewDir = normalize(cameraPosition.sub(pw));
  // ⭐ LOD POR DISTANCIA en FRAGMENT (D137, misma banda 120→165 m que las olas y los árboles): funde a CERO los
  // términos «vivos» — espuma, glint del sol y sendero lunar. El agua lejana queda como una lámina de color de
  // bioma+profundidad, quieta y mate (la niebla la remata). El REFLEJO planar tiene su banda PROPIA, más corta
  // (30→50 m, D138) → reflLod.
  const fragDist = length(pw.xz.sub(cameraPosition.xz)) as unknown as FloatNode;
  const lodFrag = oneMinus(smoothstep(lodStart, lodEnd, fragDist)) as unknown as FloatNode;
  const reflLod = oneMinus(
    smoothstep(float(WATER_REFLECT_FADE_START), float(WATER_REFLECT_MAX_DIST), fragDist),
  ) as unknown as FloatNode;
  const sunEl = max(float(0), sunDirU.y) as unknown as FloatNode; // elevación del sol (0 de noche)
  const sunOn = sunEl.mul(sunIntU); // 0 de noche
  // Dos señales DISTINTAS (antes eran una sola saturada, y ahí estaba el bug de «todo el día un tono»):
  // 1) SOL ARRIBA: 1 en CUALQUIER hora de día, 0 de noche. Es el GATE día/noche (grado nocturno, cielo reflejado,
  //    blancura de espuma) — NO debe mandar el brillo.
  const sunUp = smoothstep(float(0), float(SUN_HORIZON), sunEl) as unknown as FloatNode;
  // 2) BRILLO diurno CONTINUO POR HORA: nace de la ELEVACIÓN del sol (sube del amanecer al mediodía y baja al
  //    atardecer, sin saturar) → 8am ≠ 1pm, que es lo que faltaba. Lambert con DAY_CURVE = 1.
  const dayLight = pow(sunEl, float(DAY_CURVE)) as unknown as FloatNode;
  const moonEl = max(float(0), moonDirU.y) as unknown as FloatNode; // elevación de la luna (0 bajo el horizonte)
  // PRESENCIA de luna ∈ [0,1] = elevación × intensidad (0 sin luna / bajo el horizonte → 1 luna llena y alta).
  // ⭐ S7: alimenta TODO lo nocturno moon-driven — fuerza del reflejo, tinte frío del cuerpo/reflejo y el sendero
  // lunar → noche sin luna = gris apagada; luna llena alta = azul-plateada con espejo tenue de cielo (pedido de Carlos).
  const moonPresence = saturate(moonEl.mul(3)).mul(saturate(moonIntU as unknown as FloatNode)) as unknown as FloatNode;

  // ── Sombreado por FACETA (look low-poly) → HACE VISIBLE el oleaje en un material unlit: cada cara capta la
  //    luz según su inclinación. La luz principal = sol sesgado hacia arriba (funciona también de noche, tenue). ──
  const keyLight = normalize(sunDirU.add(vec3(0.15, 1.0, 0.1)));
  const facet = mix(float(FACET_MIN), float(FACET_MAX), saturate(dot(nShade, keyLight)));
  // ── Nivel DÍA/NOCHE CONTINUO (respira la hora): de día full → de noche un piso que VARÍA con la luna (cenit
  //    brillante → horizonte tenue). Antes era binario (saltaba a full-brillo y no cambiaba en todo el día). ──
  const nightFloor = float(NIGHT_LEVEL).mul(mix(float(NIGHT_MOON_MIN), float(1), saturate(moonEl)));
  const dayLevel = mix(nightFloor, float(1), dayLight);

  // ── PROFUNDIDAD DEL AGUA EN METROS (ruta viewZ VERIFICADA — evita la normalización [0,1] del «todo blanco»).
  //    viewZ es NEGATIVO hacia adelante; la escena (fondo) está más lejos = más negativa → fragViewZ − sceneViewZ
  //    ≥ 0 = grosor de la columna de agua en metros. El depth de escena INCLUYE las rocas (opacas, pintadas
  //    antes), así que waterMeters→0 pegado a CADA roca. ──
  // max(0, …): la columna de agua nunca es negativa; clamparla evita NaN en la orilla/z-fight que se propagaría
  // por saturate/mix y pintaría basura (parte del bug «bajo el agua me veo psicodélico»).
  // BISECTOR (D139): sin depthRead NO se toca `viewportDepthTexture` — profundidad CONSTANTE (2,5 m ≈ hondo).
  const waterMeters = (
    fDepth
      ? max(
          float(0),
          (perspectiveDepthToViewZ(depth, cameraNear, cameraFar) as unknown as FloatNode).sub(
            perspectiveDepthToViewZ(viewportDepthTexture(), cameraNear, cameraFar) as unknown as FloatNode,
          ),
        )
      : float(2.5)
  ) as unknown as FloatNode;

  // ── RECORTE DE ORILLA CONFORMADO AL TERRENO (la corrección del «gran problema»). El depth-test ya oculta el
  //    agua tras el terreno alto; aquí SOLO desvanecemos el borde donde el terreno alcanza la superficie
  //    (waterMeters→0) → la orilla sigue EXACTAMENTE la silueta del terreno renderizado (mismos polígonos), sin
  //    cortes rectos por desajuste malla-agua vs malla-terreno. + backstop radial LOOSE anti-agua-flotante en
  //    las esquinas del grid (no define la orilla). ──
  const r = length(vec2(positionLocal.x, positionLocal.z)) as unknown as FloatNode;
  // BISECTOR (D139): sin depthRead no hay recorte de orilla (los lagos pintan su rejilla CUADRADA — es un modo
  // de medición, no un look).
  const terrainEdge = (
    fDepth ? smoothstep(float(0), float(EDGE_M), waterMeters) : float(1)
  ) as unknown as FloatNode; // 0 en/tras la línea de agua → 1 adentro
  const radialOk = smoothstep(rClipU, rClipU.sub(RADIAL_FEATHER), r); // 1 dentro del disco seguro → 0 en la esquina
  const clip = terrainEdge.mul(radialOk);

  // ── F1 GATE: visualiza la profundidad en gris (D114). ──
  if (DEBUG_DEPTH) {
    mat.colorNode = vec3(saturate(waterMeters.div(5)));
    mat.opacityNode = clip;
    return {
      material: mat,
      tick: (sunDir, sunInt) => {
        if (sunDir) sunDirU.value.copy(sunDir);
        if (sunInt !== undefined) sunIntU.value = sunInt;
      },
      setSeason: (tintLinear, strength) => {
        seasonTintU.value.copy(tintLinear);
        seasonStrU.value = strength;
      },
      reflector: refl,
      setReflectorActive: (on) => {
        reflectorActive = on;
      },
    };
  }

  // ── REFRACCIÓN: ver el fondo a través del agua. UV de pantalla desplazada por la normal de ola. Rechaza lo
  //    que esté DELANTE del agua (un objeto entre cámara y agua no debe «sangrar» hacia adentro). ──
  // Refracción ESCALADA por profundidad: casi nula en bajíos (no “arrastra” objetos apenas sumergidos como el
  // avatar → sin smear psicodélico) y plena en lo hondo → distorsión creíble donde hay columna de agua.
  // ⭐ REFRACCIÓN OPT-IN (D141→D142): por DEFECTO no existe (D141: la copia+lectura del framebuffer era el
  // peso nº 1 del acantilado de ocupación — recuperaba ~30 fps) y el «fondo» del cuerpo es el COLOR de agua
  // del bioma. Con `opts.refraction` (opción «gráficos altos» del menú, pedido de Carlos D142) se construye
  // la ruta completa: `viewportSharedTexture(uv)` con UV desplazada por la ola (se VE el fondo), y el reject
  // por depth (solo el SIGNO) evita que un objeto DELANTE del agua «sangre» hacia adentro (requiere depthRead).
  const refractUV = screenUV.add(nFlat.xz.mul(REFRACT_STR).mul(saturate(waterMeters.mul(0.6))));
  const sceneBehind = (
    fRefr
      ? viewportSharedTexture(
          fDepth
            ? (linearDepth(viewportDepthTexture(refractUV)).sub(linearDepth()) as unknown as FloatNode)
                .lessThan(0)
                .select(screenUV, refractUV)
            : refractUV,
        )
      : waterColNode
  ) as unknown as Vec3Node;

  // ── COLOR por profundidad: cian somero → teal hondo, TEÑIDO por la base BIOMA+ESTACIÓN (D117). ──
  const depthT = saturate(waterMeters.div(DEPTH_MAX)) as unknown as FloatNode;
  // El gradiente de profundidad se PIERDE con la HORA (Carlos: de noche el aro claro del bajío hacía que el lago
  // pareciera «otra cosa»). `depthTd` = depthT al MEDIODÍA → 1 (todo hondo = UNIFORME) de noche. Alimenta el COLOR
  // y la TRANSPARENCIA, así que de noche el lago es un teal hondo parejo, sin banda de bajío. De día: idéntico.
  const depthDay = smoothstep(float(DEPTH_DAY_LO), float(DEPTH_DAY_HI), sunEl) as unknown as FloatNode;
  const depthTd = mix(float(1), depthT, depthDay) as unknown as FloatNode;
  // Rampa de OPACIDAD (separada de la del color): sube más rápido con la profundidad (OPACITY_DEPTH_MAX < DEPTH_MAX)
  // → el cuerpo sumergido se vela ANTES (avatar cerca de la superficie se ve DENTRO del agua); la orilla sigue clara.
  const opacityDepthT = saturate(waterMeters.div(OPACITY_DEPTH_MAX)) as unknown as FloatNode;
  const opacityDepthTd = mix(float(1), opacityDepthT, depthDay) as unknown as FloatNode;
  // La BASE = bioma + estación/clima (waterColNode, set por frame). El bajío la aclara, el hondo la oscurece
  // → gradiente de profundidad propio de CADA bioma (D117), sin cianes fijos. + realce de SATURACIÓN (aleja de
  // su propio gris) para que el color sea VÍVIDO y distintivo (Carlos: «sin color específico»).
  const lumaW = vec3(0.299, 0.587, 0.114);
  const shallowRaw = waterColNode.mul(SHALLOW_LIFT);
  const deepRaw = waterColNode.mul(DEEP_DARK);
  const shallow = mix(vec3(dot(shallowRaw, lumaW)), shallowRaw, float(SAT_BOOST));
  const deep = mix(vec3(dot(deepRaw, lumaW)), deepRaw, float(SAT_BOOST));
  const waterCol = mix(shallow, deep, depthTd);
  // GRADO NOCTURNO (issue: verde «ácido» de noche): desatura hacia su luma (bastones/Purkinje: rojo bajo) y enfría
  // hacia un azul lunar. De día (dayF=1 → nightAmt=0) es no-op. El brillo lo baja aparte ×dayLevel (no se duplica).
  const nightAmt = oneMinus(sunUp) as unknown as FloatNode; // gate, NO el brillo: a las 8am es día pleno (0), no «medio noche»
  const SCOTOPIC = vec3(0.1, 0.55, 0.35); // pesos de luma nocturnos (el rojo casi no cuenta)
  const waterLum = dot(waterCol, SCOTOPIC);
  // DESATURACIÓN (Purkinje) por HORA: incluso una noche sin luna se lee grisácea/fría al ojo (visión escotópica).
  const waterDesat = mix(waterCol, vec3(waterLum), nightAmt.mul(NIGHT_DESAT));
  // ⭐ S7 ENFRIADO hacia el COLOR REAL de la luna (moonColU, D117 — antes un hex FIJO `vec3(0.55,0.7,1.0)`),
  // MODULADO por la PRESENCIA de luna: noche sin luna → casi sin enfriar (solo el desat gris); luna llena → azul-plata.
  const coolAmt = nightAmt.mul(NIGHT_COOL).mul(moonPresence) as unknown as FloatNode;
  const waterColDN = waterDesat.mul(mix(vec3(1, 1, 1), moonColU as unknown as Vec3Node, coolAmt));

  // Cuerpo TRANSLÚCIDO por MUESTREO (no por alpha): mezcla la escena refractada con el color de agua según la
  // profundidad (orilla casi transparente → hondo casi opaco). El fondo oscuro de noche oscurece el agua solo.
  // ⭐ + VELADO POR ÁNGULO: en ángulo/rasante la vista cruza más agua (∝ 1/cos) → más opaca → el cuerpo sumergido
  // se ve DENTRO del agua, no a través. Vertical (viewCos→1) → pathMul=1, sin cambio: el bajío desde arriba sigue claro.
  const viewCos = saturate(dot(nFlat, viewDir)); // 1 = vista vertical (desde arriba) · →0 = rasante
  const pathMul = mix(float(1), float(1).div(viewCos.max(float(GRAZE_FLOOR))), float(GRAZE_VEIL));
  const tintAmt = saturate(mix(float(TINT_MIN), float(TINT_MAX), opacityDepthTd).mul(SURFACE_OPACITY).mul(pathMul));
  const body = mix(sceneBehind, waterColDN, tintAmt);

  // ── ⭐ REFLEXIÓN PLANAR ACOTADA DEL ENTORNO (S6 · S7): la superficie refleja el TERRENO real (rocas, árboles,
  //    colinas) + el CIELO (domo) — `refl.rgb` = escena desde la cámara ESPEJO. ⭐ S7 (D123, reabre D117): AHORA
  //    incluye el CIELO pero SIGUE excluyendo sol/halo/LUNA/estrellas (marcados `hideFromReflection`, ocultados en
  //    el monkey-patch de arriba) → el cielo da qué reflejar día y noche, sin el overdraw del sol que trababa y sin
  //    un disco de luna mal ubicado (la luna se sintetiza aparte, ver moonglade). El UV se distorsiona con la normal
  //    de ola (rizado). Ponderada por Fresnel: al RASANTE domina el reflejo; casi VERTICAL Fresnel→0 y domina `body`.
  // Sin reflector (D131): el «reflejo» degrada al color de BAJÍO del bioma (mate, sin re-render) → el fresnel
  // rasante aclara hacia el color propio del agua en vez de espejar la escena.
  if (refl !== null) {
    refl.uvNode = refl.uvNode!.add(nFlat.xz.mul(REFLECT_DISTORT).mul(saturate(waterMeters.mul(0.6))));
  }
  // ── ⭐⭐ SSR RAYMARCHEADO sobre superficie planar (D150/D151, C6 aprobado por Carlos) — reflejo en
  //    ESPACIO DE PANTALLA estilo three.js SSRNode (NO el SSPR real por compute+scatter de Ghost Recon
  //    Wildlands; ese evita la marcha por píxel). En vez de re-renderizar la escena desde una cámara
  //    espejo (el costo dominante del agua, D134), se RAYMARCHEA el rayo reflejado contra el DEPTH del
  //    framebuffer de opacos (`viewportDepthTexture`, la MISMA ruta viewZ verificada de la profundidad del
  //    agua) y se muestrea el COLOR ya pintado (`viewportSharedTexture`, el de la refracción). CERO
  //    re-render de escena. Límite inherente: lo que la pantalla NO VE (detrás de cámara, ocluido, fuera
  //    de encuadre) no se refleja → esos rayos caen al CIELO (analítico o del framebuffer). Los astros y
  //    el agua misma no están en el buffer de opacos → fuera del reflejo, igual que el planar (D123).
  let ssprCol: Vec3Node | null = null;
  if (fSspr) {
    const vDir = normalize(positionWorld.sub(cameraPosition)) as unknown as Vec3Node;
    // Rayo ESPEJO sobre el plano horizontal + rizado por la normal de ola (análogo del REFLECT_DISTORT
    // del reflector clásico, modulado por profundidad igual que allá).
    const ripple = nFlat.xz.mul(SSPR_DISTORT).mul(saturate(waterMeters.mul(0.6))) as unknown as Vec2Node;
    const rdir = normalize(vec3(vDir.x.add(ripple.x), vDir.y.negate(), vDir.z.add(ripple.y)));
    // ⭐ D151 DITHER por-píxel: desplaza fraccionalmente las muestras del rayo entre píxeles vecinos →
    // rompe el banding de los 24 pasos discretos (los pasos rinden como más). Ruido barato de screenUV.
    const dither = mx_noise_float(screenUV.mul(311.7)).mul(0.5).add(0.5) as unknown as FloatNode;
    // ⚠️ ESTRUCTURA OBLIGADA POR WGSL: `textureSample` exige flujo de control UNIFORME → NO dentro de un
    // If data-dependent. Por eso: depth muestreado INCONDICIONALMENTE cada paso; el If solo asigna vars
    // (aritmética); el COLOR se muestrea DESPUÉS (uniforme). Golpe por DETECCIÓN DE CRUCE (delante→detrás),
    // insaltable con cámara picada (v4). D151: + binary-search del bracket [tLo,tHi] + cap de grosor.
    const hitUv = vec2(0.5, 0.5).toVar();
    const hasHit = float(0).toVar();
    const hitEdge = float(0).toVar();
    const tLo = float(0).toVar(); // último t DELANTE de la superficie (bracket de bisección)
    const tHi = float(SSPR_MAX_DIST).toVar(); // primer t DETRÁS
    const prevBehind = float(0).toVar();
    const prevT = float(0).toVar();
    const edgeFade = (uv: Vec2Node) =>
      saturate(min(min(uv.x, oneMinus(uv.x)), min(uv.y, oneMinus(uv.y))).div(SSPR_EDGE));
    // Muestreo del rayo a distancia `t`: devuelve uv de pantalla, viewZ de la escena y del rayo, y validez.
    const march = (t: FloatNode) => {
      const P = positionWorld.add(rdir.mul(t));
      const vp = cameraViewMatrix.mul(vec4(P, 1));
      const clip = cameraProjectionMatrix.mul(vp);
      const ndc = clip.xyz.div(clip.w.max(1e-6));
      const uvS = vec2(ndc.x.mul(0.5).add(0.5), float(0.5).sub(ndc.y.mul(0.5)));
      const uvC = vec2(saturate(uvS.x), saturate(uvS.y));
      const sceneZ = perspectiveDepthToViewZ(viewportDepthTexture(uvC), cameraNear, cameraFar);
      const valid = step(float(1e-4), clip.w)
        .mul(step(float(0), uvS.x))
        .mul(step(uvS.x, float(1)))
        .mul(step(float(0), uvS.y))
        .mul(step(uvS.y, float(1)));
      return { uvS, sceneZ: sceneZ as unknown as FloatNode, rayZ: vp.z as unknown as FloatNode, valid };
    };
    Loop({ start: 1, end: SSPR_STEPS, condition: '<=' }, ({ i }) => {
      // Paso CUADRÁTICO (denso cerca, laxo lejos) con el offset de dither restado por píxel.
      const fi = float(i as unknown as FloatNode).sub(dither).div(SSPR_STEPS).max(0);
      const t = fi.mul(fi).mul(SSPR_MAX_DIST);
      const m = march(t as unknown as FloatNode);
      // viewZ NEGATIVO hacia adelante: ¿este punto quedó DETRÁS de lo visto?
      const behindNow = m.valid.mul(step(m.rayZ, m.sceneZ.sub(SSPR_BIAS)));
      If(behindNow.greaterThan(0.5).and(prevBehind.equal(0)).and(hasHit.equal(0)), () => {
        hitUv.assign(m.uvS);
        hasHit.assign(1);
        hitEdge.assign(edgeFade(m.uvS as unknown as Vec2Node));
        tLo.assign(prevT); // bracket: el cruce está entre el paso anterior (delante) y este (detrás)
        tHi.assign(t);
      });
      prevBehind.assign(behindNow);
      prevT.assign(t);
    });
    // ⭐ D151 BINARY-SEARCH: bisecta el bracket [tLo,tHi] para clavar la intersección (nitidez del contacto
    // lejano; el paso cuadrático deja ~4 m entre las dos últimas muestras). Siempre corre (uniforme); si no
    // hubo golpe, su resultado se descarta por `hasHit`. Cada iter mueve el bracket por ARITMÉTICA (mix).
    Loop({ start: 0, end: SSPR_REFINE, condition: '<' }, () => {
      const tMid = tLo.add(tHi).mul(0.5);
      const m = march(tMid as unknown as FloatNode);
      const behind = m.valid.mul(step(m.rayZ, m.sceneZ.sub(SSPR_BIAS)));
      tHi.assign(mix(tHi, tMid, behind)); // detrás → acerca el techo; delante → mantiene
      tLo.assign(mix(tMid, tLo, behind)); // detrás → mantiene; delante → sube el piso
      hitUv.assign(mix(hitUv, m.uvS, behind));
      hitEdge.assign(mix(hitEdge, edgeFade(m.uvS as unknown as Vec2Node), behind));
    });
    // ⭐ D151 CAP DE GROSOR: en el punto aceptado, si el hueco tras la superficie excede SSPR_THICK, el rayo
    // pasó DETRÁS de una silueta de primer plano (tronco/loma) = golpe falso «estela» → se rechaza (miss→cielo).
    const fin = march(tHi as unknown as FloatNode);
    const thickOk = step(fin.sceneZ.sub(fin.rayZ), float(SSPR_THICK)); // hueco = sceneZ − rayZ (viewZ neg) ≤ grosor
    hasHit.assign(hasHit.mul(thickOk));
    // ── MISS = CIELO (fix del «se ve desactivado»): el reflejo dominante de un lago ES el cielo, y el
    // domo SÍ está en el buffer de opacos — en vez de caer al bajío, el rayo sin golpe muestrea lo que
    // ve a su distancia máxima (cielo, o colinas más allá del alcance). Igual que el planar (D123:
    // domo sí, astros no — los astros son aditivos/transparentes y no viven en el buffer de opacos).
    const skyP = positionWorld.add(rdir.mul(SSPR_MAX_DIST));
    const skyVp = cameraViewMatrix.mul(vec4(skyP, 1));
    const skyClip = cameraProjectionMatrix.mul(skyVp);
    const skyNdc = skyClip.xyz.div(skyClip.w.max(1e-6));
    const skyUv = vec2(skyNdc.x.mul(0.5).add(0.5), float(0.5).sub(skyNdc.y.mul(0.5)));
    const skyValid = step(float(1e-4), skyClip.w)
      .mul(step(float(0), skyUv.x))
      .mul(step(skyUv.x, float(1)))
      .mul(step(float(0), skyUv.y))
      .mul(step(skyUv.y, float(1)))
      .mul(saturate(min(min(skyUv.x, oneMinus(skyUv.x)), min(skyUv.y, oneMinus(skyUv.y))).div(SSPR_EDGE)));
    // Los DOS samples de color, fuera del loop y sin condicional (uniforme). uv clampeadas por seguridad.
    const colHit = viewportSharedTexture(vec2(saturate(hitUv.x), saturate(hitUv.y))).rgb as unknown as Vec3Node;
    const colSky = viewportSharedTexture(vec2(saturate(skyUv.x), saturate(skyUv.y))).rgb as unknown as Vec3Node;
    // ── ⭐ v3 (fix del reporte de Carlos «mirando hacia abajo el reflejo se pierde»): el rayo espejo de
    // una cámara PICADA apunta al cielo DETRÁS/ENCIMA de la cámara — fuera de pantalla, sin píxel que
    // muestrear. Fallback ANALÍTICO: el MISMO gradiente cenit→horizonte del domo (SkyDome), evaluado en
    // la dirección del rayo con los colores vivos de `atmo` → el cielo se refleja a CUALQUIER ángulo,
    // idéntico al que el SSPR ya muestrea del framebuffer cuando el rayo sí cae dentro del encuadre.
    const skyGradT = smoothstep(float(-0.12), float(0.55), rdir.y).oneMinus();
    const skyAnalytic = mix(skyTopU as unknown as Vec3Node, skyHorU as unknown as Vec3Node, skyGradT) as unknown as Vec3Node;
    const missCol = mix(skyAnalytic, colSky, skyValid as unknown as FloatNode) as unknown as Vec3Node;
    ssprCol = mix(missCol, colHit, hasHit.mul(hitEdge) as unknown as FloatNode) as unknown as Vec3Node;
  }
  const reflCol = (ssprCol ?? (refl !== null ? refl.rgb : shallow)) as unknown as Vec3Node;
  const reflTinted = mix(reflCol, reflCol.mul(shallow) as unknown as Vec3Node, float(REFLECT_BIOME_TINT));
  // ⭐ S7: tinte lunar SUTIL del reflejo de noche (el cielo reflejado ya es frío; esto lo refuerza con el color REAL
  // de la luna, modulado por presencia de luna). D117: MODULA sobre lo derivado del bioma/cielo, no lo reemplaza.
  const reflNight = mix(
    reflTinted,
    reflTinted.mul(moonColU as unknown as Vec3Node) as unknown as Vec3Node,
    nightAmt.mul(moonPresence).mul(float(REFL_MOON_TINT)),
  );
  // ⭐ S7: factor de noche del reflejo DRIVEN por la luna (antes constante NIGHT_SHEEN, ciega a la luna): el Fresnel
  // es geométrico (igual día y noche); lo que baja de noche es la RADIANCIA. Sin luna → NIGHT_SHEEN_NOMOON (piso: el
  // cielo aún se refleja); con luna alta+brillante → NIGHT_SHEEN pleno. NUNCA 0 (apagarlo deja el agua muerta y plana).
  const nightSheen = mix(float(NIGHT_SHEEN_NOMOON), float(NIGHT_SHEEN), moonPresence);
  // ⭐ PISO VERTICAL del reflejo (pedido de Carlos, S10 — «desde un ángulo vertical se pierde el
  // reflejo»): la curva es Fresnel-Schlick pow5 — física real (el agua vista desde arriba refleja
  // ~2%) — pero estilizada con un PISO: aun mirando vertical queda REFLECT_VERTICAL_MIN de espejo.
  // 0 = física pura (lo de antes) · 1 = espejo pleno a cualquier ángulo. Aplica a AMBOS modos.
  const reflFres = mix(float(REFLECT_VERTICAL_MIN), float(1), pow(oneMinus(saturate(dot(nFlat, viewDir))), float(5)))
    .mul(REFLECT_STRENGTH)
    .mul(mix(nightSheen, float(1), sunUp))
    .mul(reflLod); // D138: a >50 m el reflejo pesa 0 → seguro congelar su RT (setReflectorActive)
  const withSheen = mix(body, reflNight, reflFres);

  // ── FOAM DE INTERSECCIÓN CELULAR. Estructura PROBADA (la que le gustó a Carlos): banda de orilla `shoreProx`
  //    por profundidad (1 pegada al terreno → 0 en agua honda ⇒ CERO espuma en el centro), MORDIDA por ruido.
  //    ÚNICO cambio vs. la versión previa: el ruido pasa de simplex (borde ondulado) a WORLEY celular (burbujas
  //    redondas) para acercarse al asset de referencia — sin tocar el confinamiento. ──
  // 1) DOMAIN-WARP lento (mx_noise baja freq, 2 canales desfasados) → rompe la rejilla del voronoi = orgánico.
  const foamWt = time.mul(0.04);
  const foamWarp = vec2(
    mx_noise_float(vec3(pw.x.mul(0.25).add(foamWt), pw.z.mul(0.25), float(0))),
    mx_noise_float(vec3(pw.x.mul(0.25), pw.z.mul(0.25).sub(foamWt), float(3.1))),
  ).mul(FOAM_WARP);
  // 2) DOS capas WORLEY (F1 celular) scrolleadas en sentidos opuestos → burbujas de dos tamaños. oneMinus(F1·GAIN)
  //    = disco brillante por célula sobre fondo NEGRO (GAIN agranda los huecos → burbujas SEPARADAS, no un campo
  //    lleno). Público de 2 args → células REDONDAS (métrica fija; un 3er arg se ignoraría). Rango ∈[0,1], mayoría 0.
  const foamUvA = vec2(pw.x, pw.z).mul(FOAM_CELL_A).add(vec2(time.mul(FOAM_SCROLL), time.mul(-FOAM_SCROLL))).add(foamWarp);
  const foamUvB = vec2(pw.x, pw.z)
    .mul(FOAM_CELL_B)
    .add(vec2(time.mul(-FOAM_SCROLL * 1.6), time.mul(FOAM_SCROLL * 0.9)))
    .add(foamWarp);
  const bubA = oneMinus(saturate(mx_worley_noise_float(foamUvA, float(FOAM_JITTER)).mul(FOAM_GAIN)));
  const bubB = oneMinus(saturate(mx_worley_noise_float(foamUvB, float(FOAM_JITTER)).mul(FOAM_GAIN)));
  const bubbles = max(bubA, bubB.mul(0.85)); // max = mantiene contraste (no promedia → no se lava)
  // 3) BANDA de orilla en METROS de profundidad, EMPUJADA por la ola (waveY) → la espuma LATE con el oleaje.
  const shoreBand = max(float(FOAM_DISTANCE).add(waveY.mul(WAVE_FOAM_PUSH)), float(0.06)) as unknown as FloatNode;
  // Proximidad a la orilla: 1 pegado al terreno → 0 a shoreBand ⇒ 0 espuma en agua honda (mata el manchón).
  const shoreProx = saturate(shoreBand.sub(waterMeters).div(shoreBand)) as unknown as FloatNode;
  // 4) Las burbujas MUERDEN la banda: célula brillante empuja la espuma hacia dentro, el hueco la retrae → borde
  //    roto en burbujas redondas. INVARIANTE FOAM_NOISE/2 (0.3) < FOAM_EDGE_LO (0.34) ⇒ 0 espuma en hondo garantizado.
  const foam = smoothstep(float(FOAM_EDGE_LO), float(FOAM_EDGE_HI), shoreProx.add(bubbles.sub(0.5).mul(FOAM_NOISE)))
    .mul(lodFrag); // D137: sin espuma (animada por time) más allá del umbral de detalle

  // COLOR de espuma (issue: no blanco puro): teñido hacia el bajío del bioma (`shallow`, D117), con MENOS blanco
  // de noche (de día el blanco lee bien; de noche el blanco puro destacaba como anillo). El brillo lo baja ×dayLevel.
  const foamCol = mix(
    mix(shallow, vec3(1, 1, 1), float(FOAM_WHITE_NIGHT)),
    mix(shallow, vec3(1, 1, 1), float(FOAM_WHITE_DAY)),
    sunUp,
  );

  // Glint del sol por-faceta (destello al rasante) + sparkle. Solo de día. UNLIT → se SUMA al color.
  const graze = smoothstep(float(0.85), float(0.4), saturate(dot(nFlat, viewDir)));
  const half = normalize(sunDirU.add(viewDir));
  const ndh = saturate(dot(nFlat, half));
  const jit = mx_noise_float(vec3(pw.x.mul(0.6), pw.z.mul(0.6), time.mul(0.5))).mul(0.05);
  const e0 = float(GLINT_E0).add(jit);
  const glint = smoothstep(e0, e0.add(GLINT_BAND), ndh).mul(graze);
  const s1 = mx_noise_float(vec3(pw.x.mul(0.9).add(time.mul(0.08)), pw.z.mul(0.9), time.mul(0.06)));
  const s2 = mx_noise_float(vec3(pw.x.mul(1.3), pw.z.mul(1.3).sub(time.mul(0.07)), time.mul(0.05)));
  const sparkle = step(float(SPARKLE_CUTOFF), s1.add(s2));
  const glow = glint.mul(GLINT_INT).add(sparkle.mul(SPARKLE_INT)).mul(sunOn).mul(lodFrag); // D137: sin destellos lejos

  // ── ⭐ SENDERO LUNAR (moonglade, S7): el especular de la luna ELONGADO hacia su azimut = la franja de luz sobre
  //    el agua (la firma nocturna que faltaba; antes era una chispa casi isotrópica). Se ensancha ANISOTRÓPICAMENTE
  //    la desviación del half-vector: mucha tolerancia A LO LARGO del azimut de la luna (MOONGLADE_LEN), poca A
  //    TRAVÉS (MOONGLADE_WID) → una elipse estirada hacia la luna = franja, no punto. La varianza de facetas (nFlat
  //    por triángulo) lo localiza y lo hace titilar, animado por la ola (= `time`, D120). El color lo pone moonColU
  //    al sumarse abajo (frío, casi blanco: la investigación pide highlight neutro, el frío va en el agua alrededor).
  const halfMoon = normalize(moonDirU.add(viewDir));
  const moonAz = normalize(vec2(moonDirU.x, moonDirU.z)) as unknown as Vec2Node; // azimut horizontal hacia la luna
  // Desviación TANGENCIAL del half-vector respecto a la normal de la faceta, en el plano XZ (cuánto se desalinea).
  const hTan = halfMoon.xz.sub(nFlat.xz.mul(dot(nFlat, halfMoon))) as unknown as Vec2Node;
  const gAlong = dot(hTan, moonAz).div(float(MOONGLADE_LEN)) as unknown as FloatNode; //   a lo largo del azimut (tolerante)
  const gAcross = dot(hTan, vec2(moonAz.y.negate(), moonAz.x)).div(float(MOONGLADE_WID)) as unknown as FloatNode; // a través (estrecho)
  const gErr = gAlong.mul(gAlong).add(gAcross.mul(gAcross)) as unknown as FloatNode; // distancia elíptica² al centro
  const moonGlade = pow(oneMinus(saturate(gErr)), float(MOONGLADE_SHARP)).mul(graze) as unknown as FloatNode;
  const glowMoon = moonGlade.mul(float(MOONGLADE_INT)).mul(moonPresence).mul(lodFrag) as unknown as FloatNode; // D137

  // TINTE del SOL: el agua se calienta con el COLOR REAL del sol mientras esté sobre el horizonte (cálido al
  // atardecer, neutro al mediodía) y vuelve a neutro de noche. Reusa el `sunUp` de arriba (fuente ÚNICA del gate).
  const sunTint = mix(vec3(1, 1, 1), sunColU, sunUp.mul(SUN_TINT_STR));

  // Composición final: (cuerpo+cielo → espuma) × sombreado por FACETA × nivel día/noche × tinte del sol + glint.
  //  · `facet` hace VISIBLE el oleaje (facetas que captan luz) — el material es unlit.
  //  · `dayLevel` (continuo) atenúa con el sol bajo y de noche; `sunTint` da el color de la hora.
  //  · `saturate` mantiene el agua ESTILIZADA (LDR) → sin reventón HDR que ACES vira a morado bajo el agua.
  // BISECTOR (D139): sin espuma, el grafo NI CONECTA los nodos worley/warp de arriba → no se compilan.
  const surf = (fFoam ? mix(withSheen, foamCol, foam) : withSheen).mul(facet).mul(dayLevel).mul(sunTint);
  // + destello del SOL (día, gateado por sunOn) y de la LUNA (noche, gateado por moonOn) → el lago SIEMPRE refleja
  // el astro que esté arriba, con el color real de ese astro (cálido el sol, frío la luna).
  // Sin glints (material LEJANO D140 / bisector): los nodos de glint/sparkle/moonglade quedan sin conectar → no compilan.
  const aboveCol = saturate(fGlints ? surf.add(sunColU.mul(glow)).add(moonColU.mul(glowMoon)) : surf);

  // ── CARA DE ABAJO (P3, cámara submarina): la lámina vista DESDE DENTRO del agua. Necesita receta PROPIA, y
  //    no por poco: con la cámara sumergida `viewDir` apunta hacia ABAJO y `nFlat` está forzada hacia ARRIBA
  //    ⇒ dot(nFlat, viewDir) < 0 → saturate→0 → oneMinus→1 → pow(1,5)=1 ⇒ **FRESNEL MÁXIMO**: pintaba un
  //    reflejo de cielo (SKY_TINT) visto desde DEBAJO del agua. Ese era el «azul fuerte» al entrar. La espuma
  //    y el gradiente de profundidad tampoco aplican (miden la columna de agua HACIA ABAJO).
  //    ⭐ Y NO es una ventana: es un ESPEJO. La investigación D114 midió la geometría REAL de nuestra cámara
  //    (ELEV_MIN −0.12 · CAM_DIST 7.5 · FOV 50) y TODOS los rayos golpean la lámina entre 56.6° y 90° de la
  //    vertical, cuando el ángulo crítico agua→aire es 48.61° ⇒ **REFLEXIÓN INTERNA TOTAL SIEMPRE: transmite
  //    CERO**. (Por lo mismo la «ventana de Snell» es INALCANZABLE aquí: exigiría mirar a >41.4° y el rayo más
  //    alto del encuadre llega a 33.4° — 8° de déficit, y el zoom lo empeora.) Antes se mezclaba 45 % de
  //    `sceneBehind` por una superficie que no transmite nada: por eso se veía lavada y «no parecía agua».
  //    El `facet` (normal exagerada) hace que el espejo TITILE con las olas — lo que lo lee como agua viva.
  //    ⚠️ NO se aplica niebla aquí: la murk la pone ÍNTEGRAMENTE el post (AtmosphereFX). Doblarla = apelmazar.
  const belowCol = deep.mul(TIR_DARK).mul(facet).mul(dayLevel);

  // `frontFacing` = se mira la cara de ARRIBA (fuera del agua) → receta completa; si no, el techo de agua.
  // ⭐ ANILLO DE NIEBLA del borde (D152): el agua también se funde al horizonte cerca del límite del mundo
  // (un río que llegue al borde muere en la niebla como el resto). Anclado al mundo (positionWorld.xz).
  const surfaceCol = frontFacing.select(aboveCol, belowCol) as unknown as Vec3Node;
  mat.colorNode = edgeFogMix(surfaceCol, positionWorld.x as unknown as FloatNode, positionWorld.z as unknown as FloatNode);
  // D144: el RÍO además funde su opacidad a 0 hacia el ALCANCE (per-pixel, uniforms vivos del slider) — el
  // culling por tile queda solo como ahorro (apaga tiles cuyos píxeles ya serían invisibles).
  mat.opacityNode = fViewFade
    ? clip.mul(
        oneMinus(
          smoothstep(uRiverViewStart as unknown as FloatNode, uRiverViewEnd as unknown as FloatNode, fragDist),
        ),
      )
    : clip;

  return {
    material: mat,
    tick: (sunDir, sunInt, sunCol, moonDir, moonCol, moonInt) => {
      if (sunDir) sunDirU.value.copy(sunDir);
      if (sunInt !== undefined) sunIntU.value = sunInt;
      if (sunCol) sunColU.value.copy(sunCol);
      if (moonDir) moonDirU.value.copy(moonDir);
      if (moonCol) moonColU.value.copy(moonCol);
      if (moonInt !== undefined) moonIntU.value = moonInt;
      if (fSspr) {
        // Cielo del fallback analítico (D150 v3): los MISMOS colores vivos que pinta el domo.
        const p = atmo.current;
        skyTopU.value.setRGB(p.skyTop[0], p.skyTop[1], p.skyTop[2], THREE.SRGBColorSpace);
        skyHorU.value.setRGB(p.skyHorizon[0], p.skyHorizon[1], p.skyHorizon[2], THREE.SRGBColorSpace);
      }
    },
    setSeason: (tintLinear, strength) => {
      seasonTintU.value.copy(tintLinear);
      seasonStrU.value = strength;
    },
    reflector: refl,
    setReflectorActive: (on) => {
      reflectorActive = on;
    },
  };
}
