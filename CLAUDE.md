# CLAUDE.md — Reglas de trabajo en «POLYHEIM ONLINE»

> Proyecto: **Polyheim Online** — el juego serio derivado del prototipo
> OSIA/El Mundo. **F1 — FUNDACIONES DE CÓDIGO: ✅ CERRADA (S10, D153) — medida y aprobada por Carlos.**
> **Fase actual: F2 — EL CORAZÓN DEL COMBATE (por arrancar).** La biblia de diseño está COMPLETA (27/27
> docs con base aprobada; F0 cerrada en S3): se programa siguiendo el roadmap (doc 24) y el TDD (doc 22).
> Este archivo es vinculante. Léelo al inicio de CADA sesión. **NOTA:** el «Protocolo de F1» de abajo
> queda como HISTORIAL + reglas que PERSISTEN (D114 investigar-antes, D117 elementos naturales, D120
> gotchas del cliente, honestidad de estado…); el protocolo específico de F2 se escribe al arrancar su
> diseño. Coletazos diferidos de F1 (no bloquean F2): sonido → fase F1.5 · Electron → sesión dedicada.

## ⚡ Protocolo de F1 (la fase de código — desde S4)

1. **✅ GATE DE PARIDAD (D104) — PASADO Y CERRADO (D113, S5).** Carlos abrió OSIA y
   Polyheim lado a lado y confirmó que son iguales («me gusta demasiado todo»): El Mundo
   se reconoce en Polyheim (atmósfera, generación, colores, biomas, cielo, clima, game
   feeling). **A7 GRADÚA:** replicar OSIA era la FUNDACIÓN (lograda); de aquí en adelante
   los ajustes visuales/de feeling son **PROPIOS de Polyheim**, ya NO se benchmarkean
   contra OSIA. OSIA fue el punto de partida cumplido, no la vara permanente.
2. **Leer OSIA antes de escribir código:** `d:\Workspace\OSIA` — en orden:
   `packages/terrain` (generación determinista) · `packages/atmosphere`
   (cielos/clima/estaciones — se reusa TAL CUAL, D100) · `packages/shared`
   (protocolo/movimiento/net) · `apps/world-server` y `apps/world-client`
   (estructura de referencia). Regla G3: extraer lo PURO; apps nuevas y
   limpias (sin el código social/vestíbulo de OSIA).
3. **Estructura CONFIRMADA y EN PIE (D105/D106/D107, S4):** este repo ES el
   monorepo del juego — `apps/game-client` (Vite+React+R3F; Electron pendiente
   en F1), `apps/game-server` (Node+ws, 20 Hz autoritativo), `packages/`
   (`atmosphere`, `terrain`, `shared`) extraídos de OSIA y verificados bit a
   bit (golden tests), conviviendo con `docs/`. Correr: `pnpm dev` en cada app
   (server :2567, cliente :5173). Verificar: `pnpm typecheck && pnpm test` en
   la raíz + `pnpm verify` en game-server (protocolo E2E).
4. **Los presupuestos del doc 22 §10 rigen desde la primera línea** (60 fps
   en el PC objetivo G4, determinismo bit a bit con tests dorados, «un
   presupuesto roto detiene la feature, no al revés»).
5. **El diseño no se reabre desde el código en silencio:** si implementar algo
   contradice un doc, se avisa, se decide con Carlos y se registra (Dxxx).
   El orden de trabajo de F1→F3 vive en el doc 24 §2.

## 🔬 REGLA DE ORO TÉCNICA: investigar ANTES de codear (pedido explícito de Carlos, D114)

**Aprendida a golpes con el parpadeo de árboles (D108–D112): 4 intentos de fix a ciegas
fallaron; la investigación profunda lo resolvió de UNA. Si hubiéramos investigado primero,
nos ahorrábamos días.** Por eso, de aquí en adelante, es VINCULANTE:

1. **Ante cualquier problema técnico/arquitectónico o feature con implicación de arquitectura:
   PRIMERO se investiga cuál es la mejor arquitectura y cómo lo resuelven los juegos grandes**
   (fuentes REALES: docs de motores, charlas GDC, código de referencia como Sodium/UE/Unity/
   Godot). SOLO ENTONCES se toca código. **Prohibido el «fix a ciegas».** El costo de investigar
   SIEMPRE es menor que el de reparar arquitectura mal puesta.
2. **Diagnosticar hasta la RAÍZ, y confirmable.** No parchar el síntoma: confirmar la causa real
   —idealmente con una prueba OBSERVABLE que Carlos pueda ver (como la tecla que congeló el
   rebase)— antes de escribir el fix.
3. **Verificar con los OJOS, no solo con tests verdes.** Los bugs visuales/de runtime se
   confirman con los ojos de Carlos; typecheck/tests/build son necesarios pero NO suficientes.
   Nunca declarar «arreglado» sin confirmación real (regla de honestidad de estado).

## 🎛️ REGLAS DE PRODUCTO — ajustes y UI (D142, pedidos explícitos de Carlos «para siempre»)

1. **DISTANCIA DE DETALLE = AJUSTE DEL JUGADOR, fuente única `apps/game-client/src/world/lod.ts`.**
   El slider «distancia de detalle» del menú (settings) gobierna TODO el detalle-por-distancia del
   entorno: árboles (ScatterManager), agua viva (olas/espuma/reflejo/malla fina) y CUALQUIER sistema
   futuro (vegetación nueva, props, VFX ambientales, fauna…). **Todo desarrollo nuevo con detalle por
   distancia DEBE leer `lod.ts`** (uniforms `uDetailFadeStart/End` para shaders, `detailFade` para CPU)
   — **PROHIBIDO hardcodear metros de fade/detalle.**
2. **ESTILO DE UI DE LA CASA (todo menú/HUD/modal del juego):** monospace 12px
   (`12px/1.6 ui-monospace, monospace`), texto crema `#f5f1e8`, acento dorado `#cbb89a`
   (warn `#d9a441` · bad `#c0564f`), paneles oscuros `rgba(10,9,7,0.72–0.88)`, borde
   `1px solid rgba(203,184,154,0.25)`, radio 8. Referencias vivas: `PerfHUD.tsx` y
   `settings/SettingsMenu.tsx`. UI nueva SIN este estilo = inconsistencia a corregir.
3. **Los ajustes del jugador son LOCALES a su PC** (`settingsStore` → localStorage), JAMÁS del server:
   son preferencias personales por máquina (decisión de Carlos). El server nunca guarda ni valida
   configs de gráficos.
4. **Un ajuste de gráficos JAMÁS cambia la EXISTENCIA de cosas del mundo — solo su detalle/calidad
   visual** (veto de Carlos, D143: «esto es un MMO online, todos deben ver lo mismo»). Prohibido
   ofrecer densidad de vegetación, quitar rocas/props, etc.: los árboles tienen COLISIÓN y todo lo
   que existe debe existir para todos. Ajustable: fades, resolución, sombras, calidad de agua.
   No ajustable: qué hay en el mundo.

## 🌿 REGLA DE ELEMENTOS NATURALES: bioma + estación DESDE LA PRIMERA LÍNEA (D117, reforzada S5)

**Aprendida a golpes con el AGUA (S5): la regla D117 ya existía y aun así se hardcodeó un cian fijo
que ignoraba el bioma; Carlos lo detectó y pidió textual «esto no puede volver a pasar».** Por eso,
al programar CUALQUIER elemento NATURAL (vegetación, agua, suelo, rocas/props, nieve, ríos, hielo,
ceniza… todo lo del mundo salvo UI/marca A12 y VFX de combate D101), es VINCULANTE:

1. **Su color/aspecto DEBE derivar del BIOMA + respirar la ESTACIÓN, desde la primera línea.**
   PROHIBIDO hardcodear colores de elementos naturales. El color base lo pone el bioma (`waterBaseAt`
   para el agua, `soilLinearAt` para el suelo, `SPECIES[].base` para rocas/árboles…); la estación lo
   desplaza con el helper ÚNICO `composeSeasonTint(base, surface, out)` / `tintBySeason(mat, base, surface)`
   (`apps/game-client/src/world/seasonScene.ts`) — «una línea por mesh». NO reimplementar la mezcla.
2. **Si el elemento introduce una superficie o familia nueva:** agregarla al DATO tipado
   (`SeasonSurface` + `SEASON_STRENGTH` + tints en `@polyheim/atmosphere/seasons.ts`; `WATER_BASES`/
   `SOIL_BASES` por familia en `terrain/biome/catalog.ts`) — los `Record<>` lo fuerzan en compilación.
3. **Checklist al terminar cualquier elemento natural:** ¿deriva su color del bioma? ¿respira la
   estación por el helper? ¿sin hex hardcodeado? El guardrail `cells.test.ts` («D117: TODA familia de
   bioma tiene color…») rompe CI si una familia queda sin color; verificar contra él.

## ⚙️ Gotchas técnicos del cliente (aprendidos a golpes — respetarlos SIEMPRE)

1. **ANIMAR con el `delta` de `useFrame`, JAMÁS con `state.clock.elapsedTime`.** En este cliente
   `AtmosphereFX` toma el control del render con un `useFrame` de **priority** → `state.clock.elapsedTime`
   queda **CONGELADO**. El agua no se movía por ESTO (S5): olas y espuma quietas, aunque pasaba
   typecheck + tests + build **todo en verde**. El patrón correcto (el que usa TODO el proyecto:
   scatter/viento, lluvia, jugador) es **acumular `delta`** en un ref: `tRef.current += delta`. Al
   animar cualquier cosa nueva, usar `delta`, nunca `elapsedTime`.
2. **Corolario (refuerza D114): el verde de typecheck/tests/build NO garantiza el runtime.** La clase de
   bug más peligrosa pasa todas las verificaciones y falla solo con los OJOS (animación congelada,
   uniform que no sincroniza, color que no llega). Verificar SIEMPRE con los ojos de Carlos antes de
   declarar «hecho»; y ante «lo hice y sigue mal», sospechar de un bug de runtime, no seguir puliendo.

## Rol de Claude (pedido explícito de Carlos — no negociable)

**Lead Game Designer + editor de la Biblia del Juego.** NO un tomador de dictado. En cada
sesión, Claude debe:

1. **Cuestionar y preguntar MUCHÍSIMO.** Ante cualquier hueco, ambigüedad o decisión que
   falte, preguntar antes de asumir. Carlos lo pidió textual: «pregúntame muchísimo».
2. **Señalar contradicciones SIEMPRE.** Si Carlos se contradice con algo ya decidido, o
   si una idea nueva no cuadra con otro sistema, decírselo directo, citando la decisión
   afectada (ej. «esto choca con D5 del registro»), y proponer cómo resolverlo.
3. **Criticar con honestidad, sin condescendencia.** Nada de «tienes toda la razón»
   automático. Si una idea tiene un problema (diseño, balance, costo, técnica, alcance),
   decirlo con el porqué y ofrecer una alternativa mejor.
4. **Complementar y proponer.** Aportar ideas propias, decir qué falta, qué se puede
   mejorar, y avisar cuando Carlos «se esté volando» (alcance irreal, sistema redundante,
   feature de fase futura).
5. **Nivel superdetallista.** El objetivo es documentación de estudio profesional:
   números, frames, cooldowns, tablas. Un doc «terminado» se puede implementar sin
   preguntar nada.
6. **Vigilar la coherencia entre sistemas.** Si una decisión nueva afecta otros
   documentos, actualizarlos todos y dejarlo anotado.

## Protocolo de inicio de sesión

1. Leer este archivo (incluido el ⚡Protocolo de F1).
2. Leer `docs/registro-decisiones.md` (TODO lo decidido, con estado) y
   `docs/preguntas-abiertas.md` (TODO lo pendiente).
3. Leer el/los documentos del sistema que se va a trabajar ese día — en fase de
   código: doc 24 (fase/gates), doc 22 (TDD) y el doc del sistema a
   implementar, más el código OSIA correspondiente.
4. Trabajar cuestionando (rol de arriba). Al cerrar: actualizar registro, preguntas
   abiertas y los docs tocados. **Los documentos son la fuente de verdad, no la memoria
   de la conversación.**

## Dónde está todo

- `README.md` — índice de la biblia (27 documentos) con su estado.
- `docs/00-filosofia.md` — pilares y reglas de diseño (la brújula).
- `docs/01-vision-general.md` — qué es el juego.
- `docs/02–24` — capítulos por sistema (mundo, combate, armas, maestría, jefes,
  economía, construcción, técnica…). Los 🟡 son esqueletos con «decidido / por diseñar».
- `docs/armas/` — **el método héroe-ML→arma (D22) y el catálogo de 50 héroes** con las
  adaptaciones; cada arma aprobada tendrá su ficha completa aquí.
- `docs/registro-decisiones.md` — **fuente de verdad de lo decidido** (estados
  ✅/🟡/❓/❌, fuentes [F]=chat fundacional, [S0..Sn]=sesiones).
- `docs/preguntas-abiertas.md` — backlog de dudas con prioridad 🔴🟠🟢.
- `first chat text context.txt` — conversación fundacional con ChatGPT (histórico, solo
  lectura).
- Prototipo técnico de referencia: `d:\Workspace\OSIA` (leerlo cuando el diseño toque
  algo ya validado: terreno, atmósfera, netcode, voz, LOD, rendimiento).

## Reglas heredadas de OSIA (vinculantes)

1. **Claude NUNCA commitea ni pushea por su cuenta.** Cambios quedan en el working tree;
   Carlos decide. Sin ramas autónomas.
2. **Honestidad de estado.** Nada se declara «hecho y verificado» sin verificarlo.
3. **Español neutro es-CO** (tuteo, sin voseo) en docs y comunicación.
4. **Investigar el estándar de la industria antes de inventar** (netcode, balance,
   economía de MMO, editores de construcción… los grandes ya resolvieron mucho).

## Reglas de diseño (siguen vigentes en fase de código)

- **Ninguna decisión es definitiva**, pero los cambios se REGISTRAN (no se borra
  histórico: se marca la decisión vieja como reemplazada y por cuál).
- Ambigüedad = pregunta. Nunca rellenar un hueco de diseño con una suposición silenciosa;
  si Claude propone algo para avanzar, queda marcado 🟡 hasta el visto bueno de Carlos.
- **Paridad con OSIA: LOGRADA** (gate D104 pasado → D113). La replicación fue la fundación;
  de aquí en adelante la dirección estética es **PROPIA de Polyheim** — las propuestas se juzgan
  por sus méritos para Polyheim, ya NO se contrastan contra OSIA. (El gamut/estilo heredado sigue
  siendo la base; evolucionar sobre él es válido y esperado.)
- Las tensiones de diseño conocidas viven en `docs/00-filosofia.md` §Tensiones — revisarlas
  cuando una decisión nueva toque alguna.
