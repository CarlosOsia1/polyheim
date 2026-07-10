# 22 — Arquitectura Técnica (TDD)

> Estado: 🟡 esqueleto — plataforma DECIDIDA (A9 ✅); el resto del TDD por diseñar.

## Propósito
El Technical Design Document: stack, arquitectura de servidor, red, persistencia,
escalado e integración con la plataforma de distribución.

## Decidido hasta ahora
- **Plataforma y stack (A9 ✅, confirmada):** PC en **Steam + stack web** — TypeScript,
  Three.js/WebGPU (TSL), cliente empaquetado con **Electron** (steamworks.js para
  overlay/logros/amigos), **servidor Node.js autoritativo**, build web opcional para
  playtests. Precedentes en Steam: Vampire Survivors (lanzamiento), CrossCode, Screeps
  (MMO en JS). Trade-off aceptado conscientemente: sin camino directo a consolas.
  Cumple la restricción dura: Claude trabaja al 100% por prompts.
- **Reuso (G3 ✅):** extraer los paquetes puros del prototipo (terrain, atmosphere,
  protocolo/movimiento, clipmap, voz, sonido) a un repo nuevo; apps cliente/servidor
  nuevas y limpias.
- Server-authoritative + determinismo bit a bit: patrones heredados del prototipo (G1/G2).
- Servidor global persistente (B2); instancias privadas por party (B5).
- Escudos de rendimiento comprometidos: presupuestos no negociables desde el día 1
  (fps/draw calls/VRAM/bytes-tick, estilo OSIA §7), AOI+LOD de avatares (VAT si >~50-80
  visibles), Build Cost como presupuesto de rendimiento de parcelas, partículas en GPU,
  Web Workers para meshing, WebAssembly como válvula de escape puntual.

## Herencia del prototipo (candidatos a reuso — P-T2)
- `@osia/terrain`: generación determinista completa (ver `03-generacion-procedural.md`).
- `@osia/atmosphere`: motor de atmósfera puro completo.
- `@osia/shared/net`: protocolo binario (opcodes, codec, movimiento compartido,
  predicción/reconciliación, anti speed-hack por token bucket, AOI con histéresis).
- world-server: tick 20 Hz, tickets JWT, resume tokens, checkpoint de clima.
- world-client: clipmap LOD 7 niveles, TerrainManager/ScatterManager, voz P2P
  (MeshVoice + SpatialGraph), AmbientEngine, HUD.

## Por diseñar
- [ ] Topología de servidores: proceso por piso vs sharding; el «hub» actual soporta 12 —
      objetivo de concurrencia (P-T4) define todo
- [ ] Sistema de instancias dinámicas (spawn/despawn de instancias de jefe)
- [ ] Persistencia: personajes, inventario, parcelas/construcciones, economía, social
      (el prototipo ya usa Postgres/Supabase — ¿se mantiene?)
- [ ] Sincronización de construcciones (streaming de parcelas de otros jugadores)
- [ ] Cuentas y auth (¿Steam auth + cuenta propia?)
- [ ] Presupuestos de rendimiento (heredar la disciplina OSIA: draw calls, VRAM,
      B/jugador/tick) y specs mínimas (P-T3)
- [ ] Pipeline de build/distribución (Steam depots, actualizaciones, branch beta)
