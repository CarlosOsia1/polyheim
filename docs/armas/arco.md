# FICHA DE ARMA — ARCO «CUERDALUNA» (fuente única: Miya, D25)

> **Estado: 🟡 v0.3 — APROBADA POR CARLOS en su conjunto (D29)** con dos cambios suyos
> aplicados: **sin puntos débiles (D26)** y **la invisibilidad reemplazada por la
> Flecha de Anclaje** (elegida 2026-07-08). Números anclados a `../05-combate.md` v0.4
> (N10: ATK 38; vara: DPS bien jugado ≈ 1,6×ATK). Nombre «Cuerdaluna» aún por ratificar
> (alternativa: «Vigía Lunar»).

## ⚠️ Cambios conscientes pendientes de ratificar
1. **Eco/gemelas sin hitbox propia** (simplificación de D14): duplican el resultado del
   tiro original — si falla, fallan; solo objetivo primario, sin perforación.
2. **Dash-flecha en TODO dash** (el candidato [F] era solo «hacia atrás»): extendido
   por fluidez; el original sobrevive como bonus del retrodash (60 %).

## 1. Identidad y fantasía

**Dificultad: ★★☆☆☆ (2/5, D35)** — inputs simples y rango seguro (arma tutorial [S0]);
la exigencia fina es la puntería sostenida: el Compás castiga fallar.

**Cuerdaluna** es un metrónomo de plata: la arquera centinela de la luna no dispara
flechas, marca compases. Sin melee, daño bajo por flecha, cadencia alta — «pam pam pam»
que se GANA con puntería y se enfría con cada fallo (D13/D14). Su poder es un **ritmo
frágil**: acertar acelera, fallar resta, y la luna llena se gasta en un solo tiro.
Candidata a arma tutorial (dictado de Carlos [S0]: «el más simple de todos»). Arco
largo de asta curva plateada, low-poly, que brilla por fases según el Compás.

## 2. Ataques básicos

| Acción | Frames | Coef | Notas |
|---|---|---|---|
| **Ligero «Pulso»** | ciclo 30f (2,0/s) en frío → 24f (2,5/s) a Luna Llena; **release f8 (frío) / f6 (Luna Llena)**; el resto es re-nock cancelable | **45 %/flecha** | Proyectil recto real (40 m/s, hitbox radio 0,15 m, se puede fallar — D14). **Alcance: daño pleno 0–30 m, caída lineal hasta 60 % en 40 m, despawn a 40 m; los aciertos a >30 m NO generan cargas.** Sin munición. **Postura de tiro:** mantener el ataque limita tu velocidad al 70 % (3,5 m/s); no hay disparo a paso completo; el sprint cancela el ataque |
| **Fuerte «Tensar»** | carga **0,3 s (mín) → 1,2 s (plena)**, movimiento al 40 % + recovery 24f | **lineal 120 % → 190 %** | Ciclo pleno ~1,7 s → 1,12×ATK/s en spam ≤ piso — **el spam de plenos nunca es óptimo** (cierre ALTA del lente balance). <0,3 s no dispara. Carga plena **perfora** (2.º objetivo 60 %). **Sobretensar >2,5 s: la retícula tiembla** (cono 0°→2,5° hasta 4,5 s). Cancelar con dash o parry pierde la flecha, sin CD |

- Piso de básicos rampado: 0,45×2,5 = **1,125×ATK/s**. En frío: **0,90**.

## 3. Pasiva — «Compás de Plata» (adapta la pasiva de la fuente)

- **Generan/restan cargas SOLO: Pulso y la flecha del dash** (que no resta al fallar).
  **Tensar, A1, astillas de A2, A3, Abanico, Eco y gemelas: NEUTRAS** — el ritmo lo
  construye el pulso, el pleno lo cobra.
- Cada Pulso que **acierta** (≤30 m): +5 % de cadencia (máx. **5 cargas** = +25 %;
  duran 4 s, cada acierto refresca). **Fallar un Pulso resta 1 carga** (la retícula
  late al compás — tu DPS es tu precisión sostenida, D14).
- A 5 cargas: **Luna Llena**. El siguiente **tiro pleno** dispara un **Eco de Plata**:
  flecha espectral que **duplica el resultado del tiro al 70 %** (sin hitbox propia —
  ⚠️ ratificación 1) — total 260 %; **74 de daño** (N10 vs mob normal). **El Eco
  consume las 5 cargas** (~2,2 s de reconstrucción).
- Horquilla de identidad: 0,90 (frío) ↔ 1,125 (Luna Llena) + decidir cuándo gastar el
  Eco. El arco castiga fallar más que ninguna otra arma.

## 4. Activas (solo cooldown D15; ninguna es dash, D23)

| # | Nombre | Origen | Efecto | Números |
|---|---|---|---|---|
| A1 | **Cénit Lunar** | **(a) dictada por Carlos** | Marcas un punto (retícula, 25 m); tras **0,7 s** cae una flecha del cielo — **el indicador Ø2,5 m ES la hitbox: AoE** (esquivable). Impacto = **stun 1,0 s** a todo lo que pise; al caer salen **4 flechas en cruz** (8 m, 25 m/s, primer enemigo, sin perforar) que ralentizan | **320 %** AoE central; laterales **80 % c/u + slow 30 %/2 s**; **CD 14 s**. N10 vs mob normal: **91 ≈ 28 %** de su vida; el stun abre castigo ×2. Élite: stun 0,6 s; jefe: sin stun → slow 20 %/2 s |
| A2 | **Cadencia Creciente** | **(b) dictada por Carlos** | **+40 % de cadencia 4 s**; cada flecha **astilla**: salpica 30 % de su daño en 2 m (astillas neutras) | Instantánea. Extra ≈ coef 180 ✓. **CD 12 s**. Durante la ulti: solo astilla |
| A3 | **Flecha de Anclaje** | **(c) REEMPLAZA la invisibilidad (Carlos); deriva del ROOT real de la fuente** (su flecha inmoviliza en ML) | Proyectil recto (35 m/s, 25 m): **CLAVA al primer enemigo al suelo — inmovilizado 1,5 s** (élite 0,8 s; jefe → slow 30 %/2 s). **No aturde** (no abre castigo ×2 — solo lo frena). Neutra al Compás | **150 %** de daño. Startup 12f, recovery 18f (→ dash desde f8). **CD 16 s**. Su peel: el jabalí que embiste se queda clavado a 5 m mientras retrocedes disparando |
| A4 | **Abanico Menguante** | **(d) INVENTADA desde la fantasía de la fuente** | **5 flechas en abanico** (cono 35°, 12 m, 30 m/s, sin perforar, neutras) en un solo gesto | **75 % c/u** (máx. 375 % a quemarropa vs hitbox grande; vs pack ~1–2 por mob). Startup 14f, recovery 20f (→ dash desde f8). **CD 10 s**. Su única respuesta a corta |

## 5. Ultimate — «Plenilunio» (adapta la ulti real de la fuente)

Durante **8 s**: cargas del Compás **al máximo y no pueden caer**, cadencia fija 2,5/s,
y **cada PULSO (solo el ligero)** dispara una **gemela de plata al 100 %** que duplica
el resultado del tiro (regla del Eco). **Tensar dentro dispara su 190 % «desnudo»**
(sin gemela ni Eco — si la generara, la ulti valdría ~1 630 % y rompería la banda). Al
activar: limpia debuffs, inmune a slows, +20 % velocidad. Activación 18f, no
cancelable. A2 dentro: solo astilla. **Al expirar: sales en Luna Llena** (5 cargas,
temporizador estándar).
- **Aritmética:** +9,0×ATK sobre lo sostenido = **coef efectivo 900 %** ✓ · **CD 75 s** ✓.
- **Condición honesta (D14):** 900 % es el techo — cada flecha puede fallar.

## 6. Dash modificado — «Tensar en Retirada» (D10)

Dash universal estándar (25 estamina, 27f, 4 m, i-frames f4–f15). Modificador: **todo
dash deja una flecha lista** (⚠️ ratificación 2) — el primer **Pulso** en 1,2 s sale
con startup **2f** y fallarlo no resta cargas; **no aplica a Tensar**. Retrodash (>90°
de la retícula): esa flecha sube a **60 %**. Presupuesto: **<1 % del daño** — su valor
real es TEMPO. El latido del arma: *dash atrás → flecha → seguir disparando* — a 25 de
estamina por paso y con el sprint drenando, no hay kiteo infinito.

## 7. Combos por orden y cancelaciones

**Rutas:**
1. **«Cielo Abierto»** — `A1 → empezar a tensar durante los 0,7 s de caída → soltar la
   carga plena (1,2 s) dentro del stun (t 0,7→1,7 s)`: 190 %×2 (castigo) = **380 % en
   una flecha** (108 = 34 % del lobo N10); con el propio Cénit (91): **199 = 62 % en
   ~1,7 s**. La carga plena aterriza justo dentro de la ventana: timing estricto.
2. **«Ritmo Pleno»** — `5 Pulsos acertados (Luna Llena) → tiro pleno + Eco (260 %;
   74)`: el Eco consume la luna — gastarla o guardarla es la decisión permanente.
   Cargar sin luna dispara un 190 % «desnudo»: el orden importa.
3. **«Clavar y Abrir»** — `Anclaje al que embiste (queda clavado a 5 m) → retrodash →
   flecha lista (60 %, 2f) → Pulsos a placer durante 1,5 s`: el peel convertido en
   ventana de daño — sin aturdir: castigo ×2 NO aplica (esa recompensa es del parry).

*Micro-ruta de parry (D11/D27):* parry → 0,8 s de stun → caben **2 Pulsos ×2 (51 =
16 %)** o **1 tiro tenso corto ×2 (68 = 21 % del mob)** — castiga menos a quemarropa
que la espada (148 = 46 %): coherente con «sin melee».

**Cancelaciones:** re-nock del Pulso → dash o parry en cualquier frame · carga de
Tensar → dash o parry siempre (pierde flecha, sin CD) · recovery de Tensar (24f) →
dash desde f10 · cast de A1 (18f) → dash hasta f14 · A2 instantánea · recovery de A3 →
dash desde f8 · recovery de A4 → dash desde f8 · ulti: 18f no cancelable.

## 8. Maestría 1→50 (E3/E4)

| Hito | Desbloquea |
|---|---|
| M1 | **Pulso + Tensar** |
| M4 | Pasiva **Compás de Plata** — solo la rampa (sin Eco) |
| M8 | **Cadencia Creciente** (A2) |
| M12 | Dash modificado **Tensar en Retirada** |
| M16 | **Cénit Lunar** (A1) |
| M20 | **Luna Llena completa** (el Eco despierta) |
| M24 | **Abanico Menguante** (A4) |
| **M30** | **PRUEBA DE LA VIGILIA** → **Flecha de Anclaje** (A3) |
| M38 | Ultimate **Plenilunio** |
| **M50** | **PRUEBA DEL CIERVO DE PLATA** → técnica maestra **«Compás Firme»**: cargas duran 6 s y fallar ya no resta — perdón, no techo + cosmético |

- **Los niveles sin hito DE ARMA no otorgan nada** (progreso hacia el siguiente); los
  hitos UNIVERSALES (M10 graduación · M34/M42/M46 expresión) los define el doc 07
  (D59/D61). Curva de XP → doc 07 §5. Fallar una prueba = reintento libre con
  cooldown 5 min.
- **Prueba M30 «de la Vigilia»** — **prueba de DESEMPEÑO de 90 s (las oleadas NO se
  agotan)**: instancia del maestro arquero, oleadas continuas a tu nivel. Criterios:
  precisión ≥ 70 % · Luna Llena ≥ 50 % del tiempo en combate · **≥ 3 Ecos de Plata
  cobrados** · ≤ 3 golpes recibidos.
- **Prueba M50 «del Ciervo de Plata»** (élite espectral a tu nivel): matarlo en
  **≤ 45 s** (la ejecución estándar tarda ~49) · **≥ 4 Ecos cobrados** · ≤ 2 golpes
  recibidos · ≥ 1 castigo de parry conectado.

## 9. Matchups PvE

- **Mob normal:** se abre a 30 m; pelea de ~7 s, cómoda pero no gratis (5,5 > 5,0 — no
  se le pasea en reversa).
- **Grupo (3–4):** **su peor escenario — intencional.** El Anclaje clava a UNO; sin
  control de masa ni empuje: si el pack la rodea, ~2× el tiempo del hacha.
- **Élite:** su nicho a campo abierto. TTK **~46–49 s, parejo con la espada, pagando
  menos golpes** (el Anclaje niega una embestida cada 16 s). Ventaja: seguridad.
- **Jefe:** consistente; uptime ~0,75 (vs 0,7 melee) → **~4,8 min en solitario** (sin
  ulti; con ulti ~4,4). ⚠️ Vigilar la prima de uptime.
- **Debilidad clara (triple):** (1) AoE pobre; (2) **DPS frágil** — piso frío 0,90 y
  cada fallo resta; (3) cero melee y **sin escape**: su defensa es frenar (Anclaje),
  dash y parry — si todo eso está gastado, sufre. Interiores y packs = su peor día.

## 10. Chequeo de balance (N10 · bestiario v0.4: lobo 320 / jabalí 1 600 / jefe 7 100)

- **Rotación de referencia** (12,25 s, Compás mantenido): ligeros 10,77 + pleno+Eco
  2,6 + Cénit 2,74 + extra A2 1,8 + Abanico 0,9 + dash-flecha 0,15 = **18,96×ATK →
  1,55×ATK/s** (espada 1,59 — el arco ~2,5 % abajo: prima de seguridad ✓). **Techo**
  con castigos ~1,7. **Flojo:** 0,81–0,90 — el peor piso del roster, su firma.
- **El spam de plenos NO compite**: plenos neutros al Compás + ciclo 1,7 s → 1,12 ≤
  piso. El «pam pam pam» ES el óptimo ✓.
- **Daño por flecha** vs lobo: **13 = 4 % de su vida** → «daño bajo por flecha,
  cadencia alta» ✓.
- **TTK mob normal:** 320/(1,55×38×0,75) = **7,2 s** ✓ · con apertura «Cielo Abierto»:
  **~4,5–5,5 s** (incluye la rampa fría post-castigo).
- **TTK élite:** 1 600/(1,55×38×0,652×0,85) = **~49 s** ✓ (con ulti ~42 ✓).
- **TTK jefe solo:** 7 100/(1,55×38×0,556×0,75) = **~289 s ≈ 4,8 min** (sin ulti).
- **Nivel 1 (excepción escuela):** ~7,8 s ✓ — tutorial por simpleza de inputs.
- **Riesgos propios a playtest:** (1) prima de uptime vs jefes; (2) el **−1 por fallo**
  con latencia alta — palanca: solo el tiempo apaga cargas (el capstone M50
  cambiaría); (3) el Anclaje + slows de A1 encadenados vs élites — vigilar que el
  uptime de control no pase de ~15 % (élite: root 0,8 + slows ≈ 12 % ✓).
