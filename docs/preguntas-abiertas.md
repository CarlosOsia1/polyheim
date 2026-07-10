# Preguntas abiertas

> Todo lo pendiente de decidir, agrupado por área. Cuando se decida, la respuesta pasa a
> `registro-decisiones.md` y aquí se marca resuelta.
> Prioridad: 🔴 estructural (bloquea otros documentos) · 🟠 importante · 🟢 puede esperar.

## Identidad del proyecto

- ~~✅ **P-I1. Nombre** — RESUELTA (provisional): **Polyheim Online** (→ A8).~~
- ~~✅ **P-I2. Marca** — RESUELTA: marca propia del juego; hereda el lenguaje visual del
  mundo 3D, no el branding OSIA (→ A12).~~
- ~~✅ **P-I3. Narrativa** — RESUELTA: lore ambiental ligero con mito fundacional
  (→ A13).~~ Queda: **escribir el mito fundacional** (~1 página) — tarea de diseño 🔴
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
- 🟠 **P-M4. Agua: ¿se nada? ¿hay contenido subacuático?**
- 🟠 **P-M5. ¿Cuevas/subsuelo real** (el prototipo es 2.5D — altura por (x,z), sin
  túneles). Decisión con gran impacto técnico.
- ~~✅ **P-M6. Noche** — RESUELTA COMPLETA: noche más peligrosa y jugosa (→ B16);
  ciclo de ~40–45 min con noche de ~12–15 (→ C6).~~
- 🟠 **P-M7. Aclarar «el bioma define los niveles del personaje» [F]:** ¿se refiere a
  nivel de zona/monstruos por bioma? ¿Zonas de nivel dentro de cada piso (anillos de
  dificultad)?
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

- 🔴 **P-P1. Filosofía de progresión global** (E6): mapa de sistemas, propósito de cada
  uno, ritmo de desbloqueo para no abrumar.
- 🟠 **P-P2. Nivel máximo de personaje** y curva de XP; ¿el nivel escala por piso?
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
- 🟢 **P-J3. ¿Mazmorras intermedias también instanciadas o compartidas?** (En [F] las
  zonas peligrosas parecen compartidas y solo el jefe instancia — confirmar.)
