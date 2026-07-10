# 04 — Biomas, Clima y Atmósfera

> Estado: 🟡 esqueleto. La base tecnológica y estética está VALIDADA en el prototipo
> (`packages/atmosphere` + biomas de `packages/terrain` + cielos por bioma).

## Propósito
Catálogo de biomas por piso, su atmósfera (cielo, niebla, color), clima (qué eventos y
con qué frecuencia), estaciones y ciclo día/noche — replicando el feeling de El Mundo.

## Decidido hasta ahora
- Atmósfera por bioma: nieva en el nevado, llueve en la pradera (C4).
- Variaciones de clima + estaciones + día/noche (C4).
- Cada piso tiene identidad climática con varios biomas compatibles (B8).
- La estética atmosférica replica El Mundo de OSIA (A7): cielos por bioma mezclados por
  pesos sin costura, color OKLCH, estaciones que tiñen superficies, clima escaso y
  ceremonioso.

## Herencia del prototipo (candidato a reuso directo)
- Motor `@osia/atmosphere`: resolveAtmosphere puro, keyframes por hora, OKLab/OKLCH,
  cielos como DATOS (`SKIES`), linter de gamut, clima versionado, HUD que «respira» el cielo.
- 10 biomas de terreno con relieve/suelo/cielo/especies por bioma.
- Estaciones: año de juego, tintes por superficie, sesgo clima×estación×bioma
  (un desierto nunca nieva).
- Sonido ambiente por bioma/clima/hora (AmbientEngine).

## Por diseñar
- [ ] Catálogo de biomas POR PISO (P1: llanuras, bosques, bosque denso, colinas, lagos,
      ríos, praderas florales, **jungla** [Carlos, F] · P2: tundra, bosque nevado,
      montañas, glaciares, lagos congelados, cuevas de hielo · P3: dunas, oasis, cañones
      — incluido un **gran cañón** como hito—, mesetas, ruinas, acantilados) — con
      cielo, paleta, clima y fauna de cada uno
- [ ] Clima extremo temático (tormentas de arena en P3 [F], ventiscas en P2):
      ¿solo visual o afecta gameplay (visibilidad, movimiento)?
- [ ] Duración del día y calendario de estaciones para un MMO (¿30 min/día como OSIA?)
- [ ] ¿La noche cambia el peligro? (P-M6)
- [ ] ¿El gamut de color se hereda de OSIA o se define uno propio por reino? (P-I2)
