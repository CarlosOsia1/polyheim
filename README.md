# POLYHEIM ONLINE

> MMORPG de acción low-poly por pisos, heredero visual y atmosférico de **El Mundo** de OSIA
> (el prototipo que valida la tecnología vive en `d:\Workspace\OSIA`).
> **Fase actual: DISEÑO Y DOCUMENTACIÓN. No se escribe código de juego todavía.**
> (Carpeta `likesao` = ruta histórica; renombrar a `polyheim` fuera de sesión.)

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
| [02 Mundo y pisos](docs/02-mundo-y-pisos.md) | Estructura macro: 4 escalones, anillos, portales (D44–D51) | ✍ Estructura decidida |
| [🗺 Piso 1 «Reino Verde»](docs/mundo/piso-01-reino-verde.md) | **Primer layout completo** (Albor, la Senda, el Cubil, el portal) | ✅ Aprobado por Carlos |
| [03 Generación procedural](docs/03-generacion-procedural.md) | Semillas, terreno, 2 capas | 🟡 Esqueleto |
| [04 Biomas, clima y atmósfera](docs/04-biomas-clima-atmosfera.md) | Biomas, estaciones, día/noche | 🟡 Esqueleto |
| [05 Combate](docs/05-combate.md) | Núcleo de combate + **números base v0.4** (fórmula, estamina, parry, bestiario) | ✍ Base numérica aprobada |
| [06 Armas](docs/06-armas.md) | Filosofía MOBA, kits, roster + [método héroe→arma](docs/armas/metodo.md) y [catálogo de 50 héroes](docs/armas/catalogo-ml.md) | ✍ Roster v1 decidido |
| [⚔ Arco «Cuerdaluna»](docs/armas/arco.md) | **Primera ficha de arma completa** (kit, frames, maestría, balance) — LA plantilla | ✅ Aprobada por Carlos |
| [⚔ Espada «Filosangre»](docs/armas/espada.md) | Segunda ficha: el ARMA PATRÓN (duelista, Colmillos, Marea Carmesí) | ✅ Aprobada por Carlos |
| [🪓 Hacha «Tajo Errante»](docs/armas/hacha.md) | Tercera ficha: la reina de los packs (Inercia, Lanzamiento Errante) — concepto propio [F] | ✅ Aprobada «por ahora» |
| [⚡ Bastón «Tempestario»](docs/armas/baston.md) | Cuarta ficha: marcar→detonar (Conducción, Orbe, Ira del Trueno) — dificultad ★4 | ✅ Aprobada por Carlos |
| [🌀 Shurikens «Corona de Acero»](docs/armas/shurikens.md) | Quinta ficha: erosión (Fisura, Corona Danzante, Corte Final) — híbrido ★3 | ✅ Aprobada por Carlos |
| [🐉 Lanza «Asta del Dragón»](docs/armas/lanza.md) | Sexta ficha: el pasillo de los 3,8 m (Ráfaga del Dragón, Voltereta, la Cosecha) — ★2 | ✅ Aprobada por Carlos |
| [07 Maestría](docs/07-maestria.md) | Maestría por arma, pruebas | 🟡 Esqueleto |
| [08 Enemigos e IA](docs/08-enemigos-e-ia.md) | Bestiario, comportamiento | 🟡 Esqueleto |
| [09 Jefes](docs/09-jefes.md) | Estructura de jefes + plantilla de ficha (D38–D40, D43) | ✍ Estructura decidida |
| [🐺 Jefe P1 «Colmillo Viejo»](docs/jefes/piso-01-alfa.md) | **Primera ficha de jefe completa** (3 fases, el Cubil, Reanimación) — la plantilla | ✅ Aprobada por Carlos |
| [10 Progresión](docs/10-progresion.md) | **Filosofía de progresión: la moneda única** (D54–D58, P-P1 saldada) | ✅ Aprobada «por ahora» |
| [11 Parties e instancias](docs/11-parties-e-instancias.md) | Grupos, instancias privadas | 🟡 Esqueleto |
| [12 Economía y comercio](docs/12-economia-y-comercio.md) | Dinero, mercado, comercio | 🟡 Esqueleto |
| [13 Parcelas y construcción](docs/13-parcelas-y-construccion.md) | Terrenos, construcción paramétrica | 🟡 Esqueleto |
| [14 Gremios](docs/14-gremios.md) | Gremios | 🟡 Esqueleto |
| [15 Social, chat y voz](docs/15-social-chat-voz.md) | Chat por piso, voz, privados | 🟡 Esqueleto |
| [16 PvP y duelos](docs/16-pvp-duelos.md) | Duelos consentidos | 🟡 Esqueleto |
| [17 Inventario, objetos y loot](docs/17-inventario-objetos-loot.md) | Items, drops, equipo | 🟡 Esqueleto |
| [18 Crafting](docs/18-crafting.md) | Crafteo | 🟡 Esqueleto |
| [19 UI/UX](docs/19-ui-ux.md) | Interfaz, HUD, controles | 🟡 Esqueleto |
| [20 Sonido y música](docs/20-sonido-musica.md) | Paisaje sonoro, música | 🟡 Esqueleto |
| [21 Arte y atmósfera visual](docs/21-arte-y-atmosfera-visual.md) | Art Bible — herencia de El Mundo | 🟡 Esqueleto |
| [22 Arquitectura técnica](docs/22-arquitectura-tecnica.md) | TDD — stack, red, servidor | 🟡 Esqueleto |
| [23 Seguridad y anticheat](docs/23-seguridad-anticheat.md) | Server-authoritative, abuso | 🟡 Esqueleto |
| [24 Roadmap y alcance](docs/24-roadmap-y-alcance.md) | Hitos, orden de construcción | 🟡 Esqueleto |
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

**Candidatos para la próxima sesión (en orden recomendado):**
1. **07-Maestría**: la curva completa nivel a nivel (1–50, «nada >2 niveles sin
   desbloqueo jugable»), el formato de las pruebas (P-P7) y la prueba M10 de
   graduación (D56) — hereda todas las reglas ya aprobadas.
2. **08-Enemigos**: bestiario completo del P1 (arquetipos, la Loba Blanca, mobs
   nocturnos B16, spawning/respawn por presión — el layout ya lo pide).
3. **POIs menores del P1** (~8–10, etiquetados en la guía de misterio §6) — o el
   detalle de Albor (distritos, parcelas, NPCs P-M9).
4. Deudas menores: tensión T3 (sostenibilidad B2P → doc 12), verificación externa
   ligera de shurikens/lanza (con contexto RESUMIDO).

Deuda visible: el `git commit`/`push` de S2 (lo hace Carlos).

## Referencias

- Prototipo técnico: `d:\Workspace\OSIA` (apps/world-client, apps/world-server,
  packages/terrain, packages/atmosphere, packages/shared).
- Conversación fundacional: [`first chat text context.txt`](first%20chat%20text%20context.txt).
