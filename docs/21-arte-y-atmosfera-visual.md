# 21 — Arte y Atmósfera Visual (Art Bible)

> Estado: ✍ **base aprobada S3** (D101: avatares estilizados con personalización
> ligera · VFX contenidos con legibilidad primero · lenguaje de telegrafía
> visual). LA REFERENCIA ES EL PROTOTIPO: este doc protege y extiende el look de
> El Mundo, no inventa uno nuevo (A7). Diseños concretos (glifos, siluetas) 🟡.

## Propósito

El estilo visual completo: reglas de color y forma, avatares, criaturas,
arquitectura, VFX — todo al servicio de la atmósfera-personaje.

## 1. Fundamento (canon, heredado y protegido)

- **Low-poly colorido y hermoso** (C5); nada de ultrarrealismo. Color en OKLCH;
  cielos como DATOS con linter de gamut; estaciones que tiñen; viento en la
  vegetación; niebla y LOD elegantes (todo validado en el prototipo).
- **El gamut base de OSIA se extiende POR REINO con un acento propio** 🟡:
  P1 verdes cálidos · P2 azules fríos · P3 ocres · P4 grises azulados y blancos
  de altura · P5 negros con brasa. El linter de gamut vale para TODO asset
  (suelo, casas D84, VFX, UI): si un color no pasa, no entra.
- Marca propia del juego (A12): tipografías y wordmark propios 🟡 (pendiente
  desde P-I1; no bloquea nada).

## 2. Avatares (D101 — estilizado + personalización ligera)

- **Un cuerpo low-poly estilizado único**, proporciones semi-heroicas, silueta
  legible a 50 m (la SILUETA es la unidad de información del juego: arma al
  cinto, postura, equipo).
- **Personalización de creación**: sets de rostro · peinados · tonos de piel y
  pelo · tinte base de ropa (gamut). Sin sliders de cuerpo.
- **Tu look real es lo que haces**: el equipo E8 visible (con su rareza por
  sobriedad de detalle, no por brillo), el ARMA a la espalda/cinto, los títulos
  de maestría (D54) — y post-v1, los cosméticos (D77).
- El avatar procedural del prototipo es el punto de partida técnico (rig
  compartido: 6 armas × movesets es el costo grande de animación — una sola
  familia de rigs, obligatorio).

## 3. Criaturas: el lenguaje de formas (D101)

- **Fauna** (doc 08): volúmenes redondeados y masas claras — cada especie se
  reconoce por silueta ANTES que por textura (el zorro vs el lobo a 30 m de
  noche). Los ÉLITES añaden un rasgo de silueta (la corona ósea del jabalí),
  jamás solo tamaño+recolor.
- **Los Susurros** 🌙: translúcidos, luz fría del borde del gamut — el MISMO
  parentesco cromático de la piedra de umbral (doc 25: gris-azulado frío). Se
  deshacen en niebla al morir: sin ragdoll, sin cadáver (regla de la ausencia).
  Inquietud, nunca horror: formas suaves, nada de dientes/garras/caras.
- **Telegrafía = animación primero** (el parry D27 vive de esto): anticipaciones
  exageradas estilo animación clásica (agacharse ANTES del salto, cargar ANTES
  de embestir), legibles en low-poly a distancia de combate. **Código de aviso
  visual canon 🟡**: destello FRÍO (blanco-azulado) = parreable · brillo
  ÁMBAR-dorado = no parreable, esquiva · decal en suelo = área. NUNCA solo
  color: siempre forma + brillo + sonido (accesibilidad D98).

## 4. Arquitectura por reino

- La Capa 2 y los sets de construcción (D84) comparten dirección de arte POR
  REINO: **P1** piedra clara + madera cálida + teja musgo (Albor = el amanecer
  hecho pueblo); P2 pino oscuro/pizarra/hielo; P3 adobe/arenisca; P4 piedra
  gris + madera curada al viento; P5 basalto + metal oscuro 🟡.
- **La piedra de umbral** (doc 25): gris-azulada, talla de precisión anómala,
  fría al color, escala levemente equivocada — EL material canónico de lo
  antiguo, reconocible al instante, JAMÁS construible (D84) ni imitable por
  sets de jugador.
- **Los 16 glifos** (doc 25, 5 familias): diseño visual 🟡 con estas reglas —
  trazo geométrico simple (legible en low-poly y a distancia), sin parecido con
  alfabetos reales (nada descifrable), consistencia por familia (los 3 de
  *umbral* comparten ADN visual), tallados EN la piedra de umbral (nunca
  pintados, nunca en materiales modernos).

## 5. VFX (D101 — contenidos: legibilidad primero)

- **Geometría low-poly y partículas GPU sobrias, siempre dentro del gamut** (el
  linter aplica a los VFX). Trazos, ondas, fragmentos — nunca pantallas de luz.
- **Regla dura: ningún VFX tapa un telegraph enemigo.** En party de 4 sobre el
  jefe, los avisos del jefe SIEMPRE ganan la escena (presupuesto de saturación
  por capa 🟡: los VFX aliados bajan opacidad cuando el jefe telegrafía).
- **La ultimate se siente por animación + sonido + RESULTADO**, no por fuegos
  artificiales (el Plenilunio detiene la luna un instante 🟡; el Errante
  Colosal se siente en el suelo, no en bloom).
- Las identidades mágicas (marcas del Tempestario, cargas de Fisura, el Compás)
  tienen lectura visual PEQUEÑA Y PERSISTENTE (iconografía en el enemigo/arma),
  no erupciones.
- Presupuesto: partículas en GPU (A9), dentro de los 60 fps de G4 SIEMPRE.

## 6. Pipeline de assets (🟡 — se ratifica en F1)

- Modelado low-poly propio (la simplicidad del estilo es deliberadamente
  producible por un equipo mínimo) + herramientas procedurales donde aporten
  (scatter, variaciones por OKLCH — patrón validado); generación asistida solo
  como BOCETO, jamás asset final sin pasar el gamut y el estilo.
- Todo asset pasa: linter de gamut → presupuesto de tris/draw calls (doc 22
  §10) → prueba de silueta a distancia.

## 7. Riesgos honestos

1. **6 armas × movesets completos es EL costo de animación del proyecto** (más
   que el mundo entero): rig único compartido + prioridad a la telegrafía sobre
   el flourish. Si hay que recortar belleza, se recorta del flourish, jamás de
   la anticipación.
2. **«Inquietud sin horror» para los Susurros es una línea finísima** (doc 08
   riesgo 6): prototipar el Velo PRIMERO; si no logra el tono, recortar la
   familia antes que entregarla genérica.
3. **El acento por reino puede fragmentar el gamut** con 20 pisos: el linter es
   la ley — cada acento nuevo se AÑADE al gamut auditado, nunca lo reemplaza.
