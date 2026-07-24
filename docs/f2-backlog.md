# F2 — El corazón del combate · Backlog y spec de arranque

> Estado: ✍ **abierto S11 (D154).** Fuente de verdad del alcance y el orden de construcción de F2.
> Los números de balance son **v0.4 — base jugable a calibrar** (D154·b): los valores exactos
> rigen desde [`05-combate.md`](05-combate.md) y [`armas/espada.md`](armas/espada.md); aquí se
> resumen como referencia de trabajo. Las decisiones de combate aún abiertas viven en
> [`preguntas-abiertas.md`](preguntas-abiertas.md) §F2.

## Qué es F2 (definición)

Implementar y VALIDAR una pelea que se **SIENTE bien y es JUSTA con 80–120 ms de ping**, con el
**parry de 9f validado EN RED — el riesgo nº1, que se valida antes que nada** (05 §6.1). Corre sobre
la sim server-authoritative 20 Hz de F1 (D153) y su lag-comp ya construida (D148). Playtest interno
continuo desde el arranque; el gate se cierra con los **ojos de Carlos** (D120), no con tests verdes.

> ⚠️ «60 s» es la ventana de *feel* del encuentro en red, **NO la vida del mob**. El TTK de un mob
> normal sigue siendo 5–10 s (D18). Inflar HP hasta un TTK de 60 s rompería D18.

## Secuencia de construcción — 3 tramos (D154·a)

- **🟢 F2·A — «Combate contra nada»:** los verbos del jugador, server-authoritative, **sin enemigo**.
- **🟡 F2·B — «Mobs de prueba»:** maniquí pasivo → mob que ataca. **Aquí se retira el riesgo nº1.**
- **🔴 F2·C — DIFERIDO:** el lobo del claro canónico (IA) + la arena. Pausado por decisión de Carlos.
- El jefe **Colmillo Viejo → F3** (nunca fue F2).

## Números v0.4 de referencia (base a calibrar)

- **Cadena ligera** L1 `12/5/19f` (60%) · L2 `10/5/21f` (70%) · L3 remate `16/6/26f` (100%)
- **Fuerte** tap `20/6/28f` (260%, CD 5 s, 2.8 m) · cargado `0.6s→0.9s` (300%→360%) + liberación `14/6/28f`
- **Dash** «Paso del Cazador» 25 est · `27f/450ms` · 4 m · **i-frames f4–f15** · cancel en ataque desde f21
- **Parry** «Juicio» startup `3f` · activa `9f/150ms` · recovery-fallo `36f/600ms` · recovery-acierto `0` · stun del blanco `0.8s/48f` · castigo `×2`
- **Estamina** 100 plano · dash 25 · regen 20/s tras 0.8 s · sprint 10/s en combate · parry/salto 0
- **Daño** = ATK × Coef × M_castigo × (1 − Mit), con Mit = DEF/(DEF+50+10×Nivel) · sin críticos (D26)

*(formato de frames = startup/active/recovery a 60 fps)*

> ⚠️ **Actualización S11 (D159) — el input de estos números cambió; reconciliar (P-C13).** F2·A fusionó
> **ligero+fuerte en el clic izq por CARGA** (tap=ligero · mantener≥300 ms=fuerte, que reinicia la cadena),
> **parry al clic der** (al presionar; aborta la carga) y **dash a F**. Impacto en la tabla de arriba: el
> **«Fuerte tap»** pierde input propio (todo fuerte va por mantener) y el fuerte hoy es de **coeficiente
> único** (el nivel-de-carga 300→360% NO está implementado; el windup del cargado vive en el mantener).
> El daño/nivel-de-carga/super-armor se deciden en **F2·B** (con blanco). Detalle: `research/f2-carga-mantener-soltar.md`.

---

## 🟢 F2·A — Combate contra nada

### EA1 · Andamiaje de combate en el protocolo

| ID | Historia | Refs | Prio |
|---|---|---|---|
| **A1** | Como cliente, enviar inputs de combate (ligero/fuerte/dash/parry) con **timestamp de tick** por el protocolo heredado (INPUT_BUNDLE/DataChannel + fallback WS); jamás enviar daño/pos (G1); `pnpm verify` verde. | G1·D148·D103 | must |
| **A2** | Extender `EntityState`/`DeltaEntity` con **estado de acción + estamina + hp** (subir a `PROTOCOL_VERSION=14`) con el patrón de flags compactos (`encGrace`-style) para no inflar el delta. | code-gap#2 | must |

### EA2 · Motor de acción server-authoritative

| ID | Historia | Refs | Prio |
|---|---|---|---|
| **A3** | FSM de acción con **ventanas por frame resueltas por timestamp** (no por tick crudo) → startup/active/recovery, i-frames f4–f15 y cancel-windows sobreviven a los 50 ms/tick. **Prueba observable**: acción a mitad de tick cae en su ventana. Mapeo 60 fps↔20 Hz documentado como fuente única. | 22§5·D120 | must |
| **A4** | **Estamina** server-authoritative que gobierna dash/sprint (reutiliza el molde del token-bucket `simBank`). | D28·D15 | must |
| **A5** | **Dash-cancel windows** por frame + CD de gracia (acción interrumpida en startup no gasta CD). | D14·P-C7 | should |

### EA3 · La Espada «Filosangre» (kit básico)

| ID | Historia | Refs | Prio |
|---|---|---|---|
| **A6** | Cadena ligera L1→L3 + fuerte tap/cargado con **frame-data exacto**. | 05§2·D31 | must |
| **A7** | **Persistencia de cadena 2.5 s** aunque intercales un dash. | 05§2 | must |
| **A8** | **Dash «Paso del Cazador»** (27f, 4 m, i-frames f4–f15), **parametrizable**. *(El +20% con presa se activa en F2·B, cuando haya blanco.)* | D10·D28 | must |
| **A9** | **Parry «Juicio» como VERBO** — la FSM completa (startup 3f · activa 9f · recovery fallo/acierto), costo 0. *No conecta con nada aún; la lógica «si acierta → stun+castigo» queda cableada, lista para F2·B.* | D27·D11 | must |

### EA4 · Feel del cliente

| ID | Historia | Refs | Prio |
|---|---|---|---|
| **A10** | **Predicción + reconciliación de TUS acciones** (ataques como evento con timestamp en `remoteRenderTime`, D147); prohibido re-derivar velocidad de posición. | G1·D147 | must |
| **A11** | **HUD que aparece en combate** (~200 ms), barras Vida/Estamina, estilo D142, parpadeo de estamina <25. | D98·D142 | must |
| **A12** | **Hit-feel base**: anticipación/whoosh de tus swings + hitstop/shake atenuables *(el hitstop de impacto pleno llega en F2·B)*. | 19§1·21§7 | should |

> **🚪 Gate F2·A (por tus ojos):** empuñas, encadenas L1→L3, dasheas con i-frames, tiras el parry,
> gastas/recuperas estamina — todo **responsivo y con peso en red** (reconciliación limpia), a 60 fps
> en G4, **contra el aire**. Sin daño ni enemigo.

---

## 🟡 F2·B — Mobs de prueba + parry en red

### EB1 · Entidades no-jugador simples

| ID | Historia | Refs | Prio |
|---|---|---|---|
| **B1** | Introducir un **tipo de entidad controlada por el servidor** (mob), desacoplada de «jugador conectado» (sin token/voz/inputs). **Spawn a demanda con tecla de dev «cerca de mí».** | code-gap#1 | must |
| **B2** | **Maniquí PASIVO** (solo recibe golpes, no ataca) como primer blanco. | 22§3 | must |

### EB2 · Resolución de golpes

| ID | Historia | Refs | Prio |
|---|---|---|---|
| **B3** | **Encender la lag-comp (`stateAt`) para validación de golpes** contra el blanco; rewind acotado al cap decidido. | D148·22§4 | must |
| **B4** | **Fórmula de daño** de mitigación porcentual server-side + **test dorado** que congela el daño entero exacto de cada golpe. | D26·05§2 | must |
| **B5** | **Geometría de golpe** (hitbox/hurtbox por arco/alcance) reutilizando el patrón de colisión de círculos; fallar es 0 daño. | D14·code-gap#5 | must |
| **B6** | **Hit-flinch del mob**: golpear el maniquí lo interrumpe (peso, D18). | D18 | must |
| **B7** | **Números de daño** discretos (toggle ON, sin CRIT, castigo del parry distinguible). | 19§1·D26 | should |
| **B8** | **Hit-feel de impacto pleno** (hitstop/shake al conectar). | 21§7 | should |

### EB3 · El mob atacante + parry en red

| ID | Historia | Refs | Prio |
|---|---|---|---|
| **B9** | **Modelo de reconciliación decidido y documentado** (favor-the-defender ↔ lag-comp) — **precedido por el research del netcode (D114)**. Cap de rewind fijado (250 vs 150 ms). *(→ P-C11)* | 05§6.1 | must (gate técnico) |
| **B10** | Un **mob que ATACA** con UN ataque **parreable + telegraph legible 600 ms** (animación primero, forma+brillo+sonido), **sin IA de aggro/leash**. | D42·D101·D98 | must |
| **B11** | **Parry «Juicio» que CONECTA en red** — valida por timestamp del defensor con **ventana favor-the-defender ajustable en caliente** (~100 ms); acierto = stun 0.8 s + castigo ×2. | D27·05§4 | must |
| **B12** | **El «clink» del parry** (placeholder inconfundible, sincronizado al tick autoritativo, nunca se duckea). | D102 | must |
| **B13** | **Telegrafía frío=parreable / ámbar=no-parreable** (OKLCH en gamut P1, refuerza la animación). | D101·D98 | should |
| **B14** | *(stretch)* Un segundo ataque del mob **NO parreable** para probar el **dash defensivo** (i-frames). | D115 | could |

### EB4 · Validación en red

| ID | Historia | Refs | Prio |
|---|---|---|---|
| **B15** | **Harness de playtest** con ping inyectado 80/100/120 ms + ventana ajustable en caliente + **contadores observables** (hits validados/rechazados, ageMs de rewind) en el PerfHUD. | D114 | must |
| **B16** | **Anti-forja de timestamp** (desviación de reloj acotada; timestamp imposible rechazado). | D103 | must |
| **B17** | *(could)* **STUN/TURN en producción** para probar fuera de LAN. | P-T9 | could |

> **🚪 Gate F2·B (por tus ojos):** spawneas un mob cerca, lo golpeas y los golpes **conectan y pesan**
> con números correctos; el mob te ataca y **el parry de 9f se siente JUSTO a 80–120 ms** con el «clink»
> claro; el dash limpia lo no-parreable. **Riesgo nº1 retirado.**

---

## 🔴 F2·C — Diferido (el enemigo real + arena)

| ID | Historia |
|---|---|
| **C1** | **Lobo del claro canónico** — stats nv10 (320 HP / DEF 50), IA aggro (20/25 m)/leash (40 m)/persecución, telegraphs completos, salto de flanco no-parreable canónico. |
| **C2** | **Arena** — el claro del Reino Verde, suelo derivado del bioma + estación (D117); resolver el hueco «lobo solitario vs manadas». |
| — | *Jefe Colmillo Viejo → F3.* |

---

## Notas técnicas de arranque (de qué parte el código)

Estado real tras cerrar F1 (escaneo de código, S11) — lo que el combate **reutiliza** y lo que **falta**:

- **Reutilizar (patrones existentes, no reinventar):**
  - **Rewind** ya escrito: `Instance.stateAt(id, ageMs, out)` + anillo `HISTORY_LEN=32` + `LAG_COMP_MAX_MS=250` en [instance.ts](../apps/game-server/src/instance.ts). El combate solo lo *llama*.
  - **Puerta única de inputs** `enqueueInput` (validación/dedup/anti-cheat WS+RTC) — los inputs de ataque entran por el mismo sitio.
  - **Token-bucket `simBank`** como molde de recurso server-authoritative → la estamina.
  - **Colisión de círculos + deslizar** ([movement.ts](../packages/shared/src/net/movement.ts)) → base de alcance/hurtbox.
  - **Interpolación con velocidad del cable + `remoteRenderTime()`** (D147) — el telegraph y el timing del parry leen de aquí; **prohibido re-derivar velocidad de posición**.
  - **Regla `delta`** (D120): animar acumulando `delta` de `useFrame`, jamás `elapsedTime`.
  - **`lod.ts`** (D142): todo detalle-por-distancia futuro (incluida fauna/mobs) lo lee — prohibido hardcodear metros.
- **Falta (gaps para el combate):** entidades no-jugador (mobs) · campos hp/estamina/acción en el protocolo (subir a v14) · opcodes de combate en el codec · conectar `stateAt` al gameplay · geometría de golpe · FSM de acción con ventanas por frame · estamina/cooldowns server-side · HUD de combate · IA (→ F2·C).
- **Divergencias con los docs** (el código real manda): protocolo real = **v13** (no «v9» del README) · paquetes `@polyheim/*` (no `@osia/*`) · **cap de rewind 250 ms** en código vs ~150 ms en doc 22 §4 (reconciliar) · el frame-data se autoría a **60 fps** pero la sim corre a **20 Hz** → **el hueco central que F2·A cierra** con resolución sub-tick por timestamp.

## Decisiones abiertas que tocan F2 (detalle en [`preguntas-abiertas.md`](preguntas-abiertas.md) §F2)

- **🔴 P-C11** — modelo de reconciliación del parry en red (research en curso) → **F2·B [B9]**.
- **🟠 P-C12** — daño provisional del mob (156 vs 135) → **F2·B**.
- **🟠 P-C7** — super-armor / duración del hit-flinch del mob → **F2·B [B6/B10]**.
- **🟠 P-C13** — binding de input parry vs dash → **F2·A [A1]**.
- **🟢 P-C14** — ¿autocuración (poción) en el feel-test? → **F2·A/B**.
- **🟢 P-C15** — evento de muerte limpio del mob → **F2·B**.
- **🟢 (diferido)** — arena + «lobo solitario vs manadas» → **F2·C**.

## Anti-alcance (recordatorio, D97)

NO entra en F2: otras armas (Arco/Hacha=F3, Bastón/Shurikens/Lanza=F4) · activas/ulti/Colmillo pleno de la
Espada (F3) · el jefe y el élite (F3) · proyectiles (F3 — pero la resolución de hits NO se cablea
«melee-only») · party/reanimación (F3) · PvP (el balance de F2 ES el único, D96) · progresión/loot/maestría/oro ·
IA de manada (F2 es 1v1) · sonido general (→F1.5, salvo el «clink») · **banco de construcción F-B** (pista
paralela independiente; su gate no bloquea el combate).
