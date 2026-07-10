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
| [02 Mundo y pisos](docs/02-mundo-y-pisos.md) | Pisos, zonas, portales | 🟡 Esqueleto |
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
| [09 Jefes](docs/09-jefes.md) | Jefes de piso, instanciado Destiny | 🟡 Esqueleto |
| [10 Progresión](docs/10-progresion.md) | Nivel de personaje vs maestría | 🟡 Esqueleto |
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
| [Registro de decisiones](docs/registro-decisiones.md) | TODO lo decidido, con estado | ✍ Vivo |
| [Preguntas abiertas](docs/preguntas-abiertas.md) | TODO lo pendiente de decidir | ✍ Vivo |

## Siguiente paso (al abrir la próxima sesión)

**✅ HITO CUMPLIDO (2026-07-09): el ROSTER V1 está 100 % diseñado y aprobado** — las 6
fichas (`docs/armas/`: arco, espada, hacha, bastón, shurikens, lanza) + los números
base del combate (`docs/05-combate.md` v0.4). Primer commit hecho con permiso de
Carlos.

**Candidatos para la próxima sesión (en orden recomendado):**
1. **09-Jefes: el JEFE DEL PISO 1 completo** — con los números v0.4 y el bestiario ya
   se puede diseñar de verdad (vida 7 100–26 270 por tamaño de party, fases, patrones
   parreables 0,4 s, telegraphs 0,5–1,2 s, arena, loot del primer kill B17).
2. **02-Mundo: layout del Piso 1** (Reino Verde: pueblo, anillos de nivel 1–10,
   zonas peligrosas, la mazmorra del jefe, hitos de la Capa 2).
3. **La guía interna de misterio** (A15) — necesaria antes de diseñar ruinas/POIs.
4. Deudas menores: filosofía de progresión global (P-P1), curva de XP de maestría
   (07), tensiones vivas T3/T7/T8, verificación externa ligera de shurikens/lanza
   (con contexto RESUMIDO — el corpus completo ahoga a un solo agente, lección
   aprendida).

Deuda visible: **renombrar la carpeta a `polyheim`** (ahora es el momento ideal, entre
sesiones) y el `git push` (lo hace Carlos).

## Referencias

- Prototipo técnico: `d:\Workspace\OSIA` (apps/world-client, apps/world-server,
  packages/terrain, packages/atmosphere, packages/shared).
- Conversación fundacional: [`first chat text context.txt`](first%20chat%20text%20context.txt).
