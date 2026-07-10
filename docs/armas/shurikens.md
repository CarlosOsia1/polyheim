# FICHA DE ARMA — SHURIKENS «CORONA DE ACERO» (fuente única: Saber, D25)

> **Estado: ✅ APROBADA POR CARLOS (D37, 2026-07-09)** — v0.2 auto-verificada (la
> rotación v0.1 sumaba 1,58 y fue corregida a 1,49–1,50 real; ~10 huecos de
> implementación cerrados) con todas las ratificaciones concedidas. **Nombre:
> «CORONA DE ACERO»**. Números anclados a `../05-combate.md` v0.4
> (N10: ATK 38). Escalera D13: hacha 1,48 < **shurikens 1,50** < bastón 1,52 <
> arco 1,55 < espada 1,59.
> **Conceptos DICTADOS por Carlos (D24, columna vertebral):** 4 shurikens girando
> alrededor · el parpadeo de la fuente SE QUITA (D23) · ulti = dash que corta fuerte
> todo el camino, con rango amplio.

## Trazabilidad D25 (todo sale de Saber)
Pasiva Enemy's Bane (shred de defensa acumulable) → pasiva **Fisura** · Orbiting
Swords (orbitan + vuelan al reactivar) → A1 **Corona Danzante** (lo dictado por Carlos
+ la reactivación de la fuente resuelve su «¿lanzables después? — proponer»: SÍ) ·
Charge (dash) → ELIMINADA (D23); su «potencia el siguiente básico» se destila en A4 ·
Triple Sweep → reinterpretada por Carlos como la ulti de corte-en-carrera (D24) ·
**piezas inventadas: A2 «Cruz Filosa» y A3 «Velo de Acero»**, desde la fantasía del
asesino de hojas.

## ⚠️ Decisiones conscientes a ratificar
1. **A4 «Aguijón» NO se beneficia del castigo ×2** — cabe FÍSICAMENTE en el stun
   (startup 0,27 s); la exclusión es REGLA de diseño (espejo de Sentencia): su premio
   es consumir Fisuras. Sin la regla, castigaba 193+ y destronaba a la espada.
2. **A3 «Velo de Acero» destruye proyectiles enemigos** — única anti-proyectil del
   roster. Excepción de jefes: los proyectiles COLOSALES/de ultimate de jefe NO se
   destruyen (patrón de excepciones D11). En duelos (F1) sí destruye proyectiles de
   jugadores.
3. **La pasiva Fisura beneficia a TODA la party** (~+6 % de daño del grupo con 8
   cargas) y es GLOBAL en el enemigo: tope 8 cargas totales aunque haya dos
   portadores de shurikens (no se apila doble).
4. **Dash barato y corto** (el ejemplo de D10 [F] para la familia): 20 de estamina y
   3,4 m — encadenar dos cuesta 40 (vs 50 estándar).

## 1. Identidad y fantasía

**Dificultad: ★★★☆☆ (3/5, D35)** — gestionar la Corona, las Fisuras y la distancia
híbrida exige cabeza; sus inputs perdonan más que el bastón.

**Corona de Acero** es el enjambre personal: cuatro estrellas de acero que orbitan a
su dueña como una corona lenta y hambrienta. Melee corto y veloz cuando baila adentro,
poke de hojas cuando abre distancia — **el único híbrido real del roster**. Su juego
es de EROSIÓN: cada golpe agrieta la armadura (Fisura), la Corona muerde sola mientras
te mueves, y cuando la grieta madura, el **Aguijón** la cobra de un golpe. Low-poly:
4 shurikens de cuatro puntas orbitando en plano inclinado; las grietas del enemigo
brillan (legibilidad de party).

## 2. Ataques básicos (híbrido melee-corto / poke medio)

| Acción | Frames | Coef | Notas |
|---|---|---|---|
| **Ligera «Danza Gemela»** (cadena ×3, melee) | 24f · 24f · 30f (1,3 s la cadena) | **40 / 44 / 57 %** | Cortes con hojas en mano, alcance **2,0 m**, arco 100°. La cadena más RÁPIDA del roster. Dash-cancel desde f16/f16/f20 |
| **Fuerte «Lanzamiento» (tap)** | release f18 (0,3 s) · recovery 26f (52f / 0,87 s) | **135 %** | UN shuriken grande (28 m/s, hitbox 0,25 m, **15 m**, se detiene en el primero). Movimiento al 70 %. **CD interno 5 s COMPARTIDO con el cargado** |
| **Fuerte cargado «Lanzamiento Tensado»** | carga 0,5 s (190 %) → 0,9 s (**255 %**, lineal) + liberación 12f | 4f · 26f | Shuriken pesado (32 m/s), 15 m, no perfora. Movimiento al 40 %. Cancelar con dash o parry: pierde la hoja sin gastar el CD compartido |

- Piso melee: 141 %/1,3 s = **1,08×ATK/s**. El poke solo es su seguridad, no su plan.
- Persistencia de cadena 2,5 s (patrón 05 §2).

## 3. Pasiva — «Fisura» (adapta Enemy's Bane, el shred de la fuente)

- Cada golpe TUYO (básicos, Corona, activas) aplica **1 carga de Fisura**: **−2 % de
  la DEF BASE del enemigo por carga (aditivo)**, máx. **8 cargas (−16 %)**, duran
  5 s, cada golpe refresca. **La DEF reducida es del ENEMIGO: toda la party pega
  más** (élite con 8 cargas: mit 34,8 → 30,9 % ≈ **+6 % de daño del grupo**).
- **Global con tope**: 8 cargas totales en el enemigo, compartidas entre portadores
  de shurikens (⚠ rat. 3). Se ven como grietas brillantes.
- Medidor propio se limpia al cambiar de arma (05 §2); las cargas en el enemigo viven
  su duración natural.
- Identidad aritmética: la cadena rápida + los ticks llenan 8 cargas en ~3–4 s de
  presión melee; soltar la presión 5 s = empezar de cero. El asesino EROSIONA — hasta
  que cobra (A4).

## 4. Activas (solo cooldown D15; ninguna es dash ni desplaza, D23)

| # | Nombre | Origen | Efecto | Números |
|---|---|---|---|---|
| A1 | **Corona Danzante** | **(a) DICTADA por Carlos** (Orbiting Swords) | **4 shurikens orbitan** (radio 2,2 m) durante **4 s**: **35 % por contacto**, tick **por enemigo** cada 0,6 s, **máx. 4 ticks por enemigo por Corona** (anti-melt en packs que te rodean); cada tick aplica Fisura. **La Corona persiste si te aturden o derriban** (las hojas no duermen; no puedes reactivar bajo CC). **REACTIVAR: las 4 hojas se LANZAN en abanico frontal** (20°, 10 m, 28 m/s, se detienen en el primero) — **55 % c/u, máx. 2 hojas por objetivo** — y la Corona termina | **CD 12 s** desde que termina · activación 10f (no interrumpe) · vs single: ~3 ticks (105 %) + 1–2 hojas (55–110 %) |
| A2 | **Cruz Filosa** | **INVENTADA** (geometría de hojas) | Lanzas **2 shurikens en trayectorias que se CRUZAN** a 8 m (14 m de alcance total, 28 m/s): **150 % c/u** — cada hoja se detiene en su primer enemigo; **quien esté en el punto de cruce recibe AMBAS** (300 %) **+ slow 35 %/2 s** (élite 25 % · jefe 15 %/1,5 s). Si una hoja es bloqueada antes del cruce, la otra sigue su línea (el cruce no tiene hitbox propia: es la superposición de ambas) | **CD 11 s** · 14f startup · 22f recovery; dash-cancel desde f18 |
| A3 | **Velo de Acero** | **INVENTADA** — utilidad neutra | Giras las hojas como escudo **1,0 s**: **destruye todo proyectil enemigo normal** que te toque (⚠ rat. 2: no los colosales/ultimate de jefe) + inmune a slows durante. Movimiento al 70 %. No bloquea melee ni AoE | **0 %** · **CD 16 s** · activación 6f; cancelable por dash (pierde el resto) |
| A4 | **Aguijón** | Destila el «básico potenciado» de la Charge eliminada | Puñalada profunda (melee 2,0 m, un objetivo): **200 % + 20 % por carga de Fisura CONSUMIDA** (consume todas al CONECTAR; **el whiff no consume nada**; máx. 8 → **360 %**). **NO se beneficia del castigo ×2** (⚠ rat. 1) | **CD 13 s** · 16f startup · 4f · 24f recovery; dash-cancel desde f28. Con 8 cargas N10 vs élite: 38×3,6×0,691 = **94** (mit con −16 % DEF) |

## 5. Ultimate — «Corte Final» (la adaptación DICTADA por Carlos)

Activación 14f → **DASH de 14 m en línea recta** (ancho **2,5 m** — «rango amplio»)
a 28 m/s (~0,5 s): **850 %** a TODO lo atravesado + les aplica **8 Fisuras** al
instante. **Intangible durante el recorrido completo**. Termina donde el terreno (o
el borde de la instancia) corte la línea. **Su daño no se beneficia del ×2** (regla
del roster).

- **Presupuesto:** 850 % ∈ banda ✓ + el regalo de Fisuras (≈ +0,3×ATK en el
  follow-up) + i-frames — pagado con **CD 80 s** (el más alto del roster, empatado
  con la espada) y línea fija al activar.
- **Condición honesta (D14):** los enemigos pueden quedar fuera del ancho; usarla de
  escape puro «gasta» 850 % de daño. N10 vs lobo: **242 = 76 %** en medio segundo.

## 6. Dash modificado — «Doble Paso» (D10; el ejemplo de [F] para la familia)

El dash cuesta **20 de estamina** (en vez de 25) y recorre **3,4 m** (en vez de 4),
i-frames **f3–f13** (llegan antes, duran lo mismo: 183 ms). No hay sistema de cargas
aparte: las «dos cargas» de [F] son la economía — **encadenar dos pasos cuesta 40**
(vs 50 estándar) y el retraso de regen (0,8 s) aplica por cada uso. Presupuesto:
−20 % costo, −15 % distancia (⚠ rat. 4). El latido: *danza adentro → doble paso a
través del barrido → Corona mordiendo → danza adentro.*

## 7. Combos por orden y cancelaciones

**Rutas:**
1. **«Erosión»** (el loop) — `Corona → danza melee (Fisuras suben) → Aguijón con 8
   grietas (360 %) → reactivar Corona en abanico al retroceder`.
2. **«Cruce Marcado»** — `Cruz con el cruce en la cara del élite (300 % + slow) →
   entrar con Doble Paso → danza + Aguijón`.
3. **«Guillotina»** (la firma dictada) — `pack alineado o élite huyendo → CORTE FINAL
   (850 % + 8 Fisuras a todos) → Aguijón inmediato al que sobreviva (360 % sin
   esperar a construir grietas)`: la ulti deja la cosecha SEMBRADA.
4. **Micro-ruta de parry:** parry → 0,8 s: caben **2 ligeras ×2 (≈48)** o **1 tap ×2
   = 38×1,35×2×0,75 = 77 = 24 %** (release 0,3 + vuelo corto ✓; **vs jefe 0,4 s:
   entra al límite, 57**). Jerarquía de castigos: arco 68 < **shurikens 77** < bastón
   103 < hacha 137 < espada 148 ✓.

**Cancelaciones:** ligeras → dash f16/f16/f20 · carga del Tensado → dash o parry
(pierde la hoja, sin gastar CD) · A1 activación 10f no interrumpe; reactivación
instantánea (no bajo CC) · A2 → dash f18 · A3 cancelable por dash · A4 → dash f28 ·
ulti 14f + no cancelable en vuelo · parry acertado: recovery 0.

## 8. Maestría 1→50 (E3/E4)

| Hito | Desbloquea |
|---|---|
| M1 | **Danza Gemela + Lanzamiento (tap y tensado)** |
| M4 | **Corona Danzante** (A1, solo orbital — SIN reactivación) |
| M8 | Pasiva **Fisura** — máx. 4 cargas (la Corona ya alimenta grietas: nace viva) |
| M12 | Dash modificado **Doble Paso** |
| M16 | **Cruz Filosa** (A2) |
| M20 | **Corona plena** — la reactivación en abanico despierta; Fisura sube a 8 cargas |
| M24 | **Aguijón** (A4) |
| **M30** | **PRUEBA DE LA GRIETA** → **Velo de Acero** (A3) |
| M38 | Ultimate **Corte Final** |
| **M50** | **PRUEBA DEL ENJAMBRE** → técnica maestra **«Quinta Estrella»**: la Corona orbita con 5 shurikens (y 5 al reactivar) y dura 5 s + cosmético (estrella de bronce) |

- **Los niveles sin hito DE ARMA no otorgan nada** (hitos universales M10/M34/M42/M46
  → doc 07, D59/D61). Fallar una prueba = reintento con CD 5 min.
- **Prueba M30 «de la Grieta»** — desempeño de 90 s (oleadas continuas, NO se agotan):
  **≥ 5 Aguijones con 6+ cargas consumidas** · **≥ 15 ticks de Corona conectados** ·
  ≤ 3 golpes recibidos.
- **Prueba M50 «del Enjambre»** — élite espectral + 2 acólitos (a tu nivel; ejecución
  estándar ~47–49 s con ulti): limpiar en **≤ 54 s** · ≥ 1 Corte Final que atraviese
  2+ enemigos · ≥ 3 Aguijones de 8 cargas · ≤ 2 golpes recibidos.

## 9. Matchups PvE

- **Mob normal:** danza rápida: **~7,5 s**; con Corona+Aguijón maduro, ~5,5–6 s.
- **Grupo (3–4): correcta sin ser reina** — la Corona muerde a los que la rodean (con
  tope de 4 ticks por enemigo) y el abanico + la ulti alineada pagan; sin control de
  masas: ~1,3× la espada en packs, lejos del hacha.
- **Élite: su segundo nicho** — ~51 s en solitario, PERO su Fisura hace que **la
  party entera pegue +6 %**: en grupo, el asesino «rinde» más de lo que su barra dice.
- **Jefe:** ~5,2 min — el uptime híbrido (0,72: melee con retiradas de poke) la
  castiga; castigo de parry medio (77; jefe 57 al límite). Su aporte a la party:
  Fisuras permanentes + Velo para fases de proyectiles normales.
- **Debilidad clara (triple):** (1) **daño de compromiso**: vive de SOSTENER la
  presión melee — si la apartan (empujes, AoE persistente), la erosión se reinicia;
  (2) **sin CC duro propio** (solo el slow de la Cruz): no abre ventanas, las
  aprovecha; (3) **frágil en la media distancia**: su poke es el más débil del roster
  a rango. Su peor día: un jefe de arena con empujones constantes.

## 10. Chequeo de balance (N10 · bestiario v0.4: lobo 320 / jabalí 1 600 / jefe 7 100)

- **Rotación single-target (12 s, v0.2 — presupuesto de tiempo DERIVADO):** gestos
  no-melee: 2 taps 1,74 s + Corona 0,2 + Cruz 0,6 + Aguijón 0,73 = **3,27 s** → melee
  8,73 s × 1,08 = **9,43**. Daño: melee **9,43** · 2 taps 2×1,35 = **2,70** · Corona
  vs single (3 ticks 105 % + 1 hoja 55 %) × (12/16 período) = **1,20** · Cruz (EV vs
  objetivo único móvil: 160 %; el cruce de 300 es el pago de puntería, no la media)
  = **1,60** · Aguijón (media 6 cargas → 320 %) × (12/13) = **2,95** →
  **≈17,9×ATK/12 s = 1,49×ATK/s ≈ 1,50** ✓ — sin restas mágicas: la v0.1 sumaba 1,58
  y está corregida. Escalera D13: hacha 1,48 < **shurikens 1,50** < bastón 1,52 <
  arco 1,55 < espada 1,59 ✓.
- **Banda del arma: flojo 1,08 · vara 1,50 · techo ~1,58** (castigos tap ×2 tejidos
  ≈ +0,08; el Aguijón no castiga — rat. 1). El techo más bajo del roster junto al
  hacha: su «extra» real es el +6 % que regala a la PARTY.
- **TTK lobo:** 320/(1,50×38×0,75 = 42,8) = **7,5 s** ✓ · **élite:** 1 600/(1,50×38
  ×0,652×0,85 = 31,6) = **50,6 s** ✓ · **jefe solo:** 7 100/(1,50×38×0,556×0,72 =
  22,8) = **311 s ≈ 5,2 min** ✓ (uptime 0,72 = híbrido: melee con retiradas).
- **Castigos:** tap ×2 = **77 = 24 %** ✓ (jerarquía respetada) · ulti 242 = 76 % ✓.
- **Fisura de party verificada:** élite DEF 80×0,84 = 67,2 → mit 67,2/217 = 31,0 %
  vs 34,8 % → factor 0,690/0,652 = **+5,8 % ≈ +6 %** ✓ (sin doble conteo: la vara
  individual 1,50 se calcula SIN el shred — el shred es regalo de grupo y ~+3 %
  propio contra élites largos, confesado).
- **Nivel 1 (escuela, solo básicos; vida ~128):** 1,08×20×0,92 ≈ 19,9 → **TTK
  ~6,4 s** ✓.
- **Sin desplazamientos prohibidos:** la Corona orbita, las hojas vuelan, TÚ no ✓;
  el único dash es la ULTI (D23 ✓, dictada por Carlos); Doble Paso ∈ D10 declarado ✓.
- **Riesgos a playtest:** (1) la Corona en packs — acotada a 4 ticks/enemigo,
  vigilar igual; (2) el loop «guardar todo para el Aguijón» puede volverse pasivo —
  vigilar que la danza melee siga siendo el corazón; (3) dash barato + i-frames
  tempranos (f3) = la esquiva más spammeable — vigilar vs telegraphs de 500–600 ms;
  (4) el Velo vs jefes de proyectiles — palanca: máx. 3 proyectiles por uso; (5) el
  +6 % de party no aparece en la vara individual: en grupos organizados el asesino
  «vale» ~1,56 efectivo — vigilar en raids futuras.