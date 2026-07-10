# 02 — Mundo y Pisos

> Estado: ✍ estructura macro decidida (D44–D51) — **primer layout completo y
> APROBADO: [Piso 1 «Reino Verde»](mundo/piso-01-reino-verde.md) (D52 ✅)**.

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
- **1 ciudad principal + 2 aldeas** en P1 (D48); la ciudad del P1 (Albor 🟡) es el
  spawn de TODOS los jugadores del juego. Pisos futuros deciden su propio conteo.
- **El portal vive tras la zona del jefe** (D51): geografía = narrativa (el jefe
  custodiaba el paso); apagado hasta tu primer kill; ceremonia de cruce sin pantalla
  de carga percibida (fundido a blanco-niebla ~2 s que cubre el streaming).

## Layouts por piso

| Piso | Reino | Doc | Estado |
|---|---|---|---|
| 1 | Verde | [piso-01-reino-verde.md](mundo/piso-01-reino-verde.md) | ✅ v1.0 APROBADO (D52) |
| 2 | Helado | — | pendiente (candidato a estrenar subsuelo real, D47) |
| 3 | Árido (gran cañón [F]) | — | pendiente |
| 4–5 | por tematizar (A14) | — | pendiente |

## Por diseñar
- [x] ~~Ratificar el layout del P1 y sus nombres~~ **HECHO (D52 ✅): todos los
      nombres son canónicos** (Albor, Brezal, Remanso, el Manso, Lago Espejo, el
      Gran Verde, la Vigía Rota, el Puente Viejo, la Loba Blanca)
- [ ] Temáticas de los pisos 4–5 (y tabla completa piso → reino → nivel para los 20)
- [ ] NPCs de pueblo: puestos reservados en el layout; diseño en P-M9
- [ ] Reglas finas de la zona élite (respawn del mini-jefe, contenido de cofres
      custodiados) — con docs 08/12/17
- [ ] ¿Eventos de mundo? (P-M8)
