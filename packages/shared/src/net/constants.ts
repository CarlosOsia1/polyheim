/**
 * Constantes compartidas del mundo y la red (S0.4-H1).
 * Cliente y servidor DEBEN usar estas mismas para que la simulación coincida.
 */

export const PROTOCOL_VERSION = 16; // +16 (F2·A, D10): DASH «Paso del Cazador» — bit `dash` en el INPUT (edge, como el salto) + `dashT` (u16 ms restantes) en EntityState/DeltaEntity: burst de movimiento de 4 m en 0.45 s que cuesta DASH_COST de estamina; en la sim compartida (determinista, predicho+reconciliado). +15 (F2·A, D28): ESTAMINA — `stamina` (u8 0–100) en EntityState/DeltaEntity, server-authoritative + reconciliada (recurso de dash/sprint; el sprint la drena, regenera al soltar). +14 (F2·A, D154): COMBATE — C2S ATTACK (evento discreto: el cliente PIDE atacar, el server decide la acción y su timing, G1) + estado de ACCIÓN en EntityState/DeltaEntity (`actionKind` u8 + `actionElapsedMs` u16): la máquina de acción de la Espada (combat/actions.ts) resuelve la FASE en ms (sub-tick, puente 60fps↔20Hz). +13 (D148): canal de juego WebRTC — C2S/S2C RTC_SIGNAL (signaling tunelizado por WS) + C2S INPUT_BUNDLE (inputs redundantes para el datachannel no-confiable; el server dedupa por seq). El hot path cae a WS solo si el datachannel no levanta. +12: NADO (D46/D116 P3) — `swimming` viaja en el bit2 de los FLAGS que ya existían (CERO bytes extra); DEBE viajar porque lleva HISTÉRESIS (es memoria, no derivación: re-derivarlo divergiría en la orilla). +11: la GRACIA del salto (airTime coyote + jumpBuffer + jumpHeld) viaja en EntityState/DeltaEntity → la reconciliación la siembra del ancla (sin pop, D115 P4). +10: salto/gravedad — INPUT lleva bit de salto; y/vy/grounded. +9: sprint (Ctrl, F4).

/**
 * Versión del CONTRATO de atmósfera (clima/bioma difundido por el server), INDEPENDIENTE de
 * PROTOCOL_VERSION para poder iterar el clima sin re-versionar todo el protocolo (S2-B3).
 * Changelog:
 *   v1: { biome, weather: { kind, intensity } }. La ESTACIÓN (S2-B1) se deriva del reloj en
 *       cliente y servidor (determinista, como timeOfDay) → NO viaja en el cable, así que no
 *       la versiona. Si algún día un campo del clima viaja por red, súbela y deja la nota.
 */
export const ATMOSPHERE_CONTRACT_VERSION = 1;

/** Simulación autoritativa: tick fijo. */
export const TICK_HZ = 20;
export const TICK_MS = 1000 / TICK_HZ; // 50 ms
export const MAX_CATCHUP_TICKS = 5; // límite de catch-up del acumulador

/** Frecuencia de envío de estado (puede bajar bajo presión). */
export const SEND_HZ = 20;

/**
 * Movimiento a pie (debe coincidir con el cliente). D146 (S10): 4.4 → 5.2 m/s. La base WASD es el
 * «run» del juego (como el run de 7 m/s de WoW o el de Valheim), no el «walk» de Minecraft (4.3):
 * a 4.4 el juego se sentía lento. 5.2 queda entre el walk de Valheim (5) y el default de Unreal (6).
 */
export const MOVE_SPEED = 5.2; // m/s
/** Aceleración hacia la velocidad objetivo (peso: 0→max en ~0.25 s; escala con MOVE_SPEED, D146). */
export const MOVE_ACCEL = 21; // m/s²
/** Frenado al soltar el input (más fuerte que acelerar: peso perceptible sin sensación de hielo). */
export const MOVE_BRAKE = 28; // m/s²
/** Bajo esta rapidez sin input, la velocidad se fija a 0 (corta drift subnormal; deja dormir la entidad). */
export const MOVE_STOP_EPS = 0.02; // m/s
/**
 * Sprint (estilo Minecraft): manteniendo Shift y avanzando, la velocidad objetivo se multiplica por
 * esto. Para TODOS los jugadores, sin cooldown/cansancio/recarga. Server-authoritative: el bit de
 * sprint viaja en el INPUT y el server aplica el MISMO multiplicador (no es un privilegio del cliente).
 * D146 (S10): 1.6 → 1.5 con la base en 5.2 ⇒ sprint 7.8 m/s — dentro del rango run de la industria
 * (WoW 7, Valheim 7→8.75) sin llegar a velocidad de atleta olímpico con un sprint sin stamina.
 */
export const SPRINT_MULTIPLIER = 1.5;
/**
 * ── ESTAMINA (D28, F2·A). Recurso defensivo: gobierna el dash y el sprint. Pool PLANO de 100 (el nivel
 *    NO la sube). El SPRINT la drena (SPRINT_DRAIN/s) y no puedes esprintar a 0; al soltar, regenera
 *    (STAMINA_REGEN/s). El DASH cuesta DASH_COST (se implementa aparte). Vive en la sim compartida
 *    (determinista cliente=servidor) y VIAJA por el cable (reconciliada como la posición). El retraso de
 *    regen de 0.8 s (D28) se difiere: por ahora regenera al soltar. */
export const STAMINA_MAX = 100;
export const STAMINA_REGEN = 8; // /s (al no esprintar). S11 (Carlos): −60% (20→8) — regeneraba muy rápido.
export const SPRINT_DRAIN = 5; // /s (esprintando y avanzando). D28 actualizada (S11, Carlos): drena SIEMPRE (ya no «gratis fuera de combate»), a la mitad del valor previo (10→5).
export const DASH_COST = 40; // estamina por dash (D28; S11 Carlos: 25→40)
/**
 * ── DASH «Paso del Cazador» (D10, F2·A). Esquiva/movilidad: burst en una dirección fijada, en tierra,
 *    que cuesta DASH_COST de estamina. ~5 m en 0.25 s (S11 Carlos, velocidad ≫ sprint). Los i-frames
 *    (f4–f15) se difieren a F2·B (sin daño aún). Como el salto: un bit `dash` (edge) en el INPUT arranca
 *    el dash en la sim compartida; `dashT` (tiempo restante) viaja para reconciliar sin pop. */
export const DASH_SPEED = 40; // m/s (≈ 5 m en DASH_DURATION_S)
export const DASH_DURATION_S = 0.1; // s
/**
 * Radio del claro-origen (Fase 0). NO es el límite del mundo: solo lo usa `safeSpawn`/`isSpawnClear`
 * para elegir puntos de aparición DENTRO del claro (el mundo real es MUCHO mayor, ver WORLD_RADIUS).
 */
export const GROUND_RADIUS = 23.5;
/**
 * ⭐ RADIO JUGABLE DEL MUNDO (D152, S10 — corrige el «mundo infinito» de F4 hacia lo YA decidido en la
 * biblia): el Reino Verde (P1) es un mundo CIRCULAR FINITO de ~20 km² = **radio 2,5 km** (D44/B7). NINGÚN
 * mundo es infinito (Carlos, S10): todos tienen radio definido. El borde es un ANILLO DE NIEBLA con EMPUJE
 * SUAVE del server (D49): el jugador no puede cruzarlo. Server-authoritative — la sim compartida frena al
 * jugador en el borde, igual en cliente (predicción) y servidor (autoridad). El falloff radial del terreno
 * hacia la niebla (doc 03 §, «muere en el anillo») y la niebla del anillo son la capa VISUAL (siguiente paso).
 */
export const WORLD_RADIUS = 2500; // m (D44: P1 = 2,5 km, el piso más pequeño)
/** Ancho (m) de la banda de EMPUJE SUAVE hacia adentro antes del borde duro (D49: «empuje suave», no un muro
 *  seco). En [WORLD_RADIUS − banda, WORLD_RADIUS] la velocidad hacia afuera se amortigua a cero. */
export const WORLD_EDGE_SOFT_M = 60;
/** Radio (m) donde EMPIEZA el ANILLO DE NIEBLA visual (D49/D152): en [WORLD_FOG_START, WORLD_RADIUS] los
 *  elementos del mundo (suelo, árboles…) se funden a la niebla luminosa del horizonte → «el relieve muere en
 *  la niebla». Es PURAMENTE VISUAL (color por-fragmento vía positionWorld); NO toca la generación ni la sim.
 *  Banda MUY ESTRECHA (20 m, pegada al borde — decisión de Carlos): el anillo es una pared fina de niebla justo
 *  en el límite, no una bruma gradual. Se ve como muro al mirar hacia afuera desde cerca del borde. */
export const WORLD_FOG_START = WORLD_RADIUS - 20; // 2480 m
/**
 * Pendiente MÁXIMA caminable (rad). Por encima, subir queda bloqueado: las montañas son frontera
 * natural (y anti-cheat: el server valida con el mismo campo de altura). ~40°. Afinable con Carlos.
 */
export const MAX_WALKABLE_SLOPE = (40 * Math.PI) / 180;

/**
 * ── SALTO Y GRAVEDAD (protocolo v10, D115). Simulación 3D-vertical DETERMINISTA compartida
 *    cliente=servidor (mismo Euler semi-implícito que la horizontal; el determinismo viene de MISMO
 *    código + MISMO dt del replay, no del split de media-gravedad de Valve). Set UTILITARIO / «con
 *    peso» (decisión de Carlos, S5): salto bajo y decidido — para librar troncos/rocas/riachuelos y
 *    esquivar ataques BAJOS por POSICIÓN (sin i-frames; el pago llega en F2/combate). Sin doble salto
 *    (D20). Impulso derivado por ALTURA (no por un número opaco): JUMP_SPEED = √(2·GRAVITY_UP·h).
 *    Nota: con Euler semi-implícito el PICO real depende del dt de integración (el cliente integra a su
 *    frame-dt); a 60 fps queda ~1,1 m. El set EXPRESIVO (pico ~2 m) vive como preset alterno (P3). */
export const GRAVITY_UP = 25; // m/s² durante el ASCENSO (vy>0). ~2,5× g terrestre: snappy, con peso.
export const GRAVITY_DOWN = 45; // m/s² durante la CAÍDA (vy≤0). Asimetría 1,8× = «peso» (Pittman GDC2016): aterrizaje decisivo.
export const JUMP_SPEED = 7.5; // m/s de impulso al despegar. √(2·25·1,125)=7,5 → pico analítico ~1,125 m, apex ~0,30 s. SET, no suma.
export const TERMINAL_VELOCITY = 20; // m/s tope de caída. Clamp DURO (determinista, dt-independiente — a diferencia del drag por-tick de Minecraft).
export const AIR_CONTROL_ACCEL = 8.4; // m/s² (=0,4·MOVE_ACCEL). Timón PARCIAL en el aire: reorienta un poco, jamás gana velocidad (tope = carrera). Mata el strafe-jump.
export const GROUND_EPS = 0.02; // m. Banda «en el suelo» |y−groundY|. groundY es bit-idéntico en ambos lados → esto es feel, no margen fp.
export const LEDGE_DROP = 0.35; // m. Caes al vacío solo si el terreno baja MÁS que esto en un paso: evita el parpadeo airborne al caminar cuesta abajo.
export const COYOTE_S = 0.08; // s (~5f). Gracia para saltar tras dejar el borde (game-feel; vive en la sim → se reconcilia gratis).
export const JUMP_BUFFER_S = 0.12; // s (~7f). Salto pulsado justo antes de tocar suelo: se ejecuta al aterrizar.

/**
 * ── NADO SUPERFICIAL (D46/D116, P3). Tercer modo de la MISMA sim compartida (`applyMovement3D`), como el
 *    salto: determinista cliente=servidor. D46: cruzar ríos/lagos nadando es posible, LENTO, SIN atacar, y
 *    NO es refugio. SIN BUCEO en v1 (contenido subacuático = post-v1) → el cuerpo BUSCA la superficie.
 *
 *    ⚠️ El modo AGUA lleva HISTÉRESIS (entra hondo, sale más somero) y por eso se ALMACENA y VIAJA por el
 *    cable (como `grounded`): sin ella, en la línea de flotación el modo parpadearía tick a tick. Suelo/aire
 *    siguen DERIVÁNDOSE cada tick (no llevan histéresis) — el único eje nuevo que se almacena es `swimming`.
 */
export const SWIM_SPEED = 2.5; // m/s (D46 🟡). Nadar es LENTO: ~48 % de la base (5.2, D146) — cruzar cuesta, no es atajo.
export const SWIM_ACCEL = 6; // m/s² hacia la velocidad objetivo. Bajo (vs 18 en suelo) = arranque «con agua», sin patinar.
export const SWIM_BRAKE = 3; // m/s² al soltar el input: NO frena en seco, se desliza (el arrastre del agua, «WATER_DRAG»).
/**
 * ⚠️ INVARIANTE (bug REAL de P3, visto por Carlos): **SWIM_FLOAT_DEPTH > WATER_ENTER_DEPTH > WATER_EXIT_DEPTH**.
 * La posición de EQUILIBRIO (la línea de flotación) DEBE seguir cumpliendo la condición de ENTRADA. Antes no lo
 * hacía —FLOAT 1.25 < ENTER 1.3— y el nado era un estado INESTABLE: entrabas a 1.30, el muelle te subía a 1.25,
 * y ahí ya NO cumplías la entrada; solo te sostenía la histéresis. Como la reconciliación re-siembra `swimming`
 * del server 20 veces/s, en cuanto se reseteaba a false ya no podías RE-entrar a 1.25 → gravedad → te hundías →
 * cruzabas 1.30 → nadabas → subías a 1.25 → … = el avatar «brincando» sin parar. `movement.test.ts` tiene un
 * guardrail que ROMPE si alguien vuelve a invertir el orden.
 */
/** Sumersión (m bajo la lámina) para EMPEZAR a nadar. Debe ser MENOR que SWIM_FLOAT_DEPTH (ver invariante). */
export const WATER_ENTER_DEPTH = 1.1;
/** Sumersión para DEJAR de nadar. MENOR que la de entrada = HISTÉRESIS: sin esto, en la orilla el modo
 *  oscilaría suelo↔agua cada tick (y con él la animación, la velocidad y el cable). */
export const WATER_EXIT_DEPTH = 0.9;
/** Línea de FLOTACIÓN: a cuántos m bajo la lámina reposan los pies → la cabeza queda FUERA (nado superficial).
 *  Al flotar aquí la sumersión es 1.25 > ENTER (1.1) ⇒ el estado se SOSTIENE solo: aunque `swimming` se resetee,
 *  se re-entra en el acto. Esa es la propiedad que faltaba. */
export const SWIM_FLOAT_DEPTH = 1.25;
/**
 * Muelle de flotación hacia la línea (m/s² por m de error) y su amortiguación (1/s). Juntos forman un
 * OSCILADOR: ÿ = −k·(y − flotación) − c·ẏ. La única cifra que importa es el RATIO DE AMORTIGUACIÓN
 *   ζ = c / (2·√k)
 * ⚠️ ζ < 1 = SUBAMORTIGUADO ⇒ el jugador OSCILA (se hunde y vuelve a subir, sin parar): fue un bug real —
 * con k=30 y c=6 daba ζ=0.55 y Carlos veía el avatar «brincando». Y no se asienta solo, porque la
 * reconciliación lo re-excita 20 veces por segundo. Por eso este par se elige para ζ ≥ 1 (crítico o
 * ligeramente sobreamortiguado): llega a la línea de flotación y SE QUEDA, sin rebote de corcho.
 * Hoy: ζ = 10 / (2·√20) = 1.12. `movement.test.ts` tiene un guardrail que ROMPE si ζ baja de 1.
 */
export const SWIM_BUOYANCY = 20;
export const SWIM_VDRAG = 10;
/** Clamp DURO de la velocidad vertical en agua (m/s): ni una zambullida balística ni un géiser. Determinista. */
export const SWIM_VMAX = 3;
/** Impulso del EXIT-HOP (m/s): saltar EN el agua no hace nada (flotando no estás grounded, D116), salvo en la
 *  ORILLA — donde da este empujoncito para salir por el labio en vez de quedarse pegado al borde. */
export const EXIT_HOP_SPEED = 4.5;
/** Profundidad de agua (m) bajo la cual el salto cuenta como EXIT-HOP (estás haciendo pie en la orilla). */
export const EXIT_HOP_MAX_DEPTH = 1.8;
/**
 * Semilla global del mundo por defecto (contrato cliente↔servidor). El server la lee de `WORLD_SEED`
 * y la propaga en `WELCOME`; el cliente deriva de ella la altura del terreno (`@polyheim/terrain`).
 */
export const DEFAULT_WORLD_SEED = 1337;

/** Anti-cheat / anti-flood de inputs (server-authoritative). */
export const MAX_QUEUED_INPUTS = 120; // techo de la cola de inputs por entidad (descarta flood)
export const MAX_INPUT_DT_S = 0.1; // dt máximo admitido por input (100 ms) — clampa teleport por dt inflado
/**
 * Anti speed-hack por TOKEN BUCKET de tiempo simulado (QA M5; reemplaza el presupuesto por tick).
 * Cada tick la entidad gana `TICK · SIM_BANK_REFILL_RATE` segundos de crédito (cap abajo); `step()`
 * procesa inputs EN ORDEN mientras alcance el crédito y DEJA el resto en cola (ackea SOLO lo
 * procesado). Así: (1) un hitch/ráfaga TCP honesta (~0.3 s de inputs de golpe) NO se descarta —
 * se difiere 1-2 ticks y la predicción del cliente coincide sin snap; (2) un tramposo que manda
 * dt inflado sostenido queda acotado a ~1.05× tiempo real (antes sostenía 2×).
 */
export const SIM_BANK_CAP_S = 0.25; // absorbe ráfagas honestas (hitch de GC/tab) sin descartar
export const SIM_BANK_REFILL_RATE = 1.05; // margen de reloj: jitter honesto no acumula retraso

/** Instancias. */
export const INSTANCE_CAPACITY = 12; // techo del hub en Fase 0

/**
 * AOI (interest management, docs/05 §5.3). D147 (S10): 40/45 → 320/352 (cifra elegida por Carlos;
 * a 40 m los jugadores desaparecían «demasiado cerca»). La histéresis del 10 % evita el parpadeo
 * en el borde. El server EMITE ENTITY_JOIN/ENTITY_LEAVE POR VIEWER al cruzar estos radios
 * (spawn/despawn de remotos en cliente).
 */
export const AOI_ENTER_M = 320;
export const AOI_EXIT_M = 352;
/** Presupuesto de red objetivo por jugador/tick (docs/05 §5.4). */
export const AOI_BUDGET_BYTES = 1500;

/** Salud de conexión (alineado a docs/05 §2.2: ping 5s, timeout 15s, gracia 30s). */
export const PING_INTERVAL_MS = 5000; // heartbeat WS: cada cuánto se hace ping
export const CONNECTION_TIMEOUT_MS = 15000; // sin señal del cliente por este tiempo → terminar (3 pings)
export const HELLO_TIMEOUT_MS = 5000; // un socket sin HELLO válido en este plazo se cierra (anti recurso/auth)
export const RECONNECT_GRACE_MS = 30000; // la entidad se conserva tras una caída para permitir resume

/** Tope de tamaño del payload de signaling de voz (SDP/ICE) — anti amplificación/DoS. */
export const MAX_VOICE_PAYLOAD_BYTES = 16384;

/** Id del mundo compartido por defecto (F1). Contrato cliente↔servidor (no repetir el literal). */
export const DEFAULT_WORLD_ID = 'polyheim';

/**
 * Claves de sessionStorage (POR PESTAÑA) que el cliente del mundo usa para re-adoptar su entidad
 * tras un reload (resume token) y conservar su handle anónimo. Centralizadas para que cualquier
 * módulo (debug, tests) use las mismas, no literales sueltos.
 */
export const RESUME_TOKEN_STORAGE_KEY = 'polyheim.resumeToken';
export const HANDLE_STORAGE_KEY = 'polyheim.handle';

/**
 * World ticket (JWT HS256 efímero, docs/05 §2.1). Contrato CRUZADO: lo FIRMA apps/api y lo
 * VERIFICA world-server, así que estos valores DEBEN vivir una sola vez (si se desincronizan,
 * los tickets se rechazan en silencio).
 */
export const WORLD_TICKET_TTL_S = 60;
export const WORLD_TICKET_TTL_MS = WORLD_TICKET_TTL_S * 1000;
/** Secreto de DEV — fallback compartido entre emisor y verificador. En prod va por env. */
export const DEV_WORLD_TICKET_SECRET = 'osia-dev-ticket-secret-change-me';
/** Longitud mínima del secreto en producción (anti fuerza bruta del HS256). */
export const WORLD_TICKET_MIN_SECRET_LEN = 32;

/** Claims firmados en el world ticket. */
export type WorldTicketClaims = {
  handle: string;
  worldId: string;
  /** Cuenta del residente (Fase 1; ausente en el self-issue anónimo de Fase 0). */
  accountId?: string;
  /** Acento del pasaporte (S1.8-H2): viaja en el ticket para que el world-server lo difunda sin DB. */
  accentColor?: string;
};
