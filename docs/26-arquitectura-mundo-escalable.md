# 26 — Arquitectura de Mundo Escalable (coordenadas sin límite)

> ⚠️ **REEMPLAZADO EN PARTE por D112 (S5, 2026-07-12).** El **análisis del problema fp32 (§1–§2)
> sigue siendo válido y útil**, pero la **SOLUCIÓN cambió**: el *floating-origin con rebase en
> rejilla de 1024 m* (§4, `renderOrigin.ts`) **causaba un parpadeo determinista de un frame al
> cruzar la línea de 512 m** (re-anclaba miles de instancias de golpe). Se **BORRÓ** y se
> reemplazó por **RENDER ABSOLUTO por piso** (cada piso es ≤4 km, donde fp32 da 0,24 mm): Three
> calcula el `modelView` en **fp64 en CPU** → camera-relative AUTOMÁTICO, sin rebase, sin línea,
> sin parpadeo (confirmado visualmente por Carlos). **SOBREVIVE de este doc:** el dither
> object-space (§5) y el streaming por chunks. Si algún piso futuro fuera >20 km se retomaría
> camera-relative per-región (estilo Sodium/Minecraft), como necesidad real. **Fuente de verdad
> actual: D112 en `registro-decisiones.md`.** Lo de abajo queda como registro histórico del análisis.

> ~~Estado: ✅ IMPLEMENTADO S4 (D110 diseño · D111 código).~~ (superado por D112)

## 1. El problema (por qué SIEMPRE debimos hacerlo así)

La GPU trabaja en **fp32** (WebGPU no tiene fp64). Un fp32 tiene ~7 dígitos
significativos: la precisión de una coordenada **empeora con la distancia al origen**.
Renderizar en coordenadas de **mundo absolutas** es la trampa clásica de todo mundo
abierto grande. Medido en simulación fp32 (`Math.fround`):

| Distancia al origen | quantum fp32 | efecto |
|---|---|---|
| 3 m | 2,4e-7 m | perfecto |
| 512 m | 6,1e-5 m | el **dither** ya se decorrelaciona (su hash `sin(x·17)·1e4` amplifica el error) |
| 2.500 m (piso v1 actual) | 2,4e-4 m | vértices OK; el dither hierve |
| 100.000 m | 7,8e-3 m | jitter de vértice visible |
| 1.000.000 m | 6,3e-2 m | z-fighting, temblor |
| **100.000.000 m (100.000 km)** | **8 m** | **todo se pega a una rejilla de 8 m — injugable** |

A 100.000 km, el detalle local de un árbol (2,5 m) **se destruye** al sumarse a la
coordenada de mundo: `fround(1e8 + 2,5) === fround(1e8)`. El síntoma que Carlos vio
(árboles parpadeando lejos del claro) es la **primera grieta** de esta pared.

## 2. Cómo lo resuelven los juegos grandes (el patrón universal)

Ningún juego grande renderiza en coordenadas absolutas:

- **Minecraft:** posiciones de bloque en enteros grandes; los chunks se dibujan
  **relativos a la cámara**. Sus bugs (Far Lands, temblor del movimiento) fueron por
  hacer esto mal en fp32.
- **Kerbal Space Program:** *floating origin* — la nave nunca se aleja de (0,0,0); el
  universo se mueve.
- **Star Citizen / No Man's Sky / Space Engineers:** coordenada lógica **int64/fp64** +
  orígenes locales anidados; la GPU **solo ve números pequeños** relativos al jugador.
- **Godot 4 / Unreal 5:** «Large World Coordinates» (fp64 lógico) + rebase de render.

**El patrón común:** la posición **lógica** es de rango grande; la GPU **jamás** ve
coordenadas grandes → **floating origin / camera-relative rendering**.

## 3. La decisión central: dos espacios de coordenadas

| | **Espacio LÓGICO (absoluto)** | **Espacio de RENDER (relativo)** |
|---|---|---|
| Tipo | fp64 (server) · coord local al piso | fp32 (GPU), siempre pequeño |
| Vive en | servidor autoritativo, red, física compartida, AOI, **generación determinista** | terreno, scatter, pasto, cámara, luces, sombras, **todos los nodos TSL** |
| Regla | **NO cambia** — protege B10/G2 (determinismo bit a bit) y el netcode fp64 | `render = lógico − renderOffset`, con `renderOffset` cerca del jugador |

**La frontera es sagrada:** la generación del mundo (`surfaceHeightAt(seed, X, Z)`) y la
red **siguen en coordenadas absolutas** — el determinismo cliente=servidor (multijugador)
lo exige y no se toca. Solo lo que **toca la GPU** pasa a coordenadas de render pequeñas.

## 4. Parte A — Floating origin (camera-relative)

- **`renderOffset`** (fp64, en JS `number`): un ancla que sigue al jugador, **snapeada a
  frontera de chunk** (p. ej. cada 1.024 m, no cada frame — para no rebasar constantemente).
- Cada subsistema dibuja sus mallas en `posiciónMundo − renderOffset`. **La resta se hace
  en fp64 en la CPU ANTES de subir a la GPU** (el error clásico es restar en el shader
  fp32 — ahí ya se perdió la precisión).
- **Rebase:** cuando el jugador se aleja > umbral del `renderOffset`, se re-ancla y se
  desplazan las mallas ya montadas. Como el terreno y el scatter ya se re-materializan por
  streaming alrededor del jugador, el rebase es barato (se recalcula `mesh.position` y los
  `instOrigin`, sin regenerar geometría).
- **Multijugador:** cada cliente tiene su propio `renderOffset` — es **render-only**, no
  viaja por red, no afecta a nadie más. Los avatares remotos se dibujan en su
  `posiciónMundo − miRenderOffset` como todo lo demás.

## 5. Parte B — Matemática de shader en object-space

El fade de foliage usa **Hashed Alpha Testing** (Wyman & McGuire, I3D 2017): un dither
que es estable **sin TAA** (monosample) — la técnica correcta para este renderer (que solo
tiene una viñeta como post). **Requisito del paper (§5.2): sembrar el hash en OBJECT-space**
(coordenada local a la malla, pequeña y acotada), no en world-space.

- **Correcto:** `hash(positionLocal + seedPorInstancia)` — `positionLocal` es la coord
  local del vértice del árbol (~0–5 m), `seedPorInstancia` es un escalar acotado (p. ej.
  [0, 997)) horneado en el placement (determinista, invariante a los rebuilds).
- **Por qué mis dos intentos previos (D109) fallaron:** `instanceIndex` cambia en cada
  rebuild del streaming (re-sorteo); `instOrigin` (world-position) es enorme → hierve por
  precisión. Object-space no depende ni del índice ni de la coord de mundo → estable en
  ambos ejes, **idéntico a 3 m o a 100.000 km**.
- Mismo principio para la **fase del viento** (`phaseFromOrigin`) y la **oclusión**: operar
  en object-space o en coord de render pequeña, nunca en world-position cruda.

## 6. Migración por subsistema (plan)

| Subsistema | Cambio |
|---|---|
| `chunks/TerrainManager` | `mesh.position = origenTile − renderOffset` (geometría sigue generada en coord absoluta por determinismo) |
| `chunks/ScatterManager`, `WorldGrassManager` | `instOrigin = posMundo − renderOffset`; rebake al rebasar |
| `scatter/occlusionNode` (dither) | **Fase 1:** seed object-space (`positionLocal + seedInstancia`) → mata el parpadeo ya |
| `scatter/windNode`, `occlusionNode` (oclusión) | operar en coord de render pequeña |
| `world/Player`, `localPlayer`, cámara | render en coord relativa; `renderOffset` sigue al jugador |
| `world/Atmosphere` (sol/sombra/fog) | shadow-camera anclada al jugador en coord de render; `positionWorld` del fog es pequeña |
| `world/biomeTracker` | **NO cambia** — muestrea `biomeAt` en coord ABSOLUTA (generación) |
| `net/codec`, `applyMovement`, `constants` | **NO cambia** — posiciones lógicas fp64 absolutas |

## 7. Por qué NO rompe nada

- **Determinismo (B10/G2):** la generación sigue en coord absoluta → el mundo es idéntico
  bit a bit; los golden tests de `@polyheim/terrain` no se tocan.
- **Red:** las posiciones viajan en coord lógica absoluta (fp64, ya es así); la predicción
  y reconciliación operan en lógico. El `renderOffset` es puramente local de dibujo.
- **Rendimiento:** el rebase reusa el streaming existente; sin geometría nueva. Sin costo
  de shader (object-space es igual de barato; de hecho evita el `sin` mal condicionado).

## 8. Fases de implementación (cada una deja el juego funcionando)

1. ✅ **Dither object-space** (D110) — seed acotado por-instancia (`ScatterManager.stableInstanceSeed`) +
   `ditherHash(positionLocal + seed)`. Escala-invariante (probado a 1e8 m).
2. ✅ **`renderOrigin` + terreno/scatter/pasto relativos** (D111) — `renderOrigin.ts` + rebase al cruzar
   rejilla de 1024 m; terreno por grupo desplazado, scatter/pasto por instancias relativas.
3. ✅ **Cámara/jugador/avatares remotos/escena del claro relativos** (D111) — la sim sigue en absoluto;
   solo el render pasa a relativo. Cielo/sol ya seguían la cámara. Viento en seed estable.
4. ✅ **Endurecimiento (D111 Fase 4):** sombras del sol ancladas al jugador con snapping a téxel (RD-3);
   hitch del rehorneo eliminado por caché de color OKLCH por instancia (SCT-4). 🟡 El §5.4 anclado del
   paper (dither de grano constante bajo dolly/zoom) queda deliberadamente FUERA: marginal para el uso
   real del dither aquí (fade a distancia fija) y riesgoso de añadir sin verificación visual; se hará
   dirigido solo si la prueba muestra grano tosco en el corredor de oclusión cercano.

## 9. Verificación

Simulación headless que emula fp32 (`Math.fround`) y comprueba que, con `renderOffset`,
un vértice/dither/viento a 100.000 km del origen produce **exactamente los mismos números
pequeños** que en el origen. Un test dorado ata esto para que ningún cambio futuro lo rompa.
