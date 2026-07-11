# 20 — Sonido y Música

> Estado: ✍ **base aprobada S3** (D102: música escasa y ceremonial + audio como
> INFORMACIÓN). El paisaje sonoro por bioma/clima/hora está VALIDADO en el
> prototipo (AmbientEngine). Lista de assets y composición 🟡 (producción).

## Propósito

El paisaje sonoro, el audio de combate como información y la música como
ceremonia. Regla madre: **en este juego el sonido INFORMA primero y decora
después** — el clima D100 (la lluvia tapa pasos) solo funciona si los pasos
significaban algo.

## 1. El paisaje sonoro (herencia canon)

- **AmbientEngine heredado**: loops por bioma/clima/hora + fauna por bioma/hora,
  sonido procedural sin assets pesados. El mundo abierto SUENA — ese es su tema
  musical.
- Cada bioma del catálogo (doc 04 §4) define su capa sonora como DATOS (el
  patrón de siempre).
- La noche cambia el paisaje (B16 audible): menos pájaros, más susurros — el
  peligro se OYE venir antes de verse.

## 2. Audio como información (D102 — el contrato con el diseño)

| Sonido | Información que DEBE dar |
|---|---|
| **El «clink» del parry** | feedback CRÍTICO: acierto inconfundible, distinto del block/whiff — se calibra ANTES que su belleza |
| Pasos/movimiento de mobs | dirección y distancia reales (audio 3D posicional) — el aviso de peligro nº 1 |
| Gruñido de la pantera | el opener del emboscador SIEMPRE avisa por audio ≥0,8 s, direccional (contrato doc 08) |
| Aullidos (lobos, la Loba, el jefe) | eventos de manada; el aullido nocturno del Cubil se oye a ~500 m 🟡 (D42) |
| Telegraphs | cada aviso visual (D101) lleva su firma sonora — accesibilidad D98: nunca solo color, nunca solo imagen |
| Susurros 🌙 | el Velo se OYE a 20 m (doc 08): el misterio entra por el oído |
| Clima | la lluvia ENMASCARA de verdad (mezcla real, no solo estética — D100) |

- **Ducking**: la voz de jugadores cercanos baja el ambiente (heredado del
  patrón de voz); los telegraphs de combate NUNCA se duckean (la información
  gana siempre).

## 3. Música: escasa y ceremonial (D102 — decisión de Carlos)

- **El mundo abierto NO tiene música**: tiene paisaje. La música compuesta
  aparece solo en MOMENTOS — como el clima: cuando suena, ES un momento.

| Momento | Música |
|---|---|
| Pueblos | tema suave por asentamiento (Albor/Brezal/Remanso con identidad; volumen discreto, deja hablar a la voz) |
| **Jefe** | por FASES (la plantilla D42 ya lo pide): capas que crecen con F1→F2→F3; el silencio previo al umbral es parte del tema |
| Primer descubrimiento | sting breve (junto al nombre en pantalla, D98) |
| Cruce de portal | firma musical del rito (D51) |
| Graduación M10 / pruebas superadas | fanfarria contenida (doc 07) |
| La noche cae | transición ambiental, no tema (B16 se anuncia sola) |

- Los temas por reino se componen con cada piso (F6); v1 de la slice: Albor +
  jefe, nada más 🟡.
- Origen de assets: composición propia/encargada 🟡 (decisión de producción,
  F4); SFX: síntesis procedural donde aporte (patrón OSIA) + librerías
  editadas con firma propia.

## 4. Sonido de sistemas

- **Construcción**: sonidos táctiles por material del set (colocar madera ≠
  piedra); el «clac» del socket al encajar es el feedback del editor (D83).
- **UI**: mínima y física (papel/madera/piedra — nada de bips digitales); el
  mercado, el mapa que se dibuja y el tablón tienen su textura sonora.
- **Emotes** (D95): los 12 con su sonido diegético (el aplauso se oye en
  proximidad — es social, no UI).

## 5. Riesgos honestos

1. **El «clink» del parry es el sonido más importante del juego** (150 ms de
   ventana viven de su claridad): prototiparlo en F2 con el combate, no en la
   pasada de audio de F5.
2. **Música escasa = cada tema pesa muchísimo** (el del jefe del P1 define la
   épica del juego entero): presupuestar composición de calidad para POCOS
   temas es mejor trato que muchos temas medianos — pero no hay margen de
   mediocridad.
3. **Audio 3D posicional con 250 jugadores + mobs** tiene presupuesto de voces
   simultáneas real (doc 22 §10 hereda): prioridad por peligro/cercanía 🟡 —
   el aullido del élite gana al pájaro, siempre.
