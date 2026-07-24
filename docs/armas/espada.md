# FICHA DE ARMA — ESPADA «FILOSANGRE» (fuente única: Alucard, D25)

> **Estado: ✅ APROBADA POR CARLOS (D31/D32, 2026-07-09)** — v0.3 con verificación
> adversarial (1 ALTA y ~18 hallazgos cerrados), las 3 ratificaciones concedidas y el
> **nombre «FILOSANGRE» elegido**. Números anclados a `../05-combate.md` v0.4 (N10:
> ATK 38; la espada ES el arma patrón: su rotación reproduce EXACTO la vara
> **19,1×ATK/12 s = 1,59**).

**Trazabilidad D25 (todo sale de UN héroe):** skill 1 de la fuente (rodada + espadazo
al suelo) → A1 sin la rodada · skill 2 (tajo giratorio) → A2 casi tal cual · ulti (onda
+ robo de vida + robo de defensa + aceleración de CD) → se reparte: robo de defensa →
A3, el resto → ultimate · pasiva (básico potenciado que se abalanza) → pasiva sin el
salto; el salto vive en el dash D10 · **única pieza inventada: A4**. El «+10 % a
creeps» de la fuente se descarta (ruido donde todo es creep).

## ⚠️ Decisiones conscientes pendientes de ratificar
1. **El Colmillo (pasiva) solo potencia LIGEROS** — se excluye el fuerte para no inflar
   el castigo canónico de parry (148).
2. **Sentencia (A4) NO recibe el castigo ×2** (excepción por arma a D26): su recompensa
   al conectar sobre un aturdido es **TEMPO** (devuelve 9 s de CD), no daño. Sin esta
   excepción, el «parry → Sentencia ×2 + refund» daba techo ~2,1 y rompía la vara
   (hallazgo ALTA del lente balance). Cada parry ofrece una decisión: **tap para daño
   (148) o Sentencia para ciclar cooldowns**.
3. **El robo de vida SOLO existe durante la ulti**, con tope, **y la onda inicial NO
   roba** (la ventana de 8 s empieza tras la onda): las pociones D19 siguen siendo EL
   sustain.

## 1. Identidad y fantasía

**Dificultad: ★★☆☆☆ (2/5, D35)** — el patrón legible: cadena de tres tiempos y tejido
simple; perdona abajo (piso 1,15) y paga arriba (parry).

**Filosangre** es el espadón del cazademonios: la vara con la que se mide el roster.
Ningún medidor exótico — un compás de tres tiempos (la cadena), un golpe que cae como
veredicto (el fuerte) y la disciplina de estar SIEMPRE a rango de mordida. Solo melee,
más daño que el hacha (D13), **duelista sostenido: su daño entero cae sobre UNA presa**
y, cuando abre la Marea, la sangre vuelve (D21). Su profundidad no es un gimmick: es
**tejido** — activas que arman Colmillos, cancelaciones por dash y el castigo de parry
más contundente del roster (intención de diseño, a validar con las otras 4 fichas; el
respaldo numérico es 05 §4). La más normal, la más legible, la más honesta: si
Filosangre se siente bien, el combate de Polyheim funciona. Perdona al masher (piso
1,15) y paga al fino (1,75).

## 2. Ataques básicos — ADOPTADOS del patrón (05-combate §2)

| Acción | Startup | Activos | Recovery | Total | Coef | Compromiso |
|---|---|---|---|---|---|---|
| Ligero 1 | 12f | 5f | 19f | 36f / 600 ms | 60 % | cancelable por dash desde f24 |
| Ligero 2 | 10f | 5f | 21f | 36f / 600 ms | 70 % | cancelable por dash desde f22 |
| Ligero 3 (remate) | 16f | 6f | 26f | 48f / 800 ms | 100 % | cancelable por dash desde f30 |
| Fuerte (tap) | 20f | 6f | 28f | 54f / 900 ms | 260 % | **CD interno 5 s**; comprometido desde f10 |
| Fuerte cargado | carga 0,6 s (300 %) → 0,9 s (**360 %**, lineal) + **liberación 14f** | 6f | 28f | ~1,7–2,0 s | 300→360 % | no cancelable tras soltar; super-armor → P-C7 pendiente |

- Cadena completa = 2,0 s / 230 % → piso **1,15×ATK/s**. Alcance melee ~2,5 m, arco
  frontal ~120°; el tap alcanza 2,8 m (el espadón cae de arriba).
- **Regla del patrón (nueva, → 05 §2): usar una activa NO reinicia la cadena** — la
  posición persiste 2,5 s (la misma ventana del dash). Sin esto, el tejido de §3 y la
  aritmética de §10 no son reproducibles.
- **Post-parry:** carga mínima (0,6) + liberación (14f ≈ 0,23) → primer golpe a
  **~0,83 s > 0,8 s: el cargado NO entra en el stun** ✓ (canon 05 §4: «2 ligeros o
  1 tap»).
- **Flinch y cooldowns (regla universal, → 05 §2):** una activa interrumpida por
  hit-flinch durante su startup **no gasta CD**; la ulti interrumpida en activación
  recibe CD de gracia de 5 s (super-armor de activación: candidata P-C7).

> ⚠️ **CONTRADICCIÓN ABIERTA con la implementación (D159, S11) — reconciliar (P-C13).** F2·A **fusionó
> ligero+fuerte en el clic izquierdo por CARGA** (mantener→soltar: soltar rápido = cadena · soltar tras
> ~300 ms = fuerte overhead, que reinicia la cadena). Eso choca con esta tabla en dos puntos: **(1)** el
> **«Fuerte (tap)»** (fila 260 %, CD 5 s) **ya no tiene input propio** — no se puede «tap-fuerte» porque el
> tap izq es el ligero; con la fusión el fuerte SOLO se alcanza manteniendo. **(2)** el **nivel de carga
> que escala daño** (300→360 % lineal) **NO está implementado** — hoy el fuerte es de **coeficiente único**
> (binario ligero/fuerte). El windup del cargado (liberación 14f) se movió al tiempo de MANTENER (startup
> del fuerte 5f al soltar). **Decidir con Carlos** (P-C13): ¿desaparece el tap-fuerte? ¿el fuerte por-carga
> conserva nivel que escala daño + super-armor, o se queda binario? Se aterriza en **F2·B** (con daño real);
> F2·A es feel sin daño → binario alcanza para probar la sensación.

**Coreografía de los cortes (dirección/arco — D155→D156, research D114 en
`../research/f2-espada-choreography.md`; ✅ confirmada por ojos y commiteada):** cada golpe
ALTERNA la dirección y encadena por momentum, como en los movesets de referencia
(Souls/Monster Hunter + animadores AAA Cooper/Colin). La cadena ligera es de **4 golpes** (D156):
- **Ligero 1 — HORIZONTAL** izq→der (termina a la derecha, se mantiene ahí — no vuelve al centro).
- **Ligero 2 — HORIZONTAL ESPEJO** der→izq (empieza donde terminó L1; sin movimiento inicial).
- **Ligero 3 — DIAGONAL ASCENDENTE** abajo-izquierda → arriba-derecha.
- **Ligero 4 — DIAGONAL ASCENDENTE ESPEJO** abajo-derecha → arriba-izquierda.
- **Fuerte (tap/cargado) — OVERHEAD vertical**: el «espadón cae de arriba», el veredicto (§1/§2);
  dirección distinta de la cadena. *(Se descartó «fuerte = estocada de duelista»: cambiaba su
  identidad y el lunge tocaba netcode/PvP; anotada por si se reabre.)*

**Motion:** pivote en el HOMBRO (arco amplio, no «cachetada») + estela de slash; cada golpe va
origen→destino y se mantiene en el destino (interpolado en yaw/pitch). Cableado visual en
`avatarCombat.ts`. Los **PARÁMETROS del arma** (frame-data, daño=coef, alcance=reach, cadena,
cooldown) viven en `packages/shared/src/combat/weapons.ts` (`WeaponDef` FILOSANGRE) — crear otra
espada = copiar y cambiar números. **⚠️ La cadena pasó de 3 a 4 golpes → el balance §10 (3 golpes,
L3 remate 100 %) hay que RECALIBRARLO** (números v0.4 = base). Valores a afinar con OJOS (D120).

## 3. Pasiva — «Acecho» (adapta la pasiva de la fuente, sin el salto)

- Tras lanzar **cualquier activa o la ulti**, tu siguiente **ligero** en 4 s se arma
  como **«Colmillo»**: golpea con **×1,25 de su coef** (L1 60→75 % · L3 100→125 %),
  destello carmesí. No altera el avance de la cadena; máx. 1 armado a la vez; solo
  ligeros (⚠ ratificación 1). *(Valores plenos de M20; en M8 la ventana es 2 s y la
  ulti no arma — ver §8.)*
- El abalanzamiento de la fuente NO vive aquí (sería un dash encubierto): vive en el
  dash modificado (§6), donde D10 sí lo permite.
- **Tejido fino:** el Colmillo se consume en el SIGUIENTE ligero — lanzar la activa
  tras el Ligero 2 hace que caiga en el remate (+25 pts en vez de +15). Esa
  micro-decisión repetida es la horquilla de identidad: la espada enseña el tejido
  habilidad↔básico que define al juego. (Nota confesada: Expolio también arma Colmillo
  → +~1 % al «bien jugado con Expolio»; contado en §10.)

## 4. Activas (solo cooldown D15; ninguna es dash ni desplaza, D23)

| # | Nombre | Origen | Efecto | Números |
|---|---|---|---|---|
| A1 | **Hendidura** | (a) skill 1 de la fuente, sin la rodada (D23); a cambio, alcance largo | Estrella el filo contra el suelo: hitbox rectangular **4,5 × 2 m** frontal (pega en línea a varios); **slow 40 %/2 s** (élite 25 %/2 s · jefe 15 %/1,5 s) | **180 %** · **CD 12 s** · 20f startup, 4f activos, 24f recovery (48f); dash-cancel desde f32. N10 vs lobo: 51 = 16 % + el slow que sostiene el uptime |
| A2 | **Molinete** | (b) skill 2 de la fuente, casi tal cual | Tajo giratorio 360°, radio **3 m** — su única AoE **de 360°** | **190 %** · **CD 10 s** · 12f startup, 10f activos, 22f recovery (44f); dash-cancel desde f28 |
| A3 | **Expolio** | (c) el robo de defensa de la ULTI de la fuente, destilado a activa | Golpe seco de pomo (2,5 m): **roba 20 % de la DEF del objetivo por 6 s**. Élite −16 DEF → su mit 34,8→29,9 % (**+7,5 % de daño 6 s**); tú 23→39 DEF → tu mit 13→21 % | **60 %** (utilidad **neutra al DPS por construcción**: 60 ≈ 57,5 de filler desplazado; bajo la banda 180–350 a conciencia — 05 §2 admite activas de utilidad neutras) · **CD 16 s** · **12f startup, 2f activos, 16f recovery** (30f); dash-cancel desde f16 |
| A4 | **Sentencia** | (d) **INVENTADA** — el veredicto del verdugo | Tajo descendente a dos manos, frontal angosto (**2,5 × 1 m**): un objetivo, un golpe. **Si conecta sobre un enemigo aturdido, devuelve 9 s de CD** — pero **NO recibe el castigo ×2** (⚠ ratificación 2: recompensa de tempo, no de daño). («Derribado»: estado de la matriz CC pendiente — hoy solo aplica el aturdido) | **330 %** · **CD 18 s** (efectivo ~9 s cuando castiga) · 30f startup (comprometida desde f12; super-armor candidata → P-C7), 4f activos, 32f recovery (66f/1,1 s); dash-cancel del recovery desde f48. Whiffearla regala 1,1 s |

## 5. Ultimate — «Marea Carmesí» (adapta la ulti de la fuente)

Activación 20f (no cancelable; si el flinch la interrumpe: CD de gracia 5 s). **Onda
expansiva radio 5 m: 520 %** + slow 30 %/2 s (élite 20 % · jefe 10 %/1,5 s) — **la onda
NO roba vida** (⚠ ratificación 3). Durante los **8 s siguientes**: **robo de vida
25 %** de todo el daño de la espada (**tope: 25 % de tu vida máx. = 120 HP por
activación**) y los **CD de las 4 activas corren al doble**. **CD 80 s**.

- **Presupuesto:** onda 520 + rondas adelantadas por doble-CD (≈ +283 % netos,
  verificado) + curación ≤120 + slow → **≈ 900 % efectivos** ✓ (banda 800–1 000) ·
  CD 80 ✓.
- **Robo de vida re-derivado (N10, sin la onda):** *élite:* ventana a ~41–43 DPS
  efectivo (doble-CD) → 0,25×335 ≈ **~85 HP (18 % de tu vida)**, 1 uso por pelea →
  480+85 = 565 < 567 = 3 golpes: **sigues cayendo al 3.er golpe — por 2 HP** (margen
  finísimo: vigilar en playtest; palanca: tope 15 %). *Jefe (~300 s):* ~61 HP/uso × 4 ≈
  **~245 HP totales** vs 720 de pociones — margen, no inmortalidad. Ritmo máx. 120/80 =
  1,5 HP/s = ⅓ del de una poción.

## 6. Dash modificado — «Paso del Cazador» (D10; aquí vive el salto de la fuente)

Dash universal estándar (25 estamina, 27f, 4 m, i-frames f4–f15). Dos modificadores:
1. **Dash frontal con presa en la retícula (≤7 m): 4 m → 4,8 m (+20 %, el tope D10)**.
   La corrección es SOLO de distancia — termina a rango de golpe si el rumbo ya era
   correcto; **no gira el dash** (anti soft-lock, criterio D14 a vigilar en playtest).
   Es el abalanzarse de la fuente, replanteado fuera de las activas (D23 ✓).
2. **Dashear no rompe la cadena**: tu posición persiste 2,5 s (dash tras L2 → tu
   siguiente básico sigue siendo el remate).

Presupuesto: TEMPO, <1 % de daño. El latido del arma: *L1 → L2 → dash a través de la
embestida → remate del otro lado.*

## 7. Combos por orden y cancelaciones

**Rutas:**
1. **«Ronda del Cazador»** (el loop patrón) — `Molinete → Colmillo → cadena → tap →
   cadena → [L2 → Hendidura → Colmillo-remate] → tap → cadena → L1`: la rotación de
   referencia completa (§10) = 1,59×ATK/s. Legible, sin medidores: disciplina de compás.
2. **«Juicio»** (castigo de parry, 05 §4) — la decisión del stun: **tap ×2 = 148 =
   46 % del lobo** (daño, cada 5 s) **o Sentencia = 94 sin ×2 + devuelve 9 s de CD**
   (tempo — adelanta toda tu rotación). Daño ahora o cooldowns ahora: esa es la firma.
3. **«Desarme»** (el duelo sostenido vs élite) — `Expolio (tú +DEF, él −DEF) →
   Hendidura (slow) → cadena pegada`: 6 s donde el jabalí pega menos y tú pegas +7,5 %.
4. **Opener** — `Paso del Cazador imantado (4,8 m) → cadena (no se reinició) → …`.

**Cancelaciones:** L1→dash f24 · L2→f22 · L3→f30 · tap comprometido desde f10 · carga
del cargado → dash o parry siempre (pierde el golpe, sin CD); tras soltar, nada ·
Molinete→dash f28 · Hendidura→f32 · Expolio→f16 · Sentencia: comprometida f12,
recovery→dash f48 · ulti 20f no cancelable · **parry acertado: recovery 0 → cualquier
acción** (de ahí sale el Juicio).

## 8. Maestría 1→50 (E3/E4)

| Hito | Desbloquea |
|---|---|
| M1 | **Cadena ligera + Fuerte (tap y cargado)** |
| M4 | **Molinete** (A2) |
| M8 | Pasiva **Acecho** — ventana de Colmillo 2 s |
| M12 | Dash modificado **Paso del Cazador** |
| M16 | **Hendidura** (A1) |
| M20 | **Acecho pleno** — ventana 4 s; la ulti también arma Colmillo |
| M24 | **Expolio** (A3) |
| **M30** | **PRUEBA DEL SABUESO** → **Sentencia** (A4) |
| M38 | Ultimate **Marea Carmesí** |
| **M50** | **PRUEBA DEL OCASO ROJO** → técnica maestra **«Acecho Perpetuo»**: el Colmillo armado no caduca y la cadena conserva su posición 6 s tras cualquier interrupción — perdón, no techo + cosmético (estela carmesí tenue) |

- **Los niveles sin hito DE ARMA no otorgan nada** (hitos universales M10/M34/M42/M46
  → doc 07, D59/D61). Fallar una prueba = reintento con CD 5 min.
- **Prueba M30 «del Sabueso»** — desempeño de 90 s (oleadas continuas, NO se agotan):
  **≥ 8 Colmillos conectados** · **≥ 10 remates (L3) conectados** · **≥ 2 castigos de
  parry dentro del stun** · ≤ 3 golpes recibidos. (Mide lo que ES: tejido y castigo.)
- **Prueba M50 «del Ocaso Rojo»** — élite espectral a tu nivel: matarlo en **≤ 42 s** ·
  ≥ 3 castigos de parry (≥ 1 Sentencia post-parry) · ≤ 2 golpes recibidos. *(La
  «ejecución estándar ~48 s» es SIN ulti ni castigos; cumpliendo los requisitos de la
  prueba el presupuesto real es ~38–41 s — el margen es justo, como en el arco.)*

## 9. Matchups PvE

- **Mob normal:** 7,1 s de compás limpio; con un Juicio de apertura, ~5 s. Cómodo,
  nunca gratis: todo pasa a 2,5 m de sus dientes.
- **Grupo (3–4): mediocre a propósito.** Molinete cada 10 s, Hendidura en línea (su
  valor real es el slow) y la onda de la ulti son todo su plan de masas; sin empuje ni
  control duro. ~1,5–2× el tiempo del hacha (futura).
- **Élite: SU NICHO.** 47,8 s brutos; tejiendo castigos y Expolio, **~40–43 s** — el
  mejor single-target del roster por el margen del TEJIDO (no por la ulti: con ulti
  ambos, espada ~42 y arco ~42 empatan — la diferencia la pone el parry). Pagado en
  presencia: cada embestida no parreable = 1 dash (25 estamina) o 218 brutos a la cara.
- **Jefe:** ~302 s en solitario (con ulti ~285 + ~245 HP de robo acotado). El parry al
  básico del jefe (stun 0,4 s) solo paga 1 tap ×2 — Sentencia (500 ms) NO entra: leer
  qué ventana es cuál importa.
- **Debilidad clara y honesta (triple):** (1) **CERO respuesta a distancia** — nada
  existe más allá de 4,8 m: fases a rango, voladores o percheros la apagan; (2) **vive
  pegada al peligro**: para rendir su 1,59 come más golpes que nadie — parry, 4 dashes
  y pociones trabajan horas extra; (3) **AoE pobre**: contra 4+ mobs, hacha y bastón la
  doblarán. Su peor día: campo abierto, pack grande, algo que dispara desde lejos.

## 10. Chequeo de balance (N10 · bestiario v0.4: lobo 320 / jabalí 1 600 / jefe 7 100)

- **Rotación de referencia (12,0 s, un objetivo, sin parry):** 4 cadenas 9,20 + filler
  L1 0,60 + 2 taps 5,20 + Molinete 1,90 + Hendidura 1,80 = 18,70; Colmillos +0,40 →
  **19,1×ATK / 12,0 s = 1,59×ATK/s** ✓ — reproduce EXACTO la vara. Presupuesto de
  tiempo: 11,93 s ≤ 12,0 ✓. CDs en fase (taps Δ5,7 > 5; Molinete 12 > 10; Hendidura al
  enfriar) ✓. Tejido perfecto: 1,60.
- **Techo** (1 tap-Juicio por rotación: +2,6 − ~0,8 de tempo): 20,9/12 ≈ **1,74–1,75** ✓.
  La Sentencia-en-stun ya no infla el techo (sin ×2: aporta tempo, no pico — cierre del
  hallazgo ALTA). **Flojo** (solo cadena): **1,15** — la más amable con el masher, por
  diseño. Banda completa del patrón: 1,15 → 1,59 → 1,75 ✓.
- **Sentencia codiciosa** (al CD, sin castigo): +(330−126)/18 ≈ **1,70** en dummy;
  contra un objetivo VIVO su EV es ~neutra (hitbox 2,5×1 m + 1,1 s de compromiso).
  Palancas si el playtest la ve trivial: startup 40f o 300 %.
- **Expolio:** neutro al daño directo ✓; honestidad: shred +3,6 % promediado vs jefe +
  su Colmillo +~1 % → «bien jugado con Expolio» ≈ **1,65 efectivo vs jefe** — sobre la
  vara, bajo el techo, y ese ES el pago por tejer bien.
- **TTK lobo: 7,1 s** ✓ (con Juicio de apertura ≈ 5 s) · **élite: 47,8 s** ✓ (tejido
  40–43; con ulti ~42) · **jefe solo: ~302 s** ✓ (con ulti ~285).
- **Castigos:** tap ×2 = **148 = 46 %** ✓ (el número que 05 §4 fija) · Sentencia
  post-parry = 94 + 9 s de CD (tempo) · el arco castiga 68 a quemarropa → la espada es
  la castigadora de DAÑO del roster (intención D21, a validar con el roster completo).
- **Nivel 1 (excepción escuela, M1 = solo básicos):** DPS 21–24 → TTK **~5–5,5 s** ✓
  (05 cita ~6 s: mismo orden); mob nv 1 pega ~83 neto → 3×83 = 249 < 300 → **4.º golpe
  mata** ✓.
- **Sin desplazamientos prohibidos** ✓ (pasiva sin salto; A1 sin rodada; onda no mueve;
  el único cierre vive en el dash D10 al tope +20 %).
- **Restricción heredada al roster:** la futura ficha del HACHA debe quedar **por
  debajo de 1,59 en objetivo único** (D13) y compensar en AoE.
- **Riesgos propios a playtest:** (1) si el uptime melee real vs jefes baja de 0,7, cae
  bajo la vara — palanca: coef del tap o Hendidura; (2) si el tap-al-CD sin castigo
  resulta el óptimo trivial — palanca: CD interno 6 s, **que modificaría 05 §2 (el
  patrón), no solo esta ficha**; (3) margen de 2 HP del «3.er golpe» durante la Marea —
  palanca: tope 15 %; (4) dash-conserva-cadena + imantación: verificar que no permita
  «orbitar» mobs sin riesgo (freno real: estamina); (5) doble-CD + Colmillos = pico de
  inputs — cuidar legibilidad en el arma que debe ser la más legible del juego.
