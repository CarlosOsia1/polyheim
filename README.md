# POLYHEIM ONLINE

> MMORPG de acción low-poly por pisos, heredero visual y atmosférico de **El Mundo** de OSIA
> (el prototipo que valida la tecnología vive en `d:\Workspace\OSIA`).
> **Fase actual: F1 — FUNDACIONES DE CÓDIGO (D104).** La biblia está completa (27/27);
> este repo es ahora el **monorepo del juego**: `apps/` + `packages/` + `docs/` (D105).

## El monorepo (desde S4)

- `packages/atmosphere` — motor de cielo/clima/estaciones (puro, extraído del prototipo).
- `packages/terrain` — generación procedural determinista (pura; golden tests bit-exactos).
- `packages/shared` — contrato de red (protocolo binario v9) + movimiento compartido.
- `apps/game-server` — servidor autoritativo (Node + ws, tick 20 Hz, AOI). `pnpm dev` → :2567.
- `apps/game-client` — cliente Vite + React + R3F (WebGPU→WebGL2). `pnpm dev` → :5173.
- Toolchain: pnpm workspaces + turbo + TypeScript. `pnpm install && pnpm test` en la raíz;
  `pnpm verify` en game-server (protocolo E2E). Electron: pendiente en F1 (D106).
- **Gate de paridad (D104):** OSIA y Polyheim lado a lado deben sentirse el mismo mundo.

## Qué es esto

La **Biblia del Juego**: una colección de documentos de diseño (GDD + TDD + Art Bible +
hojas de balance) al estilo de un estudio profesional. Cada sistema tiene su documento y
cada documento crece hasta el nivel de detalle necesario (daño exacto, frames, cooldowns,
números de balance).

## Cómo trabajamos

- **Carlos** = director creativo. Da la visión, decide, aprueba.
- **Claude** = Lead Game Designer + editor de la biblia. Cuestiona, critica, detecta huecos
  e inconsistencias, propone alternativas, cuida el balance y mantiene los documentos.
- **Regla de oro: ninguna decisión es definitiva.** No nos enamoramos de las ideas; nos
  enamoramos de que el juego sea divertido.
- Toda decisión queda en [`docs/registro-decisiones.md`](docs/registro-decisiones.md).
- Toda duda pendiente queda en [`docs/preguntas-abiertas.md`](docs/preguntas-abiertas.md).
- Los documentos son la **fuente de verdad**; la memoria de la conversación no lo es.

## Índice de la biblia

| Doc | Contenido | Estado |
|---|---|---|
| [00 Filosofía](docs/00-filosofia.md) | Pilares y reglas de diseño | ✍ Base escrita |
| [01 Visión general](docs/01-vision-general.md) | Qué es el juego | ✍ Base escrita |
| [02 Mundo y pisos](docs/02-mundo-y-pisos.md) | Los 5 reinos de v1 tematizados (Cumbres, Cenizo), 10 niveles/piso cap 50, nunca clima perpetuo (D90–D93) | ✍ Consolidado S3 |
| [🗺 Piso 1 «Reino Verde»](docs/mundo/piso-01-reino-verde.md) | **Primer layout completo** (Albor, la Senda, el Cubil, el portal) | ✅ Aprobado por Carlos |
| [🏘 P1 Asentamientos y POIs](docs/mundo/piso-01-asentamientos-y-pois.md) | Albor por dentro, 17 NPCs canónicos, ~330 parcelas, 9 POIs menores (D67–D69) | ✅ Aprobado por Carlos |
| [03 Generación procedural](docs/03-generacion-procedural.md) | Semilla-madre, máscara circular, hidrología semi-manual, pipeline de stamps (D99) | ✍ Base aprobada S3 |
| [04 Biomas, clima y atmósfera](docs/04-biomas-clima-atmosfera.md) | Clima OSIA tal cual (escaso/ceremonioso), «afecta lo natural, no stats», estaciones por semana real, biomas P1 (D100) | ✍ Base aprobada S3 |
| [05 Combate](docs/05-combate.md) | Núcleo de combate + **números base v0.4** (fórmula, estamina, parry, bestiario) | ✍ Base numérica aprobada |
| [06 Armas](docs/06-armas.md) | Filosofía MOBA, kits, roster + [método héroe→arma](docs/armas/metodo.md) y [catálogo de 50 héroes](docs/armas/catalogo-ml.md) | ✍ Roster v1 decidido |
| [⚔ Arco «Cuerdaluna»](docs/armas/arco.md) | **Primera ficha de arma completa** (kit, frames, maestría, balance) — LA plantilla | ✅ Aprobada por Carlos |
| [⚔ Espada «Filosangre»](docs/armas/espada.md) | Segunda ficha: el ARMA PATRÓN (duelista, Colmillos, Marea Carmesí) | ✅ Aprobada por Carlos |
| [🪓 Hacha «Tajo Errante»](docs/armas/hacha.md) | Tercera ficha: la reina de los packs (Inercia, Lanzamiento Errante) — concepto propio [F] | ✅ Aprobada «por ahora» |
| [⚡ Bastón «Tempestario»](docs/armas/baston.md) | Cuarta ficha: marcar→detonar (Conducción, Orbe, Ira del Trueno) — dificultad ★4 | ✅ Aprobada por Carlos |
| [🌀 Shurikens «Corona de Acero»](docs/armas/shurikens.md) | Quinta ficha: erosión (Fisura, Corona Danzante, Corte Final) — híbrido ★3 | ✅ Aprobada por Carlos |
| [🐉 Lanza «Asta del Dragón»](docs/armas/lanza.md) | Sexta ficha: el pasillo de los 3,8 m (Ráfaga del Dragón, Voltereta, la Cosecha) — ★2 | ✅ Aprobada por Carlos |
| [07 Maestría](docs/07-maestria.md) | **Capa universal de maestría**: cadencia por tiempo, XP por kill, pruebas M10/M30/M50, expresión (D59–D62) | ✍ Base aprobada S3 |
| [08 Enemigos e IA](docs/08-enemigos-e-ia.md) | **Bestiario P1 completo** (13 especies + la Loba Blanca), arquetipos, los Susurros, IA, spawning (D63–D66) | ✍ Base aprobada S3 |
| [09 Jefes](docs/09-jefes.md) | Estructura de jefes + plantilla de ficha (D38–D40, D43) | ✍ Estructura decidida |
| [🐺 Jefe P1 «Colmillo Viejo»](docs/jefes/piso-01-alfa.md) | **Primera ficha de jefe completa** (3 fases, el Cubil, Reanimación) — la plantilla | ✅ Aprobada por Carlos |
| [10 Progresión](docs/10-progresion.md) | **Filosofía de progresión: la moneda única** (D54–D58, P-P1 saldada) | ✅ Aprobada «por ahora» |
| [11 Parties e instancias](docs/11-parties-e-instancias.md) | Formación social, loot personal, puerta abierta al intento (D70–D73) | ✍ Base aprobada S3 |
| [12 Economía y comercio](docs/12-economia-y-comercio.md) | Oro único, fuentes/sumideros, mercado por piso, mantenimiento de parcelas, T3 (D74–D77) | ✍ Base aprobada S3 |
| [13 Parcelas y construcción](docs/13-parcelas-y-construccion.md) | **v2 REBUILD desde 0**: dos capas (modular sockets + libre), sets por reino, materiales+oro, anti-lag/anti-obsceno re-montados (D83–D86) | ✍ v2 aprobada S3 |
| [14 Gremios](docs/14-gremios.md) | Identidad pura, 50 miembros, sin banco/progresión (D94) | ✍ Base aprobada S3 |
| [15 Social, chat y voz](docs/15-social-chat-voz.md) | Canales, amigos, emotes, burbujas, moderación base (D95) | ✍ Base aprobada S3 |
| [16 PvP y duelos](docs/16-pvp-duelos.md) | Duelo a 1 HP en cualquier exterior, UN solo balance PvE (D96) | ✍ Base aprobada S3 |
| [17 Inventario, objetos y loot](docs/17-inventario-objetos-loot.md) | Rarezas suaves, «las armas no son loot», tablas de 4 líneas, pity oculto (D87–D88) | ✍ Base aprobada S3 |
| [18 Crafting](docs/18-crafting.md) | Nodos deterministas, recolección directa, recetas v1, taller público (D89) | ✍ Base aprobada S3 |
| [19 UI/UX](docs/19-ui-ux.md) | HUD que respira, mapa que se dibuja (sin radar), daño discreto, sin mando v1, onboarding hacer-no-leer (D98) | ✍ Base aprobada S3 |
| [20 Sonido y música](docs/20-sonido-musica.md) | Música escasa y ceremonial, audio como información, el «clink» del parry (D102) | ✍ Base aprobada S3 |
| [21 Arte y atmósfera visual](docs/21-arte-y-atmosfera-visual.md) | Art Bible: avatares ligeros, VFX contenidos, telegrafía visual, glifos, acentos por reino (D101) | ✍ Base aprobada S3 |
| [22 Arquitectura técnica](docs/22-arquitectura-tecnica.md) | TDD: 150–250/piso + canales, NA-Este, G1/G2 ratificadas, presupuestos no negociables (G5–G6) | ✍ Base aprobada S3 |
| [23 Seguridad y anticheat](docs/23-seguridad-anticheat.md) | Cliente hostil/servidor verdad, anomalías, sanciones de dos vías (D103) | ✍ Base aprobada S3 |
| [24 Roadmap y alcance](docs/24-roadmap-y-alcance.md) | Fases F0–F6 con gates medibles, slice = Espada+Arco+Hacha, banco de construcción paralelo, anti-alcance (D97) | ✍ Base aprobada S3 |
| [⛔ 25 Guía de misterio INTERNA](docs/25-guia-misterio-interna.md) | A15: las 3 verdades, glifos, reglas de siembra — **jamás se cuenta** | ✅ Aprobada por Carlos |
| [Registro de decisiones](docs/registro-decisiones.md) | TODO lo decidido, con estado | ✍ Vivo |
| [Preguntas abiertas](docs/preguntas-abiertas.md) | TODO lo pendiente de decidir | ✍ Vivo |

## Siguiente paso (al abrir la próxima sesión)

**✅ DOBLE HITO S2 (2026-07-09): el JEFE «COLMILLO VIEJO» y el LAYOUT DEL PISO 1
están APROBADOS** — la vertical slice (A11) ya tiene su mundo Y su jefe en papel:
- `docs/jefes/piso-01-alfa.md` (D42 ✅) + estructura de jefes (D38 sub-mundo
  instanciado · D39 wipe «solo el viaje», T7 ✅ · D40 Reanimación · D43 sin antesala).
- `docs/mundo/piso-01-reino-verde.md` (D52 ✅) + estructura de pisos (D44 20 km² ·
  D45 anillos, P-M7 ✅ · D46 nado, P-M4 ✅ · D47 una-altura/cuevas, P-M5 ✅ · D48
  asentamientos · D49 borde niebla · D50 4 escalones · D51 portal gratis).
- La carpeta ya se renombró a `polyheim` ✅.

**La guía de misterio también quedó APROBADA en S2** (D53 ✅, doc 25 ⛔ interna):
las 3 verdades (el Jardín/los Restos/el Brote), 16 glifos en 5 familias, los 3 NPCs
teóricos del P1 — TRIPLE hito de sesión (jefe + layout + misterio).

**Y la filosofía de progresión quedó APROBADA «por ahora»** (D54–D58 ✅): la regla
de la moneda única, T8 resuelta, cap ligado al piso techo, arma inicial libre + 2.ª
por prueba M10, sin catch-up. **P-P1 🔴 (la última deuda roja) está SALDADA** —
CUÁDRUPLE hito de sesión: jefe + layout + misterio + progresión.

**✅ S3 (2026-07-10): TRIPLE hito — MAESTRÍA, BESTIARIO y el P1 COMPLETO EN PAPEL:**
- **07-Maestría** (D59–D62, P-P7 ✅): cadencia por TIEMPO (resuelta la
  contradicción «>2 niveles» vs fichas S1; hitos universales M10/M34/M42/M46) ·
  XP por kill ponderado · prueba M10 «mini-M30» por arma · ritmo rápido (M10 1.ª
  sesión · M38 ~8–10 h · M50 ~20–25 h; el endgame es la COLECCIÓN).
- **08-Enemigos** (D63–D66): fauna + los Susurros (Fanal/Velo/Brizna — pistas
  vivas, una por verdad, RATIFICADAS) · 13 especies con nombres canónicos · sin
  escalado + respawn por presión · noche = buff + exclusivas · la Loba Blanca.
- **P1 Asentamientos y POIs** (D67–D69, P-M9 ✅, P-S3 parcial): Albor por dentro,
  17 NPCs canónicos (6 maestros: Iria/Bran/Ferra/Nublo/Silba/Landro), ~330
  parcelas (160/80/90), 9 POIs (3 de misterio: Piedras Contadas V1 · Escalera a
  Nada V2 · Claro Redondo V3). **La vertical slice (A11) tiene TODO su contenido
  definido en papel.**
- **11-Parties** (D70–D73, P-S1 ✅ del todo): formación social + tablón LFG (sin
  matchmaking) · loot personal + XP sin split · puerta ABIERTA al intento del
  jefe (late-join, desconexión 2 min, crédito D40 intacto) · sin mecánica de
  nivel dispar. El 09 quedó enlazado (la Loba = arquetipo mini-jefe global).
- **12-Economía** (D74–D77, P-P6 ✅ estructura, T3 ✅, F5 ✅, F10 ✅): oro único
  (+ costo de muerte 10 % del oro en bolsa — D16 completada) · mercado por piso
  a precio fijo · mantenimiento suave sin pérdida de obra · B2P + cosméticos
  post-v1 con regla dura (cero poder/territorio). Tabla de tensiones de la
  filosofía actualizada (T3/T5/T6 → ✅).
- **13-Parcelas y construcción — v2, REBUILD desde cero** (D78–D86, P-S3 ✅,
  P-T3 ✅): Carlos pidió rehacer el sistema desafiando TODO. Sobrevivieron al
  juicio: parcelas físicas (D86, más canónicas que antes) y las protecciones
  (D79 auto-velado + sin texto libre · D80 altura por distrito · D82 anti-lag:
  slider de cliente, gate del «distrito del infierno» a 60 fps en G4 = gama
  media 2018). Cambió de raíz: **paradigma de DOS CAPAS** (estructura modular
  con sockets + decoración paramétrica libre, D83 — reemplaza F8/F9) · **sets
  de materiales por reino** (D84 — reemplaza F13; el gamut sobrevive) ·
  **costo en materiales + oro** (D85 — el ladrillo se paga con mundo).
- 🟡 menores: valores de XP y criterios M10 (doc 07), números por especie (doc
  08), precios ancla (doc 12), tarifas del catálogo (doc 13), pase de escritura
  de líneas de NPCs, nombre de la taberna, P-P8.

- **17-Inventario/loot + 18-Crafting** (D87–D89, P-P3/P-P4/P-P5 ✅ COMPLETAS):
  3 rarezas suaves (+0/+10/+20 %) · sin durabilidad · **las armas no son loot**
  (cierra la pregunta del doc 06) · pity suave oculto · tablas de 4 líneas ·
  nodos deterministas con recolección directa sin herramientas · taller público
  + banco de parcela · sin profesiones v1 · comida solo fuera de combate.

- **02-Mundo y pisos consolidado** (D90–D93, P-M8 ✅): **el arco de v1.0 quedó
  tematizado entero** — Verde → Helado → Árido → **Cumbres** → **Cenizo**;
  **10 niveles por piso, cap v1 = 50** (D91 reemplaza D55 — misma curva de
  poder: N50 nuevo = N20 viejo, el P1 y su aritmética intactos); **nunca clima
  perpetuo** (D92); sin eventos de mundo en v1 (D93).

- **Sociales cerrados** (D94–D96, P-S2 ✅): gremios de identidad pura (50, sin
  banco/progresión) · canales + amigos + 12 emotes + burbujas del prototipo ·
  duelo a 1 HP en cualquier exterior con **un solo balance: el PvE**.

- **24-Roadmap** (D97): fases F0–F6 con gates medibles; primer jugable =
  Espada+Arco+Hacha + Colmillo Viejo; construcción en banco paralelo (el gate
  anti-lag corre temprano sin bloquear el combate); **anti-alcance explícito**
  (~20 NO-features vinculantes); sin fechas por honestidad.

- **19-UI/UX** (D98): brújula + mapa que se dibuja (sin radar jamás) · daño
  discreto con toggle · HUD que respira · sin mando en v1 · onboarding
  hacer-no-leer (el anillo A1 es el tutorial) · mute de una pulsación ·
  accesibilidad no opcional.

- **22-TDD** (G5–G6, P-T4/P-T5 ✅, G1/G2 ratificadas): 150–250 jugadores por
  piso + canales con mundo persistente ÚNICO · región NA-Este/Miami · celdas
  dormidas · persistencia (el mundo NO se persiste: se regenera, G2) · voz P2P
  con gating AOI → SFU post-v1 · presupuestos no negociables (§10).

- **03/04/21 cerrados** (D99–D101): semilla-madre + stamps + hidrología
  semi-manual · el clima de OSIA TAL CUAL («afecta lo natural, no stats», con
  la regla técnica niebla→AOI) · estaciones por semana real · Art Bible
  (avatares ligeros, VFX que nunca tapan telegraphs, el código
  frío=parreable/ámbar=no).

- **20-Sonido y 23-Anticheat cerrados** (D102–D103): música escasa y
  ceremonial + audio como información (el «clink» del parry se prototipa en
  F2) · doctrina cliente-hostil + validación total + sanciones de dos vías
  (conducta escalada / integridad permaban directo).

## 🏛 LA BIBLIA ESTÁ COMPLETA: 27/27 — y F1 ARRANCA EN S4 (D104)

**Carlos dio la orden: la próxima sesión SE PROGRAMA.** El protocolo completo
vive en `CLAUDE.md` §⚡Protocolo de F1. Resumen para S4:

1. **Leer OSIA** (`d:\Workspace\OSIA`): `packages/terrain` → `packages/
   atmosphere` (se reusa TAL CUAL, D100) → `packages/shared` →
   `apps/world-server` / `apps/world-client`.
2. **Confirmar la estructura 🟡** con Carlos: este repo como monorepo del juego
   (`apps/game-client` · `apps/game-server` · `packages/*` + `docs/`).
3. **Primer objetivo — EL GATE DE PARIDAD (D104, palabras de Carlos):**
   *«abrir OSIA y abrir este juego y ver que la atmósfera es la misma, la
   generación del mundo, el game feeling, los colores, los biomas, el cielo,
   el clima — todo eso que sea el mismo»*. El Reino Verde generándose con su
   semilla, la atmósfera de El Mundo corriendo idéntica, lado a lado.
4. Presupuestos doc 22 §10 desde la línea 1; tests dorados de determinismo.

**Deudas de diseño en paralelo** (no bloquean F1): recalibración D91 (F4) ·
P-C7 super-armor · P-I4 rating · líneas de NPCs · glifos (doc 21 §4) ·
layouts P2–P5 (F6). 🎉

Deuda visible: el `git commit`/`push` del cierre de S3 (lo hace Carlos — el
commit `554ac60` cubrió hasta crafting; quedan el bloque de mundo D90–D93 y
los sociales D94–D96).

## Referencias

- Prototipo técnico: `d:\Workspace\OSIA` (apps/world-client, apps/world-server,
  packages/terrain, packages/atmosphere, packages/shared).
- Conversación fundacional: [`first chat text context.txt`](first%20chat%20text%20context.txt).
