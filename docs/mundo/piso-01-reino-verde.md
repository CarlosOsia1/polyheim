# PISO 1 — «REINO VERDE» (layout conceptual)

> **Estado: ✅ v1.0 — APROBADO POR CARLOS** (revisión guiada, S2; D52 ✅): geografía,
> reglas de la zona élite y **todos los nombres CANÓNICOS** (Albor, Brezal, Remanso,
> el Manso, Lago Espejo, el Gran Verde, la Vigía Rota, el Puente Viejo, la Loba
> Blanca). Implementa: **~20 km² (radio 2,5 km)** · **anillos de nivel suaves**
> (P-M7 ✅) · **nado superficial sin buceo** (P-M4 ✅) · **terreno una-altura con
> cuevas falsas** (P-M5 ✅ para v1) · **1 ciudad + 2 aldeas** · **borde de niebla
> con siluetas** · **4 escalones de peligro** · **portal tras el Cubil + eco gratis
> en ciudad**. El lore/imaginería de ruinas espera la guía de misterio (A15); los
> 🟡 restantes son valores numéricos de trabajo (respawns, velocidades).

## 1. El piso de un vistazo

- **Geometría:** círculo de **radio ~2,5 km (~19,6 km²)** — el piso MÁS PEQUEÑO de la
  torre; los siguientes crecen hacia los 50 km² de B7. Cruzarlo a pie: ~17 min.
  Con la visión de ~4 km del prototipo, desde las colinas centrales se ve casi el
  reino entero.
- **Niveles:** 1–10 (mapa nivel↔piso de 05 §1). Jefe nv 12: Colmillo Viejo.
- **Identidad:** el reino amable — praderas, bosques, ríos, un lago espejo. El piso
  que ENSEÑA el juego sin parecer un tutorial. Clima templado; lluvia ocasional
  ceremoniosa (04); la noche muerde (B16) también aquí.
- **Borde del mundo:** el terreno continúa ~150 m más allá de lo caminable y se hunde
  en un **anillo de niebla luminosa**; dentro de ella, siluetas — ¿montañas? ¿…
  estructuras? Un empuje suave impide avanzar; la niebla come la visibilidad. Nunca
  se explica (A15).

## 2. Los 4 escalones de peligro (decisión de Carlos S2 — refina B4)

| # | Escalón | Nivel | Composición | Recompensa | Regla propia |
|---|---|---|---|---|---|
| 1 | **Mundo abierto** | por anillo (1–10) | mobs normales, algún élite suelto | XP/loot estándar | seguro-ish: los packs son pequeños |
| 2 | **Zonas peligrosas** | +1–2 sobre su anillo | normales duros + élites, packs grandes | mejor botín, materiales de bioma raros (F12) | te pueden matar; de noche rinden más (B16) |
| 3 | **Zonas ÉLITE** | tope del piso (9–10) | **SOLO élites** + un **mini-jefe global con nombre** | **el mejor farmeo del piso**: materiales únicos + cofres custodiados | pensadas para party o solo experto con equipo del piso; sin waypoint cerca |
| 4 | **Jefe de piso** | 12, instanciado | Colmillo Viejo (ficha ✅) | rito de paso + botín premium 1.ª vez (B17) | umbral D38, wipe D39, Reanimación D40 |

**Condición de diseño del escalón 3 (honestidad):** la zona élite NO es «zona
peligrosa con números más altos». Sus tres diferencias duras: (a) composición 100 %
élite — cada pull es un combate de 30–60 s, no hay relleno; (b) **cofres custodiados**
(botín fijo bueno vigilado por un pack élite: objetivo de incursión, no solo grinding);
(c) un **mini-jefe global con nombre y respawn largo** (~30 min 🟡) que es el techo
del farmeo del piso. Si esto no se puede sostener en pisos futuros, el escalón se
replantea (E6 vigila).

## 3. Anillos de nivel (P-M7 ✅ — «suaves»)

El nivel de zona crece con la distancia a la ciudad, DEFORMADO por el terreno
(un valle amable penetra lejos, una espesura dura acerca el peligro):

| Anillo | Radio aprox. | Nivel | Carácter |
|---|---|---|---|
| A1 | 0–800 m | 1–3 | praderas abiertas, granjas, caminos seguros |
| A2 | 800–1 600 m | 4–6 | bosques, colinas, el río y el lago |
| A3 | 1 600–2 350 m | 7–10 | bosque denso, jungla, la Senda — el reino salvaje |
| — | 2 350–2 500 m | — | anillo de niebla (borde) |

- La transición se LEE en el mundo, no en un letrero: la vegetación se cierra, la luz
  baja, la fauna cambia (C3/C4). Los mobs muestran su nivel al fijarlos.
- Cierra P-M7: «el bioma define los niveles» del [F] = **nivel de ZONA/mobs**, nunca
  reglas distintas por bioma (B9 intacta).

## 4. El mapa (norte arriba; nombres canónicos ✅)

```
                        ~ ~ ~ niebla y siluetas ~ ~ ~
                        ⛩ PORTAL AL PISO 2 (arco de piedras A15)
                        🐺 EL CUBIL (umbral instanciado — ficha ✅)
                   ╔════ SENDA DE LA MANADA (ÉLITE 9–10) ════╗
                   ║  mini-jefe global: «la Loba Blanca» 🟡  ║
        CAÑADA HUECA (peligrosa 6–8)      ESPESURA DE LOS SUSURROS
        cañón encajonado + cueva falsa       (peligrosa 6–8, bosque denso)
                        🌳 EL GRAN VERDE (hito: árbol sagrado)
             colinas nv 4–6                praderas florales nv 4–6
     LAGO ESPEJO ←── río el Manso ──┐         🏘 BREZAL (aldea E)
     🏘 REMANSO (aldea SO,          │
        pescadores)            ┌────┴────┐
                               │ 🏙 ALBOR │  ← ciudad principal, spawn
                               │ (nv 1–3)│     de TODOS los jugadores
                               └─────────┘
                  LA FRONDA (jungla peligrosa 7–9, sur profundo)
                        ~ ~ ~ niebla y siluetas ~ ~ ~
```

## 5. Asentamientos (1 ciudad + 2 aldeas — decisión de Carlos)

| | **ALBOR** (ciudad, centro) | **BREZAL** (aldea E, A2) | **REMANSO** (aldea SO, A2) |
|---|---|---|---|
| Rol | spawn del JUEGO entero; corazón social del P1 | puerta a la mitad este; granjas y flores | puerto del lago; pesca, calma |
| Servicios | todos: tablón E9, maestros de arma (E4), mercado F4, banco 🟡, **eco del portal** | tablón + vendedor + waypoint | tablón + vendedor + waypoint |
| Parcelas (F15/D68) | **160** en las Terrazas — los lotes premium del juego | **80** baratos con vista al campo | **90** junto al agua (los bonitos) |
| Waypoint (B15) | ✓ | ✓ | ✓ |

- 3 waypoints: primera llegada SIEMPRE a pie; después teleport pagando oro (B15).
- **NPCs y detalle interno: RESUELTOS en S3 (D67–D69)** → distritos de Albor, los
  6 maestros de arma, el roster de 17 NPCs con nombre y las parcelas exactas viven
  en `piso-01-asentamientos-y-pois.md` ✅.

## 6. Zonas peligrosas y élite (escalones 2–3)

| Zona | Escalón | Nivel | Identidad | Botín característico |
|---|---|---|---|---|
| **Espesura de los Susurros** (NE) | peligrosa | 6–8 | bosque denso, luz verde filtrada, packs de lobos + jabalíes | madera noble, hongos raros (F12) |
| **Cañada Hueca** (NO) | peligrosa | 6–8 | cañón encajonado con **cueva falsa** (stamp Capa 2, techo de malla manual — P-M5) | minerales, la penumbra la vuelve «nocturna» siempre (B16 parcial 🟡) |
| **La Fronda** (S) | peligrosa | 7–9 | jungla [F]: vertical, húmeda, visibilidad corta | plantas exóticas, tintes (F13) |
| **Senda de la Manada** (N) | **ÉLITE** | 9–10 | el territorio del Alfa: SOLO élites lobo/jabalí, huellas gigantes, árboles marcados (ficha §8) | materiales únicos del piso + 2 cofres custodiados + **la Loba Blanca** 🟡 (mini-jefe global, respawn ~30 min) |

- La Senda desemboca en **el Cubil** (umbral D38 → instancia de Colmillo Viejo).
  Geografía = narrativa: para llegar al jefe cruzas el contenido más duro del piso.
- De noche todo sube un punto (B16): la Senda de noche es el farmeo techo del P1.

## 7. Hitos de la Capa 2 (memorables, B11 — lore espera la guía A15)

1. **El Gran Verde** 🟡 — el árbol sagrado [F]: colosal, visible desde media torre…
   digo, medio piso. Punto de referencia de navegación natural. ¿Santuario? ¿tumba?
   (A15: nunca se dice).
2. **El anillo de piedras del Cubil** — ya canon (ficha §7).
3. **La Vigía Rota** 🟡 — torre en ruinas en las colinas NO (A2): mirador con vista
   al reino entero; pista ambiental de «alguien vigilaba… ¿qué?».
4. **El Puente Viejo** 🟡 — cruce del Manso camino a Brezal, demasiado grande para
   el río que cruza (A15: ¿el río fue otra cosa?).
5. **El arco del Portal** — piedras A15 idénticas a las del Cubil, apagado hasta tu
   primer kill; encendido para siempre después.

## 8. Agua (P-M4 ✅) y movimiento

- **Nado superficial:** cruzar el Manso o el Lago Espejo nadando es posible — lento
  (~2,5 m/s 🟡), sin atacar/parry, la estamina drena como el sprint (10/s) — el agua
  NO es refugio: a 0 de estamina flotas a 1 m/s y eres blanco fácil. Sin buceo ni
  contenido subacuático en v1.
- Vadeos y puentes marcan los cruces «oficiales»; nadar es el atajo del valiente.
- Sin monturas en v1 (B15); sprint + waypoints es la movilidad del piso.

## 9. El portal al Piso 2 (decisión de Carlos S2)

- **El portal REAL vive tras el Cubil**, en el mundo GLOBAL (no en la instancia),
  pegado al borde de niebla. Apagado (piedras muertas) hasta TU primer kill de
  Colmillo Viejo; para ti se enciende para siempre (B13).
- **Eco del portal en Albor:** una vez cruzado el portal real al menos una vez, se
  habilita viajar al P2 desde la ciudad **SIN NINGÚN COSTO** (palabras de Carlos).
  El rito épico la primera vez; la comodidad después.
- **Regla general que esto fija: viajar ENTRE pisos desbloqueados es GRATIS**
  (coherente con B6 «viaje libre»); lo que cuesta oro son los waypoints DENTRO de
  cada piso (B15 intacta). El sumidero de oro vive en lo intra-piso.
- Ceremonia de cruce: sin pantalla de carga percibida — entras a la luz del arco,
  el mundo funde a blanco-niebla ~2 s (cubre el streaming del P2), sales al frío
  del Reino Helado. La torre nunca se ve «desde afuera» (A15).

## 10. Densidad y presupuesto de contenido (responde al «Por diseñar» de 02)

| Contenido | Cantidad P1 | Nota |
|---|---|---|
| Asentamientos | 3 | ciudad + 2 aldeas |
| Zonas peligrosas | 3 | Espesura, Cañada, Fronda |
| Zonas élite | 1 | la Senda |
| Jefe instanciado | 1 | el Cubil |
| Hitos mayores Capa 2 | 5 | §7 |
| POIs menores ✅ | **9** (D69) | 3 de misterio (Piedras Contadas V1 · Escalera a Nada V2 · Claro Redondo V3) + 6 neutrales — lista en `piso-01-asentamientos-y-pois.md` §6 |
| **Densidad** | **~1,1 POI/km²** | referencia para presupuestar pisos futuros |

## 11. Riesgos honestos

1. **La zona élite única concentra el endgame del piso** en un solo lugar: puede
   congestionarse (todos farmeando la Senda). Palanca: rotar cofres custodiados por
   las 3 zonas peligrosas, o segunda zona élite en pisos siguientes.
2. **4 escalones en 20 km²** es mucha taxonomía para un piso chico — si en playtest
   la diferencia peligrosa↔élite no se SIENTE, fusionarlas en P1 y estrenar el
   escalón élite en pisos grandes (la decisión de Carlos se respeta; esta es la
   palanca de emergencia).
3. **El anillo A1 (nv 1–3) es pequeño** (0,8 km de radio): con muchos jugadores
   nuevos simultáneos (lanzamiento) puede saturarse de farmeo — mitigación estándar:
   respawn dinámico por presión de jugadores (→ doc 08).
4. **La cueva falsa de la Cañada** es el primer techo manual sobre terreno
   una-altura: validar el truco visual/técnico ANTES de prometer cuevas falsas en
   más pisos (P-M5: el subsuelo real se investiga en serio para P2+, meses asumidos
   — decisión de Carlos).
