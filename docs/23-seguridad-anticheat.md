# 23 — Seguridad y Anticheat

> Estado: 🟡 esqueleto.

## Propósito
Proteger el juego y la economía: anticheat por autoridad de servidor, anti-abuso,
moderación técnica.

## Decidido hasta ahora
- Server-authoritative como anticheat base (G1): el cliente envía inputs, nunca
  posiciones ni resultados; validación de todo mensaje en el borde.
- Patrones validados en el prototipo: token bucket de tiempo simulado (anti speed-hack),
  clamps de input, tickets JWT de un solo uso, rate-limits.

## Por diseñar
- [ ] Amenazas específicas del MMO: dupes de items (transacciones), bots de farmeo,
      RMT, exploits de economía, teleport/fly hacks
- [ ] Validación server-side de daño/cooldowns/recursos (el combate NO se confía al
      cliente)
- [ ] Anticheat de construcción (Build Cost validado en servidor, geometría sana)
- [ ] Detección de anomalías (XP/oro por hora imposibles)
- [ ] Moderación: reportes, sanciones, apelaciones
- [ ] Si Steam: ¿VAC no aplica a este stack — qué usamos? (la respuesta sigue siendo:
      el servidor manda; el cliente hostil se asume)
