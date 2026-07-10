# 18 — Crafting y Recolección

> Estado: ✍ **base aprobada S3** (D89 recolección directa sin herramientas +
> estaciones + sin profesiones v1). Alcance fiel a F12: **v1 MÍNIMO** —
> recolección, consumibles y el flujo de materiales que la construcción (D85)
> acaba de volver central. Recetas exactas 🟡.

## Propósito

Cómo se recogen los materiales del mundo y qué se fabrica con ellos. El crafting
v1 no es un sistema de progresión (sin niveles de oficio, sin moneda propia —
regla D58): es el puente entre el MUNDO y tu casa/tu bolsillo.

## 1. Alcance v1 (F12 ✅, reafirmado)

- **SÍ en v1**: recolección de materiales por bioma · consumibles (pociones,
  comida) · tintes (para los sets D84).
- **La construcción consume materiales CRUDOS directamente** (D85): no se
  craftean «piezas» intermedias — colocas el muro y gasta madera+piedra. Menos
  pasos, misma economía.
- **NO en v1** (post-v1): crafteo de armas/equipo · profesiones/especialización ·
  pesca (Remanso ya está tematizado para estrenarla 🟡) · mejoras de objeto.

## 2. Recolección (D89 — el acto de salir a buscar)

- **Nodos visibles en el mundo**: árbol talable, veta de mineral, mata de
  hierbas. Puntos **deterministas** (B10 + Capa 2, aprendibles como los spawns
  de mobs) con **respawn por presión** (espejo exacto de D64: base 🟡 3–5 min,
  acelera con jugadores, tope de densidad).
- **Interacción directa, sin herramientas**: te acercas e interactúas ~2–3 s
  (canal interrumpible por daño) con cualquier arma equipada. Cero items-
  herramienta, cero tiers, cero gates — v1 mínimo de verdad.
- **Mapa de recolección del P1** (coherente con layout/D85):

| Zona | Nodos | Alimenta |
|---|---|---|
| A1–A2 (campo) | madera común, piedra común, hierbas | consumibles + construcción base |
| Espesura de los Susurros | **madera noble**, hongos raros | módulos finos, pociones |
| Cañada Hueca | **vetas minerales** | construcción (piedra), tintes minerales |
| La Fronda | **plantas exóticas, tintes** | tintes del set (D84), pociones |
| La Senda / noche | (no hay nodos: aquí se FARMEA) | materiales de mob + nocturnos (Susurros) |

- Regla de riesgo→recompensa intacta (B4): los nodos buenos viven en zonas
  peligrosas; recolectar allí con la noche encima es el oficio más tenso del
  juego.

## 3. Recetas v1 (🟡 lista inicial)

| Receta | Ingredientes 🟡 | Resultado |
|---|---|---|
| Poción de vida | 3 hierbas + 1 hongo | cura 30 %, CD 30 s (D19/D30) |
| Comida (guiso, pan…) | carnes/plantas comunes | buff suave FUERA de combate 🟡 (regen+ / estamina fuera de combate) — jamás poder en combate |
| Tinte (×12 del set) | plantas de la Fronda / minerales | tintes D84 (dentro del gamut) |

- La comida NUNCA da stats de combate (el oro/materiales no compran poder, A10).
- Materiales nocturnos (gota de luz fría, hebra de niebla, cáscara viva):
  ingredientes de recetas cosméticas/tintes especiales 🟡 — la razón económica
  de la noche (D65) sin tocar poder.

## 4. Estaciones (D89)

- **Banco de trabajo de parcela** (D81): todas las recetas v1, en casa.
- **Taller público en cada pueblo** (junto al mercado/fragua): las MISMAS
  recetas — quien no tiene casa craftea igual (equidad; la casa da comodidad,
  no acceso).
- Sin colas ni timers: craftear es instantáneo con los materiales en mano
  (v1 mínimo; timers de producción = fricción sin diversión aquí).

## 5. Sin profesiones en v1 (D89)

- Crafteo LIBRE: cualquiera hace cualquier receta. Un sistema de profesiones/
  especialización pagaría en una moneda nueva (identidad de oficio) — es
  candidato post-v1 SI el mercado demuestra querer especialistas, no antes
  (regla de la moneda única D58 vigila).

## 6. Riesgos honestos

1. **El crafting v1 es deliberadamente plano** (sin progresión propia): correcto
   por F12/D58, pero el jugador-artesano de MMO clásico lo notará — la respuesta
   es que su juego aquí es el MERCADO (D75) y la construcción, no la barra de
   oficio.
2. **Los nodos por presión compiten con los mobs por presupuesto de zona**: en
   horas pico, una zona puede quedar pelada de madera — el tope de densidad debe
   calibrarse junto al de mobs (doc 08 §8) para que «salir por madera» nunca sea
   volver con las manos vacías.
3. **La comida con buffs fuera de combate roza la línea del poder** (más regen =
   menos pociones): mantenerla estrictamente fuera de combate y revisarla si el
   speedrun de jefes la adopta como estándar.
