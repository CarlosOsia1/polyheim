# FICHA DE ARMA — LANZA «ASTA DEL DRAGÓN» (fuente única: Zilong, D25)

> **Estado: ✅ APROBADA POR CARLOS (D37, 2026-07-09)** — v0.1 con auto-verificación de
> presupuestos derivados y todas las ratificaciones concedidas (incluida la cura del
> 1 % por Ráfaga y la Cosecha). **Nombre: «ASTA DEL DRAGÓN»**. Números anclados a
> `../05-combate.md` v0.4 (N10: ATK 38). **Nicho D21: melee de alcance MEDIO (3,8 m)**
> — el peldaño entre los aceros cortos y los rangos. Escalera D13 final del roster:
> **hacha 1,48 < shurikens 1,50 < bastón 1,52 < arco 1,55 < lanza 1,56 < espada 1,59.**

## Trazabilidad D25 (todo sale de Zilong)
Pasiva Dragon Flurry (cada 3 golpes → básico triple + curita) → pasiva **Ráfaga del
Dragón** · Spear Flip (voltea al enemigo por encima) → A1 **Voltereta del Dragón** ·
Spear Strike (embestida + shred, CD se reinicia al matar) → A2 **Impacto del Dragón**
— la embestida (dash) SE QUITA (D23) y el shred se descarta (ya hay dos: Expolio y
Fisura); **se conserva su alma: el REINICIO POR ASESINATO** · Supreme Warrior
(self-buff de velocidad) → ultimate **Guerrero Supremo** (los self-buffs no desplazan:
D23 limpia) · **piezas inventadas: A3 «Postura del Dragón» y A4 «Lluvia de
Estocadas»**, desde la fantasía del lancero.

## ⚠️ Decisiones conscientes a ratificar
1. **La pasiva CURA 1 % de tu vida máx. por Ráfaga** (herencia directa de la fuente) —
   es el primer sustain pasivo del roster fuera de una ulti (~10–14 % de vida en una
   pelea de élite; las pociones D19 siguen siendo EL sustain). Alternativa si chirría:
   ráfaga sin cura.
2. **A1 REPOSICIONA al enemigo** (lo voltea por encima de ti, cae al lado opuesto) —
   segundo CC de desplazamiento del roster (tras el Embate); degradación: normal
   voltereta completa · élite 1,5 m · jefe inmune (queda slow 20 %/1,5 s).
3. **A2 se REINICIA al matar** — la herramienta de farmeo más explícita del juego
   (encadenar lanzazos entre mobs débiles). Vigilada contra el ritmo de farmeo D18.

## 1. Identidad y fantasía

**Dificultad: ★★☆☆☆ (2/5, D35)** — estocar en línea y contar hasta tres: simple de
funcionar; su finura es la GESTIÓN DE DISTANCIA (vivir en los 3–4 m donde tú alcanzas
y ellos no).

**Asta del Dragón** es la distancia perfecta hecha arma: demasiado lejos para las
garras, demasiado cerca para escapar. Estocadas en línea que castigan el pasillo de
los 3,8 metros, un compás de a TRES (al tercer golpe, la lanza florece en ráfaga
triple) y las dos firmas del lancero del dragón: **voltear enemigos por encima de la
cabeza** y **no detenerse jamás mientras algo muera** (el Impacto se reinicia con cada
asesinato). Low-poly: asta de fresno pálido con punta de bronce; al completar el
compás, la punta arde un instante (legible).

## 2. Ataques básicos (estocadas en LÍNEA, alcance medio)

| Acción | Frames | Coef | Notas |
|---|---|---|---|
| **Ligera «Estocada»** (cadena ×3) | 34f · 34f · 44f (1,87 s la cadena) | **56 / 64 / 88 %** | Hitbox en línea **3,8 × 0,8 m** (pincha a TODOS en el pasillo — AoE lineal fina). Dash-cancel desde f22/f22/f28 |
| **Fuerte «Puntada» (tap)** | 24f startup · 5f · 29f (58f / 0,97 s) | **195 %** | Estocada profunda, línea 4,2 × 0,8 m. **CD interno 5 s** (patrón); comprometida desde f11 |
| **Fuerte cargado «Puntada Mayor»** | carga 0,6 s (260 %) → 0,9 s (**310 %**, lineal) + liberación 14f | 5f · 29f | Línea 4,5 m que **perfora todo el pasillo**. No cancelable tras soltar; super-armor → P-C7 |

- Cadena = 208 %/1,87 s → piso **1,11×ATK/s** (entre hacha 1,05 y arco 1,125 —
  su anchura es un pasillo, no un arco). Persistencia de cadena 2,5 s (patrón).
- **Post-parry:** carga mínima 0,6 + liberación 0,23 ≈ 0,83 s > 0,8 → el cargado NO
  entra al stun ✓ (canon: tap o ligeros).

## 3. Pasiva — «Ráfaga del Dragón» (adapta Dragon Flurry)

- **Cada 3 golpes tuyos que conectan** (contador visible en la punta; básicos y
  activas cuentan), tu **siguiente básico se convierte en RÁFAGA**: 3 estocadas
  instantáneas de **45 % c/u** (135 % en un gesto; cada estocada aplica su golpe —
  alimenta el propio contador con 3) **+ te cura 1 % de tu vida máx.** (⚠ rat. 1;
  N10: 4,8 HP por ráfaga, ~10–14 % de vida en una pelea de élite).
- El contador dura 6 s sin golpear y se limpia al cambiar de arma (medidores, 05 §2).
- Identidad aritmética: ráfaga cada ~3 golpes ≈ +0,18×ATK/s sostenido — el «tres»
  es el compás que la lanza te enseña a contar.

## 4. Activas (solo cooldown D15; ninguna desplaza AL JUGADOR, D23)

| # | Nombre | Origen | Efecto | Números |
|---|---|---|---|---|
| A1 | **Voltereta del Dragón** | Spear Flip (SU ícono) | Enganchas a UN enemigo (línea 3,8 m, el más cercano en el pasillo) y **LO VOLTEAS por encima de tu cabeza: cae al lado opuesto** (~2,5 m detrás de ti), interrumpiendo lo que hacía (⚠ rat. 2). Élite: voltereta corta (1,5 m). Jefe: inmune → **slow 20 %/1,5 s**. Setup de grupo: lánzalo DENTRO del Pararrayos del mago o lejos del herido | **170 %** · **CD 14 s** · 18f startup · 4f · 24f recovery (46f/0,77 s); dash-cancel desde f30 |
| A2 | **Impacto del Dragón** | Spear Strike SIN la embestida (D23); conserva su alma | Estocada LARGA en línea (**5,5 × 0,8 m**, tu mayor alcance): **190 %**. **Si el golpe MATA al menos un enemigo: el CD se reinicia al instante** (⚠ rat. 3 — encadena lanzazos entre mobs débiles: la guadaña del farmeo) | **190 %** · **CD 11 s** · 16f · 4f · 22f (42f/0,7 s); dash-cancel desde f26 |
| A3 | **Postura del Dragón** | **INVENTADA** (el zoning del lancero) — utilidad neutra | Durante **3 s**: tu alcance de básicos **+1 m** (3,8→4,8; tap 4,2→5,2) y tus básicos **no sufren hit-flinch** (la postura no se rompe con golpes — el knockdown sí la rompe). El pasillo se vuelve tuyo | **0 %** · **CD 16 s** · activación 8f; cancelable por dash (pierde el resto) |
| A4 | **Lluvia de Estocadas** | **INVENTADA** (el florecer de la ráfaga) | **Canalización de 1,2 s**: 6 estocadas rapidísimas en línea 3,8 m (**~37 % c/u = 220 % total**; cada estocada cuenta para el compás) + **slow 20 %** al pasillo durante el canal. Interrumpible (flinch la corta y pierde lo restante; lo canalizado no gasta CD si la cortan en el primer tercio) | **220 %** · **CD 13 s** · 12f startup + 1,2 s canal + 14f recovery; dash-cancel solo del recovery |

## 5. Ultimate — «Guerrero Supremo» (adapta Supreme Warrior — self-buff, sin desplazamiento)

Activación 16f (no cancelable; flinch = CD de gracia 5 s). Durante **8 s**: limpia
ralentizaciones + **inmune a slows**, **+30 % velocidad de movimiento**, **+30 % de
cadencia de básicos**, **+40 % de daño de básicos**, y la **Ráfaga se activa cada 2
golpes** (en vez de 3). **Su daño no se beneficia del ×2 más allá de lo normal** (los
básicos durante el buff castigan normal — no hay doble excepción que declarar: es un
buff, no un golpe).

- **Presupuesto:** básicos 1,11 → 1,11×1,3×1,4 = 2,02 (+0,91/s) + ráfagas al doble de
  frecuencia (+0,27/s) + curitas + movilidad ≈ **(0,91+0,27)×8 ≈ 9,4×ATK ≈ 940 %
  efectivos** ✓ (banda 800–1 000). **CD 70 s** ✓.
- **Condición honesta (D14):** el buff no apunta solo — 8 s de valor SOLO si
  mantienes el pasillo lleno; contra un jefe que salta lejos, se evapora.

## 6. Dash modificado — «Paso del Lancero» (D10)

Dash universal estándar (25 estamina, 27f, 4 m, i-frames f4–f15) con un modificador de
PUNTERÍA, no de números: **los dashes laterales y hacia atrás mantienen tu mira fija
en el objetivo** (strafe-dash: la lanza no deja de apuntar al pasillo) y **el primer
básico tras el dash alcanza +0,5 m**. Presupuesto: ±0 % de daño — pura gestión de
distancia, el alma del arma.

## 7. Combos por orden y cancelaciones

**Rutas:**
1. **«El Compás»** (el loop) — `estocada ×2 → tap (3.er golpe) → RÁFAGA (el 4.º
   florece) → repetir`: contar hasta tres es el arma. Con A4 en medio, el contador
   vuela.
2. **«El Pasillo»** — `Postura (alcance 4,8) → estocadas que él no alcanza a
   responder → retrodash con mira fija → Impacto largo al que huye`.
3. **«La Cosecha»** (farmeo, la firma de la fuente) — `pack de mobs débiles alineados
   → Impacto (mata al primero → CD reiniciado) → Impacto al siguiente → …`: la lanza
   no se detiene mientras algo muera.
4. **«Voltereta táctica»** — `el jabalí embiste al herido → Voltereta (cae al lado
   opuesto, interrumpido) → Lluvia de Estocadas al pasillo`.
5. **Micro-ruta de parry:** parry → 0,8 s: caben 2 ligeras ×2 (≈46) o **1 tap ×2 =
   38×1,95×2×0,75 = 111 = 35 %** (release 0,4 + hit ✓; **vs jefe 0,4 s: NO entra**
   (0,4 justo en el borde con el startup 24f = 0,4 s + activos — se declara FUERA;
   castigo-jefe: ligeras ×2 ≈ 24). Jerarquía final del roster: arco 68 < shurikens
   77 < bastón 103 < **lanza 111** < hacha 137 < espada 148 ✓.

**Cancelaciones:** ligeras → dash f22/f22/f28 · carga de Puntada Mayor → dash o parry
(pierde el golpe, sin CD) · A1 → dash f30 · A2 → dash f26 · A3 cancelable · A4 solo
recovery · ulti 16f no cancelable · parry acertado: recovery 0.

## 8. Maestría 1→50 (E3/E4)

| Hito | Desbloquea |
|---|---|
| M1 | **Estocadas + Puntada (tap y mayor)** |
| M4 | Pasiva **Ráfaga del Dragón** — cada 4 golpes, sin cura |
| M8 | **Impacto del Dragón** (A2 — con su reinicio: el farmeo despierta) |
| M12 | Dash modificado **Paso del Lancero** |
| M16 | **Voltereta del Dragón** (A1) |
| M20 | **Ráfaga plena** — cada 3 golpes + la cura del 1 % (⚠ rat. 1) |
| M24 | **Lluvia de Estocadas** (A4) |
| **M30** | **PRUEBA DEL PASILLO** → **Postura del Dragón** (A3) |
| M38 | Ultimate **Guerrero Supremo** |
| **M50** | **PRUEBA DEL DRAGÓN** → técnica maestra **«Compás Doble»**: durante el Guerrero Supremo la Ráfaga se activa CADA golpe alterno y su cura sube al 1,5 % + cosmético (punta de bronce ardiente permanente) |

- **Los niveles sin hito DE ARMA no otorgan nada** (hitos universales M10/M34/M42/M46
  → doc 07, D59/D61). Fallar una prueba = reintento con CD 5 min.
- **Prueba M30 «del Pasillo»** — desempeño de 90 s (oleadas continuas, NO se agotan):
  **≥ 12 Ráfagas completadas** · **≥ 3 reinicios del Impacto por asesinato** ·
  **≥ 8 golpes que conecten con 2+ enemigos en línea** · ≤ 3 golpes recibidos.
- **Prueba M50 «del Dragón»** — élite espectral + acólitos que llegan de a dos (a tu
  nivel; ejecución estándar ~46–48 s con ulti): limpiar en **≤ 52 s** · ≥ 2 Volteretas
  usadas como interrupción · ≥ 1 cadena de 3 Impactos por reinicio · ≤ 2 golpes
  recibidos.

## 9. Matchups PvE

- **Mob normal:** el pasillo lo come: **~7,2 s**; con el compás fino y un tap
  castigado, ~5,5 s.
- **Grupo (3–4): la segunda mejor del roster (lejos del hacha).** Su AoE es un
  PASILLO: contra enemigos alineados brilla (estocadas pinchan a todos, la Puntada
  Mayor perfora, la Cosecha encadena); contra un círculo que la rodea, sufre —
  posicionarse para alinear ES su juego de masas. ~1,5× la espada en packs.
- **Élite:** ~50 s — su nicho natural: vive en los 3,8–4,8 m donde el jabalí no
  alcanza; la Voltereta corta interrumpe una embestida cada 14 s.
- **Jefe:** ~5,1 min — alcance medio = menos golpes comidos que la espada (uptime
  0,71 vs 0,7… casi igual: el jefe cruza pasillos rápido) y SIN castigo de tap al
  stun corto (declarado). Aporta interrupciones (Voltereta→slow) y presión constante.
- **Debilidad clara (triple):** (1) **hitbox de aguja**: todo lo suyo es una LÍNEA —
  contra enemigos erráticos o círculos abiertos, falla más que nadie (su «puntería
  melee» es real); (2) **castigo-jefe pobre** (24) y CC degradado contra grandes; (3)
  **sin burst real**: su daño es goteo constante + ráfagas — contra ventanas cortas
  de vulnerabilidad (jefes por fases), rinde menos que arco/bastón. Su peor día: un
  jefe teleporteador de ventanas cortas.

## 10. Chequeo de balance (N10 · bestiario v0.4: lobo 320 / jabalí 1 600 / jefe 7 100)

- **Rotación single-target (12 s — presupuesto DERIVADO):** gestos no-melee: 2 taps
  1,94 s + A1 0,77 + A2 0,70 + A4 1,64 (12f+1,2+14f) = **5,05 s** → melee 6,95 s ×
  1,11 = **7,71**. Daño: melee **7,71** · ráfagas (≈11 golpes propios + 6 del canal +
  ráfagas autoalimentadas → ~5 procs × +47 % neto sobre el básico sustituido) =
  **+1,60** · 2 taps 2×1,95 = **3,90** · A1 170×(12/14) = **1,46** · A2 190×(12/11) =
  **2,07** · A4 220×(12/13) = **2,03** → **18,77×ATK/12 s = 1,56×ATK/s** ✓ — sin
  restas mágicas; tiempo 12,0 ✓. **Escalera D13 completa: 1,48 < 1,50 < 1,52 < 1,55
  < 1,56 < 1,59** ✓ (lanza sobre el arco: melee-medio arriesga más que 30 m; bajo la
  espada: 3,8 m arriesga menos que 2,5 m).
- **Banda del arma: flojo 1,11 · vara 1,56 · techo ~1,68** (tap-castigo tejido +111×
  0,75/12 ≈ +0,07 + compás fino). 
- **TTK lobo:** 320/(1,56×38×0,75 = 44,5) = **7,2 s** ✓ · **élite:** 1 600/(1,56×38
  ×0,652×0,82 = 31,7) = **50,5 s** ✓ (uptime 0,82: melee de 3,8 m come menos que la
  espada) · **jefe solo:** 7 100/(1,56×38×0,556×0,71 = 23,4) = **303 s ≈ 5,1 min** ✓.
- **Castigos:** tap ×2 = **111 = 35 %** ✓ (jerarquía completa respetada; vs jefe:
  FUERA — declarado, castigo ligeras 24).
- **Sustain de la pasiva (⚠ rat. 1):** ~5 ráfagas/12 s… en élite (~50 s): ~20 ráfagas
  × 4,8 HP = **96 HP ≈ 20 % de tu vida en 50 s = 1,9 HP/s** — menos de la mitad del
  ritmo de una poción (4,8/s); no altera el «3.er golpe mata» (nunca supera un golpe
  de élite entre golpe y golpe). Verificado anti-D18 ✓; palanca: 0,5 %.
- **La Cosecha (A2 kill-reset) verificada contra D18:** solo reinicia si MATA — vs
  mobs a la par (320 HP) el Impacto (54 neto) no remata hasta el final de la pelea:
  el reinicio brilla contra mobs DÉBILES (pisos viejos B13/B17, escoltas de élite) —
  farmeo ágil sin romper el TTK del contenido a la par ✓.
- **Nivel 1 (escuela, solo básicos; vida ~128):** 1,11×20×0,92 ≈ 20,4 → **TTK
  ~6,3 s** ✓.
- **Sin desplazamientos prohibidos:** la Voltereta mueve al ENEMIGO (precedente
  Embate) ✓; la ulti es un self-buff sin desplazamiento ✓; el jugador solo se mueve
  con su dash ✓.
- **Riesgos a playtest:** (1) el pasillo de 0,8 m de ancho con latencia — la hitbox
  fina es la primera candidata a «se siente injusta» en red (palanca: 1,0 m); (2) la
  Cosecha en zonas de mobs débiles densas puede volverse la mejor XP/hora del juego —
  vigilar contra el diseño de farmeo (08); (3) la cura de la Ráfaga apilada con
  pociones en peleas largas — palanca 0,5 %; (4) la Postura sin flinch (3 s cada 16)
  contra packs — es su ventana de greed: vigilar que no anule el «vive pegada al
  peligro» del melee; (5) Voltereta reposicionando mobs FUERA de los telegraphs de
  la party (mismo riesgo social del Embate).