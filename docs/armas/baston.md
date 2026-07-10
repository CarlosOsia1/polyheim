# FICHA DE ARMA — BASTÓN «TEMPESTARIO» (fuente única: Eudora, D25)

> **Estado: ✅ APROBADA POR CARLOS (D36, 2026-07-09)** — v0.2 con verificación
> adversarial (5 ALTA + 9 MEDIA + 4 BAJA cerrados), las 4 ratificaciones concedidas y
> el **nombre «TEMPESTARIO» elegido**. Números anclados a `../05-combate.md` v0.4
> (N10: ATK 38). Jerarquía D13 verificada: **hacha 1,48 < bastón 1,52 < arco 1,55 <
> espada 1,59**.

## Trazabilidad D25 (todo sale de Eudora)
Pasiva Superconductor → pasiva **Conducción** (marcar→detonar) · Forked Lightning →
A1 · Ball Lightning → A2 (su stun) · el impulso de velocidad de su pasiva ML → A3 ·
Thunder's Wrath → ultimate · **única pieza inventada: A4 «Pararrayos»**. La reducción
de defensa mágica de ML se descarta (no existe en Polyheim).

## ⚠️ Decisiones conscientes a ratificar
1. **El dash del bastón es un MICRO-TELETRANSPORTE** («Parpadeo») — el ejemplo LITERAL
   de D10 [F].
2. **A3 es un buff de velocidad** (+35 %/2,5 s): no desplaza, no es dash (D23 limpia).
3. **La ulti paga en marcas**: ~750 % contra un solitario (bajo la banda, a
   propósito); 850–1 000 % contra un pack marcado (precedente: la ulti condicional
   del hacha).
4. **CD interno 5 s COMPARTIDO del fuerte (tap Y Descarga Plena)** — en un arma a 28 m
   no hay flinch melee que gatee el spam del cargado: sin esto, solo-cargados rendía
   1,70–1,76 y rompía D13. (Pregunta abierta al patrón anotada en 05.)

## 1. Identidad y fantasía

**Dificultad: ★★★★☆ (4/5, D35)** — la más exigente del roster v1: sin la secuencia
marcar→detonar no eres nadie (piso 0,87), sus proyectiles se esquivan y sus errores
caen en cascada. El juego lo ADVIERTE al jugador antes de elegirla.

**Tempestario** es la tormenta administrada: pocos rayos, cada uno un veredicto. La
cadencia más baja del roster — cada chispa pesa, cada fallo duele el doble — pero
tiene el **stun de proyectil dirigido** más limpio del juego (el del arco cae del
cielo con telegraph; el Orbe viaja hacia la cara), borra a un mob del mundo con un
ciclo de cooldowns y convierte un pack en un circuito eléctrico. Su juego es un ritual
de dos tiempos: **marcar (Conducción) → detonar** — una activa carga el circuito, la
siguiente lo cierra. Low-poly: vara de fresno negro coronada por un anillo de cobre;
los Conductores marcados chisporrotean (legible a 30 m).

## 2. Ataques básicos (cadencia baja, golpes fuertes — [F])

| Acción | Frames | Coef | Notas |
|---|---|---|---|
| **Ligero «Chispa»** | ciclo 45f (1,33/s); release f10 | **65 %** | Proyectil eléctrico (35 m/s, hitbox 0,2 m, **se detiene en el primer enemigo**). **Alcance pleno 0–32 m** (el más largo del roster), caída a 60 % en 42 m, despawn. Casteo en movimiento al **80 %** |
| **Fuerte «Descarga» (tap)** | 20f startup · release f20 (0,33 s) · 4f · 30f (54f / 0,9 s) | **180 %** | Rayo corto y grueso (45 m/s, hitbox 0,3 m, 28 m, no perfora). **Plantado** (0 % de movimiento durante el cast). **CD interno 5 s COMPARTIDO con la Plena** (⚠ rat. 4) |
| **Fuerte cargado «Descarga Plena»** | carga 0,6 s (240 %) → 1,0 s (**300 %**, lineal; movimiento al **40 %**) + liberación 12f | 4f · 30f | El cañón del arma — **herramienta de apertura y de ventanas largas, NO de rotación** (comparte el CD 5 s del fuerte). Sobrecargar >2,2 s: dispersión (cono 0°→2° hasta 4 s). Cancelar con dash o parry pierde el rayo **sin gastar el CD compartido**. Flinch durante la carga: ídem |

- Piso de básicos: 0,65×1,33 = **0,865×ATK/s** — el más bajo del roster: el bastón no
  vive de básicos; vive de cerrar circuitos. Sin cadena: persistencia N/A.

## 3. Pasiva — «Conducción» (adapta Superconductor, la seña de la fuente)

- **Toda ACTIVA que golpea marca al enemigo como CONDUCTOR** durante **4 s**.
- **REGLA GLOBAL DE RESOLUCIÓN (check-then-mark):** cada cast resuelve sus efectos
  contra las marcas **preexistentes** y marca **al final** (incluye lo alcanzado por
  saltos y pulsos). El circuito exige DOS casts: uno imprime, el siguiente cobra —
  jamás se auto-detona. Ese ritual ES la fantasía de Eudora.
- **Solo la CHISPA gana +25 % contra Conductores** (65→81 %). Las Descargas no (⚠
  cierre del lente: con el bono en Descargas, el castigo y la vara se inflaban y
  cuatro secciones quedaban en contradicción).
- Cada activa tiene un efecto EXTRA contra Conductores (§4/§5). Marcas propias
  expiran al cambiar de arma (regla de medidores, 05 §2).
- Identidad aritmética: sin marcas ~1,1; con el circuito girando, 1,52. El «bien
  jugado» del bastón es SECUENCIA (orden correcto de botones), no puntería sostenida
  (arco), tempo (espada) ni posición (hacha).

## 4. Activas (solo cooldown D15; ninguna desplaza al jugador, D23)

| # | Nombre | Origen | Efecto base | Efecto vs CONDUCTOR (preexistente) | Números |
|---|---|---|---|---|---|
| A1 | **Relámpago Bífido** | Forked Lightning | Cono bifurcado frontal (**25°, 18 m**): **270 %** a todos; marca al final | La marca **encadena**: un arco salta del Conductor a hasta **2 enemigos** en 5 m (**+80 %** c/u; los saltados quedan marcados al final) | **CD 11 s** · 16f · 4f · 22f; dash-cancel desde f22 |
| A2 | **Orbe Fulminante** | Ball Lightning (SU stun) | Orbe lento y gordo (**18 m/s, hitbox 0,35 m**, 25 m, se detiene en el primero — esquivable, D14): **240 % + STUN 0,8 s** (élite 0,5 s · jefe slow 20 %/1,5 s); marca al final | El orbe **estalla**: **140 % + el stun** a los DEMÁS enemigos en Ø3 m (el primario no recibe la explosión; misma degradación) | **CD 14 s** · 18f startup · 24f recovery; dash-cancel desde f24 |
| A3 | **Impulso Galvánico** | El impulso de velocidad de la pasiva ML | **+35 % de velocidad por 2,5 s** y limpia slows (no desplaza — ⚠ rat. 2). Activable durante recoveries propios y durante la carga de la Plena (no interrumpe nada) | Al activarse: **refresca todas tus marcas vivas a 4 s**, y si hay ≥1 Conductor vivo, tu siguiente activa lanzada en 4 s tiene **−2 s de CD** | **0 %** (utilidad neutra, patrón 05 §2) · **CD 16 s** · activación 6f |
| A4 | **Pararrayos** | **INVENTADA** (fantasía de tormenta) | Estaca eléctrica (retícula, 20 m; **intangible, sin colisión ni hitbox atacable** — simplificación estilo Eco D30): zona **Ø3,5 m** que pulsa en **t+0,5 / 1,5 / 2,5 s** (**75 %/pulso**) y **ralentiza 25 %** dentro; lo golpeado queda marcado al final de cada pulso | Los pulsos **saltan entre Conductores** dentro de la zona (**+40 %/pulso** a cada marcado adicional) | **CD 13 s** · 14f · 20f; dash-cancel desde f16. Su control de zona |

## 5. Ultimate — «Ira del Trueno» (adapta Thunder's Wrath)

Activación 18f (no cancelable; flinch = CD de gracia 5 s). Marcas un área (retícula,
25 m, **indicador Ø5 m — ES la hitbox, esquivable**); tras **0,9 s** cae el rayo:
**600 %** centro (Ø2,5 m) / **350 %** borde + **stun 0,8 s** centro (élite 0,5 s ·
jefe slow 20 %/1,5 s). **Cada Conductor golpeado desencadena UN Trueno secundario**
tras 0,4 s (**+150 %** AoE Ø2,5 m sobre él).

**Reglas de resolución (cierre del lente):** solo el rayo inicial desencadena truenos ·
**máx. 1 trueno por Conductor y máx. 3** (los 3 más cercanos al centro) · los truenos
NO desencadenan más truenos · los truenos NO consumen marcas · **la ulti NO marca**
(cobra marcas, no las imprime) · su daño no se beneficia del castigo ×2 (regla
espejada del roster). **Tope por objetivo: 600+150 = 750 %** ✓.

- **Presupuesto:** vs solitario marcado **750 %** (bajo la banda — ⚠ rat. 3); vs pack
  de 2–3 marcados **850–1 000 %** ✓. **CD 75 s** ✓. La ulti-examen: marcar ANTES.
- N10 vs lobo: centro+trueno = 38×7,5×0,75 = **214 = 67 % de su vida** en un impacto —
  el pico más alto del juego, esquivable, cada 75 s.

## 6. Dash modificado — «Parpadeo» (D10; el ejemplo LITERAL del chat fundacional)

El dash del bastón es un **micro-teletransporte de 4 m**: desapareces y apareces (⚠
rat. 1). **Atraviesa enemigos** (el pack que te encierra deja de encerrarte), **NO
terreno ni muros** — si el destino está ocupado o bloqueado, **se acorta al último
punto libre de la línea** (nunca falla, nunca reembolsa; se ajusta al suelo
navegable). Costo 25 estamina; **total 30f (27+3 de reaparición)**; **intangible
f1–f12** (protege ANTES, expone después — perfil invertido al i-frame estándar
f4–f15); cancelable en ataque desde f24. Presupuesto: lateral, ±0 % de daño — cambia
CÓMO esquivas, no cuánto.

## 7. Combos por orden y cancelaciones

**Rutas:**
1. **«Circuito Cerrado»** (el loop) — `A1 (imprime marcas) → Pararrayos sobre los
   Conductores (pulsos saltando) → Chispas +25 % → Orbe al que quede vivo (estalla
   sobre los marcados)`: la secuencia ES el arma; cada botón cobra lo que el anterior
   imprimió.
2. **«El Veredicto»** (burst single, CORREGIDO — la Plena no cabe en el stun a ninguna
   distancia; el combo real siempre fue el tap) — `Orbe (stun 0,8 s) → Descarga TAP
   castigada ×2 dentro del stun (180×2 = 360 %) → Chispa marcada`: Orbe 240 + tap 360 =
   600 % → 38×6,0×0,75 = **171 = 53 % del lobo en ~1,3–1,5 s** a 25 m. Pagado con el
   CD 14 s del Orbe y su esquivabilidad.
3. **«Tormenta Anunciada»** (la apertura de pack) — `Impulso Galvánico → A1 masivo
   (todos marcados) → ULTI al centro (truenos ×3) → Pararrayos a los que corran`.
4. **Micro-ruta de parry:** parry → 0,8 s: cabe **1 tap ×2 = 103 = 32 %** (release
   0,33 + vuelo ≈ impacto 0,38–0,55 s ✓). **Vs jefe (stun 0,4 s): el tap entra AL
   LÍMITE** (impacto ~0,38–0,40 s; el favor-the-defender de 05 §4 lo asegura): 38×1,8
   ×2×0,556 ≈ **76**; el seguro es Chispa ×2 ≈ **27**. Jerarquía de castigos: arco 68
   < bastón 103 < hacha 137 < espada 148 ✓.

**Cancelaciones:** Chispa → dash o parry en cualquier frame · carga de la Plena → dash
o parry siempre (pierde el rayo, sin gastar el CD compartido) · A1→dash f22 · A2→dash
f24 · A3 no interrumpe nada · A4→dash f16 · ulti 18f no cancelable · parry acertado:
recovery 0.

## 8. Maestría 1→50 (E3/E4)

| Hito | Desbloquea |
|---|---|
| M1 | **Chispa + Descarga (tap y plena)** |
| M4 | **Relámpago Bífido** (A1 — la primera impresora de marcas) |
| M8 | Pasiva **Conducción** — marcas + el +25 % de la Chispa (ya hay activa que marca: la pasiva nace VIVA — cierre del lente: en v0.1 era inerte 4 niveles) |
| M12 | Dash modificado **Parpadeo** |
| M16 | **Orbe Fulminante** (A2 — el stun) |
| M20 | **Conducción plena** — se activan los efectos EXTRA vs Conductor de todas las activas |
| M24 | **Pararrayos** (A4) |
| **M30** | **PRUEBA DEL CIRCUITO** → **Impulso Galvánico** (A3) |
| M38 | Ultimate **Ira del Trueno** |
| **M50** | **PRUEBA DE LA TORMENTA** → técnica maestra **«Tormenta Perpetua»**: los Conductores duran 6 s y la cadena de A1 salta a 3 — perdón de secuencia, no techo + cosmético (anillo orbitado por chispas) |

- **Los niveles sin hito DE ARMA no otorgan nada** (hitos universales M10/M34/M42/M46
  → doc 07, D59/D61). Fallar una prueba = reintento con CD 5 min.
- **Prueba M30 «del Circuito»** — desempeño de 90 s (oleadas continuas, NO se agotan):
  **≥ 10 detonaciones de Conducción** · **≥ 4 enemigos aturdidos con el Orbe** ·
  ≤ 3 golpes recibidos.
- **Prueba M50 «de la Tormenta»** — élite espectral + 2 acólitos (a tu nivel; ejecución
  estándar ~44–46 s con ulti): limpiar en **≤ 55 s** · ≥ 1 ulti que golpee 2+
  Conductores · ≥ 6 detonaciones · ≤ 2 golpes recibidos.

## 9. Matchups PvE

- **Mob normal:** lo borra: El Veredicto (53 %) + chispas marcadas → **~5,5–6 s** con
  circuito; solo-chispas, ~13 s (su flojo es EL más pobre).
- **Grupo (3–4):** digna cada 75 s (Galvánico → A1 → ulti → Pararrayos); entre
  cooldowns, sufre (chispas de a uno): **~2,3–2,4×ATK/s ≈ 0,6× el hacha** ✓.
- **Élite:** ~50 s — colgada del circuito: si el Orbe falla (18 m/s), el ciclo se
  descuadra. Más CONTROL que nadie (stun 0,5 + slow de zona).
- **Jefe:** ~4,9 min — la prima de rango (uptime 0,75) la beneficia como al arco ⚠
  (mismo riesgo de prima a vigilar); sus picos de cooldown se desperdician contra
  fases de invulnerabilidad: leer el timing importa doble. Castigo de parry al jefe:
  tap al límite (76) o Chispa segura (27) — declarado en §7.
- **Debilidad clara (triple):** (1) **el peor sostenido sin cooldowns** (0,865); (2)
  **proyectiles lentos y esquivables** (Orbe 18 m/s): contra enemigos erráticos su CC
  falla y todo cae en cascada; (3) **cero respuesta encerrada** con cooldowns en gris:
  el Parpadeo es su única salida. Su peor día: un enemigo veloz y solitario con sus
  cooldowns gastados.

## 10. Chequeo de balance (N10 · bestiario v0.4: lobo 320 / jabalí 1 600 / jefe 7 100)

- **Rotación single-target (12 s, v0.2 verificada):** 2 taps 2×1,80 = **3,60** · A1
  270 % (1 uso, CD 11) = **2,70** · A2 240×(12/14) = **2,06** · A4 225×(12/13) =
  **2,08** · 10 Chispas ×0,65×1,19 (marca ~75 %) = **7,74** → **18,18×ATK/12 s =
  1,52×ATK/s** ✓. Presupuesto de tiempo: 1,8+0,7+0,7+0,57+7,5 = **11,27 s ≤ 12** ✓.
  (La Plena queda FUERA de la rotación: es apertura/ventana — comparte CD con el tap.)
  Nota de honestidad: los 3 pulsos de A4 contra un objetivo único asumen élite/jefe
  (que sí pisan la zona 3 s); un lobo móvil come 1 pulso — la vara single es de
  encuentros largos.
- **Banda del arma: flojo 0,87 · vara 1,52 · techo ~1,65** (Veredicto-tap tejido:
  +171×0,75 efectivos/14 s ≈ +0,11–0,13). **Jerarquía D13 real: 1,48 < 1,52 < 1,55 <
  1,59** ✓ — y sin óptimos degenerados: solo-cargados ya no existe (CD compartido),
  solo-taps = 180×12/5 s… acotado por el mismo CD a 2 usos/12 s ✓.
- **TTK lobo:** 320/(1,52×38×0,75 = 43,3) = **7,4 s** ✓ (con El Veredicto de apertura:
  ~5,5–6 s) · **élite:** 1 600/32,0 = **50,0 s** ✓ · **jefe solo:** 7 100/24,1 =
  **295 s ≈ 4,9 min** ✓.
- **Castigos:** tap ×2 = **103 = 32 %** ✓; vs jefe 76 (al límite) / Chispa 27 ✓.
- **Burst:** El Veredicto 171 en ~1,4 s (cada 14 s) · ulti 214 en un impacto — los
  picos más altos del juego, pagados en esquivabilidad y cooldowns ✓.
- **Nivel 1 (escuela, solo básicos; vida-escuela ~128 HP):** 0,865×20×0,92 ≈ 15,9 →
  **TTK ~8,0 s** ✓ — el arranque más lento del roster (coherente con ★4; vigilar
  frustración temprana: el tutorial debe empujar al mago a sus activas en M4).
- **Sin desplazamientos prohibidos:** A3 es buff, no dash ✓; el Parpadeo vive en el
  slot D10 ✓; ninguna activa mueve al jugador ✓.
- **Riesgos a playtest:** (1) el Orbe→tap castigado (171 cada 14 s) si la puntería
  media sube — palanca: stun del Orbe 0,6 s; (2) el Parpadeo atravesando mobs puede
  trivializar los encierros — palanca: no atraviesa élites/jefes; (3) kiting-lite
  (casteo al 80 % + Galvánico): verificado acotado (5,4 m/s < 5,5 del lobo), vigilar
  con equipo de velocidad futuro; (4) la prima de uptime 0,75 vs jefes (compartida
  con el arco); (5) el piso 0,87 hace duro el arranque M1–M3 — mitigación por
  presentación (D35 ★4 + orden de armas del tutorial), no por números.