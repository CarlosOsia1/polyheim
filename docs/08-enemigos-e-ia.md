# 08 — Enemigos e IA

> Estado: ✍ **base aprobada S3** (D63 familia extraña «los Susurros» · D64 sin
> escalado + respawn por presión · D65 noche = buff global + especies exclusivas ·
> D66 bestiario P1 compacto). **Nombres de las 13 especies y etiquetas de los
> Susurros RATIFICADOS por Carlos (S3) — canónicos.** Números derivados de las
> fórmulas generadoras de 05 §5 — **valores por especie 🟡** (calibrar con
> playtest).

## Propósito

Los arquetipos de enemigo (contratos de diseño), el bestiario completo del Piso 1
con números/XP/loot, la IA de combate y de mundo, y el spawning. El jefe tiene su
propio doc (09 + ficha); aquí vive todo lo demás que muerde.

## 1. Reglas universales (heredadas — canon 05 §5)

- **Fórmulas generadoras** (válidas los 20 pisos): `DEF = 5N` (élite ×1,6) ·
  `golpe bruto = 90 + 6,6N` (élite ×1,4) · `vida normal = 7 s × DPS efectivo del
  jugador a la par` (élite ×5) · **excepción escuela nv 1–5**: vida = 6 s × DPS de
  solo-básicos un nivel abajo.
- **Telegrafía**: normal 600 ms · élite 500 ms · todo golpe letal ≥1,0 s (regla D42).
  El parry NECESITA ataques legibles: cada ataque del bestiario declara su flag.
- **Flags de parry (D11/D27)**: básicos melee SÍ · embestidas/pesados NO ·
  **proyectiles NO se parrean, se esquivan o se corta la línea de visión** (la
  matriz defensa completa → P-C10, doc 05).
- **Aggro 20 m (25 de noche) · leash 40 m con regen total · des-aggro 8 s sin línea
  de visión.** Anti-kiting verificado en 05.
- **Golpear a un mob = entrar en su aggro** aunque estés fuera del radio (cierra el
  hueco del arco a 30 m detectado en 05 «Por diseñar»).

## 2. Arquetipos y contratos de diseño

Cada especie implementa UN arquetipo. El contrato es lo que el jugador debe poder
LEER en 2 encuentros; los pisos futuros rellenan estos mismos moldes con fauna
propia (P2 helado, P3 árido) — el molde se aprende una vez, la fauna cambia.

| Arquetipo | Contrato (lo que SIEMPRE cumple) | Contra-juego que enseña |
|---|---|---|
| **Acechador** | melee rápido, circula antes de entrar, caza en pareja/trío | parry del básico; cuidar la espalda |
| **Embestidor** | carga en línea recta telegrafiada, knockdown, vulnerable tras fallar | esquiva lateral + ventana de castigo |
| **Hostigador** | proyectil/picada desde fuera de tu alcance melee, frágil | cerrar distancia o cortar línea de visión |
| **Centinela** | lento, pega DURO, no persigue lejos de su territorio | no codiciar: es opcional, se respeta o se estudia |
| **Evasivo** | NO pelea: huye; su valor es el botín | persecución/puntería; explorar paga (Filosofía §3) |
| **Emboscador** | burst desde ocultamiento con aviso de AUDIO ≥0,8 s | jugar con el sonido; visibilidad corta ≠ injusticia |
| **Enjambre** | muchos, débiles, muerden por acumulación | AoE y control de espacio |
| **Élite** | arquetipo base ×5 vida, +1 mecánica NUEVA, combos de 2–3 | pelea de 30–60 s (D18); pociones y disciplina |
| **Mini-jefe global** | con nombre, mundo compartido, respawn largo, kit de 3–4 ataques | ensayo general del jefe instanciado |
| **Susurro** (extraño) | solo de noche/zonas duras; sin cadáver (se deshace en niebla); JAMÁS se explica qué es | la noche tiene reglas propias; el misterio se toca |

## 3. Bestiario del Piso 1 (D66 — 13 especies + la Loba Blanca)

Nivel de referencia (ref) = donde vive su versión típica; los stats se re-derivan
por nivel con las fórmulas §1. XP maestría = D60. Todos los valores 🟡.

| # | Especie | Arquetipo | Nv (ref) | Vida | DEF | Golpe bruto | XP maest. | Dónde |
|---|---|---|---|---|---|---|---|---|
| 1 | **Zorro espigador** | acechador | 1–3 (2) | 120 | 10 | 103 | 10 | A1 praderas |
| 2 | **Jabato** | embestidor | 1–3 (3) | 170 | 15 | 120 | 10 | A1 lindes |
| 3 | **Avispón cobrizo** | hostigador | 2–6 (4) | 95 | 20 | 105 (picada) | 10 | A1–A2 flores |
| 4 | **Lobo del claro** ✅canon | acechador | 4–10 (10) | 320 | 50 | 156 | 10 | A2–A3, adds del jefe |
| 5 | **Jabalí pardo** | embestidor | 4–7 (6) | 345 | 30 | 143 | 10 | A2 colinas |
| 6 | **Ciervo dorado** | evasivo | 5–9 (7) | 165 | 35 | — (huye a 8 m/s) | 5 | A2–A3, raro |
| 7 | **Oso ribereño** | centinela | 6–8 (8) | 525 | 40 | 200 · pesado 260 | 15 | río/lago, territorial |
| 8 | **Pantera de la Fronda** | emboscador | 7–9 (8) | 260 | 40 | opener 255 · luego 143 | 15 | la Fronda |
| 9 | **Lobo de la Senda** | ÉLITE acechador | 9–10 (10) | 1 600 | 80 | 218, combos ×2–3 | 40 | la Senda |
| 10 | **Jabalí corona de hierro** ✅canon | ÉLITE embestidor | 8–10 (10) | 1 600 | 80 | 218 · embestida 8 m | 40 | Senda + peligrosas |
| 11 | **La Brizna** 🌙 | enjambre (Susurro) | 4–6 (5) | 45 c/u | 12 | 60, packs de 4–6 | 4 c/u | de noche, raíces/ruinas |
| 12 | **El Fanal** 🌙 | Susurro neutral | 5–7 (6) | 210 | 30 | descarga 150 (área 2 m) | 15 | de noche, rutas fijas |
| 13 | **El Velo** 🌙 | hostigador (Susurro) | 7–9 (8) | 245 | 40 | proyectil frío 155 | 15 | Espesura/Cañada, noche |
| ★ | **La Loba Blanca** ✅canon | mini-jefe global | 11 | 4 800 | 95 | 230 · salto 320 | 120 | la Senda, respawn ~30 min 🟡 |

**Notas de especie (mecánica distintiva):**

1. **Zorro espigador** — el profesor de parry: UN solo ataque (mordisco 600 ms,
   parreable), circula 2 s antes de entrar. Huye al 30 % de vida (primer «no todo
   pelea a muerte»).
2. **Jabato** — la primera embestida NO parreable del juego (2,5 m, telegraph 800 ms
   con pataleo). Tras fallarla queda 1,2 s expuesto: la primera ventana de castigo.
3. **Avispón cobrizo** — picada en parábola (esquivable, no parreable); frágil: 2
   ligeros lo bajan. Enseña a mirar ARRIBA y a cerrar distancia. En A2 aparece en
   pares.
4. **Lobo del claro** — manada 2–3: uno fija de frente, los otros rodean a 45° (la
   mecánica de manada de la ficha del jefe, en miniatura — la Senda y el Cubil se
   ENSAYAN aquí desde el nivel 4). Básico parreable; el salto de flanco no.
5. **Jabalí pardo** — embestida larga (6 m, CD 6 s canon 05); si impacta contra
   roca/árbol queda aturdido 1,5 s (el mundo es arma).
6. **Ciervo dorado** — no ataca jamás; huye en cuanto te ve (detección 30 m). Paga
   materiales raros (astas doradas → F12/P-P4). El tesoro móvil: premia sigilo de
   aproximación, arco/proyectiles o emboscada con el terreno.
7. **Oso ribereño** — centinela: no persigue más de 20 m de su territorio (pesca,
   zarpazos al agua). Zarpazo parreable; el manotazo pesado (260, telegraph 1,0 s)
   NO — knockdown. Candidato natural a super-armor cuando se decida P-C7.
8. **Pantera de la Fronda** — invisible-ish entre el follaje (silueta al 20 % hasta
   12 m); su opener SIEMPRE avisa por audio (gruñido grave 0,8 s, direccional). Tras
   el opener pelea como acechadora normal. La jungla de visibilidad corta juega con
   el OÍDO, no contra la cámara.
9. **Lobo de la Senda** — élite: combos de 2–3 (parreables), y al bajar del 50 %
   AÚLLA una vez llamando 1 lobo del claro (si hay spawn vivo a <30 m). Presión de
   pack constante: la Senda es 100 % élite (D50).
10. **Jabalí corona de hierro** — élite canon de 05: embestida 8 m + los combos; su
    corona ósea desvía el primer proyectil de cada combate (guiño anti-poke, 🟡).
11. **La Brizna** 🌙 — cascaritas vegetal-minerales que se animan de noche junto a
    raíces y piedra antigua; mordisqueo débil, mueren de 1–2 golpes, packs de 4–6.
    El primer examen de AoE del juego. Al morir se deshacen en polvillo.
12. **El Fanal** 🌙 — una luz fría que recorre SU ruta, exacta, cada noche. Neutral:
    no agrede si no lo tocas. Si lo golpeas: descarga de área y persigue solo 15 m
    de su ruta. Loot único nocturno («gota de luz fría» 🟡).
13. **El Velo** 🌙 — silueta translúcida que susurra (audible a 20 m — el nombre
    folk de la Espesura «de los Susurros» viene de aquí). Proyectil frío lento
    (esquivable), parpadeo de 6 m (CD 8 s) cuando lo acorralas. Al morir se deshace
    en niebla — **nunca hay cadáver**.

## 4. Los Susurros (D63 — la familia extraña)

- **Regla madre: JAMÁS se explica qué son.** Ni bestiario in-game con lore, ni
  drops que lo digan. Los nombres son folk (nombran lo que se ve: un velo, un
  fanal, una brizna — regla 7.3 del doc 25).
- Solo aparecen **de noche** y en **penumbra permanente** (la cueva falsa de la
  Cañada cuenta como noche — cierra el 🟡 «B16 parcial» del layout §6).
- **Nunca** en A1 de día, jamás en pueblos: el jugador nuevo no los ve hasta su
  primera noche fuera — y esa primera vez debe sentirse (inquietud, no horror —
  tono doc 25 §4).
- Sin cadáver (regla de la ausencia): se deshacen; el loot queda como residuo en
  el suelo. Materiales únicos nocturnos = la razón económica de B16 «la noche es
  más jugosa» (junto al ×1,5 de XP).
- **Etiquetas internas**: cada especie está registrada en la guía de misterio
  (doc 25 §6) con su verdad — una por verdad, ninguna zona «pertenece» a una
  teoría. Aquí no se repiten (disciplina del doc 25).

## 5. La Loba Blanca (mini-ficha — el techo del farmeo del P1)

- **Qué es (folk):** una loba enorme y blanca que ronda la Senda. ¿Pareja del
  Alfa? ¿Su cría? ¿Su sucesora? Nadie lo dice (A15 — sin etiqueta de verdad: es
  fauna, no pista).
- **Global, no instanciada**: vive en el mundo compartido — cualquier jugador
  presente puede pelearla (sin escalado D64; la ayuda espontánea entre extraños
  es parte del diseño). Respawn **~30 min 🟡** en 1 de 3 merodeos de la Senda.
- **Stats (nv 11):** vida 4 800 · DEF 95 · básico 230 (parreable, stun reducido
  0,5 s) · **Salto de Caza menor** (8 m, al más lejano <20 m, NO parreable,
  telegraph 0,9 s) · **Aullido** (CD 45 s): llama 2 lobos de la Senda (máx. 2
  vivos por aullido).
- **TTK:** solo N10 bien jugado ~2,5 min · dúo ~75 s. Es el ensayo general de
  Colmillo Viejo: mismo lenguaje (manada, salto al lejano, aullido) un piso antes
  del rito — la Senda ES la escuela del Cubil.
- **Loot:** materiales únicos del piso + «pelaje de la Loba» (cosmético/trofeo
  menor 🟡 → P-P4). XP maestría 120 (D60).
- Muere en mundo abierto = muerte D16 normal (la Reanimación es SOLO de instancias,
  D40).

## 6. La noche (B16 aplicada — D65)

| Regla | Día | Noche (~12–15 min por ciclo, C6) |
|---|---|---|
| Aggro | 20 m | **25 m** (canon 05) |
| Daño de mobs | ×1,0 | **×1,25** 🟡 |
| XP (nivel y maestría) | ×1,0 | **×1,5** (canon D60) |
| Susurros | no existen | activos en sus zonas |
| Loot | estándar | + materiales nocturnos únicos (F12) |

- Los mobs diurnos NO desaparecen de noche: se envalentonan (mismo bicho, más
  agresivo). Los Susurros se SUMAN al spawning, no lo reemplazan.
- La Senda de noche (élites ×1,25 + Velos) es el farmeo techo del piso — canon del
  layout, aquí con números.

## 7. IA

**Máquina de estados (todo mob):** `dormido/patrulla → alerta (1 s, se orienta) →
combate → leash (40 m: vuelve, regen total, inmune 3 s) → patrulla`. Des-aggro:
8 s sin línea de visión.

- **Social aggro:** agredir a un mob alerta a los de SU especie en 10 m (la manada
  entera responde; el oso solitario no trae amigos).
- **Manada (lobos):** rol dinámico — 1 «fijador» de frente, resto flanquea a 45°;
  si el fijador muere, el flanco más cercano toma el rol (0,8 s de pausa legible).
  Máx. 2 atacando simultáneo; los demás circulan (regla de cortesía tipo
  Arkham/Mordhau: presión SIN puré ilegible — coherente con D18 «los golpes
  pesan»).
- **Huida:** zorro al 30 % de vida · ciervo al detectarte · los Susurros NUNCA
  huyen (no entienden de miedo — detalle deliberado).
- **Territorio:** oso y Fanal no persiguen fuera del suyo (20 m / su ruta). Élites
  de la Senda persiguen el leash completo.
- **Sin fricción con el agua en v1**: los mobs no nadan; el agua corta persecución
  (pero D46: nadar drena estamina — escapar por agua es caro también para ti).

## 8. Spawning (D64 — determinista en lugar, dinámico en ritmo)

- **Los PUNTOS de spawn son deterministas** (semilla B10 + Capa 2): cada camada
  tiene su lugar fijo — el mundo es aprendible («los jabalíes de la colina del
  molino»), coherente con B10.
- **El TIMING es dinámico por presión:** respawn base **normal 75 s · élite 4 min ·
  Susurros 90 s (solo de noche)**; con presión de jugadores en la celda (500×500 m)
  el timer se acelera hasta **÷3** y la camada crece hasta **×1,5 del tamaño base**
  — nunca más (el anillo A1 en lanzamiento se sostiene sin volverse un enjambre).
  Sin jugadores cerca, nadie gasta CPU: celdas dormidas (→ TDD doc 22).
- **Sin escalado de stats por jugadores presentes (decisión de Carlos):** 5
  jugadores funden un lobo en 2 s y está bien — el mob no es el desafío de un
  grupo grande; los élites, la Loba y el jefe sí.
- Cofres custodiados de la Senda: el cofre reaparece a los **15 min 🟡**; su pack
  guardián SIEMPRE reaparece completo antes que el cofre (nunca cofre gratis).

## 9. Distribución por zona (mapa × bestiario)

| Zona (layout ✅) | Día | Noche añade |
|---|---|---|
| A1 (nv 1–3) | zorro, jabato, avispón | Briznas tímidas (bordes, nunca caminos) |
| A2 (nv 4–6) | lobo del claro, jabalí pardo, avispón, ciervo, oso (río) | Briznas, Fanales |
| A3 (nv 7–10) | lobo del claro, ciervo, oso | Velos, Fanales |
| Espesura de los Susurros | lobos + jabalíes pardos densos | **Velos** (su casa) |
| Cañada Hueca (+cueva) | jabalíes, avispones | cueva = SIEMPRE noche: Velos y Fanales permanentes |
| La Fronda | **pantera**, avispones | Briznas gigantes 🟡 (¿variante nv 8?) |
| Senda de la Manada | lobos de la Senda + coronas de hierro + **la Loba Blanca** | élites ×1,25 + Velos |

## 10. XP y loot (enlaces)

- **XP de maestría**: columna de §3, canon D60 (kill ponderado por daño de arma).
- **XP de nivel**: presupuesto relativo — normal 1× · élite 5× · mini-jefe 15× ·
  nocturno ×1,5 · grises pagan miseria; números absolutos con la curva P-P2 🟡.
- **Loot**: cuero/carne/astas (fauna) · madera noble y hongos (Espesura) ·
  minerales (Cañada) · plantas/tintes (Fronda) — ya canon del layout/F12; los
  materiales NOCTURNOS únicos (gota de luz fría, hebra de niebla, cáscara viva 🟡)
  son de los Susurros. Tablas exactas → doc 17 (P-P4).

## 11. Riesgos honestos

1. **13 especies para 20 km² sigue siendo justo**: A2 carga 5 especies pero A3 solo
   3 diurnas — si en playtest A3 se siente vacío, la palanca es subir la banda del
   jabalí pardo a 4–9, no añadir especies.
2. **La pantera con visibilidad corta puede sentirse injusta** aunque avise por
   audio: validar el gruñido direccional con auriculares Y altavoces; palanca:
   +silueta al 35 %.
3. **El Fanal neutral será atacado «por si acaso»** por jugadores de MMO — su
   descarga castiga la curiosidad violenta y eso es DELIBERADO; pero si genera más
   rabia que respeto, palanca: bajar descarga a 100.
4. **Respawn por presión ÷3 puede sentirse «granja»** en horas pico: el tope ×1,5
   de camada es el fusible — jamás subirlo por quejas de escasez sin playtest.
5. **La Loba global sin escalado** puede morir en segundos con 8 jugadores encima
   en horas pico: asumido (es fauna del mundo, no un raid boss) — su valor es el
   respawn largo y el ENCUENTRO, no el desafío garantizado. Si duele, la palanca es
   +vida por jugadores PRESENTES AL SPAWN (excepción única, decisión futura).
6. **Los Susurros son la primera promesa de misterio jugable**: si su arte no
   logra «inquietud sin horror» (doc 25 §4), mejor recortarlos a UNO (el Velo) que
   entregarlos genéricos.
