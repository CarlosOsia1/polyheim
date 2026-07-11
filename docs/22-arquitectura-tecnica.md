# 22 — Arquitectura Técnica (TDD)

> Estado: ✍ **base aprobada S3** (G5 concurrencia 150–250/piso + canales · G6
> región NA-Este/Miami · ratificación formal de G1/G2 · consolidación de todas
> las obligaciones técnicas que los docs de diseño encargaron). Los detalles de
> implementación se afinan al escribir código (F1 del roadmap); aquí viven las
> DECISIONES y los presupuestos.

## Propósito

El Technical Design Document: stack, topología, red, persistencia, escalado y
los presupuestos no negociables. Regla heredada de OSIA: **investigar el
estándar de la industria antes de inventar** — casi todo lo de aquí está
validado en el prototipo o es patrón conocido.

## 1. Stack (A9 ✅, confirmada)

- **Cliente**: TypeScript + Three.js/WebGPU (TSL), empaquetado **Electron** para
  Steam (steamworks.js: overlay, logros, amigos); **build web opcional** para
  playtests (el arma secreta de D97 §3).
- **Servidor**: Node.js autoritativo. **Postgres** como persistencia (heredado
  del prototipo; gestionado, sin acoplarse a proveedor 🟡).
- Validado en prototipo: 60 fps / 36 draw calls / 4 km de visión / 12 jugadores.

## 2. Principios ratificados (G1/G2 — de 🟡 a ✅)

- **G1 — Server-authoritative:** el servidor decide la verdad; el cliente envía
  INPUTS con timestamp, jamás posiciones; predicción + reconciliación en
  cliente (patrón validado en `@osia/shared/net`).
- **G2 — Determinismo bit a bit** cliente=servidor para terreno y simulación
  compartida (B10): misma semilla → mismo mundo, siempre; el servidor no
  almacena terreno, lo GENERA (persistencia barata — pilar del costo T3).

## 3. Topología de servidores (G5 — cierra P-T4)

- **Un proceso por piso**, objetivo **150–250 jugadores simultáneos por piso**.
- **CANALES si se llena** (estándar GW2/Lost Ark): copias paralelas del MISMO
  piso; el jugador elige canal (para coincidir con amigos: la party viaja
  junta 🟡). **El mundo persistente es ÚNICO**: parcelas, mercado y economía son
  compartidos entre canales (los canales replican mobs/nodos, no la verdad del
  mundo).
- **Instancias dinámicas de jefe** (B5/D38): al cruzar el umbral se levanta un
  proceso/worker ligero de instancia (party de hasta 4 + espectadores D40);
  TTL: muere al vaciarse o al wipe+abandono. El prototipo ya maneja 12 por
  instancia — sobra para 4.
- Escalado del salto 12→250: **AOI con histéresis** (heredada) + **LOD de
  avatares** con VAT (vertex animation textures) cuando >~50–80 visibles +
  interés por celdas. Es el compromiso de A9, aquí formalizado.
- **Celdas dormidas** (doc 08 §8): zonas de 500×500 m sin jugadores no
  simulan mobs/nodos (0 CPU); despiertan al acercarse alguien.

## 4. Región y latencia (G6 — cierra P-T5)

- **Una región al lanzamiento: NA-Este (Miami/Virginia)** — Colombia/norte de
  LATAM ~50–80 ms, USA/Canadá <60 ms, Brasil/Cono Sur ~120–150 ms (jugable
  dentro del favor-the-defender). Multi-región = post-v1 SI la población lo
  paga (partir jugadores temprano es veneno de MMO + duplica costo T3).
- **Presupuesto de latencia del combate**: el juego debe SENTIRSE justo a
  **80–120 ms** (el gate de F2, D97): parry con timestamp del input +
  **favor-the-defender ~100 ms** (05 §4) · proyectiles simulados en servidor
  con carril de predicción visual en cliente 🟡 · hit-registration por rewind
  acotado (~150 ms máx 🟡, anti-abuso).

## 5. Red y protocolo (herencia + obligaciones nuevas)

- Protocolo binario propio (opcodes/codec heredados), **tick 20 Hz**.
- **Movimiento completo**: añadir velocidad vertical + gravedad (salto D20) y
  estados de nado (D46) al protocolo — previsto en D20, se hace en F1.
- Anti speed-hack por token bucket (heredado); validación de inputs por
  presupuesto físico (doc 23).
- Presupuesto de red: **≤ 20 KB/s por jugador** en zona densa 🟡 (AOI recorta;
  las parcelas viajan como datos ~75 KB una vez, D78).

## 6. Persistencia (qué se guarda y cuándo)

| Dato | Cadencia | Nota |
|---|---|---|
| Personaje (nivel, XP, maestrías, inventario, oro) | checkpoint ~30 s + eventos críticos (comercio, compra, kill de jefe) | transaccional en comercio/mercado (anti-dupe, doc 23) |
| Parcelas/construcción | al guardar edición (datos de piezas + BVH pre-cocido D82) | la malla horneada NO se persiste server-side: se re-hornea en cliente (caché disco Electron 🟡) |
| Mercado/economía | transaccional puro | métrica oro creado/destruido (D-doc 12 §6) sale de aquí |
| Social (amigos, gremio, racha de duelo) | evento | |
| Mundo | **NO SE PERSISTE** (G2: se regenera) | solo estado de clima/checkpoint (heredado) y respawns vivos en memoria |

## 7. Voz (F2) — plan de escalado

- v1: **P2P en malla con gating por AOI** (validado a 12): la malla solo
  conecta a quienes están en rango de voz (15/20 m) — en un pueblo lleno, tu
  malla real son ~8–15 pares, no 250. Cap duro de pares 🟡 con prioridad por
  cercanía.
- Party voice: mismo P2P (4 pares fijos).
- **SFU = candidato post-v1** (voz de gremio F2 la necesita; se decide con
  datos de la alpha).

## 8. Pipeline de construcción (D78/D82 — recap técnico vinculante)

Catálogo cerrado → instancing GPU · horneado por parcela (~1–3 draw calls) con
**caché LRU** (~10 en VRAM) y streaming color→cáscara→detalle · presupuesto
GLOBAL por distrito · colisión servidor **por activación** con BVH pre-cocido ·
slider «detalle de vecindario» (piso: cáscaras) · **gate del distrito del
infierno: 60 fps / ≤3 ms en G4** · telemetría frame-cost por parcela + velo de
rendimiento. *(Detalle en doc 13 §7 — aquí es contrato de arquitectura.)*

## 9. Cuentas, auth y distribución

- **Steam auth como identidad primaria** (ticket de sesión → JWT propio,
  patrón heredado); cuenta interna mínima (id, personajes). Build web de
  playtest: cuentas dev/invitación (sin Steam).
- **Steam depots** con branch beta; actualizaciones Electron por depot (sin
  auto-updater propio). Crash reporting + telemetría de rendimiento opt-in 🟡.

## 10. Presupuestos NO NEGOCIABLES (la disciplina OSIA, ampliada)

| Presupuesto | Valor | Fuente |
|---|---|---|
| FPS en PC objetivo (GTX 1060) | **60 sostenidos** | G4 |
| Frame de construcción | **≤ 3 ms** | D82 |
| Draw calls escena típica | ≤ ~150 🟡 (36 validados sin parcelas/avatares) | herencia |
| Jugadores visibles con LOD/VAT | 50–80 full, resto impostor | A9 |
| Red por jugador | ≤ 20 KB/s 🟡 | §5 |
| Latencia justa de combate | 80–120 ms | D97 gate F2 |
| **HUD antes del ataque** | el aggro dispara el HUD ANTES del 1.er frame de ataque enemigo | D98 |
| Carga al entrar a pueblo | sin hitch >16 ms (streaming asíncrono) | D82 |

Regla: **un presupuesto que se rompe detiene la feature, no al revés** (OSIA §7).

## 11. Riesgos honestos

1. **12→250 es el salto técnico más grande del proyecto** (AOI/VAT/canales):
   por eso F1/F2 lo atacan primero y el gate de la slice lo mide — si 250 no
   llega, 150 con más canales es la palanca (no bajar la promesa de mundo vivo).
2. **El parry a 120 ms con favor-the-defender** puede sentirse «regalado» al
   espectador (yo lo vi fallar y le contó): asumido — favorecer al defensor es
   el menor de los males (estándar For Honor/Chivalry); calibrar la ventana con
   playtest EN RED (05 §6.1).
3. **Postgres transaccional para TODO el comercio** puede ser cuello a escala:
   el volumen v1 (250×5 pisos) está lejos de asustarlo; sharding por piso es la
   palanca futura, no ahora.
4. **Electron + WebGPU en la GTX 1060** (drivers viejos): la vía de fallback
   WebGL2 del stack Three.js se mantiene viva 🟡 hasta que la telemetría de la
   alpha diga que WebGPU cubre el parque real.
