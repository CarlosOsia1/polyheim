# 00 — Filosofía del Juego

> Este documento no contiene mecánicas. Contiene las **reglas que gobiernan todas las
> decisiones de diseño**. Es la brújula: cada vez que dudemos, volvemos aquí.
> Estado: ✍ base escrita (chat fundacional + sesión 2026-07-08). Documento vivo.

## El pilar central

> **«El objetivo del juego no es únicamente derrotar al jefe del piso.
> El objetivo es construir una vida dentro de ese mundo.»**

Por eso existen: casa propia, parcelas, construcción libre, gremios, voz, comercio,
exploración, progresión de meses. Todo gira alrededor de un mismo concepto:
**vivir dentro de un mundo compartido**.

## El mantra de las mecánicas

> **«Las mecánicas deben ser simples de aprender, pero ofrecer suficiente profundidad
> para que un jugador pueda seguir perfeccionándolas incluso después de cientos de horas.»**

## Reglas de diseño (vinculantes)

1. **La habilidad del jugador importa más que el tiempo invertido.** El juego premia
   dominar, no solo acumular horas.
2. **Ningún sistema existe porque sí.** Cada sistema tiene un propósito específico dentro
   de la experiencia; si no lo tiene, se elimina.
3. **La exploración debe sentirse recompensada.**
4. **Cada arma debe sentirse como un estilo de combate completamente distinto** — como
   cambiar de campeón en un MOBA, no como cambiar de estadísticas.
5. **Los jugadores deben poder vivir dentro del mundo, no solo completar contenido.**
6. **La cooperación es más importante que la competencia.**
7. **La profundidad nunca sacrifica la claridad.** Si una mecánica requiere un tutorial
   enorme para entenderse, probablemente es demasiado complicada y hay que simplificarla.
8. **Identidad propia, no clones.** Nos inspiramos en SAO, WoW, Destiny, Minecraft y los
   MOBA, pero no copiamos ninguno literalmente.
9. **El mundo es determinista y persistente.** El procedural existe para no modelar a mano
   montañas y ríos, y para que **generar muchísimos pisos futuros sea barato y escalable**
   (la visión es 100) — no para sorprender con mapas aleatorios. La misma semilla, el
   mismo mundo, para todos, para siempre.
10. **Herencia de El Mundo (OSIA):** la atmósfera es un personaje más. La belleza
    contemplativa low-poly — cielos, estaciones, clima, viento, sonido por bioma — se
    replica y se protege. El feeling, los colores y el estilo visual de El Mundo son la
    base estética de este juego.

## Reglas de proceso

- **Ninguna decisión es definitiva.** Si en seis meses una mecánica hace el juego peor,
  se elimina. No nos enamoramos de las ideas; nos enamoramos de que sea divertido.
- **Todo se documenta.** Una decisión que no está en `registro-decisiones.md` no existe.
- **El diseñador cuestiona.** Claude tiene el deber de criticar, detectar huecos,
  contradicciones y sobrecarga de sistemas ANTES de que se implementen.

## Riesgo vigilado nº 1: sobrecarga de progresión

Ya identificado desde el chat fundacional: hay muchas formas de progresar (nivel,
maestría, equipo, pisos, economía, construcción). **Pendiente: diseñar una filosofía de
progresión donde cada sistema tenga un propósito claro y ninguno abrume.**
(→ `10-progresion.md`, `preguntas-abiertas.md`)

## Tensiones de diseño vigiladas

> Pares de decisiones que tiran en direcciones opuestas. No son errores: son equilibrios
> que hay que diseñar CONSCIENTEMENTE. Cuando una decisión nueva toque una tensión, se
> revisa aquí. (Detectadas por Claude; Carlos las conoce.)

| # | Tensión | Entre | Estado |
|---|---|---|---|
| T1 | **«Habilidad > tiempo» vs progresión RPG por números.** ✅ RESUELTA (E7): la habilidad compensa brechas moderadas (~10–15 niveles); más allá, los números ganan. Modelo MH/Elden Ring | Filosofía §1 ↔ E1/E5 | ✅ E7 |
| T2 | **Voz «global» vs realidad de un MMO.** ✅ RESUELTA (F2): proximidad espacial + canal de party, con toggles; voz de gremio candidata post-v1 | F2 ↔ viabilidad social/técnica | ✅ F2 |
| T3 | **Pago único vs costos de servidor perpetuos.** ✅ RESUELTA (D77): B2P al lanzamiento + tienda de COSMÉTICOS opcionales a los ~6–12 meses (cero poder, cero territorio, dentro del gamut A7/F13) + diseño deliberadamente barato de servir; expansiones de pago descartadas. Números de infraestructura → P-T6/doc 24 | A10 ↔ sostenibilidad | ✅ D77 |
| T4 | **Exploración recompensada vs viaje rápido.** ✅ RESUELTA (B15): waypoints solo entre pueblos ya descubiertos, pagando oro; primera llegada siempre a pie; el campo siempre se cruza a pie | Filosofía §3 ↔ P-M3 | ✅ B15 |
| T5 | **Construcción libre vs coherencia estética.** ✅ RESUELTA (F13, S0): libertad TOTAL de forma + paleta CURADA de materiales/colores (~60–80 opciones, sin RGB libre) — «como LEGO». *(Tabla actualizada en S3: estaba desfasada respecto al registro.)* | F8 ↔ A7 | ✅ F13 |
| T6 | **Cooperación > competencia vs duelos/rankings.** ✅ RESUELTA (F14, S0): duelos de HONOR PURO — sin ranking, sin premios, solo racha personal discreta; torneos cosméticos candidatos post-v1. *(Tabla actualizada en S3.)* | Filosofía §6 ↔ doc 16 | ✅ F14 |
| T7 | **«No hay reaparición» (jefe) vs accesibilidad.** ✅ RESUELTA (D39): wipe = «solo el viaje» — expulsión al umbral sin costo D16, jefe resetea, reintento inmediato. El drama del anuncio se conserva DENTRO del intento (sin reaparición automática; la Reanimación D40 🟡 es el único rescate) | B5 ↔ Filosofía §7 | ✅ D39 |
| T8 | **Maestría con doble recompensa vs sobrecarga.** ✅ RESUELTA (D54): la maestría SOLO desbloquea (capacidad + expresión), cero stats pasivos — nunca es «otra barra de poder». Complementada por la regla de la moneda única (D58, doc 10) | E1/E4 ↔ E6 | ✅ D54 |
