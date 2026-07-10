# Preguntas abiertas

> Todo lo pendiente de decidir, agrupado por área. Cuando se decida, la respuesta pasa a
> `registro-decisiones.md` y aquí se marca resuelta.
> Prioridad: 🔴 estructural (bloquea otros documentos) · 🟠 importante · 🟢 puede esperar.

## Identidad del proyecto

- ~~✅ **P-I1. Nombre** — RESUELTA (provisional): **Polyheim Online** (→ A8).~~
- ~~✅ **P-I2. Marca** — RESUELTA: marca propia del juego; hereda el lenguaje visual del
  mundo 3D, no el branding OSIA (→ A12).~~
- ~~✅ **P-I3. Narrativa** — RESUELTA: lore ambiental ligero (→ A13), refinada a
  MISTERIO TOTAL (→ A15). El «mito fundacional» quedó reemplazado por la **guía
  interna de misterio** (`docs/25-guia-misterio-interna.md`, D53): 3 verdades en
  competencia, glifos, teorías folclóricas — 🟡 contenido en revisión de Carlos.~~
- 🟠 **P-I4. Público objetivo y rating.**
- ~~✅ **P-I5. Modelo de negocio** — RESUELTA: pago único (B2P), cero pay-to-win;
  cosméticos opcionales podrían llegar después (→ A10). Ojo a la tensión T3
  (sostenibilidad de servidores).~~

## Plataforma y técnica

- ~~✅ **P-T1. Stack y plataforma** — RESUELTA: PC en Steam + stack web (TS +
  Three.js/WebGPU + Electron), servidor Node, build web opcional (→ A9, confirmada).~~
- ~~✅ **P-T2. Código del prototipo** — RESUELTA: reusar los paquetes puros (terrain,
  atmosphere, protocolo/movimiento, clipmap, voz), apps nuevas limpias (→ G3).~~
- 🟠 **P-T3. Specs mínimas objetivo** (¿qué PC debe moverlo a 60 fps?).
- 🟠 **P-T4. Concurrencia objetivo** (¿cuántos jugadores simultáneos por piso/servidor?
  ¿canales/shards por piso si se llena?). El prototipo soporta 12 por instancia.
- 🟠 **P-T5. Región inicial del servidor y latencia objetivo** (¿LATAM primero?).
- 🟢 **P-T6. Costos de infraestructura aceptables/mes.**

## Mundo y pisos

- ~~✅ **P-M1. Desbloqueo del jefe** — RESUELTA: por jugador/party, rito de paso
  personal (→ B13).~~
- ~~✅ **P-M2. Muerte** — RESUELTA: respawn en último pueblo seguro + costo moderado;
  wipe en jefe = expulsión + reintento; sin drop de items (→ D16). Falta calibrar los
  números del costo (oro/¿XP parcial?).~~
- ~~✅ **P-M3. Viaje rápido** — RESUELTA: waypoints entre pueblos descubiertos, pagando
  oro; primera vez a pie; monturas post-v1 (→ B15).~~
- ~~✅ **P-M4. Agua** — RESUELTA: nado superficial sin buceo en v1; lento, sin
  atacar, drena estamina; subacuático post-v1 (→ D46).~~
- ~~✅ **P-M5. Cuevas/subsuelo** — RESUELTA para v1: terreno una-altura + cuevas
  falsas por stamps; el subsuelo REAL se investiga en serio para P2+ aunque tome
  meses (→ D47). Queda viva como línea de investigación técnica (→ doc 22).~~
- ~~✅ **P-M6. Noche** — RESUELTA COMPLETA: noche más peligrosa y jugosa (→ B16);
  ciclo de ~40–45 min con noche de ~12–15 (→ C6).~~
- ~~✅ **P-M7. «El bioma define los niveles»** — RESUELTA: anillos de nivel SUAVES
  por distancia a la ciudad, deformados por el terreno; era nivel de zona/mobs
  (→ D45).~~
- 🟢 **P-M8. ¿Eventos de mundo?** (invasiones, clima extremo, jefes de campo).
- 🟠 **P-M9. NPCs:** aparecen en la lista de sistemas de [F] pero no tienen diseño ni
  hogar: ¿vendedores, maestros de arma (pruebas de maestría), banco, tablón de misiones?
  ¿Tienen diálogo/personalidad o son funcionales?

## Combate

- ~~✅ **P-C1. Targeting** — RESUELTA: acción pura (→ D14).~~
- ~~✅ **P-C2. Recurso** — RESUELTA: cooldowns + estamina defensiva (→ D15). Falta
  calibrar: costo por dash, regen, ¿sprint consume?~~
- ~~✅ **P-C3. Curación** — RESUELTA en lo central: pociones con cooldown individual,
  sin healer obligatorio (→ D19). Falta: ¿regen fuera de combate?, tipos de poción,
  ¿algún arma con soporte suave a futuro?~~
- ~~✅ **P-C4. TTK/ritmo** — RESUELTA: «ágil con peso» (→ D18). Los números finos van
  en las hojas de balance.~~
- ~~✅ **P-C5. Armas de lanzamiento** — RESUELTA COMPLETA: Arco (Miya), Espada
  (Alucard), Hacha ([F]), Bastón (Eudora), Shurikens (Saber), Lanza (Zilong);
  martillo = 1ª post-v1 (→ D21).~~
- ~~✅ **P-C6. Sinergias con la segunda arma** — RESUELTA: ninguna mecánica en v1
  (→ D9).~~
- 🟠 **P-C7. Stagger/poise:** ¿los golpes interrumpen? ¿super-armor en armas pesadas?
- ~~✅ **P-C8. Ventanas del parry** — RESUELTA provisionalmente (D27): ventana 150 ms,
  stun 0,8 s, castigo ×2; «después se ajusta» jugando.~~
- 🟢 **P-C9. Friendly fire en party** (¿las AoE dañan aliados?).
- 🟠 **P-C10. Aclarar la intención de Carlos [F]:** «que el resto de habilidades se
  activen con dash o algo» — ¿significa que lo que no se parrea se esquiva con el dash
  (defensa residual)? Confirmar y documentar la matriz defensa (parry/dash/bloqueo?).
- ~~✅ **P-C11. «Cargas de color»** — RESUELTA: era solo un ejemplo, no hay mecánica
  (→ D17).~~

## Progresión y economía

- ~~✅ **P-P1. Filosofía de progresión global** — RESUELTA, aprobada «por ahora»
  (→ D58 ✅, `docs/10-progresion.md`): regla de la moneda única + mapa de monedas +
  ritmo «nunca dos barras nuevas a la vez». T8 resuelta de paso (→ D54).~~
- 🟠 **P-P2. Curva de XP fina** — el cap ya está (→ D55: ligado al piso techo, v1 =
  20); quedan los números (XP por nivel, tiempo-a-cap objetivo ~25–35 h 🟡, XP por
  fuente) — con playtest.
- ~~✅ **P-P3. Equipo** — RESUELTA: equipo ligero, 3–4 slots, stats simples, sin
  sets/gemas/sub-stats (→ E8).~~ Queda: ¿rarezas? — definir con el doc 17.
- 🟠 **P-P4. Loot:** tablas por enemigo, rarezas, ¿drops únicos por jefe/piso?
- ~~✅ **P-P5. Crafting** — RESUELTA en alcance: v1 mínimo = recolección por bioma +
  consumibles (→ F12). El detalle (recetas, estaciones) va en el doc 18.~~
- 🟠 **P-P6. Economía:** moneda única o varias; fuentes y sumideros de oro; anti-RMT;
  ¿mercado global por piso o por pueblo?
- 🟢 **P-P7. Formato exacto de las pruebas de maestría** (E4): ¿instanciadas, del
  «maestro del arma», métricas (parries, combos sin daño, élites)?

## Social y vivienda

- ~~✅ **P-S1. Tamaño de party** — RESUELTA: 4 (→ F3).~~ Queda: ¿raids más grandes
  post-v1? 🟢
- 🟠 **P-S2. Gremios:** funciones (banco, sede, misiones, territorio), tamaño.
- 🟠 **P-S3. Parcelas:** ¿cuántas por pueblo? ¿escasez real o instanciadas? ¿visitas de
  otros jugadores? ¿tiendas de jugador en parcelas?
- 🟢 **P-S4. Moderación:** reportes, mute, nombres, comportamiento en voz.

## Instancias y jefes

- ~~✅ **P-J1. Escalado del jefe** — RESUELTA: escala 1–4, diseñado para 4, soloable
  (→ B14).~~
- ~~✅ **P-J2. Lockout** — RESUELTA: farmeable sin lockout, botín premium la 1ª vez
  (→ B17).~~
- ~~✅ **P-J3. ¿Mazmorras intermedias instanciadas o compartidas?** — RESUELTA
  (corregida por Carlos en S2): el mundo abierto es global; el SUB-MUNDO del jefe
  (sala + mazmorra previa + súbditos) se instancia completo tras el umbral (→ D38).~~
- ~~✅ **P-J4. Reanimación** — RESUELTA COMPLETA (→ D40 ✅): SOLO instancias de jefe,
  canal 5,0 s, 40 % vida, derribado 30 s, 1 por jugador, espectador tras el 2.º
  derribo; en mundo abierto toda muerte es D16 directa.~~
- ~~✅ **P-J6. Antesala del jefe P1** — RESUELTA (→ D43): sin antesala instanciada,
  umbral directo al Cubil.~~
- 🟢 **P-J5. Números de loot del jefe** (oro primer kill/repetición, tabla de
  materiales) — esperan los docs 12/17.
