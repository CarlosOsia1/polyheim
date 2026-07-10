# Registro de decisiones

> **Fuente de verdad de TODO lo decidido.** Una decisión que no está aquí, no existe.
> Estados: ✅ decidida · 🟡 aceptada en principio (falta confirmar detalle) ·
> ❓ abierta (ver `preguntas-abiertas.md`) · ❌ descartada.
> Fuentes: **[F]** = chat fundacional (ChatGPT, `first chat text context.txt`) ·
> **[S0]** = sesión 2026-07-08.

## A. Proyecto y proceso

| # | Decisión | Estado | Fuente |
|---|---|---|---|
| A1 | OSIA/El Mundo fue el **prototipo**; este es el proyecto serio, enfocado en el juego | ✅ | S0 |
| A2 | Claude actúa como **Lead Game Designer + editor de la biblia**: cuestiona, critica, propone, detecta huecos e inconsistencias, cuida balance y coherencia | ✅ | F+S0 |
| A3 | La documentación es una **biblia por capítulos** (colección de documentos), no un doc único gigante | ✅ | F |
| A4 | Formato: **Markdown en este repo** (`d:\Workspace\likesao`), versionable y 100% trabajable por Claude | ✅ | S0 |
| A5 | **Ninguna decisión es definitiva**; no enamorarse de ideas, sino de que el juego sea divertido | ✅ | F |
| A6 | Fase actual: **documentar, no escribir código** | ✅ | S0 |
| A7 | El juego **replica el feeling, atmósfera, visuales, colores, estilo y gráficos de El Mundo de OSIA** | ✅ | S0 |
| A8 | Nombre del juego (por ahora): **POLYHEIM ONLINE** (P-I1 cerrada provisionalmente). La carpeta `likesao` queda como ruta histórica; renombrar a `polyheim` cuando convenga (fuera de sesión, para no romper rutas) | ✅ | S0 |
| A9 | Plataforma/stack: **PC en Steam + stack web** (TypeScript + Three.js/WebGPU + Electron; servidor Node autoritativo; build web opcional para playtests). **Confirmado por Carlos** tras el análisis de rendimiento (evidencia: prototipo a 60 fps / 36 draw calls / 4 km de visión; riesgos identificados con mitigación: avatares → AOI+LOD+VAT, parcelas → Build Cost+instancing, VFX → partículas GPU; válvula de escape: WebAssembly). Trade-off aceptado conscientemente: sin camino directo a consolas | ✅ | S0 |
| A10 | Modelo de negocio: **pago único (B2P)** en Steam; cero pay-to-win (coherente con «habilidad > tiempo»); cosméticos opcionales podrían llegar después | ✅ | S0 |
| A11 | Primer hito jugable: **vertical slice del Piso 1** (pedazo del Reino Verde con mundo/atmósfera completos + 2-3 armas con maestría + mobs + 1 jefe instanciado). Orden de profundización de docs: Combate → Armas → Mundo → Jefes | ✅ | S0 |
| A12 | **Marca PROPIA del juego** (P-I2 cerrada): nombre e identidad propios; hereda el LENGUAJE VISUAL del mundo 3D de El Mundo (atmósfera, color, low-poly) pero NO el branding OSIA (lujo por invitación, Italiana/Jost, gamut house-celestial estricto). OSIA puede quedar como «estudio» que firma | ✅ | S0 |
| A13 | **Narrativa: lore ambiental ligero** (P-I3 cerrada): existe un mito fundacional (~1 página: qué es la torre de pisos, quiénes somos) contado POR el mundo — ruinas, nombres, arquitectura, hitos — sin campaña ni cinemáticas. Quien quiera lore lo encuentra; quien no, juega igual. ⚠️ Pendiente: ESCRIBIR el mito | ✅ | S0 |
| A14 | **Corte de lanzamiento v1.0: 5 PISOS** (Verde, Helado, Árido + 2 por tematizar). Los 20 de B3 son el alcance de DISEÑO; la torre sigue creciendo post-lanzamiento como plan de contenido vivo | ✅ | S0 |

## B. Visión y mundo

| # | Decisión | Estado | Fuente |
|---|---|---|---|
| B1 | Género: **MMORPG de acción en tercera persona**, arquitectura «Shared World RPG» (mundo compartido + instancias privadas para actividades clave) | ✅ | F |
| B2 | **Servidor global persistente**, siempre encendido | ✅ | F |
| B3 | **Pisos**: visión 100; alcance de **diseño** inicial **20**. (El corte del LANZAMIENTO es una decisión aparte, abierta → doc 24.) Todos los jugadores empiezan en el piso 1 | ✅ | F |
| B4 | Cada piso contiene: **pueblo(s) seguro(s)** (1 o varios), **mundo abierto no seguro** (farmeo), **zonas peligrosas** («mazmorras»: pueden ser al aire libre, castillo, bosque… con monstruos de más nivel, más difíciles —te pueden matar— y que **son los que más ayudan a farmear**: mejor recompensa a mayor riesgo), **zona del jefe final**, **portal** al siguiente piso. El chat fundacional también nombró «zonas élite» como posible escalón aparte (❓ doc 02) | ✅ | F |
| B5 | Jefe de piso **instanciado estilo Destiny**: al cruzar el umbral aparece un anuncio (tipo «zona peligrosa / no hay reaparición») y tu party pasa a una instancia privada; otro grupo que entre detrás pelea contra su propia copia del jefe | ✅ | F |
| B6 | Matar al jefe **desbloquea el piso siguiente**; el viaje entre pisos ya desbloqueados es libre, cuando quieras | ✅ | F |
| B7 | Tamaño de piso: **Opción B — grande pero finito, ~20–50 km²**, forma **más circular que cuadrada** | ✅ | F |
| B8 | **Identidad temática climática por piso con varios biomas compatibles** (P1 Reino Verde, P2 Reino Helado, P3 Reino Árido…) — no un solo bioma gigante | ✅ | F |
| B9 | **Las mismas reglas de juego en todos los pisos** (se descartaron las «reglas únicas por piso») | ✅ | F |
| B10 | Mundo procedural **DETERMINISTA**: semilla fija por piso (ej. conceptual: 1520), **nunca cambia**; todos los jugadores ven exactamente el mismo mundo siempre; si el servidor se reinicia, se regenera idéntico. El procedural existe para (a) no modelar a mano y (b) que **generar muchísimos pisos futuros sea barato y escalable** (visión: 100) — no para aleatorizar | ✅ | F |
| B11 | **Dos capas de mundo**: Capa 1 procedural (montañas, ríos, lagos, bosques, acantilados, biomas, cuevas, vegetación) + Capa 2 diseñada a mano (ciudad principal, pueblos secundarios, mazmorras, castillos, ruinas, campamentos, torres, jefe del piso, portales, eventos especiales; hitos memorables de ejemplo [F]: árbol sagrado, volcán principal, puerto, un gran cañón en P3) | ✅ | F |
| B12 | **No copiar Sword Art Online literalmente**; identidad propia | ✅ | F |
| B13 | **Desbloqueo de piso POR JUGADOR/PARTY** (no global tipo SAO): cada jugador debe derrotar al jefe (en party o en solitario) para ganar SU acceso al piso siguiente. El jefe es un rito de paso personal; los amigos pueden ayudar re-matándolo (P-M1 cerrada) | ✅ | S0 |
| B14 | **El jefe de piso ESCALA 1–4** (vida/daño según cuántos entran); las mecánicas se diseñan alrededor de 4. Un solitario hábil PUEDE lograrlo — nadie queda bloqueado por no tener grupo (P-J1 cerrada) | ✅ | S0 |
| B15 | **Viaje rápido: waypoints entre pueblos DESCUBIERTOS, pagando oro** (resuelve T4): la primera llegada es siempre a pie (el viaje memorable existe); después, teleport pueblo↔pueblo ya visitados (sumidero de oro). El mundo abierto y las zonas peligrosas SIEMPRE se cruzan a pie. Monturas: NO en v1 (candidato post-v1) | ✅ | S0 |
| B16 | **La noche muerde: más peligrosa y más jugosa** — de noche aparecen mobs nocturnos más duros y el farmeo rinde más (riesgo→recompensa, coherente con B4). El mundo cambia de humor dos veces por ciclo (P-M6 cerrada) | ✅ | S0 |
| B17 | **Jefe de piso FARMEABLE sin lockout, botín premium la 1ª vez**: sin límite de intentos ni kills (necesario para ayudar amigos, B13); el botín grande es del primer kill (rito de paso); repeticiones dan recompensa estándar menor (P-J2 cerrada) | ✅ | S0 |

## C. Tecnología de mundo (diseño, no implementación)

| # | Decisión | Estado | Fuente |
|---|---|---|---|
| C1 | **Chunks + streaming** a lo Minecraft | ✅ | F |
| C2 | **LOD estilo Distant Horizons**: chunks cercanos a resolución completa → medios con menos resolución → lejanos color sólido → más lejanos no cargan. Aplica a terreno, árboles y más | ✅ | F |
| C3 | **Biomas por ruido** (Voronoi/Perlin); el bioma define altura, cordilleras, clima, árboles (cuáles y cuántos), contenido. Nota: «niveles del personaje» por bioma mencionado en [F] — aclarar si se refiere a nivel de zona/monstruos (❓ P-M7) | ✅ | F |
| C4 | **Atmósfera por bioma** (nieva en el nevado, llueve en la pradera), con **variaciones de clima**, **estaciones** y **ciclo día/noche** | ✅ | F |
| C5 | Estética **low poly colorida**; base visual y atmosférica = El Mundo de OSIA | ✅ | F+S0 |
| C6 | **Ciclo día/noche: ~40–45 min con noche de ~12–15 min** — una sesión de 1–2 h vive 2–3 ciclos; la noche peligrosa (B16) dura lo suficiente para SER una actividad. El calendario de estaciones se recalibra a este ciclo (deja de ser el 30 min de OSIA) | ✅ | S0 |

## D. Combate

| # | Decisión | Estado | Fuente |
|---|---|---|---|
| D1 | Combate **en tiempo real, dinámico**: WASD + mouse, habilidades + ataques básicos + ataques fuertes (no por turnos) | ✅ | F |
| D2 | Cámara: **tercera persona moderna** (detrás, algo elevada, mouse libre, zoom configurable, auto-alejar vs jefes grandes, auto-acercar en interiores) | ✅ | F |
| D3 | **Sin clases fijas: armas.** Cada arma es como un **campeón de MOBA**: habilidades, combos, ritmo y curva de aprendizaje propios. Cambiar de arma ≈ cambiar de personaje | ✅ | F |
| D4 | Un jugador **puede aprender TODAS las armas**; gates: algunas requieren cierto nivel, son más caras o solo aparecen a partir de cierto piso | ✅ | F |
| D5 | **Máximo 2 armas** al salir de zona segura; se alternan libremente en el campo (cada habilidad con su cooldown); el loadout solo se cambia **en zonas seguras**; no se cambia en combate | ✅ | F |
| D6 | **Kit por arma**: ataque ligero · ataque fuerte/cargado (fusionados en uno) · **pasiva** (= la mecánica exclusiva del arma) · **4 habilidades activas** · **ultimate** · combos según el orden de ataques · cancelaciones de animación | ✅ | F |
| D7 | **Ataque aéreo** — eliminado (obligaría a diseñar combate aéreo para todas las armas) | ❌ | F |
| D8 | **Contraataque por arma** — eliminado (lo reemplaza el parry universal) | ❌ | F |
| D9 | **Sinergias con la segunda arma: NINGUNA mecánica en v1.** La sinergia es TÁCTICA (eliges 2 armas que se complementen: melee+rango, burst+sostenido); cada kit es autónomo y balanceable por separado. Puerta abierta a sinergias mecánicas post-v1 con datos reales | ✅ | F+S0 |
| D10 | **Dash/esquiva universal** del personaje; las armas lo **modifican** (ej.: dagas → más rápido y 2 cargas; hacha → más corto pero da resistencia al daño un instante; bastón → mini-teletransporte; arco → al esquivar hacia atrás prepara una flecha) | ✅ | F |
| D11 | **Parry universal**: lo tienen todas las armas; **solo funciona contra ataques básicos/ligeros «por ahora»** [F] (restricción provisional — podría ampliarse qué se puede parrear) — no contra habilidades, ultimates ni ataques fuertes; excepciones en ataques pesados de jefes se diseñarán caso a caso. Éxito en la ventana correcta = cancela el ataque enemigo + lo **aturde una fracción de segundo** (0,x s por definir) + abre ventana de castigo | ✅ | F |
| D12 | La **mecánica exclusiva de cada arma ES su pasiva** (ej. conceptuales: espada gana impulso al encadenar; hacha acumula inercia; arco administra concentración/ritmo; bastón acumula energía mágica; dagas aceleran con la presión) | ✅ | F |
| D14 | **Targeting: ACCIÓN PURA.** Se apunta con el mouse/retícula, las habilidades tienen hitboxes reales, fallar es posible. La puntería es parte del dominio del arma. Sin tab-target, sin soft-lock | ✅ | S0 |
| D15 | **Recurso: cooldowns + estamina defensiva.** Las 4 habilidades activas y la ultimate se rigen SOLO por cooldown. La **estamina** existe únicamente para lo defensivo/movilidad (dash/esquiva; evaluar sprint): esquivar tiene costo, no hay dodge infinito. Sin maná | ✅ | S0 |
| D16 | **Muerte: respawn en el último pueblo seguro + costo moderado** (algo que duele pero no destruye: oro/penalización, ¿XP parcial del nivel en curso? — números por definir). El viaje de vuelta es parte del castigo. **En la instancia del jefe: wipe = expulsión de la instancia**; se reintenta entrando de nuevo. Sin drop de items | ✅ | S0 |
| D17 | Las «cargas de color» del primer mensaje del chat fundacional eran **solo un ejemplo** del nivel de detalle — NO hay mecánica de cargas/colores (P-C11 cerrada) | ✅ | S0 |
| D18 | **Ritmo del combate: «ágil con peso»** — dinámico y rápido (dashes, combos, cancelaciones) pero los golpes PESAN. TTK de referencia: mob normal muere en ~5–10 s de combo bien hecho; un élite es pelea de 30–60 s; descuidarte 3–4 golpes seguidos te mata. Feel God of War / Monster Hunter llevado a MMO | ✅ | S0 |
| D19 | **Curación: pociones con cooldown INDIVIDUAL por poción** (no cooldown compartido entre consumibles — precisión de Carlos). Sin rol healer obligatorio: cada jugador se cura solo. (❓ pendiente confirmar: regeneración fuera de combate) | ✅ | S0 |
| D20 | **Salto libre: SÍ** (sin doble salto). Nota técnica: el mundo/render del prototipo es 3D; lo que hay que extender es la SIMULACIÓN de movimiento en red (hoy la altura se deriva del terreno — hay que añadir velocidad vertical + gravedad al protocolo) — asumible y previsto | ✅ | S0 |
| D26 | **SIN críticos aleatorios y SIN puntos débiles por ubicación (por ahora, Carlos 2026-07-08):** pegar en cualquier parte del enemigo hace SIEMPRE el mismo daño. Se descarta el multiplicador ×1,5 de «punto débil» propuesto en v0.2. **El castigo ×2,0 al enemigo aturdido SE MANTIENE** (es la recompensa del parry, no un crítico). La idea de puntos débiles queda archivada como candidata post-v1 | ✅ | S0 |
| D27 | **Parry v0.3 aprobado provisionalmente** («si tú dices que está bien, démosle; después se ajusta»): ventana 150 ms (9f), whiff 600 ms, aturdimiento 0,8 s, castigo ×2,0, 0 estamina, se parrea leyendo el telegraph. Flags de parreable por ataque en el bestiario (jefe: stun reducido 0,4 s) | ✅ | S0 |
| D28 | **Economía de estamina aprobada**: pool 100 PLANA (ratifica la reinterpretación de la «energía» de E1: el nivel sube vida/ATK/DEF; la estamina solo por equipo +20), dash 25, regen 20/s, retraso 0,8 s, sprint gratis fuera de combate y drenando 10/s en combate, salto gratis, parry 0 | ✅ | S0 |
| D29 | **Ficha del Arco APROBADA en su conjunto** («me gusta todo») **EXCEPTO la invisibilidad (A3): SE QUITA** — reemplazada por la **«Flecha de Anclaje»** (root 1,5 s, elegida por Carlos entre 3 candidatas; deriva del root real de Miya) | ✅ | S0 |
| D30 | **Cierre del Arco (Carlos: «deja esos nombres, me gusta así como está»)**: nombre **«CUERDALUNA»** ratificado, con los nombres del kit (Pulso, Tensar, Compás de Plata, Eco de Plata, Cénit Lunar, Cadencia Creciente, Flecha de Anclaje, Abanico Menguante, Plenilunio, Tensar en Retirada, Compás Firme). Con ese mismo «así como está» quedan aprobadas las 3 ratificaciones menores de 05-combate: **regen fuera de combate** (5 %/s tras 6 s sin daño/aggro), **Eco sin hitbox propia** y **pociones** (CD 30 s, canalizado 1 s, porte 5) — si alguna chirría al releer, se reabre | ✅ | S0 |
| D21 | **Roster de lanzamiento: 6 ARMAS, DEFINITIVO** (P-C5 cerrada del todo; respeta D25 «1 héroe = 1 arma»): **① Arco** (fuente: Miya) · **② Espada** (fuente: Alucard — duelista sostenido, daño extra a objetivo único + robo de vida) · **③ Hacha lanzable** (concepto PROPIO [F] estilo God of War — sin héroe ML; excepción pre-método) · **④ Bastón** (fuente: Eudora — burst de relámpagos con stun) · **⑤ Shurikens** (fuente: Saber — 4 hojas orbitales, híbrido melee-corto/poke medio) · **⑥ Lanza** (fuente: Zilong — melee de alcance MEDIO, nicho único; Moskov queda para una futura 2ª lanza). **El MARTILLO (fuente: Balmond puro — su ulti real Lethal Counter cubre el «super golpe») = 1ª arma post-lanzamiento**. Dagas puras (Karina o Natalia) y guanteletes (Chou o Akai): familias post-v1 | ✅ | S0 |
| D22 | **MÉTODO DE DISEÑO DE ARMAS: transformar héroes de Mobile Legends en armas.** Cada héroe de ML se adapta a un arma nuestra: su fantasía/rol define la familia (Miya→arco, Balmond→martillo, Saber→shurikens) y sus habilidades se adaptan al kit D6. Regla de adaptación: inspiración, NO copia (se renombra todo, se adaptan efectos, cero nombres/arte de ML). El catálogo vive en `docs/armas/` | ✅ | S0 |
| D25 | **Regla: 1 HÉROE = 1 ARMA (por ahora).** Un arma NUNCA combina habilidades de dos héroes distintos: todas sus habilidades se sacan del kit de SU héroe fuente. Como ML da pasiva+3 skills y nuestro kit pide pasiva+4 activas+ulti, las piezas faltantes se INVENTAN alineadas a la fantasía de ESE héroe (no se toman prestadas de otro). Un mismo héroe no alimenta dos armas | ✅ | S0 |
| D23 | **Regla de kit (refina D6/D10): las 4 habilidades activas NO pueden ser dashes/parpadeos** (la movilidad es el dash universal D10 y sus modificadores por arma). **Las ULTIMATES SÍ pueden ser dashes** (ej.: la ulti tipo corte-en-carrera de la adaptación de Saber) | ✅ | S0 |
| D24 | **Primeros 3 conceptos de arma capturados** (borradores, detalle en `docs/armas/catalogo-ml.md`): Miya→ARCO (flecha del cielo que stunea + abanico de 4 flechas que ralentizan; cadencia aumentada; invisibilidad marcada «modificable»), Balmond→MARTILLO no lanzable (giros de daño; super golpe al suelo — su ulti real; su dash se replantea por D23), Saber→SHURIKENS (4 shurikens orbitando; su parpadeo se quita por D23; ulti = dash de corte con rango amplio) | 🟡 | S0 |
| D13 | Identidades de arma de referencia [F]: **hacha** = lanzable estilo God of War/Thor con control de distancia + melee; **espada** = más daño que el hacha, solo melee, con dashes; **arco** = sin melee, daño bajo por flecha pero cadencia alta; **varita/bastón** = sin melee, cadencia menor, daño medio-largo alcance más fuerte | 🟡 | F |

## E. Progresión

| # | Decisión | Estado | Fuente |
|---|---|---|---|
| E1 | **Dos ejes independientes**: **nivel de personaje** (vida, energía, estadísticas, acceso a pisos y contenido) y **maestría por arma** (desbloquea habilidades, combos, eficiencia, técnicas avanzadas) | ✅ | F |
| E2 | Un jugador de nivel alto que toma un arma nueva **empieza su maestría desde cero** — la experiencia del personaje no lo hace experto en el arma | ✅ | F |
| E3 | Las habilidades de un arma **se desbloquean dominándola** (maestría), no por nivel de personaje. Empiezas con 2 movimientos básicos y vas descubriendo el kit | ✅ | F |
| E4 | Maestría sube **principalmente por experiencia de uso**, con **hitos que requieren pruebas de dominio** (ej.: maestría 30 y 50 piden completar una prueba; el resto solo XP) — filosofía aceptada («me gusta muchísimo»), calibración y formato de pruebas por confirmar | 🟡 | F |
| E5 | RPG clásico además de la maestría: subir nivel, skills, armas, salud, daño | ✅ | F |
| E6 | **Filosofía de progresión global** — pendiente de diseñar; riesgo identificado: sobrecarga de sistemas creciendo a la vez | ❓ | F |
| E7 | **Nivel vs habilidad (resuelve la tensión T1): la habilidad compensa brechas MODERADAS.** Los stats importan, pero un jugador excelente puede con contenido ~10–15 niveles por encima (a punta de parries/esquivas/no ser golpeado); más allá, los números ganan. Modelo Monster Hunter / Elden Ring | ✅ | S0 |
| E8 | **Equipo LIGERO** (P-P3 cerrada): 3–4 slots (armadura, botas, 1–2 accesorios) con stats simples y claros (vida, defensa, estamina…). El loot y la economía tienen producto, pero el poder principal sigue en el dominio del arma. SIN sets con bonus, gemas, sub-stats ni re-roll | ✅ | S0 |
| E9 | **Misiones: ENCARGOS + pruebas de maestro** (sin campaña, coherente con A13): tablón de encargos por pueblo (caza/explora/trae — generables por datos) + pruebas de maestría del maestro de arma (E4) + ¿un encargo especial que apunta al jefe del piso?. Guía y renta tempranas sin producción masiva de quests | ✅ | S0 |

## F. Social, economía y vivienda

| # | Decisión | Estado | Fuente |
|---|---|---|---|
| F1 | **PvP solo por duelos consentidos** (invitas, el otro acepta — estilo WoW); **sin PvP abierto** en el mundo | ✅ | F |
| F2 | **Voz: PROXIMIDAD + PARTY** (resuelve la tensión T2; reinterpreta el «global» de [F] como «disponible en todo el mundo», no «un solo canal»): voz espacial por cercanía + canal privado de party audible a distancia; toggles de oír/hablar. **Chat de texto global por piso** + **privados**. (Canal de voz de gremio: candidato post-v1, requiere SFU) | ✅ | F+S0 |
| F3 | **Parties/grupos**: tamaño máximo **4 jugadores** (íntimo, cada aporte se siente, jefes diseñados 1–4; estándar MH/Deep Rock). Reglas de reparto y ¿raids más grandes? por definir | ✅ | F+S0 |
| F4 | **Economía entre jugadores**: cada jugador tiene su dinero; mercado entre jugadores; comercio directo | ✅ | F |
| F5 | **Casas de subastas** — propuesto, sin confirmar | ❓ | F |
| F6 | **Gremios** | ✅ | F |
| F7 | **Parcelas comprables en zonas seguras** con dinero del juego | ✅ | F |
| F8 | **Construcción paramétrica LIBRE** (no cubos en grilla estilo Minecraft): esferas, cubos, prismas, cilindros, conos, pirámides, rombos, rectángulos, arcos, escaleras, rampas, columnas, vigas, tejados, muros… con **posición libre** (no casillas), rotación en cualquier ángulo, escala, color, material y textura | ✅ | F |
| F9 | Límite anti-lag por **presupuesto de construcción** («Build Cost»: cada pieza consume puntos; tope por parcela) en lugar de «máximo N piezas» — decidido en filosofía; los números (costos por pieza, tope; ej. conceptuales: pared 2, columna 5, escalera 8, ventana 3, esfera gigante 40; tope 10 000) son por definir | ✅ | F |
| F10 | **Impuestos/mantenimiento de parcelas** — mencionado, se discutirá más adelante | ❓ | F |
| F12 | **Crafting v1 MÍNIMO: recolección + consumibles** — en v1 se recolectan materiales POR BIOMA (razón económica para viajar) y se craftean consumibles (pociones, comida) y quizás piezas de construcción. El crafteo de armas/equipo es post-v1 (respeta E6) | ✅ | S0 |
| F13 | **Construcción con PALETA CURADA de materiales/colores (resuelve T5):** libertad TOTAL de forma; los materiales y colores salen de una paleta curada por nosotros (~60-80 opciones: maderas, piedras, tejas, tintes del gamut — sin RGB libre ni neón). «Como LEGO»: la creatividad vive en la geometría; la armonía de color está garantizada | ✅ | S0 |
| F14 | **Duelos: HONOR PURO + racha visible (resuelve T6):** sin ranking, sin premios, sin tabla global; solo contador personal discreto (V/D, mostrable en el perfil si quieres). El duelo es ritual social. Cero presión competitiva sobre el balance PvE de armas. (Torneos cosméticos: candidato post-v1) | ✅ | S0 |
| F15 | **Parcelas FÍSICAS Y LIMITADAS en el mundo compartido (resuelve P-S3):** tu casa está AHÍ, con vecinos reales; escasez real = la tierra vale; cada piso nuevo añade oferta (válvula anti-especulación). Encarna el pilar «construir una vida dentro del mundo» | ✅ | S0 |
| D31 | **Ficha de la ESPADA APROBADA (v0.3)** con las 3 ratificaciones: Colmillo solo potencia ligeros ✅ («sí, ok») · Sentencia SIN castigo ×2 + devolución de 9 s de CD al conectar sobre aturdido ✅ (Carlos delegó el balance: «lo que tú consideres balanceado» — se adopta la versión verificada que preserva el techo 1,75) · robo de vida solo durante la ulti, la onda no roba ✅. **Nombre del arma: en elección** (candidatos: Filosangre / Sed del Ocaso) | ✅ | S1 |
| D32 | **Nombre de la espada: «FILOSANGRE»** (elegido por Carlos entre los 2 candidatos) | ✅ | S1 |
| D33 | **Fundamentos del HACHA (concepto propio [F], decididos por Carlos 2026-07-09):** (a) el **lanzamiento es UNA ACTIVA con cooldown** (~10–14 s) — el hacha es principalmente melee pesada que a veces vuela (ni botón core estilo GoW ni ulti); (b) **retorno automático rápido** (~1,8 s): nunca quedas realmente desarmado, solo hay una pausa; (c) **el retorno golpea TODO en línea recta** hacia tu mano (estilo Thor) — reposicionarte antes del retorno dibuja la línea de daño | ✅ | S1 |
| D34 | **Ficha del HACHA APROBADA provisionalmente** («apruebo, por ahora» — Carlos 2026-07-09), v0.2 con el paquete corrector de la verificación (jerarquía D13 real: hacha 1,48 < arco 1,55 < espada 1,59) y las 4 ratificaciones del encabezado (sin torbellino —reservado al martillo—, Embate con empuje degradado, ulti sin ×2 propio, medidores se limpian al cambiar de arma). **Nombre provisional-vigente: «TAJO ERRANTE»** (alternativa en reserva: Vientohierro) | ✅ | S1 |
| D35 | **Cada arma muestra un stat de DIFICULTAD visible (1–5 ★)** para que el jugador sepa qué tan exigente es ANTES de comprometerse (idea de Carlos, resolviendo la asimetría de pisos flojos — que se mantiene como personalidad ✅). La dificultad mide «qué tan duro es ser FUNCIONAL» (piso flojo + complejidad de secuencia + castigo al error), no el techo de maestría. Asignación v1: **Hacha ★1** (barre solo, perdona el whiff) · **Espada ★2** (el patrón legible) · **Arco ★2** (inputs simples, rango seguro; el Compás castiga el fallo fino) · **Bastón ★4** (secuencia obligatoria marcar→detonar, proyectiles esquivables, piso pobre) · shurikens/lanza al diseñarse; la ★5 queda reservada para armas futuras extremas. Se muestra en la pantalla de arma/selección (→ doc 19) | ✅ | S1 |
| D36 | **Ficha del BASTÓN APROBADA** («apruebo») v0.2 con las 4 ratificaciones (Parpadeo-teletransporte D10 · A3 buff de velocidad · ulti que paga en marcas, 750 single/850–1 000 pack · CD interno 5 s COMPARTIDO tap+cargado). **Nombre elegido: «TEMPESTARIO»** («me gusta»). Jerarquía D13 verificada: hacha 1,48 < bastón 1,52 < arco 1,55 < espada 1,59 | ✅ | S1 |
| D37 | **SHURIKENS y LANZA APROBADAS («apruebo todo», Carlos 2026-07-09) → EL ROSTER V1 ESTÁ 100 % DISEÑADO.** Shurikens **«CORONA DE ACERO»** (v0.2, con: Aguijón sin ×2, Velo anti-proyectil con excepción de jefes, Fisura global de party +6 %, dash barato/corto) · Lanza **«ASTA DEL DRAGÓN»** (v0.1, con: cura 1 % por Ráfaga —primer sustain pasivo del roster—, Voltereta que reposiciona al enemigo, Impacto con reinicio por asesinato «la Cosecha»). Escalera D13 final: hacha 1,48 < shurikens 1,50 < bastón 1,52 < arco 1,55 < lanza 1,56 < espada 1,59; castigos 68<77<103<111<137<148 | ✅ | S1 |
| A15 | **Narrativa (refina A13): MISTERIO TOTAL** — sin mito canónico público: pistas ambientales deliberadamente contradictorias; cada jugador arma su teoría. ⚠️ Mitigación del riesgo «sin alma» (acordar): se escribe una **guía interna de misterio** (temas, imaginería, reglas estéticas de las ruinas, qué preguntas siembra cada piso) para que la Capa 2 sea coherente SIN resolver jamás el misterio — la guía es de diseño, nunca se cuenta en el juego | ✅ | S0 |

## G. Técnica (heredado del prototipo — a ratificar en el TDD)

| # | Decisión | Estado | Fuente |
|---|---|---|---|
| G1 | **Server-authoritative**: el servidor decide la verdad; el cliente predice y dibuja; el cliente envía inputs, jamás posiciones | 🟡 | S0 (herencia OSIA) |
| G2 | Determinismo bit a bit cliente=servidor para el terreno y la simulación compartida (patrón validado en el prototipo) | 🟡 | S0 (herencia OSIA) |
| G3 | **Reusar lo puro, apps nuevas**: extraer los paquetes validados del prototipo (terrain, atmosphere, protocolo/movimiento, clipmap, voz, sonido ambiente) a un repo nuevo del juego, y construir cliente/servidor limpios encima (sin arrastrar el código social/vestíbulo de OSIA) | ✅ | S0 |
