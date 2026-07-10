# FICHA DE ARMA — HACHA «TAJO ERRANTE» (concepto propio de Carlos [F] — sin héroe ML)

> **Estado: ✅ APROBADA POR CARLOS «por ahora» (D34, 2026-07-09)** — v0.2 con
> verificación adversarial (el paquete corrector arregló la rotación que violaba D13)
> y las 4 ratificaciones concedidas. **Nombre provisional: «TAJO ERRANTE»**
> (alternativa en reserva: Vientohierro). Números anclados a `../05-combate.md` v0.4
> (N10: ATK 38).
> Jerarquía D13 verificada: **hacha 1,48 < arco 1,55 < espada 1,59** en objetivo único;
> la mejor del roster contra GRUPOS. Fundamentos dictados por Carlos (D33).

## ⚠️ Decisiones conscientes a ratificar
1. **El torbellino/giro NO está en este kit** — es la seña del MARTILLO de Balmond
   (post-v1, D24): no se la robamos. El AoE del hacha son sus barridos y el lanzamiento.
2. **A4 «Embate» introduce el EMPUJE (knockback)** — CC nuevo: degradación normal 3 m /
   élite 1,5 m / jefe 0; la INTERRUPCIÓN degrada igual (normal sí / élite sí / jefe NO).
3. **El daño de la propia ulti no se beneficia del castigo ×2** (espejo de la
   ratificación de Sentencia): sin esto, la ida stuneaba y la vuelta castigaba ×2 →
   1 100 % > banda.
4. **Regla universal propuesta (→ 05 §2): los medidores de arma (Compás, Inercia…) se
   limpian al cambiar de arma** (D5); viven su duración natural en combate.

## 1. Identidad y fantasía

**Dificultad: ★☆☆☆☆ (1/5, D35)** — la más amable del roster: los barridos conectan
solos, el whiff no castiga, la Inercia se llena sola. Su profundidad (líneas de
retorno) es opcional, no obligatoria.

**Tajo Errante** es el peso hecho arma: un hacha de leñador de guerra que barre en
arcos anchos, cobra impulso con cada impacto (la **Inercia** de [F]) y, cuando la
sueltas, **el hierro viaja** — se clava donde apuntas y vuelve a tu mano cortando todo
lo que la línea toque. Menos daño que la espada contra uno (D13), **la reina de los
packs**: donde Filosangre elige una presa y Cuerdaluna teme al montón, el hacha SONRÍE
cuando la rodean. Lenta, ancha, imparable. Low-poly: cabeza de hierro con muescas,
mango de fresno; la cabeza deja estela por carga de Inercia (legible a distancia).

## 2. Ataques básicos (pesados, anchos — golpean a TODOS en el arco)

| Acción | Frames | Coef | Notas |
|---|---|---|---|
| **Ligero 1 «Barrido»** | 18f · 6f · 30f (54f / 0,9 s) | **90 %** | Arco frontal **160°, 3,0 m**: golpea a todos los que abarque. Dash-cancel desde f36 |
| **Ligero 2 «Contrabarrido»** | 16f · 6f · 44f (66f / 1,1 s) | **120 %** | Mismo arco, vuelta contraria. Dash-cancel desde f40 |
| **Fuerte (tap) «Leñazo»** | 26f · 6f · 28f (60f / 1,0 s) | **240 %** | Golpe descendente, cono **3 m × 90°**. **CD interno 5 s** (patrón); comprometido desde f12. Conecta a ~450 ms: entra en el stun de parry estándar (0,8 s), **NO en el del jefe (0,4 s)** — ver §9 |
| **Fuerte cargado «Quiebrasuelos»** | carga 0,7 s (270 %) → 1,1 s (**330 %**, lineal) + liberación 14f | 6f · 30f | Impacto **circular 360°, radio 3 m**. **CD interno 5 s** (simetría con el tap — sin él, su spam era el óptimo degenerado en pack: 4,6–5,7×). No cancelable tras soltar; super-armor → P-C7 |

- Cadena = 2 golpes / 2,0 s / 210 % → piso single-target **1,05×ATK/s** (espada 1,15,
  arco 1,125 — el hacha paga su anchura). Persistencia de cadena 2,5 s (patrón 05 §2).

## 3. Pasiva — «Inercia» (D12, la mecánica de [F]: cada impacto potencia el siguiente)

- Cada **BÁSICO** de hacha (Barrido/Contrabarrido/Leñazo/Quiebrasuelos — solo básicos,
  paralelo exacto al Colmillo de la espada) que **conecta con al menos un enemigo**
  apila **+5 % de daño** (máx. **4 cargas = +20 %**; duran 5 s; cada impacto refresca).
  El whiff NO resta (a diferencia del Compás del arco): solo el tiempo apaga.
- La Inercia potencia **todo el daño del hacha** mientras está activa (básicos,
  activas, retorno, ulti) — se GENERA solo con básicos, se GASTA en todo.
- Al cambiar de arma, las cargas se limpian (⚠ ratificación 4).
- Identidad aritmética: en pack está siempre llena (~t3 del combate); contra uno exige
  ritmo sin huecos. **Banda del arma: flojo 1,26 · vara 1,48 · techo ~1,64** (flojo
  alto — el masher de hacha rinde decente pero su techo es el más bajo del roster:
  el arma perdona abajo y limita arriba, espejo del arco que castiga abajo y premia
  arriba; ⚠ nota de vigilancia — el flojo excede la banda 0,95–1,15 de 05 §2, palanca:
  Inercia +4 %/carga).

## 4. Activas (solo cooldown D15; ninguna desplaza al jugador, D23)

| # | Nombre | Origen | Efecto | Números |
|---|---|---|---|---|
| A1 | **Lanzamiento Errante** | **EL CORAZÓN [F]/D33** | Mantén = apuntar (retícula; **distancia controlable 8–25 m** [F]; movimiento al 60 %; mín. 0,2 s, máx. 3 s — pasado, se cancela sin CD); suelta (gesto: 14f startup / 16f recovery) = el hacha vuela en línea (**30 m/s, hitbox 0,4 m**): al PRIMER enemigo **280 % + stun 0,5 s** (élite slow 30 %/2 s · jefe slow 15 %/1,5 s) y **se clava EN EL PUNTO de impacto** (no viaja con él; si no golpea a nadie, se clava en suelo/pared a la distancia apuntada; si muere el clavado, el hacha queda en el punto). Tras **1,8 s vuelve SOLA en línea recta a tu mano** (30 m/s, hitbox 0,4 m) golpeando TODO a su paso (**120 % c/u — EXCEPTO al objetivo ya clavado**, que no recibe el retorno). **Reactivar = llamada anticipada.** Mientras vuela: puños de emergencia (40 %, ciclo 30f, alcance 1,8 m; refrescan Inercia sin apilar; castigan parry 61), dash y parry — **A2–A4 y ulti BLOQUEADAS sin hacha** (costo real). Flinch en el apuntado = lo pierde sin CD; knockdown durante el vuelo no altera el retorno | **280 % ida (single garantizado) + 120 % por enemigo en la línea de vuelta** · **CD 12 s DESDE EL LANZAMIENTO** (banda D33 10–14 ✓; la llamada anticipada no lo acorta) · N10 vs lobo: ida 80 = 25 %; un mob distinto cruzado por la vuelta: 34 |
| A2 | **Hendedor** | Inventada (fantasía del leñador) | Tajo vertical que PARTE: cono estrecho **2,5 × 1,5 m**, un solo objetivo (el más cercano al centro de la retícula; empate → el más cercano a ti); **slow 50 %/2 s** (élite 30 %/2 s · jefe 15 %/1,5 s) | **200 %** · **CD 12 s** · 22f · 4f · 26f; dash-cancel desde f34 |
| A3 | **Guardia del Leñador** | Inventada (utilidad neutra al DPS, patrón 05 §2) | Plantas el hacha al frente (**frontal 180°**) durante **1,2 s**: daño frontal **−50 %**, **niega el hit-flinch Y el knockdown frontal** (la embestida te empuja el orgullo, no el cuerpo); tu siguiente ligero en 3 s gana **+2 cargas de Inercia**. **Inutilizable mientras el hacha vuela** | **0 %** · **CD 16 s** · activación 8f; cancelable por dash (pierde el efecto) |
| A4 | **Embate** | Inventada (el mango como ariete) — **utilidad neutra al DPS** | Empujón seco de mango: cono **2 m × 120°**: **EMPUJA 3 m** (élite 1,5 m · jefe 0) e **interrumpe básicos en startup** (normal/élite sí · jefe NO — ⚠ ratificación 2). Repetición: patrón pleno→reducido→inmune (un mob empujado 2 veces en 6 s se vuelve inmune al empuje 8 s — anti ping-pong en party) | **60 %** (neutro: fuera de la rotación de daño) · **CD 14 s** · 12f · 3f · 20f; dash-cancel desde f16. El peel de masas que espada y arco NO tienen |

## 5. Ultimate — «Errante Colosal» (el examen de identidad)

Activación 20f (no cancelable; flinch en activación = CD de gracia 5 s). Lanzas un
hacha espectral colosal en línea recta (**hasta 30 m, 2,5 m de ancho, 30 m/s; NO
atraviesa terreno/paredes — la línea termina donde el mundo la corte**): **500 %** a
todo lo que atraviesa + **stun 1,0 s** (élite 0,6 s · jefe slow 20 %/1,5 s). Al llegar
al final **regresa hacia TU posición actual** (segunda línea — te mueves para
dibujarla): **300 %** a todo. **El daño de la ulti NO se beneficia del castigo ×2**
(⚠ ratificación 3 — ni el de la vuelta sobre los aturdidos por la ida, ni tus básicos
lo pierden: ellos SÍ castigan durante el stun).

- **Presupuesto:** 500 + 300 = **800 %** por objetivo cruzado dos veces ✓ (banda
  800–1 000, pagada en línea). **CD 70 s** ✓.
- **Condición honesta (D14):** skillshot doble — la ida la apuntas, la vuelta la dibuja
  tu reposicionamiento. Mal usada rinde 500 o menos.

## 6. Dash modificado — «Paso Firme» (D10, el ejemplo fundacional del hacha)

Dash universal (25 estamina, 27f, i-frames f4–f15) con el trade de [F]: **más corto
pero blindado** — 4 m → **3,2 m (−20 %, tope D10)**, y tras los i-frames añade **12f de
reducción de daño del 40 %** (f16–f27). El latido: *barrido → el pack contesta → paso
firme A TRAVÉS del golpe → contrabarrido con Inercia llena.*

## 7. Combos por orden y cancelaciones

**Rutas:**
1. **«Leña al fuego»** (el loop de pack) — `Barrido → Contrabarrido → Quiebrasuelos
   360° (cuando enfría) → Embate a los que queden pegados`: la Inercia nunca baja;
   todo el arco come.
2. **«Ida y vuelta»** — `Lanzamiento a la línea del pack → entrar con dash/puños →
   reposicionarte DETRÁS del grupo → el retorno los cruza a todos (120 % c/u) → cadena
   con Inercia`: el combo que define al arma (D33c). El clavado no recibe la vuelta:
   la línea se dibuja para los DEMÁS.
3. **«Juicio del Leñador»** (castigo de parry) — `parry → Leñazo ×2` = **137 = 43 %
   del lobo**, cada 5 s (bajo la espada 148 ✓ D13). **Contra el jefe (stun 0,4 s) el
   Leñazo NO llega (450 ms): castigas con Barrido ×2 = 38** — el peor castigo-vs-jefe
   del roster, el precio de la lentitud (ver §9).
4. **«Muro»** — `Guardia contra la embestida telegrafiada (niega knockdown) → +2
   Inercia → Leñazo`: convierte el golpe que ibas a comer en daño.

**Cancelaciones:** L1→dash f36 · L2→f40 · Leñazo comprometido desde f12 · carga del
Quiebrasuelos → dash o parry siempre (pierde el golpe, sin CD) · apuntado del
Lanzamiento → dash o parry cancelan (sin CD; el hacha no sale) · A2→dash f34 · A3
cancelable siempre · A4→dash f16 · ulti 20f no cancelable · parry acertado: recovery 0.

## 8. Maestría 1→50 (E3/E4)

| Hito | Desbloquea |
|---|---|
| M1 | **Barrido + Contrabarrido + Fuerte (tap y cargado)** |
| M4 | Pasiva **Inercia** — máx. 2 cargas |
| M8 | **Hendedor** (A2) |
| M12 | Dash modificado **Paso Firme** |
| M16 | **Lanzamiento Errante** (A1 — EL botón [F]) |
| M20 | **Inercia plena** — máx. 4 cargas |
| M24 | **Embate** (A4) |
| **M30** | **PRUEBA DE LA TALA** → **Guardia del Leñador** (A3) |
| M38 | Ultimate **Errante Colosal** |
| **M50** | **PRUEBA DEL HIERRO ERRANTE** → técnica maestra **«Órbita»**: el retorno del Lanzamiento puede redirigirse UNA vez (reactivar durante la vuelta: el hacha vira hacia tu nueva posición — dos líneas de corte; el CD corre desde el lanzamiento: redirigir no te castiga) + cosmético (muescas ígneas) |

- **Los niveles sin hito DE ARMA no otorgan nada** (hitos universales M10/M34/M42/M46
  → doc 07, D59/D61). Fallar una prueba = reintento con CD 5 min.
- **Prueba M30 «de la Tala»** — desempeño de 90 s (oleadas continuas, NO se agotan):
  **≥ 12 golpes que conecten con 2+ enemigos a la vez** · **≥ 6 lanzamientos cuyo
  retorno impacte al menos 1 enemigo** (con CD 12 s desde el lanzamiento caben 7–8:
  margen justo) · mantener Inercia ≥ 2 cargas el 60 % del combate · ≤ 3 golpes
  recibidos.
- **Prueba M50 «del Hierro Errante»** — **grupo élite** (1 jabalí + 4 lobos a tu
  nivel — la prueba de la reina de packs): limpiarlo en **≤ 50 s** (ejecución
  competente ~28–30 s: el margen premia no morir, no correr) · ≥ 2 retornos que crucen
  3+ enemigos · ≤ 2 golpes recibidos.

## 9. Matchups PvE

- **Mob normal (1v1): su matchup más lento — intencional.** 7,7 s de compás pesado;
  con apertura de Lanzamiento (80 al llegar), **~6 s**.
- **Grupo (3–4): SU NICHO — la mejor del juego.** Barridos que tocan todo (~3,3×
  efectivos de piso), Quiebrasuelos 360°, Embate empuja, el retorno cruza la fila:
  **~3,6–4,0×ATK/s efectivos = 1,7–1,9× la espada en packs** (espejo exacto de su
  déficit single).
- **Élite:** honesta pero lenta: **~51–52 s** (slow de Hendedor + Guardia la mantienen
  viva). Peor que espada (48) y arco (46–49) — correcto por D13.
- **Jefe: su examen más duro.** **~5,4 min** en solitario (espada 5,0; arco 4,8) — y su
  castigo de parry al jefe es el peor del roster (Barrido ×2 = 38 vs 87 de la espada):
  la lentitud se paga donde el stun es corto. Su mejor ventana segura: Lanzamiento a
  máxima distancia + reposición.
- **Debilidad clara (triple):** (1) **el peor single-target del roster** — élites y
  jefes cuesta arriba, castigo-vs-jefe pobre; (2) **lenta y comprometida**: startups
  largos, whiffs caros, dash corto; (3) **cero presencia a distancia** fuera del
  Lanzamiento (CD 12 s): entre lanzamientos, si no toca, no existe. Su peor día: un
  élite veloz a campo abierto.

## 10. Chequeo de balance (N10 · bestiario v0.4: lobo 320 / jabalí 1 600 / jefe 7 100)

- **Rotación single-target (12 s, verificada tras el paquete corrector):** ligeros
  7,5 s × 1,05 × 1,20 = 9,45 · puños durante el vuelo 1,04 · Leñazo 240 % × 1,20 =
  2,88 · Hendedor 200 % × 1,20 × (12/12) = 2,40 → con uso realista 2,0 · Lanzamiento
  280 % × 1,20 × (12/13,8 período real) = 2,43 · Embate NEUTRO (fuera) →
  **≈17,8×ATK/12 s = 1,48×ATK/s** ✓ — **hacha 1,48 < arco 1,55 < espada 1,59** (D13
  real, no declarada). Presupuesto de tiempo: 12,0 s ✓.
- **Banda del arma: flojo 1,26 · vara 1,48 · techo ~1,64** (castigos cada ~5 s:
  +137×0,5 amortizado ≈ +0,16). El techo más bajo del roster: el hacha perdona al
  masher y limita al virtuoso — su expresión de skill vive en el POSICIONAMIENTO
  (líneas de retorno, arcos llenos), no en el tempo fino. ⚠ El flojo 1,26 excede la
  banda 0,95–1,15 del patrón: decisión consciente a vigilar (palanca: Inercia 4 %).
- **Pack de 3 (Inercia llena):** ligeros 3,28 + retorno amortizado +0,5 + Quiebrasuelos
  (CD 5 s) ocasional ≈ **3,6–4,0×ATK/s** → 3 lobos (960 HP) en **~9 s**.
- **TTK lobo (1v1):** 320/(1,48×38×0,75 = 42,2) = **7,6 s** ✓ (apertura: ~6 s) ·
  **élite:** 1 600/(1,48×38×0,652×0,85 = 31,2) = **51,3 s** ✓ · **jefe solo:**
  7 100/(1,48×38×0,556×0,7 = 21,9) = **324 s ≈ 5,4 min** (con ulti ~305) — el precio
  de la reina de packs.
- **Castigos:** Leñazo ×2 = **137 = 43 %** ✓ (jerarquía 68 arco < 137 hacha < 148
  espada ✓); vs jefe: Barrido ×2 = **38** (declarado, §9).
- **Nivel 1 (escuela, solo básicos):** DPS ≈ 19,4 → TTK ~6 s ✓; 4.º golpe mata ✓.
- **Sin desplazamientos prohibidos** ✓ (el hacha viaja, tú no; Embate mueve enemigos;
  la ulti es proyectil; dash −20 % con trade defensivo = ejemplo [F] ✓).
- **Riesgos a playtest:** (1) el flojo 1,26 (¿el masher de hacha vive demasiado
  bien?) — palanca: Inercia 4 %/carga; (2) la línea de retorno con latencia (el
  servidor decide con favor-the-thrower ~100 ms); (3) Embate empujando mobs fuera de
  telegraphs de la party — social, vigilar; (4) Guardia negando knockdown cada 16 s vs
  jefes de embestida — palanca: solo niega el knockdown de mobs normales/élites;
  (5) verificar que puños (40 %) jamás sean estilo principal.
