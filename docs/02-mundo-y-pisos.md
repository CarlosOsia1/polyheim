# 02 — Mundo y Pisos

> Estado: ✍ **consolidado S3** — estructura macro decidida (D44–D51) + **los 5
> reinos de v1.0 tematizados (D90)** + **10 niveles por piso, cap v1 = 50 (D91)**
> + **nunca clima perpetuo (D92)** + sin eventos v1 (D93). Layout completo del
> P1 ✅ (D52) con asentamientos y POIs ✅ (D67–D69).

## Propósito
Definir la estructura macro del mundo: los pisos, sus zonas, los portales, el ritmo de
desbloqueo y el mapa conceptual de cada piso (P1–P20).

## Decidido (registro)

### Estructura de todo piso
- Visión 100 pisos; diseño inicial **20** (B3); lanzamiento v1.0 con **5** (A14).
  Todos empiezan en el piso 1.
- Piso = mundo **circular finito ~20–50 km²** (B7); **P1 = ~20 km², el más pequeño**
  (D44) — los pisos crecen con la torre.
- **4 escalones de peligro** (D50, decisión de Carlos; refina B4): mundo abierto →
  zonas peligrosas → **zonas ÉLITE** (solo élites + mini-jefe global + cofres
  custodiados; el mejor farmeo) → jefe instanciado. Condición: el escalón élite debe
  tener reglas/recompensas PROPIAS, no solo números más altos.
- **Anillos de nivel SUAVES** (D45, cierra P-M7): el nivel de zona crece con la
  distancia a la ciudad, deformado por el terreno; «el bioma define niveles» [F] =
  nivel de zona/mobs (B9 intacta: mismas reglas en todos los pisos).
- Identidad climática por piso con biomas múltiples (B8): P1 Reino Verde, P2 Reino
  Helado, P3 Reino Árido.
- **Agua: nado superficial, sin buceo en v1** (D46, cierra P-M4): lento, sin atacar,
  drena estamina como sprint — no es refugio. Contenido subacuático post-v1.
- **Terreno una-altura en v1 + cuevas falsas por stamps** (D47, cierra P-M5 para v1):
  el mundo es 3D visualmente pero el DATO de terreno es una altura por (x,z) — sin
  túneles reales. **El subsuelo real se investiga EN SERIO para el Piso 2 en
  adelante** (meses asumidos — decisión de Carlos).
- **Borde del mundo: anillo de niebla luminosa + siluetas** (D49) — empuje suave,
  nunca se cruza, nunca se explica (A15).
- **Viaje entre pisos desbloqueados: GRATIS** (D51, precisa B6/B15): el portal real +
  su «eco» en la ciudad principal sin costo; el oro se gasta en waypoints INTRA-piso
  (B15). Desbloqueo por jugador/party (B13); jefe farmeable (B17).
- Dos capas: procedural + Capa 2 a mano (B11); determinismo total (B10).

### Asentamientos y portales (patrón fijado por el P1)
- **1 ciudad principal + 2 aldeas** en P1 (D48); **Albor** (canónico ✅) es el
  spawn de TODOS los jugadores del juego; su interior, NPCs y parcelas: ✅
  [`mundo/piso-01-asentamientos-y-pois.md`](mundo/piso-01-asentamientos-y-pois.md)
  (D67–D69). Pisos futuros deciden su propio conteo.
- **El portal vive tras la zona del jefe** (D51): geografía = narrativa (el jefe
  custodiaba el paso); apagado hasta tu primer kill; ceremonia de cruce sin pantalla
  de carga percibida (fundido a blanco-niebla ~2 s que cubre el streaming).

### Niveles y clima (decisiones S3)

- **10 NIVELES POR PISO (D91, reemplaza D55 y el supuesto 2,6/piso de 05 §1):**
  P1 = 1–10 · P2 = 11–20 · P3 = 21–30 · P4 = 31–40 · P5 = 41–50 (**cap v1 = 50**).
  La torre suma +10 niveles por piso al crecer. **La curva de PODER no cambia**:
  el P1 conserva su pendiente escuela; de nv 11 en adelante cada nivel sube ~¼ de
  lo anterior — N50 nuevo = N20 viejo en poder (más dings, mismo balance;
  E7/D57/anti-inflación intactas). Recalibración fina de fórmulas P2+ 🟡 en 05.
- **NUNCA clima perpetuo (D92, regla de Carlos; refina B8/C4):** todo piso tiene
  SIEMPRE estaciones y climas vivos — la identidad climática de un reino es su
  RANGO, no una foto fija (el Helado tiene deshielo y ventisca; el Cenizo, lluvia
  de ceniza y claros de brasa). Precisión: la penumbra de interiores/cuevas no es
  clima (los Susurros de la Cañada siguen legales).
- **Sin eventos de mundo en v1 (D93, cierra P-M8):** el ritmo vivo ya existe
  (día/noche B16, clima C4, la Loba, la Senda); los eventos programados son
  contenido-servicio post-lanzamiento.

## Los 5 reinos de v1.0 (D90 — arco temático COMPLETO)

| Piso | Reino | Niveles | Identidad | Estado |
|---|---|---|---|---|
| 1 | **Verde** | 1–10 | el reino amable que enseña | ✅ layout + asentamientos + bestiario |
| 2 | **Helado** | 11–20 | duro, cuevas de hielo [F] — estrena el subsuelo real (D47) | pendiente |
| 3 | **Árido** | 21–30 | el gran cañón [F], ocres y mesetas | pendiente |
| 4 | **de las Cumbres** | 31–40 | alta montaña: picos, cornisas, viento como personaje; estaciones alpinas (D92) lo separan del Helado. ⚠ caveats anotados: acantilados sobre terreno una-altura cuestan (D47 — para entonces el subsuelo/vertical habrá madurado); vigilar solape climático con P2 | **tema ✅ (D90)** |
| 5 | **Cenizo** | 41–50 | volcánico: roca negra, ríos de lava, ceniza que cae — el volcán principal [F] encuentra casa; el clímax legible de v1 y el guardián del cap | **tema ✅ (D90)** |

- Los NOMBRES públicos de los reinos 2–5 son descriptores de trabajo (el folk los
  nombrará como al P1: Albor, Brezal… — con cada layout).
- Pisos 6–20 (alcance de diseño B3): se tematizan al crecer la torre, +10 niveles
  cada uno.

## Por diseñar
- [x] ~~Ratificar el layout del P1 y sus nombres~~ **HECHO (D52 ✅)**
- [x] ~~Temáticas de los pisos 4–5~~ **HECHO (D90 ✅): Cumbres + Cenizo**
- [x] ~~NPCs de pueblo~~ **HECHO (D67/D69 ✅): roster canónico en
      `mundo/piso-01-asentamientos-y-pois.md`**
- [x] ~~Reglas finas de la zona élite~~ **HECHO (S3): mini-jefe y respawns en
      doc 08 §5/§8; cofres y tiradas en docs 12/17**
- [x] ~~¿Eventos de mundo?~~ **HECHO (D93 ✅): no en v1, post-lanzamiento**
- [ ] Layouts de P2–P5 (en orden, cada uno con su checklist de misterio doc 25 §5)
