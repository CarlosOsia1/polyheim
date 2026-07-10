# FICHA DE JEFE — PISO 1 «COLMILLO VIEJO» (lobo alfa colosal, bestia del Reino Verde)

> **Estado: ✅ v1.0 — APROBADA POR CARLOS** (revisión guiada bloque a bloque, S2;
> D42 ✅). Es LA plantilla de los jefes de piso 2–5.
> Decisiones ya tomadas por Carlos que esta ficha implementa: **bestia alfa colosal**
> (lobo, «el origen» de los lobos del claro) · **adds en la fase media** · **el
> SUB-MUNDO del jefe se instancia completo** (mazmorra previa —si la hay—, súbditos
> y sala; el mundo abierto sigue global — D38 corregido) · **wipe = solo el viaje**
> (T7 ✅) · **Reanimación con canal de 5,0 s y espectador ratificados** (D40) ·
> **nombre: «COLMILLO VIEJO»** (elegido por Carlos entre 3 candidatos, §12).
> Números anclados a `../05-combate.md` v0.4 (jefe nv 12: vida 7 100–26 270 ·
> DEF 120 · básico bruto 230 · pesado bruto 420 · telegraphs 0,5–1,2 s · básicos
> parreables con stun 0,4 s sin cancelar patrones).

## ⚠️ Propuestas de esta ficha — estado de ratificación

1. ✅ **Sistema de Reanimación en party** (§3.3) — **RATIFICADO COMPLETO por Carlos
   (D40 ✅)** con dos ajustes suyos: canal **5,0 s** (no 3,0) y ámbito **SOLO
   instancias de jefe** (no universal: en mundo abierto toda muerte es D16 directa).
2. ✅ **El Salto de Caza apunta SIEMPRE al jugador más lejano** (anti-kiteo del arco —
   riesgo nº 3 de 05-combate) — **RATIFICADO por Carlos** (Bloque 2), junto con el
   kit completo F1/F2 (con re-timing del parry), la fase de lobos (merodea + embiste
   cada 6 s, máx. 20 s) y el paquete de F3 (telegraphs −30 %, embestida encadenada,
   Desgarro, soft enrage +10 %; regla general: el golpe letal siempre telegraph
   ≥1,0 s).
3. ✅ **Corrección menor a 05-combate aplicada:** el pesado efectivo del jefe es
   **370**, no 364 (misma fórmula, redondeo re-derivado; 77 % de la vida N10).

## 1. Identidad y fantasía

**El primer jefe del juego es la tesis final del Piso 1.** Todo el Reino Verde te
enseñó a leer lobos: los lobos del claro te mostraron el telegraph de 600 ms, la
embestida que no se parrea, el castigo tras el whiff. El Alfa es ese mismo lenguaje
hablado por una montaña de músculo: un lobo de **4 m a la cruz**, pelaje gris cruzado
de cicatrices viejas, que pelea EXACTAMENTE como sus hijos — pero más rápido, más
duro, y con la manada respondiendo a su aullido.

- **Fantasía:** cacería mayor estilo Monster Hunter — no un puzzle de mecánicas, sino
  un ANIMAL enorme, legible y letal. El rito de paso es demostrar que aprendiste el
  idioma del piso.
- **Semilla de misterio (A15):** el Alfa NO se explica. Su cubil está rodeado por un
  anillo de piedras talladas antiquísimas, medio tragadas por raíces — ¿guarda el
  portal? ¿lo encadenaron ahí? ¿es anterior a las piedras? Ninguna respuesta en el
  juego, nunca. (La guía interna de misterio — pendiente — fijará la imaginería.)
- **Anuncio al cruzar el umbral (B5):** «**GUARIDA DEL ALFA — no hay reaparición**».
- **Al morir:** silencio musical de 3 s… y todos los lobos del piso aúllan a la vez,
  lejos. (Narrativa ambiental, costo casi cero.)

## 2. Stats y escalado 1–4 (B14, fórmulas de 05-combate §5)

**Nivel 12** (jugador esperado: N10 — HP 480 · ATK 38 · DEF 23 · mit. del jugador
contra nv 12 = 11,9 %).

| Jugadores | Vida ×(1+0,9·(j−1)) | Daño ×(1+0,05·(j−1)) | Lobos en F2 | Reanimaciones |
|---|---|---|---|---|
| 1 | **7 100** | ×1,00 (básico 203 · pesado 370) | 2 | — (morir = wipe) |
| 2 | **13 490** | ×1,05 (213 · 389) | 3 | 1 por jugador |
| 3 | **19 880** | ×1,10 (223 · 407) | 4 | 1 por jugador |
| 4 | **26 270** | ×1,15 (233 · 426) | 5 | 1 por jugador |

- DEF 120 → mitiga 44,4 % del daño de un jugador N10.
- A 4 jugadores el básico sigue matando al 3.er golpe (2×233 = 466 < 480) ✓.
- Per cápita 6 570 < 7 100 ⇒ agrupar es eficiente (B13/B17) ✓.
- **TTK solo ≈ 5–5,5 min** (300 s de presupuesto + ~15–20 s de la fase de lobos).
  A 4: ≈ 5 min. Es el combate más largo del piso por diseño: rito de paso.

## 3. Reglas universales del encuentro

### 3.1 Umbral e instancia (B5 + P-J3 ✅, D38 corregido por Carlos S2)

- **Los monstruos del mundo abierto son globales** (world server compartido, zonas
  peligrosas de farmeo incluidas). Pero **el SUB-MUNDO del jefe se instancia
  COMPLETO al cruzar el umbral**: la sala del jefe Y su mazmorra previa (si la
  tiene), con sus súbditos y mini-jefes — todo eso deja de ser global y pertenece
  a la copia privada de tu party.
- ✅ **Sin antesala instanciada (decidido por Carlos S2, cierra P-J6):** el umbral da
  DIRECTO al Cubil. El viaje épico lo pone la Senda de la Manada (zona peligrosa
  compartida); el reintento tras el wipe sigue siendo inmediato (coherente con D39).
- El umbral es una **puerta física** (lenguaje visual tipo puerta-de-niebla de Dark
  Souls; tecnología Destiny por debajo): la cruzas caminando, **sin pantalla de
  carga**, aparece el anuncio y tu party pasa a su copia privada de la arena. Otro
  grupo que llegue detrás pelea contra SU propia copia.
- Cruzan la instancia **solo los miembros de la party presentes en el umbral** en ese
  momento (los rezagados esperan fuera; no hay «join in progress» en v1 — evita
  reforzar a mitad de pelea).

### 3.2 Wipe y reintento (T7 ✅, decidido por Carlos S2: «solo el viaje»)

- **Wipe** (todos los jugadores caídos) = **expulsión de la instancia al umbral**,
  el jefe resetea a vida completa. **Sin costo de muerte D16, sin volver al pueblo:**
  reintentas de inmediato cruzando de nuevo.
- **Abandonar:** opción de menú «abandonar intento» (o volver a cruzar el umbral
  hacia afuera durante los primeros 10 s). Cuenta como retirada: jefe resetea.
- El costo real del wipe es el tiempo del intento (~5 min) y las pociones gastadas.
  El jefe ya es el muro: castigarlo más echa a los casuales (Filosofía §7).

### 3.3 Muerte en party — «Reanimación» (✅ D40 RATIFICADA COMPLETA por Carlos, S2)

**El hueco que cubría:** D16 define la muerte en solitario y el wipe, pero no la
muerte PARCIAL de una party. Sin regla, el muerto o especta 4 minutos (aburrido) o
reaparece en el pueblo (rompe «no hay reaparición» y desincentiva agrupar — contra
Filosofía §6).

**Ámbito (decidido por Carlos): SOLO dentro de instancias de jefe.** En el mundo
abierto NO hay derribado: toda muerte, en party o en solitario, es muerte directa
D16 (respawn en pueblo + costo). Dos reglas, pero cada una simple en su territorio.

| Parámetro | Valor | Nota |
|---|---|---|
| Al llegar a 0 HP en la instancia (en party) | Estado **Derribado**: cuerpo en el suelo, no actúas | los enemigos IGNORAN a los derribados (van por los vivos) |
| Reanimar | Un aliado canaliza **5,0 s** a ≤2 m (**fijado por Carlos S2**) | se interrumpe al recibir golpe o dashear; sin costo de recurso |
| Al levantarte | **40 % de vida**, estamina llena | tus cooldowns siguen donde estaban |
| Tiempo derribado | máx. **30 s**; expira o «soltar» manual → cadáver, fuera del intento | espectador libre en la arena; sin costo D16 (D39: «solo el viaje») |
| Límite | **máx. 1 reanimación por jugador por intento** | el segundo derribo es definitivo: espectador hasta victoria o wipe |
| Jugando SOLO | no hay derribado: 0 HP = wipe directo | expulsión al umbral (D39) |
| Crédito del rito (B13) | **todos los que estén DENTRO de la instancia al morir el jefe** (vivos o caídos) reciben desbloqueo y cofre | estuviste en la pelea; contó |

- **Por qué 1 por jugador y no un pool de party:** con pool, la party óptima gasta
  todas las cargas en el «tanque» y los demás juegan sin riesgo; 1-por-cabeza hace
  que CADA muerte individual siga doliendo. Palanca de ajuste si el playtest pide
  más indulgencia: pool de j−1.
- **Consecuencia del canal de 5 s (consciente):** con el jefe atacando cada ~2–2,5 s,
  reanimar «en su cara» es casi imposible — la party debe CREAR la ventana (robar
  aggro, fase de lobos, whiff de embestida). La reanimación es una jugada de equipo,
  no un trámite. A 2 jugadores será dura: validar en playtest.
- **La muerte parcial dentro de la instancia NUNCA cobra el costo D16** (coherente
  con «solo el viaje»).

## 4. Fases y rotación

Cadencia global: el Alfa encadena un ataque cada **~2,5 s (F1) → ~2,2 s (F2) →
~1,8 s (F3)**. Jefes no sufren hit-flinch ni knockdown (super-armor permanente de
jefe; el único CC que le entra es el stun 0,4 s del parry, que congela sin cancelar
el patrón — 05 §5). Daños listados a 1 jugador (escalar ×1,05/1,10/1,15).

### FASE 1 — «La Cacería» (100→70 %) · velocidad 3,5 m/s · el examen de lo aprendido

| Ataque | Telegraph | Activo | Recovery | Daño (efect. N10) | ¿Parry? |
|---|---|---|---|---|---|
| **Mordisco** (frontal 4 m) | 54f / 0,9 s (abre fauces) | 6f | 40f | **203** | **✓** stun 0,4 s |
| **Zarpazo doble** (frontal 4 m) | 48f / 0,8 s (alza la zarpa); 2.º golpe a +30f | 4f c/u | 36f | **162 ×2** (bruto 184 c/u) | **✓** cada golpe por separado; parrear el 1.º congela 0,4 s y el 2.º llega DESPUÉS (re-timing, no cancelación) |
| **Embestida** (línea 14 m) | 60f / 1,0 s (rasca la tierra) | carrera 12 m/s | **whiff: 90f / 1,5 s expuesto** | **203** + knockdown 40f (+20f i-frames al levantarse) | **✗** — dash lateral (i-frames f4–f15) |
| **Salto de Caza** (AoE Ø3 m) | 42f / 0,7 s (se agazapa FIJANDO al objetivo) | vuelo 0,5 s | whiff: 72f / 1,2 s | **203** | **✗** — se sale del área |

- **El Salto de Caza apunta SIEMPRE al jugador más lejano si hay alguien a >10 m**
  (🟡 propuesta 2): el arquero que campea a 30 m recibe al lobo encima cada rotación.
  Sin objetivo lejano, no se usa. Anti-kiteo estructural.
- **Aggro:** 60 % daño acumulado en los últimos 8 s + 40 % proximidad; re-evalúa
  cada 2 s. (El Salto de Caza ignora la tabla: siempre al más lejano.)

### FASE 2 — «El Aullido» (70→40 %) · velocidad 4,5 m/s · la manada

**Transición (una vez, al cruzar 70 %): Aullido del Claro** — telegraph 72f / 1,2 s
(echa la cabeza atrás; es inconfundible) → onda AoE Ø10 m: **knockback 6 m sin daño**
(no derriba) → **invoca lobos del claro nv 10** (320 HP · golpe 135 · el mob estándar
de 05 §5) en los bordes de la arena: **2/3/4/5 según jugadores**.

- Mientras haya lobos vivos (**máx. 20 s**): el Alfa **merodea el borde** a 5 m/s y
  solo usa Embestida (CD 6 s). Pasados 20 s se reincorpora aunque queden lobos.
  Decisión táctica: ¿limpias rápido o tanqueas manada + embestidas?
- A 4 jugadores: los que no tienen aggro del jefe tienen trabajo (Filosofía §6 —
  el encuentro da tareas a toda la party).

Se añaden a la rotación:

| Ataque | Telegraph | Activo | Recovery | Daño | ¿Parry? |
|---|---|---|---|---|---|
| **Barrido de cola** (180° trasero, 4 m; solo si hay jugador detrás) | 30f / 0,5 s | 5f | 30f | **162** | **✓** stun 0,4 s |
| **Triple Caza** (combo: mordisco→mordisco→zarpazo) | 48f inicial; piezas a +30f | — | **60f / 1,0 s expuesto al terminar** | 162 / 162 / 203 | **✓** cada pieza; los stuns retrasan las siguientes |

### FASE 3 — «A Muerte» (40→0 %) · velocidad 5,5 m/s · sin piedad

- **Telegraphs de básicos −30 %** (mordisco 0,63 s · zarpazo 0,56 s · cola 0,35 s):
  el mismo idioma, hablado rápido. El jugador que parrieaba por lectura ahora parrea
  por reflejo entrenado.
- **Embestida encadenada:** tras la primera pasada puede girar (telegraph 24f / 0,4 s)
  y lanzar una segunda. Solo la primera tiene el whiff de 1,5 s.
- Nuevo pesado:

| Ataque | Telegraph | Activo | Recovery | Daño | ¿Parry? |
|---|---|---|---|---|---|
| **Desgarro** (se alza en dos patas y aplasta; AoE Ø5 m) | **72f / 1,2 s** — el ÚNICO telegraph que sigue lento: es el golpe que mata | 6f | 48f | **370** (77 % de tu vida) + knockdown | **✗** — dash FUERA del área; los i-frames solos no bastan si te quedas dentro (el área persiste 10f) |

- **≤10 % de vida:** los ojos le brillan; +10 % velocidad de acciones (soft enrage —
  final dramático sin timer duro).

## 5. Parry y ventanas de castigo (D11/D27 aplicados a jefe)

- **Stun de parry vs jefe: 0,4 s (24f), congela sin cancelar el patrón.** Cabe **1
  ligero ×2** de la mayoría de armas (espada: conecta a ~283 ms ✓); un fuerte tap NO
  cabe (espada: ~433 ms ✗). El parry al jefe paga en **tempo y seguridad** (cancelas
  SU golpe), no en burst.
- **El burst real vive en los whiffs:** Embestida fallada = 1,5 s de uptime libre
  (espada: fuerte tap + ligero ≈ 460 % de coef sin castigo) · Salto de Caza fallado
  = 1,2 s · Triple Caza completado = 1,0 s. **Esquivar bien > tanquear-parrear**: el
  jefe premia la lectura del animal completo, no el spam de parry (que a 0,4 s y sin
  cancelación de patrón nunca es «gratis»).
- Presupuesto de pociones solo: 5 de porte × 144 HP = 720 (1,5× tu vida) en un
  combate de ~2 básicos/err… ~5 min: alcanza para ~5 errores graves. Sin sustain
  infinito ✓ (05 §1).

## 6. Los adds — lobos del claro (05 §5, sin cambios)

El mob estándar nv 10 exacto: 320 HP · DEF 50 · golpe 135 efectivo · telegraph
600 ms · básico parreable (stun 0,8 s pleno — son mobs, no jefes) · embestida no
parreable. **Son los lobos que el jugador lleva 10 niveles matando** — la fase no
introduce NADA nuevo que leer, introduce PRIORIDAD (Filosofía §7: profundidad sin
tutorial). Solo: 2 lobos = 640 HP ≈ 14 s de limpieza bajo embestidas del Alfa.

## 7. La arena — «El Cubil»

- **Claro rocoso semicircular, Ø40 m**, al fondo de la zona peligrosa principal del
  piso (la «Senda de la Manada» — layout en doc 02, pendiente). Suelo de tierra y
  hueso; **3 rocas grandes** (Ø3 m) como única cobertura — cortan la Embestida y el
  Salto de Caza (se rompen tras 2 impactos del Alfa, respawn por intento).
- Borde: paredes de roca + el **anillo de piedras talladas** (A15) medio tragadas
  por raíces. Sin salida durante el combate; el umbral se vela de niebla.
- Legibilidad low-poly (D14/A7): arena limpia, sin clutter — las hitboxes del Alfa
  son la estrella. La atmósfera la ponen el cielo abierto sobre el claro y la niebla
  del borde (pilar 10: la atmósfera es un personaje).
- Música: 3 capas (una por fase), percusión que entra con el Aullido; silencio + los
  aullidos lejanos al morir.

## 8. Descubrimiento — el pre-jefe (✅ aprobado con precisión de Carlos)

Tres pistas convergentes, **cero quest obligatoria** (A13/A15 + E9). Precisión de
Carlos (S2): **quien ya sabe dónde está puede ir DIRECTO a por el jefe** — las
pistas guían, nunca bloquean (sin flags de progreso, sin «primero habla con X»).

1. **El mundo:** huellas gigantes en los caminos de la Senda, árboles con marcas de
   zarpas a 3 m de altura, cadáveres de jabalíes corona de hierro (el élite del
   piso… muerto como un cachorro — jerarquía contada sin palabras).
2. **La noche (B16):** el aullido de Colmillo Viejo suena DIRECCIONAL desde la
   guarida, **con radio de escucha REALISTA (precisión de Carlos): audible solo
   hasta ~500 m de la guarida** 🟡 valor de trabajo, con atenuación por distancia y
   paneo estéreo — no un sonido global del piso. Estás cerca y lo sabes; lejos, el
   bosque calla.
3. **El tablón (E9):** encargo especial «El Alfa» al alcanzar nv 8+ — apunta a la
   Senda de la Manada, paga la primera visita.

## 9. Recompensas (B17: farmeable, premium la 1.ª vez)

| | Primer kill (por jugador, rito de paso) | Repeticiones |
|---|---|---|
| Acceso | **Desbloqueo del Piso 2** (B6/B13) | — |
| Oro | grande (número → doc 12 🟡) | estándar (→ doc 12 🟡) |
| Objeto | **«Colmillo del Alfa»** — trofeo COLOCABLE en tu parcela (F7/F8: tu casa cuenta tu historia) | tabla de materiales del bioma (→ doc 17/18 🟡) |

Sin lockout: ayudar amigos re-matándolo siempre es posible ✓.

## 10. Aritmética de verificación

- Vida solo = 300 s × 0,7 uptime × 33,8 DPS efectivo N10 = **7 098 ≈ 7 100** ✓.
- Fases solo: F1 2 130/23,7 ≈ 90 s · F2 ≈ 90 s + 14 s de lobos · F3 2 840/23,7 ≈
  120 s → **~5,3 min** ✓ (D18: el jefe es la pelea larga).
- Letalidad: básico 203 → 3.er golpe mata (2×203 = 406 < 480) ✓ · pesado 370 = 77 %
  ✓ · derribado a 40 % (192 HP) muere de 1 básico: reanimar en mala posición es
  reanimar para nada — posicionamiento hasta en el revive.
- Mit. del jugador vs nv 12 = 23/(23+50+120) = 11,9 %; **pesado efectivo 370**
  (bruto 420×0,881) — corrige el «364» de 05 §5 (misma fórmula, redondeo) 🟡.
- E7: un N1 NO debe poder (brecha 11 niveles, borde del rango 10–15: posible para
  un dios, muro para el resto) — el rito exige el piso, no lo regala ✓.

## 11. Riesgos honestos (a vigilar en la vertical slice)

1. **El re-timing del parry congelado** (stun retrasa el 2.º zarpazo) puede sentirse
   BUG en vez de profundidad — necesita un tell visual clarísimo del «descongele».
2. **La fase de lobos a 1 jugador** es el pico de dificultad solo (2 lobos + embestidas):
   si el playtest la muestra injusta, palanca: el Alfa no embiste mientras haya ≥2 lobos.
3. **1 reanimación por jugador + canal de 5 s puede ser duro para parties de 2** —
   palancas: pool j−1, o canal 4 s (el 5 s lo fijó Carlos; ajustar solo con datos).
4. **El Desgarro con telegraph 1,2 s puede ser demasiado esquivable** para veteranos
   (uptime >0,7 → TTK cae): si el jefe muere en <4,5 min a nivel parejo, subir daño
   de área o añadir doble Desgarro en F3.

## 12. Nombre — ✅ «COLMILLO VIEJO» (elegido por Carlos, S2)

Nombre de leyenda rural: los cazadores nombran así a la bestia que nadie ha cobrado.
«¿Ya mataste a Colmillo Viejo?» suena a Polyheim. (Candidatos descartados: «Primer
Aullido», «El Alfa del Claro».)
