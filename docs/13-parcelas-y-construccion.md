# 13 — Parcelas y Construcción

> Estado: 🟡 esqueleto. Sistema diferenciador clave del juego.

## Propósito
El sistema de vivienda: parcelas en zonas seguras y el **editor de construcción
paramétrico** de libertad total (no cubos en grilla).

## Decidido hasta ahora
- Parcelas comprables en zonas seguras con dinero del juego (F7).
- **Construcción paramétrica libre** (F8): piezas geométricas (esferas, cubos, prismas,
  cilindros, conos, pirámides, rombos, arcos, escaleras, rampas, columnas, vigas,
  tejados, muros…) con posición LIBRE (no casillas), rotación en cualquier ángulo,
  escala, color, material y textura.
- Objetivo explícito: fortalecer la creatividad, superar la limitación de Minecraft.
- Límite anti-lag por **presupuesto de construcción** (F9 🟡): cada pieza consume puntos
  de «Build Cost» (ej. conceptual: pared 2, columna 5, escalera 8, ventana 3, esfera
  gigante 40) con tope por parcela (ej. conceptual 10 000) — en vez de «máximo N piezas».
- Debe existir un límite claro de qué se puede y qué no (anti-bugs, anti-lag) [F].

## Por diseñar
- [ ] Catálogo v1 de piezas con su Build Cost real
- [ ] UX del editor (modo construcción, snapping OPCIONAL, alineación, copiar/pegar,
      deshacer, blueprints)
- [ ] Físicas/colisión de lo construido (¿se camina por dentro? ¿estructuras imposibles?)
- [ ] Materiales/texturas low-poly coherentes con la estética OSIA (Art Bible)
- [ ] Rendimiento: instancing/merge de piezas, LOD de parcelas lejanas, streaming
- [ ] Permisos: ¿quién construye/entra? invitados, gremio, público
- [ ] Moderación de construcciones (contenido ofensivo)
- [ ] ¿Funcionalidad además de estética? (cofres, crafting stations, tienda, spawn point)
- [ ] Tamaños de parcela y ¿parcelas de gremio más grandes?
