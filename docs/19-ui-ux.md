# 19 — UI/UX

> Estado: ✍ **base aprobada S3** (D98: brújula + mapa que se dibuja · daño
> discreto con toggle · HUD que respira · sin mando en v1). Estética heredada de
> El Mundo: el HUD es sobrio, se tiñe con la atmósfera y jamás compite con el
> cielo. Wireframes/medidas exactas 🟡 (con la vertical slice).

## Propósito

Cómo se ve y se siente usar el juego: HUD, navegación, pantallas, onboarding,
controles y accesibilidad. Regla madre: **la profundidad nunca sacrifica la
claridad** (Filosofía §7) — y la claridad nunca sacrifica el cielo (A7).

## 1. El HUD de combate («el HUD que respira», D98)

**Fuera de combate**: casi nada — brújula tenue arriba, burbujas de chat (doc
15), notificaciones discretas. El Reino Verde se contempla sin barras encima.

**En combate** (desenvainar o recibir aggro → aparece en ~200 ms):

| Zona | Elemento |
|---|---|
| Abajo-centro | **Vida** + **Estamina** (dos barras sobrias; la estamina parpadea suave al quedar <25 = un dash) |
| Abajo-derecha | **Las 2 armas** (D5: la activa grande, la secundaria pequeña con su tecla de swap) · **4 activas + ultimate** con cooldowns radiales · **poción** (porte ×5, CD 30 s) |
| Sobre las activas | **El medidor de pasiva del arma activa** (el Compás, la Inercia, las cargas de Fisura… — cada ficha define el suyo; es LA lectura central del arma) |
| Arriba | Brújula (§2) |
| Enemigo fijado por mirada | barra de vida + nivel + nombre (élites/con-nombre); **jefe**: barra inferior ancha con fases marcadas |

- **Números de daño DISCRETOS, con toggle (ON por defecto)**: tipografía del
  juego, tamaño contenido, sin colores arcoíris ni «CRIT!» (no hay críticos,
  D26); el castigo ×2 del parry se distingue por peso tipográfico sutil 🟡. El
  feedback PRINCIPAL es físico: animación, sonido, hitstop (05 «feel»).
- Telegraphs de enemigos: en el MUNDO (posturas, brillos, decals de área),
  jamás como iconos de HUD — el parry se lee mirando al lobo, no a la interfaz.
- Toggle «HUD fijo» para quien prefiera todo visible siempre.

## 2. Navegación: brújula + el mapa que se dibuja (D98 — la decisión grande)

- **SIN minimapa-radar, nunca**: el radar roba los ojos que el mundo se ganó
  (A7); los hitos naturales (el Gran Verde, la Vigía Rota) son el GPS diegético
  que el layout ya diseñó (D52).
- **Brújula superior sobria**: N/S/E/O + marcadores SOLO de lo ya descubierto
  (pueblos, waypoints, tu parcela, el encargo activo 🟡) — sin mobs, sin nodos,
  sin jugadores.
- **El mapa de pantalla completa SE DIBUJA**: estilo trazado a mano (tinta
  sobre papel del gamut), **empieza vacío** y cada zona/POI descubierto se
  pinta — el mapa es tu diario de exploración, no un GPS (Filosofía §3 hecha
  interfaz). Posición propia APROXIMADA fuera de caminos 🟡 (en caminos y
  pueblos, exacta).
- El primer descubrimiento de un POI: nombre grande sobrio en pantalla (estilo
  Elden Ring contenido) + XP de descubrimiento (doc 10 §4).

## 3. Pantallas (v1)

- **Selección/tienda de arma** (el Patio de Armas): las 6 armas con **★
  dificultad (D35)**, fantasía en una frase, su pasiva, y el maestro que la
  vende. Al elegir la primera (D56): comparación lado a lado.
- **Maestría** (por arma): el camino M1→M50 vertical con hitos (fichas §8),
  progreso de XP, las 3 pruebas con sus criterios VISIBLES antes de entrar
  (doc 07 §6 — el examen jamás sorprende).
- **Inventario**: bolsa 40 ranuras (doc 17), equipo E8 con las 3 rarezas por
  marco de color sobrio 🟡, pestañas materiales/consumibles.
- **Mercado** (doc 12): búsqueda + filtros por tipo/rareza/set; listar en 3
  clics; SIN gráficas de histórico en v1 🟡.
- **Construcción**: los DOS modos (D83) con medidores duales SIEMPRE visibles
  (módulos y Build Cost), catálogo por set (D84) con costo en materiales al
  hover, guía translúcida del volumen (D80).
- **Social** (doc 15): amigos/presencia, gremio (roster + emblema), y la
  **placa de jugador al mirar a alguien: MUTE DE UNA PULSACIÓN** (la exigencia
  del doc 15 §6 — una tecla, sin menús) + reportar en 2.
- **Mapa** (§2) · **Opciones** (§5).
- **Muerte** (D16/D74): pantalla sobria con el costo pagado y el respawn
  (pueblo o tu cama D81); **en instancia de jefe**: el estado Derribado/
  espectador con las barras de party (D40) — quién puede levantarte y cuánto
  queda, legible en un vistazo.
- **El anuncio del umbral del jefe** (B5): pantalla-momento tipo Destiny —
  nombre del jefe, «no hay reaparición», fundido al cruzar (D38). Es EL ritual
  de UI del juego.

## 4. Onboarding: hacer, no leer (Filosofía §7 + doc 10 §5)

- **Cero tutorial modal, cero muro de texto.** El anillo A1 ES el tutorial
  (bestiario doc 08: el zorro enseña el parry, el jabato la esquiva, el avispón
  a mirar arriba, la Brizna el AoE).
- **Consejos contextuales de UNA línea** la primera vez que algo ocurre
  («mantén [espacio]… no, suéltalo EN el destello» tras 3 parries fallados 🟡);
  desactivables; nunca más de uno en pantalla.
- La cadena de presentación de sistemas es la tabla del doc 10 §5 (nunca dos
  barras nuevas a la vez) — la UI la implementa: la barra de maestría ni existe
  en pantalla hasta el primer kill.
- El maestro de arma (Iria, Bran…) da el contexto hablado mínimo (D67: 3–5
  líneas) — el lore de mecánicas vive en la pantalla de maestría para quien lo
  busque.

## 5. Controles, opciones y accesibilidad

- **WASD + mouse** (D1); **keybinds 100 % configurables** desde el día 1.
- **SIN soporte de mando en v1 (D98)**: la acción pura (D14, sin soft-lock)
  está diseñada para puntería de mouse; un mando digno exigiría aim-assist que
  viola D14. Candidato post-v1 con diseño consciente. (Steam Input funcionará
  «como pueda» sin promesa 🟡.)
- **Idiomas: ES + EN desde el día 1** (herencia OSIA; es-CO neutro en fuente).
- **Accesibilidad no opcional** (herencia OSIA): reduced-motion (hitstop/shake
  atenuables) · contraste AA en todo texto · escalado de UI/texto · **modo
  daltonismo en telegraphs y decals** (los avisos de área jamás dependen SOLO
  del color: forma + brillo) · subtítulos de ambiente 🟡 (no hay voice-over).
- Audio: sliders separados (ambiente/SFX/música/voz de jugadores) — la voz de
  proximidad con su propio control SIEMPRE visible en opciones rápidas.

## 6. Riesgos honestos

1. **El mapa-que-se-dibuja es más caro que un minimapa** (arte por zona,
   estados de descubrimiento persistidos): vale el pilar que protege; si el
   costo muerde, la palanca es reducir el detalle artístico del mapa, jamás
   añadir radar.
2. **Sin posición exacta fuera de caminos** frustrará a una minoría vocal:
   es deliberado (el mundo enseña a navegarse); el toggle NO existe — ceder ahí
   es matar la decisión. Vigilar en playtest si la posición aproximada basta.
3. **El HUD que respira necesita transiciones impecables** (~200 ms): si el
   fade-in llega tarde UNA vez en una emboscada nocturna, se siente injusto —
   el aggro debe disparar el HUD ANTES del primer frame de ataque enemigo
   (regla técnica dura para el doc 22).
4. **Los consejos contextuales pueden volverse ruido**: presupuesto duro de
   ~12 consejos en todo el juego 🟡 — si un sistema necesita más, el sistema
   está mal (Filosofía §7), no la UI.
