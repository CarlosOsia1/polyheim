# 12 — Economía y Comercio

> Estado: ✍ **base aprobada S3** (D74 oro único · D75 mercado por piso a precio
> fijo · D76 mantenimiento suave de parcelas · D77 sostenibilidad B2P+cosméticos —
> **T3, F5, F10 y el núcleo de P-P6 RESUELTOS**). Los precios ancla son 🟡
> (propuesta de Claude — la economía se calibra con playtest y datos reales).

## Propósito

La economía impulsada por jugadores: la moneda, sus fuentes y sumideros, el
mercado, el comercio seguro, las parcelas como bien económico y la defensa
anti-RMT/inflación. Regla madre heredada: **el oro compra comodidad y vida, JAMÁS
poder** (A10, mapa de monedas D58).

## 1. La moneda: el ORO, único (D74 — núcleo de P-P6)

- **Una sola moneda** para todo: comercio, waypoints, pociones, parcelas,
  construcción. Sin divisas paralelas (fichas de jefe, puntos de encargo…): una
  segunda divisa es una segunda barra — viola el espíritu de D58.
- **Los materiales por bioma (F12) son la segunda economía natural**: se
  comercian, viajan con jugadores entre pisos (la razón económica de F12) y su
  precio flota en el mercado — sin ser moneda.
- La acuñan los colonos actuales (el banco de Ledra en Albor): nada de «monedas
  antiguas» — la regla de la ausencia (doc 25 §4) también gobierna el bolsillo.

## 2. Fuentes y sumideros (el río del oro)

**FUENTES (faucets) — de dónde nace el oro:**

| Fuente | Oro 🟡 | Nota |
|---|---|---|
| Mob normal | 2–5 por kill | promedio 3; grises pagan ~0 (como la XP) |
| Élite | ~15 | la Senda es también la mina de oro del piso |
| La Loba Blanca | 60 | respawn 30 min |
| Encargos E9 | 30–80 c/u | la RENTA temprana (su moneda D58) |
| Jefe de piso | **500 primer kill · 100 repetición** | espejo del ratio de maestría D60 |
| Venta a NPC | solo materiales comunes, precio suelo | el mercado de jugadores SIEMPRE paga mejor (D75) |

Tasa de referencia 🟡: **juego típico P1 ≈ 200–300 oro/h** (farmeo dedicado de
élites ~400–500/h). Todos los precios de abajo se leen contra esta tasa.

**SUMIDEROS (sinks) — dónde muere el oro:**

| Sumidero | Precio ancla 🟡 | Tipo |
|---|---|---|
| Pociones (D19) | 15 c/u (porte 5 = 75/salida) | consumo constante |
| Waypoints intra-piso (B15) | 25 por viaje | consumo constante |
| 2.ª arma tras la M10 (D56) | **150** (≈ 1 sesión) | hito |
| Armas siguientes (D4) | 600 + gate nivel/piso | hito |
| Equipo E8 (vendedores/mercado) | 50–200 por pieza | recurrente por tramo |
| Costo de muerte (D16) | **10 % del oro EN BOLSA** (el banco protege) | castigo — da propósito al banco de Ledra |
| **Parcelas (D68)** | Brezal ~5 000 · Remanso ~8 000 · Albor 12 000–25 000 | EL sumidero aspiracional (compra inicial: ~3,3M de oro retirados del P1 si se venden los 330) |
| **Mantenimiento de parcela (D76)** | 1–2 % del valor del lote / semana | perpetuo |
| Impuesto de mercado (D75) | 5 % de cada venta | perpetuo, anti-wash-trading |
| Construcción (D85): módulos = MATERIALES por bioma · decoración = tarifa de oro 2–10 🟡 | el ladrillo se paga con mundo (doc 13 v2) | recurrente |

- **El costo de muerte queda numerado (completa D16 🟡):** 10 % del oro que llevas
  encima; lo depositado en el banco jamás se toca. Duele, enseña a bancar, no
  destruye.

## 3. El mercado (D75 — cierra F5)

- **Casa de mercado POR PISO, física**: en el P1 vive en el Mercado de Albor
  (Petra); las aldeas solo tienen tablón de encargos. Los listados se comparten
  entre todos los jugadores DEL piso.
- **Precio FIJO del vendedor** — sin pujas, sin sniping, sin timers (F5 se
  resuelve como «casa de mercado», no casa de subastas). Listar cuesta un
  depósito reembolsable 🟡; cada venta paga **5 % de impuesto** (sumidero).
- **Sin órdenes de compra en v1** (complejidad diferida; candidato post-v1).
- **Entre pisos NO hay mercado unificado**: mover mercancía de un piso a otro es
  llevarla puesta — el arbitraje entre pisos es gameplay (y respeta que cada piso
  tenga SU economía de materiales, F12).

## 4. Comercio directo (F4 — la ventana segura)

- Ventana de intercambio clásica con **doble confirmación**: cualquier cambio en
  la oferta RESETEA la confirmación de ambos (anti-estafa de switcheo).
- Vista previa completa de items (stats reales, no tooltips truncados).
- Log de comercio del lado del servidor (→ doc 23, soporte/moderación).
- Comercio habilitado desde **nivel 5 🟡** (anti-mulas de bots, ver §6).

## 5. Parcelas como bien económico (D76 — cierra F10)

- **Compra inicial**: precio por asentamiento y ubicación (D68); primera venta de
  cada lote la hace «el pueblo» (NPC — retiro de oro puro del sistema).
- **Mantenimiento suave SIN pérdida de obra**: impuesto semanal (1–2 % del valor
  del lote 🟡, pagable por adelantado hasta 8 semanas). Si no pagas:
  1. La parcela **se duerme** (fachada cerrada, sin acceso, sin borrar NADA).
  2. Tras **~90 días 🟡** dormida, el LOTE vuelve al mercado del pueblo — y tu
     construcción se te guarda como **plano + piezas** para re-plantarla en otro
     lote. **Tu obra jamás se destruye** (pilar «construir una vida» intacto).
- **Reventa entre jugadores permitida** vía mercado (5 % de impuesto): el mercado
  inmobiliario existe; la especulación la modera el mantenimiento (acaparar 10
  lotes cuesta renta perpetua) — y F15 (cada piso añade oferta).
- Tiendas de jugador EN parcelas: candidato post-v1 (P-S3); en v1 vende el
  mercado del piso.

## 6. Anti-RMT y anti-inflación

- **El oro no compra poder** (A10): el incentivo RMT nace castrado — lo único
  «grande» comprable es cosmético/inmobiliario.
- **Binding**: las armas se compran a los maestros y son personales (no
  comerciables); el equipo E8 dropeado es comerciable HASTA equiparse (bind on
  equip); materiales y consumibles: libres (la economía viva es de consumibles —
  por diseño).
- **Fricciones anti-bot**: comercio y mercado desde nivel 5 🟡 · tope diario de
  oro transferible por comercio directo para cuentas <20 h 🟡 · el 10 % de muerte
  y el impuesto de mercado hacen caro el ciclo de mulas.
- **Anti-inflación estructural**: los faucets son finitos por hora (kills/encargos)
  y los sumideros perpetuos (pociones, waypoints, mantenimiento, impuesto de
  mercado) escalan con la actividad. Métrica a vigilar desde la beta: **oro
  creado vs oro destruido por semana** (objetivo: ratio ≈ 1,0–1,2; si sube
  sostenido, la palanca primero es subir sumideros de comodidad, jamás nerfear
  drops retroactivo).
- Detección/baneo y reglas de nombres → doc 23.

## 7. Sostenibilidad del pago único (D77 — RESUELVE T3)

- **Plan aprobado**: lanzamiento SOLO B2P (A10) → cuando la comunidad pruebe ser
  estable (~6–12 meses), **tienda de cosméticos opcionales**: skins de arma
  (dentro del gamut A7), tintes/sets de construcción (dentro de la paleta F13),
  mascotas de parcela, efectos de waypoint. **Cero poder, cero conveniencia
  jugable, cero parcelas ni lotes premium por dinero real** — la línea es dura:
  si un cosmético toca números o territorio, no existe.
- **La otra mitad de T3 es el COSTO**: el diseño ya es deliberadamente barato de
  servir (stack web A9, mundo determinista B10 sin base de datos de terreno,
  instancias pequeñas, AOI). Los números de infraestructura (P-T6) y la
  proyección año 1–3 → doc 24 (roadmap).
- Expansiones de pago por pisos: **descartadas** (parten la base de jugadores de
  un MMO social; la torre crece como contenido vivo para todos, A14).

## 8. Riesgos honestos

1. **Toda la economía cuelga de que la CASA seduzca** (doc 10 riesgo 4): si la
   construcción no enamora, los sumideros grandes mueren y el oro se acumula.
   Vigilar el % de jugadores que compra parcela en beta; palanca: abaratar lotes
   de aldea (entrada), no los premium.
2. **El impuesto de mercado + mantenimiento pueden sentirse «tributación»** en
   un juego buy-to-play: la comunicación importa (es mantenimiento del pueblo,
   fantasía de vida) y los números deben ser suaves de verdad.
3. **Mercado por piso con población baja** (año 2, pisos intermedios): puede
   quedar ilíquido. Palanca anotada: fusionar mercados de pisos contiguos
   (P2+P3) SIN ir al mercado global.
4. **Los precios ancla son teoría pura** hasta la beta: lo único vinculante es la
   ESTRUCTURA (qué es fuente, qué es sumidero, qué es perpetuo); todo número de
   este doc se recalibra con datos.
5. **La tienda cosmética llega tarde a propósito** (~6–12 meses): si el juego
   explota antes, la tentación de adelantarla será enorme — la regla «cero poder,
   cero territorio» se decide HOY para resistir ese día.
