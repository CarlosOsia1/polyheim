/**
 * Instancia (room) del mundo (S0.4-H3). Fase 0: un único Hub.
 *
 * La instancia es DUEÑA de su simulación: `step()` drena los inputs y aplica el MISMO
 * `applyMovement` de @polyheim/shared (autoritativo). También resuelve el AOI (interest
 * management) por viewer con histéresis, para filtrar qué entidades viajan en cada DELTA.
 */

import {
  applyMovement,
  ActionKind,
  actionDone,
  canChainInto,
  nextChainAction,
  DEFAULT_WEAPON,
  STAMINA_MAX,
  INSTANCE_CAPACITY,
  AOI_ENTER_M,
  AOI_EXIT_M,
  MAX_QUEUED_INPUTS,
  MAX_INPUT_DT_S,
  SIM_BANK_CAP_S,
  SIM_BANK_REFILL_RATE,
  TICK_MS,
  WORLD_OBSTACLES,
  type EntityId,
  type EntityState,
  type DeltaEntity,
  type HeightSampler,
  type WaterSampler,
  type MoveState,
  type Obstacle,
  type WeaponDef,
} from '@polyheim/shared';
import { treeCollidersNearInto } from '@polyheim/terrain';

/** Input encolado del cliente (con su propio dt) — el tick los drena en orden de seq. `sprint`
 *  opcional (ausente = caminar) como en MoveInput; el handler siempre lo fija desde el INPUT. */
export type QueuedInput = { seq: number; f: number; r: number; yaw: number; dt: number; sprint?: boolean; jump?: boolean; dash?: boolean };

export type EntityRuntime = {
  state: EntityState;
  inputs: QueuedInput[]; // COLA de inputs pendientes (por seq); se procesa hasta el crédito por tick
  lastSeq: number; // último seq PROCESADO = ackSeq → reconciliación con input replay
  /** Seq más ALTO encolado (D148): dedup O(1) del INPUT_BUNDLE redundante que llega por el canal
   *  no-confiable (cada bundle re-manda los últimos inputs; los ya vistos se descartan aquí). */
  maxQueuedSeq: number;
  simBank: number; // crédito de tiempo simulado (token bucket anti speed-hack, QA M5)
  token: string; // resume token: re-adoptar la entidad en una reconexión (grace window)
  disconnected: boolean; // true mientras espera reconexión (no la borramos de inmediato)
  voiceFlags: number; // último estado de voz (mic/hablando/sordo) → sync al que entra
  /** ¿El estado cambió desde el último DELTA difundido? (D148, delta-skip): un jugador quieto NO
   *  viaja cada tick — el keepalive de 1 Hz lo refresca. ACUMULA entre steps (catch-up) y lo limpia
   *  el loop tras difundir (`clearDirty`). Nace true (el primer DELTA siempre lo lleva). */
  dirty: boolean;
  /** HISTORIAL de posiciones (D148, fundación de lag compensation / favor-the-defender G6): anillo
   *  de las últimas HISTORY_LEN posiciones (una por tick). F2 validará golpes REBOBINANDO al blanco
   *  a lo que el atacante veía (interp delay + RTT/2, cap LAG_COMP_MAX_MS) — patrón Valve/Overwatch. */
  history: { t: number; x: number; z: number; y: number }[];
  historyHead: number; // índice del PRÓXIMO slot a escribir (el anillo pisa el más viejo)
  /** CADENA LIGERA (F2·A, D155/D156/A7): posición del PRÓXIMO golpe + instante (simTime, ms) en que la
   *  cadena reinicia si no se ataca (persistencia `weapon.chainWindowMs`). Server-only. */
  chainPos: number;
  chainDeadlineMs: number;
  /** ARMA equipada (F2·A: la misma para todos, DEFAULT_WEAPON; la selección por jugador llega en F3). */
  weapon: WeaponDef;
  /** simTime (ms) del último ataque aceptado — para el cooldown mínimo entre golpes (`weapon.slashCooldownMs`). */
  lastAttackMs: number;
  /** simTime (ms) del último FUERTE — para su CD propio (`attacks[HEAVY].cooldownMs`). */
  lastHeavyMs: number;
  // La gracia de coyote/buffer del salto (airTime/jumpBuffer/jumpHeld) vive en `state` (EntityState) y VIAJA
  // por red desde v11 (D115 P4): la reconciliación del cliente la siembra del ANCLA en vez de reconstruir
  // Infinity → sin pop cuando el ancla está en el aire. `grounded` se sigue derivando cada tick; y/vy también viajan.
};

const AOI_ENTER_SQ = AOI_ENTER_M * AOI_ENTER_M;
const AOI_EXIT_SQ = AOI_EXIT_M * AOI_EXIT_M;
/** Largo del anillo de historial de lag compensation (D148): 32 ticks a 20 Hz = 1.6 s — cubre el
 *  rewind máximo (LAG_COMP_MAX_MS) con margen. Preasignado por entidad (cero alloc por tick). */
const HISTORY_LEN = 32;
/** Cap del rewind de lag compensation (ms) — estándar de la industria (Source ~200-250 ms): más allá,
 *  el favor-the-defender castigaría a los demás por un ping extremo. Lo usará el combate (F2). */
export const LAG_COMP_MAX_MS = 250;
/** Radio (m) para juntar árboles-obstáculo alrededor del jugador (cubre el paso de un input + el alcance
 *  de colisión; con caché por chunk es barato). Los árboles del mundo son SÓLIDOS igual que los del claro. */
const COLLIDER_CULL_M = 3;
/** Cerca del origen se añaden también los obstáculos del CLARO (bosque curado + monolito); lejos no aplican. */
const CLARO_OBSTACLE_RANGE_SQ = 60 * 60;

export class Instance {
  readonly id: string;
  readonly entities = new Map<EntityId, EntityRuntime>();
  /** Reloj de simulación (ms; avanza TICK_MS por step): timeline del historial de lag comp (D148). */
  private simTimeMs = 0;
  /** viewerId → ids de entidades actualmente visibles para ese viewer (AOI con histéresis). */
  private readonly visible = new Map<EntityId, Set<EntityId>>();
  // Reutilizado en step() (cero asignaciones/tick). v10: incluye el eje vertical + caché de coyote/buffer;
  // el salto/gravedad solo se activan si hay `sampler` (prod) — sin él (tests), la sim ignora `y` (2.5D).
  private readonly scratch: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, grounded: true, airTime: 0, jumpBuffer: Infinity, jumpHeld: false, swimming: false, stamina: STAMINA_MAX, dashT: 0 };
  /** Buffer reutilizado por visibleDeltaFor (§7: cero asignaciones/tick con roster estable). */
  private readonly deltaScratch: DeltaEntity[] = [];
  /** Muestreador de altura del mundo (F4 S4.1): la sim 2.5D lo usa para el freno de pendiente.
   *  Inyectado (DIP); ausente en tests → locomoción 2D pura (sin freno). */
  private readonly sampler?: HeightSampler;
  /** Agua (P3, D46/D116): FUENTE ÚNICA `waterLevelAt` inyectada (DIP). Sin ella (tests) el nado no existe y la
   *  sim se comporta EXACTAMENTE como antes — opt-in, igual que el salto. */
  private readonly water?: WaterSampler;
  /** Semilla del mundo (F4 S4.2-H4c): para juntar los árboles-obstáculo. Ausente en tests → sin árboles. */
  private readonly seed?: number;
  /** Buffer reutilizado de obstáculos por input (§7: cero asignaciones/tick). */
  private readonly obstacleScratch: Obstacle[] = [];

  constructor(id: string, sampler?: HeightSampler, seed?: number, water?: WaterSampler) {
    this.id = id;
    this.sampler = sampler;
    this.water = water;
    this.seed = seed;
  }

  /** Obstáculos alrededor de (x,z): árboles del mundo (sólidos) + los del CLARO cerca del origen. Reusa
   *  `obstacleScratch` (sin asignar). Si no hay semilla (tests), cae a los estáticos del claro. */
  private obstaclesAround(x: number, z: number): readonly Obstacle[] {
    if (this.seed === undefined) return WORLD_OBSTACLES;
    const os = this.obstacleScratch;
    os.length = 0;
    if (x * x + z * z < CLARO_OBSTACLE_RANGE_SQ) for (const o of WORLD_OBSTACLES) os.push(o);
    treeCollidersNearInto(os, this.seed, x, z, COLLIDER_CULL_M);
    return os;
  }

  get full(): boolean {
    return this.entities.size >= INSTANCE_CAPACITY;
  }

  add(
    id: EntityId,
    handle: string,
    accentColor: string,
    spawn: { x: number; z: number },
    token: string,
  ): EntityRuntime {
    // v10: nace PEGADO al terreno (y = altura del suelo si hay sampler; 0 en tests 2D), grounded.
    const y = this.sampler ? this.sampler(spawn.x, spawn.z) : 0;
    // Anillo de historial preasignado y sembrado con el spawn (D148): consultable desde el tick 1.
    const history: EntityRuntime['history'] = [];
    for (let i = 0; i < HISTORY_LEN; i++) history.push({ t: this.simTimeMs, x: spawn.x, z: spawn.z, y });
    const rt: EntityRuntime = {
      state: { id, handle, accentColor, x: spawn.x, z: spawn.z, yaw: 0, vx: 0, vz: 0, y, vy: 0, grounded: true, airTime: 0, jumpBuffer: Infinity, jumpHeld: false, swimming: false, actionKind: ActionKind.NONE, actionElapsedMs: 0, stamina: STAMINA_MAX, dashT: 0 },
      inputs: [],
      lastSeq: 0,
      maxQueuedSeq: 0,
      simBank: SIM_BANK_CAP_S, // arranca lleno: los primeros inputs entran sin espera
      token,
      disconnected: false,
      voiceFlags: 0,
      dirty: true,
      history,
      historyHead: 0,
      chainPos: 0,
      chainDeadlineMs: 0,
      weapon: DEFAULT_WEAPON,
      lastAttackMs: 0,
      lastHeavyMs: 0,
    };
    this.entities.set(id, rt);
    return rt;
  }

  remove(id: EntityId): void {
    this.entities.delete(id);
    this.visible.delete(id);
    for (const set of this.visible.values()) set.delete(id);
  }

  /** Altura del terreno en (x,z) (v10): la usa el resume para re-pegar al suelo una entidad reubicada
   *  por posición corrupta. Sin sampler (tests) → 0, coherente con la sim 2.5D. */
  groundHeight(x: number, z: number): number {
    return this.sampler ? this.sampler(x, z) : 0;
  }

  /** Avanza la simulación un tick: procesa inputs por entidad hasta el crédito del token bucket. */
  step(): void {
    this.simTimeMs += TICK_MS;
    for (const rt of this.entities.values()) {
      // Refill del crédito de simulación SIEMPRE (aunque no haya inputs): el bucket sigue el reloj
      // del server, no la llegada de paquetes.
      rt.simBank = Math.min(SIM_BANK_CAP_S, rt.simBank + (TICK_MS / 1000) * SIM_BANK_REFILL_RATE);
      if (rt.inputs.length === 0) continue; // sin inputs este tick → la entidad no avanza
      rt.inputs.sort((a, b) => a.seq - b.seq);
      // Delta-skip (D148): foto del estado ANTES de procesar — si nada cambió (jugador quieto que
      // late f=0 a 60 Hz), la entidad NO viaja en el DELTA de este tick (el keepalive 1 Hz cubre).
      const px = rt.state.x;
      const pz = rt.state.z;
      const py = rt.state.y;
      const pyaw = rt.state.yaw;
      const pvx = rt.state.vx;
      const pvz = rt.state.vz;
      const pvy = rt.state.vy;
      const pground = rt.state.grounded;
      const pswim = rt.state.swimming;
      const pjumpHeld = rt.state.jumpHeld; // D151: jumpHeld SÍ cambia en suelo (soltar Espacio quieto)
      const pstamina = rt.state.stamina; // v15: estamina (regenera → marca dirty durante la regeneración)
      const pdashT = rt.state.dashT; // v16: dash restante (corre → marca dirty durante el dash)
      this.scratch.x = rt.state.x;
      this.scratch.z = rt.state.z;
      this.scratch.vx = rt.state.vx;
      this.scratch.vz = rt.state.vz;
      // Eje vertical (v10) + caché de coyote/buffer: se siembran desde el estado autoritativo y la
      // persistencia del runtime, se procesan con la MISMA applyMovement y se escriben de vuelta.
      this.scratch.y = rt.state.y;
      this.scratch.vy = rt.state.vy;
      this.scratch.grounded = rt.state.grounded;
      this.scratch.airTime = rt.state.airTime;
      this.scratch.jumpBuffer = rt.state.jumpBuffer;
      this.scratch.jumpHeld = rt.state.jumpHeld;
      this.scratch.swimming = rt.state.swimming; // v12: modo agua con HISTÉRESIS → se persiste, no se re-deriva
      this.scratch.stamina = rt.state.stamina; // v15: estamina (D28) — la sim la drena/regenera
      this.scratch.dashT = rt.state.dashT; // v16: dash (D10) — la sim lo arranca/corre
      // Procesa inputs EN ORDEN con su propio dt (igual que el replay del cliente) MIENTRAS alcance
      // el crédito; lo que no alcanza QUEDA en cola para el próximo tick y NO se ackea (QA M5).
      // Honesto con hitch/ráfaga TCP: nada se descarta (se difiere 1-2 ticks, sin snap). Tramposo
      // con dt inflado sostenido: acotado a ~SIM_BANK_REFILL_RATE× tiempo real (antes sostenía 2×).
      let used = 0;
      for (const inp of rt.inputs) {
        if (inp.dt > rt.simBank) break; // sin crédito: este y los siguientes esperan al refill
        rt.simBank -= inp.dt;
        // Obstáculos alrededor de la posición ACTUAL (por input: cubre ráfagas de reconexión sin que el
        // jugador atraviese un árbol que estaba fuera del cull al empezar el tick).
        applyMovement(this.scratch, inp, inp.dt, this.obstaclesAround(this.scratch.x, this.scratch.z), this.sampler, this.water);
        rt.lastSeq = inp.seq; // ackSeq = último seq PROCESADO
        rt.state.yaw = inp.yaw;
        used++;
      }
      if (used > 0) {
        // Conserva el excedente al frente de la cola SIN asignar (§7): compacta in-place.
        if (used < rt.inputs.length) rt.inputs.copyWithin(0, used);
        rt.inputs.length -= used;
        rt.state.x = this.scratch.x;
        rt.state.z = this.scratch.z;
        rt.state.vx = this.scratch.vx;
        rt.state.vz = this.scratch.vz;
        rt.state.y = this.scratch.y ?? rt.state.y;
        rt.state.vy = this.scratch.vy ?? 0;
        rt.state.grounded = this.scratch.grounded ?? true;
        rt.state.airTime = this.scratch.airTime ?? 0;
        rt.state.jumpBuffer = this.scratch.jumpBuffer ?? Infinity;
        rt.state.jumpHeld = this.scratch.jumpHeld ?? false;
        rt.state.swimming = this.scratch.swimming ?? false;
        rt.state.stamina = this.scratch.stamina ?? rt.state.stamina; // v15: estamina
        rt.state.dashT = this.scratch.dashT ?? 0; // v16: dash restante
        // Dirty ACUMULA hasta el próximo DELTA difundido (clearDirty) — con catch-up de varios steps
        // por difusión, un cambio en el step 1 no se pierde si el step 2 quedó quieto. (airTime/
        // jumpBuffer no se comparan: solo cambian en el aire, y en el aire y/vy cambian sí o sí.)
        // ⭐ D151 (bug del delta-skip): jumpHeld SÍ debe compararse — soltar Espacio estando quieto y
        // aterrizado lo cambia true→false SIN tocar ningún otro campo → sin esto el DELTA se saltaba y
        // `serverSelf.jumpHeld` quedaba rancio en el cliente (el flanco de un re-salto no se predecía).
        rt.dirty =
          rt.dirty ||
          rt.state.x !== px ||
          rt.state.z !== pz ||
          rt.state.y !== py ||
          rt.state.yaw !== pyaw ||
          rt.state.vx !== pvx ||
          rt.state.vz !== pvz ||
          rt.state.vy !== pvy ||
          rt.state.grounded !== pground ||
          rt.state.swimming !== pswim ||
          rt.state.jumpHeld !== pjumpHeld ||
          rt.state.stamina !== pstamina ||
          rt.state.dashT !== pdashT;
      }
    }
    // Historial de lag comp (D148): UNA posición por tick y por entidad, DESPUÉS de simular (el
    // slot t=N guarda el estado que el tick N produjo — lo que un cliente puede haber VISTO).
    // También quieto: el rewind de F2 debe encontrar el instante aunque el blanco no se moviera.
    for (const rt of this.entities.values()) {
      // ── ACCIÓN de combate (F2·A, D154): la acción progresa CADA tick, haya o no inputs (una vez
      //    empezada corre sola). Avanza en ms (TICK_MS) y vuelve a NONE al superar su duración total.
      //    Mientras está en curso, la entidad viaja en el DELTA (dirty) para que el cliente vea el swing
      //    avanzar. La FASE (startup/active/recovery) se deriva en cliente/servidor con actionPhaseAt.
      //    (F2·B: el arranque sub-tick por timestamp del input + la resolución de golpes en la fase ACTIVE.)
      if (rt.state.actionKind !== ActionKind.NONE) {
        rt.state.actionElapsedMs += TICK_MS;
        if (actionDone(rt.weapon, rt.state.actionKind, rt.state.actionElapsedMs)) {
          rt.state.actionKind = ActionKind.NONE;
          rt.state.actionElapsedMs = 0;
        }
        rt.dirty = true;
      }
      const slot = rt.history[rt.historyHead]!;
      slot.t = this.simTimeMs;
      slot.x = rt.state.x;
      slot.z = rt.state.z;
      slot.y = rt.state.y;
      rt.historyHead = (rt.historyHead + 1) % HISTORY_LEN;
    }
  }

  /** Limpia los flags de delta-skip tras DIFUNDIR (D148). La llama el loop, no step(). */
  clearDirty(): void {
    for (const rt of this.entities.values()) rt.dirty = false;
  }

  /**
   * Encola un input del cliente (D148: PUERTA ÚNICA para el INPUT del WS y el INPUT_BUNDLE del
   * datachannel — misma validación/anti-cheat/dedup vengan por donde vengan). Dedup O(1) por
   * `maxQueuedSeq` (el bundle es REDUNDANTE a propósito: los seqs repetidos caen aquí); clamp del
   * dt (anti speed-hack) y normalización de yaw SIN bucles (un yaw=1e9 con while sería DoS).
   */
  enqueueInput(id: EntityId, msg: { seq: number; f: number; r: number; yaw: number; dtMs: number; sprint?: boolean; jump?: boolean; dash?: boolean }): void {
    const rt = this.entities.get(id);
    if (!rt) return;
    if (msg.seq <= rt.lastSeq || msg.seq <= rt.maxQueuedSeq || rt.inputs.length >= MAX_QUEUED_INPUTS) return;
    const dt = Math.min(MAX_INPUT_DT_S, Math.max(0, msg.dtMs / 1000));
    // ⭐ D151 (determinismo bit a bit): el cliente YA envía el yaw normalizado a (-π, π] y ese MISMO
    // valor vive en su `pending` para el replay. Si cae en rango se PASA TAL CUAL → server y cliente
    // hacen sin/cos del número idéntico (sin el round-trip de atan2 que divergía ~1 ulp). Solo un yaw
    // FUERA de rango (cliente viejo o tramposo) se normaliza como guard anti-trompo — ese cliente
    // divergiría, pero el server es la autoridad. `PI + 1e-6` de holgura para el borde exacto ±π.
    const raw = msg.yaw;
    const yaw = raw >= -Math.PI - 1e-6 && raw <= Math.PI + 1e-6 ? raw : Math.atan2(Math.sin(raw), Math.cos(raw));
    rt.maxQueuedSeq = msg.seq;
    rt.inputs.push({ seq: msg.seq, f: msg.f, r: msg.r, yaw, dt, sprint: msg.sprint, jump: msg.jump, dash: msg.dash });
  }

  /**
   * Encola un ATAQUE de combate (F2·A, D154/D155) — PUERTA ÚNICA, como `enqueueInput`: el server decide
   * la acción y su timing; el cliente solo PIDE (G1/D103: jamás manda daño ni frames). CADENA LIGERA:
   * se acepta si la entidad está libre O cancelando el RECOVERY del golpe actual (`canChainInto`) → clics
   * rápidos fluyen L1→L2→L3; NO se puede cancelar startup/active (respeta el frame-data). La posición de
   * la cadena persiste CHAIN_WINDOW_MS (D31/A7): pasado ese tiempo sin atacar, reinicia en L1. El inicio
   * se difunde sí o sí (`dirty`, delta-skip D148). El fuerte/dash/parry llegan en incrementos siguientes.
   */
  enqueueAttack(id: EntityId, msg: { button: number; dtMs: number }): void {
    const rt = this.entities.get(id);
    if (!rt) return;
    const wpn = rt.weapon;
    if (this.simTimeMs - rt.lastAttackMs < wpn.slashCooldownMs) return; // cooldown mínimo entre golpes
    if (!canChainInto(wpn, rt.state.actionKind, rt.state.actionElapsedMs)) return; // ocupado en startup/active
    let kind: number;
    if (msg.button === 1) {
      // FUERTE (overhead, D159) — se dispara al SOLTAR una carga (el cliente decide ligero/fuerte por
      // duración; el server confía el botón resuelto, como con el ligero). REINICIA la cadena (es el
      // finalizador, Carlos S11). CD propio opcional (wpn.cooldownMs; Filosangre sin CD: el costo es la carga).
      const cd = wpn.attacks[ActionKind.HEAVY]?.cooldownMs ?? 0;
      if (this.simTimeMs - rt.lastHeavyMs < cd) return; // en cooldown (si el arma lo define)
      kind = ActionKind.HEAVY;
      rt.lastHeavyMs = this.simTimeMs;
      rt.chainPos = 0; // el fuerte reinicia la cadena ligera → el próximo ligero es L1
    } else if (msg.button === 0) {
      // LIGERO — avanza la cadena (persistencia + reinicio).
      if (this.simTimeMs > rt.chainDeadlineMs) rt.chainPos = 0; // expiró → reinicia en el 1.º
      const n = nextChainAction(wpn, rt.chainPos);
      kind = n.kind;
      rt.chainPos = n.nextPos;
      rt.chainDeadlineMs = this.simTimeMs + wpn.chainWindowMs;
    } else if (msg.button === 2) {
      // PARRY «Juicio» (D27) — verbo DEFENSIVO independiente: NO toca la cadena, 0 estamina, sin CD propio
      // (el castigo del whiff = su recovery COMPROMETIDO). Conectar-en-red (favor-defensor) llega en F2·B.
      kind = ActionKind.PARRY;
    } else {
      return; // botón no soportado
    }
    rt.state.actionKind = kind;
    rt.state.actionElapsedMs = 0;
    rt.lastAttackMs = this.simTimeMs;
    rt.dirty = true;
  }

  /**
   * Posición de una entidad hace `ageMs` milisegundos (D148 — la consulta de LAG COMPENSATION que
   * usará el combate F2, favor-the-defender G6): interpola linealmente el anillo de historial en
   * `simTime − ageMs`, con `ageMs` capado a LAG_COMP_MAX_MS y al fondo del anillo. `out` se muta
   * (cero asignaciones). Devuelve false si la entidad no existe.
   */
  stateAt(id: EntityId, ageMs: number, out: { x: number; z: number; y: number }): boolean {
    const rt = this.entities.get(id);
    if (!rt) return false;
    const age = Math.min(Math.max(0, ageMs), LAG_COMP_MAX_MS);
    const targetT = this.simTimeMs - age;
    // El anillo va del más viejo (head) al más nuevo (head−1). Busca el par que encierra targetT.
    let prev: EntityRuntime['history'][number] | null = null;
    for (let i = 0; i < HISTORY_LEN; i++) {
      const s = rt.history[(rt.historyHead + i) % HISTORY_LEN]!;
      if (s.t >= targetT) {
        if (prev === null || s.t === prev.t) {
          out.x = s.x;
          out.z = s.z;
          out.y = s.y;
        } else {
          const k = (targetT - prev.t) / (s.t - prev.t);
          out.x = prev.x + (s.x - prev.x) * k;
          out.z = prev.z + (s.z - prev.z) * k;
          out.y = prev.y + (s.y - prev.y) * k;
        }
        return true;
      }
      prev = s;
    }
    // targetT es MÁS nuevo que todo el anillo (edge: aún sin steps): estado actual.
    out.x = rt.state.x;
    out.z = rt.state.z;
    out.y = rt.state.y;
    return true;
  }

  /**
   * Recalcula el AOI por viewer (histéresis: entra a AOI_ENTER, sale a AOI_EXIT) y REPORTA las
   * transiciones (D147): `onEnter`/`onExit` se invocan al cruzar el radio, para que el loop envíe
   * ENTITY_JOIN/ENTITY_LEAVE SOLO a ese viewer. Sin esto, el cliente que dejaba de recibir a un
   * remoto en su DELTA se quedaba con su último sample → un CUERPO CONGELADO en el borde del AOI
   * (bug visto por Carlos). Los callbacks son opcionales (tests puros no los pasan).
   */
  updateVisibility(
    onEnter?: (viewerId: EntityId, target: EntityRuntime) => void,
    onExit?: (viewerId: EntityId, targetId: EntityId) => void,
  ): void {
    // §7: cero asignaciones por tick — se itera el Map directo (el bucle interno muta `this.visible`,
    // no `this.entities`, así que doble-iterar sus values es seguro y evita el spread por tick).
    // Los callbacks solo disparan en TRANSICIONES (raras), no por tick.
    for (const viewer of this.entities.values()) {
      let set = this.visible.get(viewer.state.id);
      if (!set) {
        set = new Set<EntityId>();
        this.visible.set(viewer.state.id, set);
      }
      for (const target of this.entities.values()) {
        if (target.state.id === viewer.state.id) continue;
        const dx = target.state.x - viewer.state.x;
        const dz = target.state.z - viewer.state.z;
        const d2 = dx * dx + dz * dz;
        const inSet = set.has(target.state.id);
        if (d2 <= (inSet ? AOI_EXIT_SQ : AOI_ENTER_SQ)) {
          if (!inSet) {
            set.add(target.state.id);
            onEnter?.(viewer.state.id, target);
          }
        } else if (inSet) {
          set.delete(target.state.id);
          onExit?.(viewer.state.id, target.state.id);
        }
      }
    }
  }

  /**
   * Snapshot para el WELCOME de `viewerId` (D147): SOLO la propia entidad + las que caen dentro de
   * AOI_ENTER, y SIEMBRA el set de visibilidad con ellas (así el updateVisibility del próximo tick
   * no re-emite JOIN de lo que el WELCOME ya entregó). Antes el WELCOME mandaba el hub COMPLETO:
   * un jugador lejano llegaba una vez y jamás se actualizaba → la misma estatua del bug del AOI.
   */
  visibleSnapshotFor(viewerId: EntityId): EntityState[] {
    const viewer = this.entities.get(viewerId);
    if (!viewer) return [];
    let set = this.visible.get(viewerId);
    if (!set) {
      set = new Set<EntityId>();
      this.visible.set(viewerId, set);
    } else set.clear(); // resume: re-sembrar desde cero (el cliente reseteó sus remotos con el WELCOME)
    const out: EntityState[] = [{ ...viewer.state }];
    for (const target of this.entities.values()) {
      if (target.state.id === viewerId) continue;
      const dx = target.state.x - viewer.state.x;
      const dz = target.state.z - viewer.state.z;
      if (dx * dx + dz * dz <= AOI_ENTER_SQ) {
        set.add(target.state.id);
        out.push({ ...target.state });
      }
    }
    return out;
  }

  /**
   * Entidades que van en el DELTA de `viewerId`: siempre la propia (el cliente lee su
   * estado autoritativo para reconciliar) + las visibles por AOI. Con `includeIdle=false`
   * (D148, delta-compression): las visibles SIN cambios desde la última difusión se OMITEN
   * (un jugador quieto no viaja 20 veces/s); el loop pasa true 1 vez/s como keepalive.
   * La PROPIA entidad viaja SIEMPRE (ancla de reconciliación + ackSeq).
   */
  visibleDeltaFor(viewerId: EntityId, includeIdle = true): DeltaEntity[] {
    const set = this.visible.get(viewerId);
    // Reutiliza el buffer + los objetos DeltaEntity (cero asignaciones/tick con roster estable, §7).
    // El consumidor (loop: encode) lee el array SINCRÓNICAMENTE antes de la próxima llamada.
    const out = this.deltaScratch;
    let n = 0;
    for (const e of this.entities.values()) {
      if (e.state.id !== viewerId && !includeIdle && !e.dirty) continue; // delta-skip (D148)
      if (e.state.id === viewerId || !set || set.has(e.state.id)) {
        const slot = out[n];
        if (slot === undefined) {
          out[n] = {
            id: e.state.id,
            x: e.state.x,
            z: e.state.z,
            yaw: e.state.yaw,
            vx: e.state.vx,
            vz: e.state.vz,
            y: e.state.y,
            vy: e.state.vy,
            grounded: e.state.grounded,
            swimming: e.state.swimming, // v12: nado (bit2 de los flags, cero bytes extra)
            airTime: e.state.airTime, // gracia del salto (v11): viaja para reconciliar sin pop
            jumpBuffer: e.state.jumpBuffer,
            jumpHeld: e.state.jumpHeld,
            actionKind: e.state.actionKind, // v14: acción de combate (F2·A, D154)
            actionElapsedMs: e.state.actionElapsedMs,
            stamina: e.state.stamina, // v15: estamina (D28)
            dashT: e.state.dashT, // v16: dash restante (D10)
          };
        } else {
          slot.id = e.state.id;
          slot.x = e.state.x;
          slot.z = e.state.z;
          slot.yaw = e.state.yaw;
          slot.vx = e.state.vx;
          slot.vz = e.state.vz;
          slot.y = e.state.y;
          slot.vy = e.state.vy;
          slot.grounded = e.state.grounded;
          // FIX (D148): faltaba copiar `swimming` en la rama de slot REUSADO — el nado de un remoto
          // viajaba congelado en su valor del primer tick (el cliente no lo usaba… hasta D147).
          slot.swimming = e.state.swimming;
          slot.airTime = e.state.airTime; // gracia del salto (v11)
          slot.jumpBuffer = e.state.jumpBuffer;
          slot.jumpHeld = e.state.jumpHeld;
          slot.actionKind = e.state.actionKind; // v14: acción de combate (F2·A, D154)
          slot.actionElapsedMs = e.state.actionElapsedMs;
          slot.stamina = e.state.stamina; // v15: estamina (D28)
          slot.dashT = e.state.dashT; // v16: dash restante (D10)
        }
        n++;
      }
    }
    out.length = n; // recorta al conteo real (mantiene la capacidad para el siguiente tick)
    return out;
  }
}
