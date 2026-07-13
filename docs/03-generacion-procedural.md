# 03 — Generación Procedural

> Estado: ✍ **base aprobada S3** (D99: semilla-madre derivada, máscara circular,
> hidrología semi-manual v1, pipeline de stamps). Gran parte VALIDADA en el
> prototipo (`d:\Workspace\OSIA\packages\terrain`) — este doc consolida y define
> lo que falta. Parámetros finos por reino 🟡 (con cada layout).

## Propósito

Cómo se genera cada piso: semillas, relieve, la máscara circular, agua, y cómo
conviven la capa procedural con la Capa 2 diseñada a mano.

## 1. Principios (canon)

- **Determinismo total (B10/G2)**: semilla fija por piso, mismo mundo para
  todos, siempre; el servidor no guarda terreno — lo genera. El procedural
  existe para no modelar a mano y para que los pisos futuros sean baratos
  (visión 100), NO para aleatorizar.
- **Dos capas (B11)**: procedural (relieve, agua, biomas, vegetación) + Capa 2
  a mano (ciudades, zonas del jefe, hitos, POIs, portales).
- **Terreno una-altura en v1 (D47)** + cuevas falsas por stamps; subsuelo real:
  investigación seria para P2+ (corre en F4 del roadmap).
- Chunks + streaming (C1); clipmap LOD 7 niveles, ~4 km de visión (C2, validado).

## 2. Semillas (D99)

- **UNA semilla-madre del juego** + semillas por piso DERIVADAS por hash
  (`semilla_piso = hash(madre, número_de_piso)`): un solo secreto canónico,
  infinitos pisos reproducibles, cero coordinación al añadir el piso 21.
- La semilla-madre se fija ANTES de la alpha y jamás cambia (los mapas de la
  comunidad son parte del juego — B10).

## 3. La máscara circular del piso (D99)

- Radio jugable por piso (P1: 2,5 km, D44) con **falloff radial suave** en el
  último tramo: el terreno se hunde progresivamente ~150 m más allá del borde
  caminable y muere en el anillo de niebla (D49) — patrón inverso del «claro
  origen» ya validado en el prototipo.
- El empuje suave del borde es del SERVIDOR (posición autoritativa G1), no un
  muro invisible del cliente.

## 4. Hidrología v1 (D99, **actualizada por D116 en S5**)

> **⚠️ ORDEN ACTUALIZADO (D116, S5):** al arrancar el nado (D46) se descubrió que el agua NUNCA se
> construyó (OSIA dejó S4.3 diseñado, 0 código). Carlos decidió construir el agua **PROCEDURAL primero**
> para F1 (OSIA H1 ríos por drenaje · H2 agua estilizada · H3 lagos por cuenca con Priority-Flood),
> **NO** el hand-traced de Capa 2 primero. Directiva de Carlos: el agua va **donde el terreno la pide**
> («realista dentro de la lógica del mundo»: cuencas→lagos, gradiente→ríos). Los cuerpos con nombre
> (Lago Espejo/el Manso) **emergen de la generación o llegan por stamp de Capa 2 después**, reusando el
> mismo mecanismo de nivel. Estado en código: lago-test contenido + render low-poly + bioma/estación
> hechos (P0–P2); ríos por drenaje (P4) y nado (P3) pendientes. Detalle en el registro D116/D117 y en
> `preguntas-abiertas.md` §Estado F1. El texto de abajo (hand-traced) queda como el plan ORIGINAL de D99.

- Los ríos y lagos del v1 se **TRAZAN a mano** (Capa 2: spline del cauce +
  polígono del lago) y el generador **talla el cauce proceduralmente** (carve
  determinista del heightmap + nivel de agua por región). El Manso y el Lago
  Espejo son esto.
- Hidrología 100 % procedural (nacimientos, caudales, erosión): línea de
  investigación post-v1 (el plan S4.3 de OSIA es el punto de partida). Con
  5 pisos, trazar el agua a mano es horas, no meses — no vale el riesgo.
- Cascadas: stamp visual donde el cauce cruza un desnivel 🟡.

## 5. Pipeline de la Capa 2: los STAMPS (D99)

Todo lo diseñado a mano entra al mundo como **stamp** — un paquete de datos
determinista que el generador aplica al final:

| Componente del stamp | Qué hace |
|---|---|
| Huella + máscara de aplanado | nivela/adapta el terreno bajo el contenido (Albor no flota) |
| Assets colocados | edificios, ruinas, el anillo del Cubil, techos de cueva falsa (D47) |
| Reservas | puntos de spawn (mobs/nodos D64/D89), parcelas (D68), waypoints, POIs con su etiqueta de misterio (doc 25 §5) |
| Conexiones | caminos por spline que suavizan el terreno a su paso (los caminos LEEN el relieve, no lo ignoran) |

- Orden determinista: procedural → stamps → scatter (el scatter respeta huellas:
  no crecen árboles dentro de Albor).
- Herramienta de autor: editor de stamps sobre el mundo generado 🟡 (F1–F3;
  aunque sea JSON + visor al principio).

## 6. Parámetros por reino (🟡 — se fijan con cada layout)

| Piso | Carácter del relieve (rangos 🟡) |
|---|---|
| P1 Verde | suave: colinas bajas, valles amables (amplitud baja, warp medio) |
| P2 Helado | alpino: más amplitud + los primeros interiores reales (subsuelo) |
| P3 Árido | mesetas + ridged fuerte (el gran cañón es stamp mayor sobre base ridged) |
| P4 Cumbres | amplitud MÁXIMA de la torre; cornisas por terrazas de heightmap + stamps verticales (los trucos D47 maduros) |
| P5 Cenizo | domos volcánicos, campos de roca rota; el volcán principal = stamp colosal |

## 7. Riesgos honestos

1. **El editor de stamps es una herramienta interna real** (costo de tooling
   temprano): sin él, la Capa 2 se hace a mano en JSON — tolerable para la
   slice, doloroso para 5 pisos. Presupuestarlo en F3–F4.
2. **El carve de ríos determinista** debe dar bit-exacto cliente=servidor como
   el resto (G2): el patrón de tests dorados con fingerprint de malla (heredado)
   lo vigila.
3. **P4 Cumbres estira el terreno una-altura al límite** (ya anotado en D90):
   si los trucos no bastan, la palanca es mover P4 DESPUÉS del subsuelo real de
   P2 en el orden de producción (F6 lo permite: los pisos se construyen en
   orden, la tecnología llega antes).
