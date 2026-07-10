# 21 — Arte y Atmósfera Visual (Art Bible)

> Estado: 🟡 esqueleto. LA REFERENCIA ES EL PROTOTIPO: este documento existe para
> proteger y extender el look de El Mundo, no para inventar uno nuevo.

## Propósito
Definir el estilo visual completo: paleta, formas, materiales, atmósfera, personajes,
criaturas, arquitectura, VFX — todo coherente con El Mundo de OSIA.

## Decidido hasta ahora
- **Low poly, colorido, hermoso** (C5). Nada de ultrarrealismo.
- **Replicar el feeling/atmósfera/visuales/colores/estilo/gráficos de El Mundo** (A7):
  color en OKLCH, cielos por bioma con mezcla continua, estaciones que tiñen el mundo,
  viento en la vegetación, niebla y LOD elegantes, suelo por bioma con variación OKLCH.
- Cámara tercera persona moderna (D2).

## Herencia técnica del look (del prototipo)
- Materiales TSL/node (viento, oclusión con dither, fade estilo Distant Horizons).
- 3 bases de color de suelo + variación OKLCH; paletas como DATOS.
- Cielos como datos con linter de gamut; HUD que respira el cielo.
- Scatter instanciado (árboles/rocas/pasto) por bioma con tinte de estación.

## Por diseñar
- [x] Marca: RESUELTO — marca propia del juego; se hereda el lenguaje visual del mundo
      3D (atmósfera/color/low-poly), no el branding OSIA (A12 ✅). Falta: tipografías y
      wordmark propios cuando exista el nombre (P-I1)
- [ ] Avatares/personajes: estilo, proporciones, personalización (el prototipo tiene un
      avatar procedural simple — el juego necesita identidad de personaje)
- [ ] Criaturas low-poly: lenguaje de formas por familia/bioma; legibilidad de telegrafía
      (el parry exige animaciones de ataque LEÍBLES)
- [ ] Arquitectura por reino (P1 verde vs P2 helado vs P3 árido: pueblos, ruinas,
      mazmorras — la Capa 2 diseñada a mano)
- [ ] VFX de habilidades por arma (¿cómo se ve una ultimate low-poly sin romper la
      sobriedad atmosférica?) — tensión estética CLAVE a resolver temprano
- [ ] Paletas por reino/piso (¿el gamut celeste de OSIA se extiende por reino?)
- [ ] Pipeline de assets (¿modelado propio, generado, packs editados? — decidir con la
      plataforma)
