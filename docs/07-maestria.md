# 07 — Sistema de Maestría

> Estado: ✍ **base aprobada S3** (D59 cadencia por tiempo · D60 XP por kill ponderado ·
> D61 prueba M10 «mini-M30» · D62 ritmo rápido). Los valores de XP y los criterios de
> las pruebas M10 son 🟡 (propuesta de Claude — calibrar con playtest).
> **Los hitos POR ARMA viven en las fichas** (`docs/armas/*.md` §8, aprobadas S1) —
> este documento es la **capa UNIVERSAL**: cadencia, XP, pruebas, expresión.

## Propósito

Cómo sube la maestría de un arma, a qué ritmo cae cada desbloqueo, cómo se ganan los
puntos y cómo funcionan las tres pruebas (M10 · M30 · M50). Un programador y un
diseñador de encuentros deben poder implementar el sistema leyendo esto + la ficha
del arma.

## 1. Qué es (y qué NO es)

- **Solo desbloquea — cero stats pasivos (D54, T8 ✅).** La maestría paga en
  CAPACIDAD (kit, cancelaciones, combos, dash modificado) y EXPRESIÓN
  (títulos/cosméticos); jamás en números. Tu daño crece porque puedes hacer más
  cosas, no porque la barra sume +X %.
- **Eje independiente del nivel de personaje (E1/E2).** Nivel 20 con arma nueva =
  maestría 1. La experiencia del personaje no te hace experto en el arma.
- **Escala fija 1–50 por arma.** No crece con la torre (a diferencia del cap de
  nivel D55): el horizonte crece por ARMAS NUEVAS en pisos nuevos (D4/D21), no
  estirando las viejas.
- **El kit se descubre jugando (E3):** empiezas con 2 movimientos y el arma se abre
  sola. Referencia de feeling: maestría de Mobile Legends; profundidad real: el
  músculo, no la barra (Filosofía §1).

## 2. El esqueleto universal M1→M50

Las 6 fichas comparten el mismo esqueleto de hitos (verificado S3). El orden
pasiva/primera-activa en M4/M8 varía según qué necesita cada arma para «nacer viva»:

| Hito | Qué desbloquea | Tipo |
|---|---|---|
| M1 | Básicos (ligero + fuerte) | ficha |
| M4 | Pasiva **o** primera activa | ficha |
| M8 | La otra (pasiva o primera activa) | ficha |
| **M10** | **GRADUACIÓN** — prueba que habilita comprar la 2.ª arma barata (D56/D61) | **universal** |
| M12 | Dash modificado (D10) | ficha |
| M16 | Segunda activa | ficha |
| M20 | Pasiva plena | ficha |
| M24 | Tercera activa | ficha |
| M30 | **PRUEBA** → cuarta activa | ficha |
| M34 | Hito de expresión (título 🟡) | **universal** |
| M38 | **Ultimate** — kit completo | ficha |
| M42 | Hito de expresión (cosmético menor 🟡) | **universal** |
| M46 | Hito de expresión (título maestro 🟡) | **universal** |
| M50 | **PRUEBA** → técnica maestra + cosmético | ficha |

- La línea «los niveles sin hito no otorgan nada» de las fichas se refiere a hitos
  **de arma**; los hitos UNIVERSALES (M10 · M34 · M42 · M46) los define este doc y
  aplican igual a las 6 (D59). Contenido de expresión → §8.
- La graduación M10 se exige **solo para la 2.ª arma** (compromiso antes de
  colección, D56). De la 3.ª en adelante rige D4 (oro/nivel/piso) sin prueba previa.

## 3. La regla de cadencia (D59 — reemplaza la letra «>2 niveles» de D58)

La regla original de doc 10 §6 («ningún tramo >2 niveles sin desbloqueo jugable»)
chocaba con las fichas aprobadas (huecos de 4–12 niveles). Resolución de Carlos
(S3): **la cadencia se mide en TIEMPO, no en niveles** — los números de nivel son
arbitrarios; lo que importa es que la barra nunca se sienta muerta. Topes por fase
(horas de juego típico):

| Fase | Tramo | Tope de cadencia |
|---|---|---|
| **Aprendizaje** | M1→M24 | algo JUGABLE cada **≤ 60 min** (real: 10–48 min, §5) |
| **Profundización** | M24→M38 | jugable o expresión cada **≤ ~2,5 h** (M34 parte el tramo M30→M38) |
| **Prestigio** | M38→M50 | expresión cada **~4,5 h** (M42 · M46 · M50); aquí la barra ES el trofeo: el jugador ya tiene todo el kit |

Verificación de cadencia contra la curva real → tabla de §5.

## 4. Cómo se gana la XP de maestría (D60)

**Modelo: por kill ponderado.** Reglas exactas:

1. **Solo los kills pagan.** La XP de maestría se otorga al morir un enemigo al que
   heriste. Golpear sin matar no paga (anti-farmeo de esponjas).
2. **Reparto entre tus 2 armas por daño:** la XP del kill se divide entre tus armas
   equipadas en proporción al daño que CADA una le hizo a ESE enemigo.
   Ej.: mob de 10 XP, 70 % del daño con espada y 30 % con arco → 7 / 3.
3. **0 daño = 0 XP.** Un arma que no tocó al enemigo no cobra. No existe leech de
   maestría: estar cerca no enseña a usar un arma.
4. **En party, sin split:** cada miembro que hirió al mob cobra la XP COMPLETA del
   mob (repartida entre sus propias armas por la regla 2). La party acelera la
   maestría por kills/hora, no castiga por compartir.
5. **Los grises pagan miseria:** enemigos muy por debajo de tu **nivel de
   personaje** pagan una fracción (🟡 propuesta: −5 niveles 25 % · −7 niveles 10 % ·
   −10 niveles 5 %; umbral fino → docs 05/08). Consecuencia deliberada: un veterano
   que aprende un arma nueva la aprende en contenido REAL, con su arma dominada de
   respaldo en el loadout (D5) — no aporreando ratas del anillo inicial.
6. **No pagan XP de maestría:** encargos (pagan oro/guía, E9 — moneda única),
   pruebas de maestría (desbloquean, no pagan), construcción/social, duelos (F14:
   honor puro).

**Valores base (🟡 calibrar con playtest):**

| Fuente | XP de maestría |
|---|---|
| Mob normal en banda | 10 |
| Mob nocturno (B16) | ×1,5 |
| Élite (zonas peligrosas / la Senda) | 40 |
| Mini-jefe global (la Loba Blanca) | 120 |
| Jefe de piso — primer kill | 400 |
| Jefe de piso — repetición (B17) | 80 |

**Tasas de referencia** (para leer las tablas de §5): juego «típico» (explorar +
pelear + pueblo) ≈ **450 XP/h**; farmeo dedicado de élites ≈ 700–900 XP/h.

## 5. La curva 1→50 (D62 — ritmo RÁPIDO, elección de Carlos)

Objetivos: **M10 en la 1.ª sesión · M38 (kit completo) ~8–10 h · M50 ~20–25 h**
de juego típico. Un arma se domina «en papel» rápido; el endgame es la COLECCIÓN
(las 6 ≈ 120–150 h) y el músculo (Filosofía §1). Costo por nivel, en bandas:

| Banda | XP por nivel | XP acumulada al cerrar la banda | Horas típicas acum. |
|---|---|---|---|
| M2–M10 | 25 | 225 | ~0,5 h |
| M11–M20 | 60 | 825 | ~1,8 h |
| M21–M30 | 90 | 1 725 | ~3,8 h |
| M31–M38 | 250 | 3 725 | ~8,3 h |
| M39–M50 | 500 | 9 725 | ~21,6 h |

**Verificación de cadencia (D59)** — duración de cada tramo entre hitos, juego típico:

| Tramo | XP | Duración típica |
|---|---|---|
| M1→M4 | 75 | ~10 min |
| M4→M8 | 100 | ~13 min |
| M8→M12 | 170 | ~23 min |
| M12→M16 | 240 | ~32 min |
| M16→M20 | 240 | ~32 min |
| M20→M24 | 360 | ~48 min |
| M24→M30 | 540 | ~72 min |
| M30→M34 | 1 000 | ~2,2 h |
| M34→M38 | 1 000 | ~2,2 h |
| M38→M42 | 2 000 | ~4,4 h |
| M42→M46 | 2 000 | ~4,4 h |
| M46→M50 | 2 000 | ~4,4 h |

Todos los tramos cumplen su tope de fase. El más largo con desbloqueo JUGABLE al
final es M34→M38 (~2,2 h) — y termina en la ultimate: el premio justifica la espera.

## 6. Las pruebas (P-P7 ✅)

**Marco universal de las 3 pruebas (M10 · M30 · M50):**

- Instancia privada del **maestro del arma** (NPC, → §7). Entrar es **gratis**;
  fallar no cuesta nada; **reintento con CD 5 min** (ya fijado en las fichas).
- Los enemigos de la prueba escalan **a tu nivel de personaje** (la prueba mide
  manejo del arma, no stats).
- Al aprobar: el desbloqueo correspondiente + fanfarria; las pruebas **no** dan XP.
- Filosofía por prueba: **M10 evalúa comprensión** (¿entendiste tu mecánica
  exclusiva?) · **M30 evalúa desempeño** (90 s de oleadas con criterios duros) ·
  **M50 evalúa dominio** (élite espectral contrarreloj). M30 y M50 ya están
  diseñadas POR ARMA en las fichas §8.

**Prueba M10 «la Graduación» (D61 — formato mini-M30):** 60 s de oleadas continuas
a tu nivel, criterios suaves que solo usan el kit disponible a M10 (M1–M8), común a
todas: **≤ 5 golpes recibidos**. Criterios específicos (🟡 propuesta):

| Arma | Kit a M10 | Criterios (además de ≤5 golpes) |
|---|---|---|
| Arco «Cuerdaluna» | básicos · rampa del Compás · Cadencia Creciente | precisión ≥ 50 % · rampa activa ≥ 40 % del tiempo · ≥ 2 Cadencias conectadas |
| Espada «Filosangre» | cadena · Molinete · Acecho (2 s) | ≥ 3 Colmillos conectados · ≥ 5 remates L3 · ≥ 1 Molinete a 2+ enemigos |
| Hacha «Tajo Errante» | barridos · Inercia (2) · Hendedor | ≥ 6 golpes a 2+ enemigos · Inercia llena (2 cargas) ≥ 2 veces · ≥ 2 Hendedores |
| Bastón «Tempestario» | Chispa/Descarga · Relámpago Bífido · Conducción | ≥ 4 detonaciones de Conducción · ≥ 1 Bífido que marque a 2 enemigos |
| Shurikens «Corona de Acero» | Danza/Lanzamiento · Corona orbital · Fisura (4) | ≥ 8 ticks de Corona · Fisura llena ≥ 1 vez · ≥ 3 Lanzamientos tensados |
| Lanza «Asta del Dragón» | Estocadas/Puntada · Ráfaga (sin cura) · Impacto | ≥ 6 Ráfagas completadas · ≥ 1 reinicio del Impacto · ≥ 4 golpes en línea a 2+ |

Regla de calibración: **generosa — evalúa comprensión, no perfección** (doc 10 §6
riesgo 3). Si un criterio resulta el filtro que frustra en playtest, la palanca es
QUITARLO, no suavizar todos.

## 7. El maestro de arma (NPC)

- Uno por arma; los 6 viven en **Albor** (el spawn de todo el juego, D48). Sedes o
  representantes en aldeas: 🟡 → detalle de Albor / P-M9.
- Funciones: da la barra de contexto de la maestría, aloja las 3 pruebas
  (instancia), vende la 2.ª arma barata al graduado (D56) y las demás a precio D4.
- ¿Diálogo/personalidad? → P-M9 (NPCs). Nota para la guía de misterio: los maestros
  son candidatos naturales a teorías folclóricas — coordinar con doc 25 si se les
  da voz.

## 8. Expresión (D54 — contenido 🟡)

| Hito | Recompensa (propuesta 🟡) |
|---|---|
| M10 | título discreto de graduado (visible en perfil) |
| M34 | título del arma (ej. «Danzante de la Corona» — nombres por definir) |
| M42 | cosmético menor del arma (tinte/detalle, dentro de la paleta F13) |
| M46 | título maestro |
| M50 | técnica maestra + cosmético mayor (ya definidos por ficha) |

Regla: la expresión JAMÁS toca números (D54) y respeta el gamut visual (A7/F13).

## 9. Riesgos honestos

1. **El tramo M38→M50 es una maratón sin desbloqueo jugable** (~13 h típicas, solo
   expresión). Asumido: es la fase de prestigio y el jugador ya tiene el kit entero;
   si el playtest la muestra muerta, la palanca es mover la técnica maestra a M46 o
   abaratar M39–M50 — no inventar relleno jugable.
2. **Ritmo rápido ⇒ la colección es el endgame.** Un jugador mono-arma «termina» su
   maestría en ~25 h. Mitigación por diseño: 6 armas × 25 h + el techo real es el
   músculo (E7/Filosofía §1), no la barra. Vigilar en playtest si el mono-arma se
   queda sin zanahoria.
3. **Party sin split favorece el grupo** (más kills/h, XP completa por cabeza). Es
   deliberado (F3, juego social), pero si el dúo óptimo trivializa la curva, la
   palanca es exigir un % mínimo de daño por kill (ej. ≥10 %) antes que dividir XP.
4. **Veterano con arma nueva:** los grises no pagan (§4.5), así que aprender el
   bastón ★4 a nivel 18 duele — intencional (contenido real, arma de respaldo),
   pero es el candidato n.º 1 a queja; medir antes de tocar.
5. **La M10 como primer examen:** si la tasa de fallo del primer intento supera
   ~30 % en playtest, está mal calibrada (debe aprobarse mayoritariamente al 1.er o
   2.º intento).
