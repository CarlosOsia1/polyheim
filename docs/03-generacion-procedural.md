# 03 — Generación Procedural

> Estado: 🟡 esqueleto — pendiente de diseño profundo. Gran parte está VALIDADA en el
> prototipo (`d:\Workspace\OSIA\packages\terrain`).

## Propósito
Especificar cómo se genera cada piso: semillas, ruidos, relieve, la máscara circular,
ríos/lagos/cuevas, y cómo conviven la capa procedural con el contenido diseñado a mano.

## Decidido hasta ahora
- **Determinismo total**: semilla fija por piso, nunca cambia, mismo mundo para todos,
  regeneración idéntica tras reinicio (B10).
- Dos capas: procedural (relieve, agua, biomas, vegetación) + diseñada (ciudades,
  mazmorras, jefe, portales, eventos) (B11).
- Chunks + streaming a lo Minecraft (C1); LOD estilo Distant Horizons (C2).
- Biomas por ruido Voronoi/Perlin que definen relieve, clima y vegetación (C3).

## Herencia del prototipo (validado, candidato a reuso)
- Campo global continuo (sin costuras), simplex hasheado + fBm + domain warping + ridged.
- Biomas por celdas Voronoi jittereadas + clima Whittaker del centro de celda + mezcla
  por pesos con kernel bit-exacto.
- Determinismo bit a bit cliente=servidor (enteros u32, sin `Math.random`, tests dorados
  con fingerprint de malla).
- Clipmap LOD 7 niveles (~4 km de visión) + faldas anti-costura + scatter instanciado.

## Por diseñar
- [ ] Máscara circular del piso (falloff radial hacia el borde — el prototipo ya tiene
      el patrón inverso en el «claro origen»)
- [ ] Hidrología: ríos, lagos, cascadas (el plan S4.3 de OSIA es el punto de partida)
- [x] ~~¿Cuevas/subsuelo real o mundo una-altura?~~ **RESUELTO para v1 (D47):**
      terreno una-altura (el prototipo se reusa tal cual) + cuevas falsas por stamps
      de Capa 2. **Subsuelo REAL = línea de investigación seria para P2+** (meses
      asumidos — Carlos): evaluar vóxeles locales / mallas cavadas / capas de
      heightmap → detalle técnico al doc 22
- [ ] Pipeline de la Capa 2: formato de «stamps» diseñados a mano sobre el procedural
      (aplanar terreno bajo ciudades, conectar caminos, reservar zonas)
- [ ] Semillas: ¿una global + derivadas por piso, o una por piso?
- [ ] Parámetros por reino (P1 suave y verde vs P3 cañones — rangos de relieve)
