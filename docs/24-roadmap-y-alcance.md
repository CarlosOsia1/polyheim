# 24 — Roadmap y Alcance

> Estado: ✍ **base aprobada S3** (D97: fases, contenido del primer jugable —
> Espada+Arco+Hacha —, construcción en banco paralelo, anti-alcance explícito).
> Sin fechas: el roadmap ordena QUÉ y EN QUÉ ORDEN; el CUÁNDO depende del equipo
> real (fuera de este doc).

## Propósito

El orden de construcción del juego: fases, gates de validación, el corte del
lanzamiento y — igual de importante — la lista explícita de lo que NO entra.

## 1. El corte v1.0 (recap vinculante)

- **5 pisos** (A14), arco tematizado completo (D90): Verde → Helado → Árido →
  Cumbres → Cenizo. **Cap nivel 50** (D91). **6 armas** (D21). B2P (A10) con
  cosméticos a los 6–12 meses (D77).
- La torre crece post-lanzamiento (+1 piso por ciclo de contenido, +10 niveles,
  +armas nuevas D4).

## 2. Fases de desarrollo (D97)

**F0 — LA BIBLIA (fase actual, ~completa):** 19/27 docs con base aprobada; el
P1 entero en papel. Restan consolidaciones técnicas (03/04/19–23) que pueden
avanzar en paralelo a F1.

**F1 — FUNDACIONES (ARRANCA EN S4 — D104):** extraer los paquetes puros del
prototipo (G3: terrain, atmosphere, protocolo, clipmap, voz) → servidor
autoritativo con el movimiento COMPLETO (añadir velocidad vertical + gravedad
para el salto D20) → el terreno del P1 generándose con su semilla (B10) +
streaming/LOD heredados.
*Sale de F1: caminar/correr/saltar/nadar por el Reino Verde vacío, en red, a
60 fps (G4).*

> **EL GATE DE PARIDAD (D104 — criterio textual de Carlos):** *«quiero abrir
> OSIA y abrir este juego y ver que la atmósfera es la misma, la generación del
> mundo en general, el game feeling, los colores, los biomas, el cielo, el
> clima — todo eso que sea el mismo».* La prueba de aceptación de F1 es
> LITERAL: ambos juegos lado a lado, y El Mundo se reconoce en Polyheim —
> misma alma (A7). Si algo se siente distinto sin decisión que lo respalde,
> es un bug de paridad.

**F2 — EL CORAZÓN DEL COMBATE:** la Espada patrón contra el lobo del claro.
Fórmula de daño, estamina D28, dash, parry D27 **EN RED** (el riesgo nº 1 de
diseño: el parry de 9f vive o muere con el netcode — 05 §6.1; se valida AQUÍ,
antes que nada), hit-flinch, TTK D18. *Sale de F2: una pelea de 60 segundos que
se SIENTE bien con 80–120 ms de ping.*

**F3 — EL PRIMER JUGABLE (la «vertical slice», A11):**
- Mundo: anillos A1–A2 del P1 (Albor mínima con maestros + la Espesura), ciclo
  día/noche C6 con noche B16 básica.
- **Armas: ESPADA + ARCO + HACHA** (decisión de Carlos) con maestría M1–M12
  (incluida la graduación M10 y la compra de la 2.ª arma D56).
- Bestiario parcial: zorro, jabato, avispón, lobo del claro, jabalí pardo
  (+1 Susurro si el arte llega 🟡).
- **Colmillo Viejo COMPLETO** (3 fases, escalado 1–4, Reanimación D40, umbral
  D38, wipe D39).
- *Sale de F3: 30–60 min de juego real con calidad final.*

**F-B — BANCO DE CONSTRUCCIÓN (pista PARALELA desde F2, decisión de Carlos):**
el editor de dos capas (D83), sets del Reino Verde (D84), horneado/LOD/streaming
(D78/D82) y **el gate del «distrito del infierno»** (10 vecinos al tope legal,
60 fps / ≤3 ms en G4). Corre independiente: el combate nunca lo espera, y el
riesgo anti-lag (la preocupación nº 1 de Carlos) se valida TEMPRANO.

**GATE DE LA SLICE (criterios de éxito, honestos y medibles):**
1. 60 fps sostenidos en el PC objetivo (G4) en la Espesura de noche con 8 mobs.
2. El parry es jugable y justo con 80–120 ms de ping (favor-the-defender 05 §4).
3. Los TTK D18 se cumplen en juego real (mob 5–10 s, élite 30–60 s, jefe ~5 min).
4. Colmillo Viejo: soloable por un jugador hábil Y matable por 4 torpes (B14).
5. Los playtesters piden «una más» sin que se lo pidamos.
- **Si la slice no pasa el gate, se itera la slice — no se avanza a F4.**

**F4 — SISTEMAS DE VIDA:** economía/mercado (D74/D75), parcelas reales
(integrando el banco F-B — solo si SU gate está en verde), crafting/recolección
(D89), social/gremios/duelos (D94–D96), las otras 3 armas (Bastón, Shurikens,
Lanza), maestría completa a M50, encargos E9. En paralelo: investigación del
subsuelo real para P2 (D47 — «aunque tome meses») y recalibración D91 de
fórmulas nv 11+.

**F5 — P1 COMPLETO + ALPHA CERRADA:** las 3 zonas peligrosas, la Senda + la
Loba, los 9 POIs + siembra de misterio, los 17 NPCs con sus líneas, parcelas a
la venta (gate D82 en verde OBLIGATORIO antes de vender el primer lote).
Playtests: **la build web (A9) es el arma secreta** — un link y un amigo prueba
sin instalar nada. Alpha cerrada (decenas) → ajuste → beta (cientos, P-T4 se
valida aquí).

**F6 — LA TORRE (P2–P5) + LANZAMIENTO:** un piso por ciclo (layout → bestiario →
jefe → misterio §5 → playtest), P2 estrena el subsuelo real. Lanzamiento Steam
con los 5 reinos. Post-lanzamiento: la tienda cosmética a los 6–12 meses (D77) y
el piso 6.

## 3. Plan de playtests

- **Interno continuo** desde F2 (Carlos + círculo íntimo — el feel del parry se
  decide aquí).
- **Build web para tests remotos** desde F3 (A9: link sin instalación; el
  prototipo ya validó 12 concurrentes).
- **Alpha cerrada** en F5 (NDA suave, decenas) · **Beta** pre-lanzamiento
  (cientos; P-T4/P-T5 concurrencia y región se deciden con SUS datos).
- Regla: cada gate se mide, no se opina (fps, ping, TTK, tasa de aprobación M10
  ≤30 % de fallo doc 07 §9).

## 4. ANTI-ALCANCE v1 (la lista del NO — vinculante, estilo OSIA §12)

**No entran en v1.0, por decisión consciente y registrada:**
monturas (B15) · buceo/contenido subacuático (D46) · subsuelo real en P1 (D47)
· raids >4 (D-doc 11 §6) · matchmaking automático (D70) · banco/progresión/
sede de gremio (D94) · tiendas de jugador en parcelas (D76) · profesiones (D89)
· pesca (D89) · eventos de mundo (D93) · texto libre/letreros (D79) ·
level-sync/mentoría (D73) · voz de gremio (F2) · torneos PvP (F14) · tienda
cosmética al lanzamiento (D77: 6–12 meses después) · expansiones de pago (D77)
· sinergias mecánicas entre armas (D9) · críticos aleatorios/puntos débiles
(D26) · compartir planos de construcción (D83) · pictogramas en construcciones
(D79). **Toda feature nueva que aparezca en desarrollo se contrasta contra esta
lista y contra la moneda única (D58) ANTES de discutirse.**

## 5. Sostenibilidad y costos (T3 ✅ dirección; números pendientes)

- El modelo (D77) está decidido; **P-T6 (costos de infraestructura/mes) se
  responde con datos de la alpha** (concurrencia real × costo por instancia del
  stack Node). La proyección año 1–3 se escribe aquí cuando existan esos números
  — prometer números hoy sería inventarlos.

## 6. Riesgos honestos

1. **El paso F3→F4 es donde mueren los proyectos indie** (la slice divertida →
   «ahora los 12 sistemas»): F4 está deliberadamente ordenado por dependencias
   (economía antes que parcelas, banco F-B ya validado) — resistir la tentación
   de paralelizarlo todo.
2. **5 pisos post-slice es MUCHO contenido** para un equipo pequeño: el
   procedural (B10) + los moldes reutilizables (arquetipos de mob, plantilla de
   jefe, checklist de misterio) existen exactamente para esto — si aun así no
   alcanza, el corte honesto es lanzar con 3 pisos y crecer, no retrasar años
   (decisión futura de Carlos si llega el caso).
3. **La recalibración D91 es deuda técnica de diseño**: si se posterga hasta el
   bestiario del P2, bloqueará F6 — por eso vive en F4.
4. **Sin fechas en este doc, por honestidad**: las fases miden ORDEN y GATES;
   ponerles meses sin equipo definido sería ficción.
