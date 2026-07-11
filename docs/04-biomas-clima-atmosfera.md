# 04 — Biomas, Clima y Atmósfera

> Estado: ✍ **base aprobada S3** (D100: **el clima de OSIA TAL CUAL** — pedido
> textual de Carlos — + la regla «afecta lo natural, no los stats» + estaciones
> por semana real 🟡). La base tecnológica está VALIDADA en el prototipo
> (`packages/atmosphere` + biomas de `packages/terrain`).

## Propósito

Los biomas de cada piso, su atmósfera, el clima y las estaciones — replicando
el feeling de El Mundo (A7): la atmósfera es un personaje.

## 1. El sistema de clima — OSIA tal cual (D100, verificado contra el código)

Documentado del prototipo (`weather.ts` / `weatherCycle.ts`), que se reusa
entero:

- **El clima es una capa EFÍMERA sobre el preset del bioma**: modifica niebla,
  exposición, sol y color resueltos, y dice qué partícula cae. No es un estado
  del mundo: es un velo temporal.
- **Catálogo v1 (datos, extensible por tabla):** despejado · lluvia · nieve ·
  tormenta de arena · niebla. Los reinos nuevos añaden tipos COMO DATOS
  (P5: **lluvia de ceniza** 🟡; P4: **velo de cumbre** 🟡) — agregar un clima es
  editar la tabla, no tocar lógica.
- **Escaso y ceremonioso (la cadencia canónica):** máximo **2 eventos de clima
  por día de juego**, cada uno de **2–5 min**, con esperas despejadas de
  3–6 min entre eventos y **rampas de intensidad** (nunca salta). El resto del
  día está despejado: cuando llueve, ES un momento.
- **Director determinista**: PRNG sembrado (sin `Math.random` — lo vigila el
  lint), perfiles POR BIOMA como datos (la tundra aguanta nevadas más largas,
  las dunas tormentas más intensas y espaciadas).
- **Sesgo clima × estación × bioma** (heredado): un desierto nunca nieva; el
  invierno sube la probabilidad de nieve donde nieva.
- Detalles de luz ya resueltos y protegidos: **la niebla BRILLA de noche**
  (dispersa la luz lunar — bruma blanca visible), **el polvo de arena se APAGA
  de noche** (no brilla); la niebla y la tormenta dominan el aire, la lluvia
  deja que las gotas carguen la escena.

## 2. La regla de gameplay (D100 — decisión de Carlos)

> **El clima afecta lo NATURAL, jamás los stats.**

- SÍ: **visibilidad real** (la niebla/tormenta comen la vista — emboscadas,
  huidas, el arco apunta peor porque VES menos) y **sonido real** (la lluvia
  tapa pasos y aullidos 🟡 — el AmbientEngine ya mezcla por clima).
- NO: sin −velocidad, sin drenaje de estamina, sin daño por frío/calor, sin
  contra-equipo. El clima es atmósfera con consecuencias emergentes, nunca un
  debuff con textura.
- Interacción con la noche (B16/D65): se APILAN naturalmente — una noche de
  niebla en la Senda es el momento más tenso del juego, sin que ningún número
  haya cambiado.

## 3. Estaciones (C4 + D92)

- **Nunca clima perpetuo (D92)**: todo piso vive sus estaciones; la identidad
  climática de un reino es su RANGO (el Helado va de deshielo tímido a ventisca;
  el Cenizo de calma gris a lluvia de brasas).
- **Calendario por SEMANA REAL 🟡 (D100)**: cada estación dura ~7 días reales de
  servidor (año = ~28 días) — social y legible («es invierno en Polyheim esta
  semana»), independiente de cuánto juegues. Reemplaza el año-de-juego de OSIA
  (calibrado a sus días de 30 min; C6 ya recalibró el ciclo a 40–45 min).
- Las estaciones TIÑEN el mundo (superficies, scatter, cielos — motor heredado)
  y sesgan el clima (§1); no tocan gameplay (la regla §2 aplica).

## 4. Catálogo de biomas del P1 (🟡 contenido; estructura canon con el layout D52)

| Bioma | Dónde (layout) | Cielo/paleta | Clima típico | Fauna (doc 08) |
|---|---|---|---|---|
| Praderas florales | A1–A2 este | el más cálido y abierto | lluvia suave | zorro, jabato, avispón |
| Bosque claro | A2 centro (el Gran Verde) | verde dorado, luz alta | lluvia | lobo, ciervo |
| Bosque denso | la Espesura (NE) | luz filtrada, verde profundo | **niebla** (su clima firma) | lobos, jabalíes, Velos 🌙 |
| Colinas | A2–A3 NO (la Vigía) | abierto, ventoso | despejado dominante | jabalí pardo, oso |
| Ribera y lago | el Manso / Lago Espejo | espejos de cielo (el hito visual A7) | lluvia ceremoniosa | oso ribereño |
| Jungla | la Fronda (S) | húmeda, saturada, visibilidad corta | lluvia densa | pantera, Briznas 🌙 |
| Cañada seca | Cañada Hueca (NO) | ocre anticipo del P3, penumbra | niebla baja | jabalíes, Fanales 🌙 (cueva) |

- Cada bioma = preset de atmósfera (cielo, niebla base, ambiente sonoro) +
  perfil de clima + lista de scatter + fauna/nodos. TODO como datos (el patrón
  OSIA).
- Los catálogos de P2–P5 se escriben con sus layouts (F6), heredando este
  formato.

## 5. Riesgos honestos

1. **La visibilidad-real en un juego online tiene borde competitivo**: el que
   baja los settings ¿ve más lejos en la niebla? — regla técnica dura para el
   doc 22: la niebla de clima es SIMULACIÓN (el fog del servidor define qué
   entidades se te envían por AOI en tormenta 🟡), no solo un shader. Sin esto,
   la regla §2 es decorado.
2. **La lluvia que tapa pasos** exige que el audio de pasos/aullidos sea
   información real primero (doc 20): si el sonido no informa, taparlo no
   significa nada.
3. **Estaciones por semana real** hacen que un jugador de fines de semana vea
   siempre la misma estación un mes: asumido (es el costo de que sean sociales);
   la palanca es acortar a 5 días 🟡, no volverlas por-jugador (el mundo es UNO,
   B10).
