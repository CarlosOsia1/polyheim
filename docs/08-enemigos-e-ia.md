# 08 — Enemigos e IA

> Estado: 🟡 esqueleto — casi todo por diseñar.

## Propósito
Bestiario por piso/bioma, arquetipos de enemigo, IA de combate y de mundo, spawning.

## Decidido hasta ahora
- Zonas del piso escalonadas: mundo abierto con monstruos de farmeo → zonas peligrosas
  con monstruos de más nivel, más difíciles, que «te pueden matar» — y que **son los que
  más ayudan a farmear**: a mayor riesgo, mejor recompensa (B4).
- Los monstruos habitan el mundo compartido (no instanciados, salvo jefes) (B5, P-J3 ❓).
- El bioma define qué contenido/criaturas aparecen (C3).

## Por diseñar
- [ ] Arquetipos (melee básico, rango, tanque, veloz, élite, mini-jefe…) con contratos
      de diseño (telegrafía de ataques → el parry NECESITA ataques legibles)
- [ ] Bestiario del Piso 1 (primera tabla completa con vida/daño/XP/loot)
- [ ] IA: agro, leash, territorio, comportamiento en grupo, huida
- [ ] Spawning determinista vs dinámico; densidad por zona; respawn timers
- [ ] Escalado multijugador en mundo abierto (¿un mob de farmeo con 5 jugadores encima?)
- [ ] Niveles de zona dentro del piso (P-M7): ¿anillos de dificultad desde el pueblo?
- [ ] Enemigos nocturnos / por clima / por estación (¿aprovechamos la atmósfera?)
