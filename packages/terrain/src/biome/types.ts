/**
 * Tipos de bioma (S4.2-H1) — PUROS: solo números/strings, cero Three. Un bioma = una fila del catálogo
 * (SOLID-O §1.1): añadir uno es un dato, no código. En H1 el bioma se define por su CENTRO CLIMÁTICO
 * (temperatura, humedad, altitud); las HUs siguientes le añaden columnas por su cuenta (relieve H2,
 * cielo H2.5, suelos H3, especies H4…) — no se declaran antes de la HU que las consume (§1.2).
 */

/** Centro del bioma en el espacio de clima. Ejes normalizados 0..1. */
export interface BiomeClimate {
  /** Temperatura (0 gélido → 1 tórrido). */
  temp: number;
  /** Humedad (0 árido → 1 húmedo). */
  humid: number;
  /** Altitud/continentalidad (0 tierras bajas → 1 alta montaña). */
  alt: number;
}

/**
 * Parámetros de RELIEVE por bioma (S4.2-H2) — su "carácter" de terreno. Se MEZCLAN por pesos de bioma
 * continuos (`reliefAt`), no se elige un ganador, así no hay costura de altura en las fronteras.
 * Modulan el mismo pipeline global de ruido (fBm + warp + ridged): el bioma decide cuánto de cada uno.
 */
export interface ReliefParams {
  /** Amplitud de las colinas base (m). */
  amplitude: number;
  /** Amplitud de las cordilleras (capa ridged, m). */
  ridgeAmplitude: number;
  /** Montañosidad [0,1]: cuánto se mezcla el ridged (0 llano, 1 cordillera plena). */
  mountain: number;
  /** Rugosidad del fBm base (gain): más alto = más detalle fino. */
  gain: number;
  /** Sesgo de elevación del bioma (m): tierras altas (cumbre) vs bajas (dunas). */
  baseBias: number;
}

/**
 * Color de SUELO de un bioma (S4.2-H3) — NO un hex suelto, sino una VARIACIÓN perceptual (OKLCH) sobre
 * uno de los 3 colores BASE que Carlos ama (los 3 biomas originales: templado/tundra/desierto). Regla de
 * Carlos (2026-07-05): "esos 3 colores son las bases de todas las variaciones y todos los biomas nuevos".
 * Los 3 biomas 'héroe' (pradera/taiga-nevada/dunas-doradas) van con offset cero (= la base exacta); el
 * resto son desplazamientos suaves. Afinable como dato (mover base o offset), sin tocar lógica (§1.1-O).
 */
export type SoilBaseId = 'templado' | 'tundra' | 'desierto';

export interface SoilVariation {
  /** Cuál de los 3 colores base ancla este suelo. */
  base: SoilBaseId;
  /** Desplazamiento de luminosidad OKLab (+ aclara, − oscurece). 0 = base exacta. */
  dL: number;
  /** Factor de croma/saturación (1 = igual; <1 apaga hacia tierra, >1 aviva). */
  dC: number;
  /** Giro de matiz en GRADOS (pequeño; + verde-azulado, − amarillo-rojo). */
  dHdeg: number;
}

/**
 * Densidad de una ESPECIE en un bioma (S4.2-H4) — dato puro: el `id` referencia una geometría/material del
 * render (`SPECIES_RENDER` en world-client); aquí solo van números. Un bioma = una lista de especies con
 * su densidad, pendiente máxima donde crece y rango de escala. Añadir/mover especies = editar datos (§1.1-O).
 */
export interface SpeciesDensity {
  /** Clave estable de la especie (pino, roble, abedul, acacia, aguja, roca…); la mapea el render. */
  id: string;
  /** Instancias esperadas por chunk (64×64 m) a densidad plena. 0 = ninguna. */
  perChunk: number;
  /** Pendiente máxima (rad) donde puede aparecer (los árboles no crecen en acantilados). */
  maxSlope: number;
  /** Escala base mínima y máxima (variación por instancia, sembrada). */
  minScale: number;
  maxScale: number;
}

/** Un bioma del mundo. `id` es la clave estable (i18n `biome.<id>`). */
export interface TerrainBiome {
  id: string;
  climate: BiomeClimate;
  relief: ReliefParams;
  /**
   * Preset de CIELO del bioma (S4.2-H2.5) — solo el id (string estable); el preset vive como DATO en
   * `@polyheim/atmosphere` (`SKIES`). El motor de atmósfera no cambia (Open/Closed): el cliente elige qué
   * ciclo pasar a `resolveAtmosphere` según el bioma bajo el jugador. Varios biomas pueden compartir
   * cielo. PURO: aquí es solo una referencia por id (terrain NO importa atmosphere).
   */
  skyId: string;
  /** Color de suelo del bioma (S4.2-H3): variación sobre una de las 3 bases (ver `SoilVariation`). */
  soil: SoilVariation;
  /** Especies del bioma (S4.2-H4): árboles/rocas/plantas propios y su densidad. Vacío = bioma pelado. */
  species: readonly SpeciesDensity[];
  /** Briznas de CÉSPED por chunk (64×64 m) a densidad plena (S4.2-H4b) — detalle cercano del suelo, como el
   *  claro. Tupido en pradera/campo-flores, ralo en secos, 0 en dunas. El render lo siembra por chunk. */
  grass: number;
}
