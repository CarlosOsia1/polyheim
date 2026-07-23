/**
 * Instancia (room) del mundo (S0.4-H3). Fase 0: un único Hub.
 *
 * La instancia es DUEÑA de su simulación: `step()` drena los inputs y aplica el MISMO
 * `applyMovement` de @polyheim/shared (autoritativo). También resuelve el AOI (interest
 * management) por viewer con histéresis, para filtrar qué entidades viajan en cada DELTA.
 */

import {
  applyMovement,
  INSTANCE_CAPACITY,
  AOI_ENTER_M,
  AOI_EXIT_M,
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
} from '@polyheim/shared';
import { treeCollidersNearInto } from '@polyheim/terrain';

/** Input encolado del cliente (con su propio dt) — el tick los drena en orden de seq. `sprint`
 *  opcional (ausente = caminar) como en MoveInput; el handler siempre lo fija desde el INPUT. */
export type QueuedInput = { seq: number; f: number; r: number; yaw: number; dt: number; sprint?: boolean; jump?: boolean };

export type EntityRuntime = {
  state: EntityState;
  inputs: QueuedInput[]; // COLA de inputs pendientes (por seq); se procesa hasta el crédito por tick
  lastSeq: number; // último seq PROCESADO = ackSeq → reconciliación con input replay
  simBank: number; // crédito de tiempo simulado (token bucket anti speed-hack, QA M5)
  token: string; // resume token: re-adoptar la entidad en una reconexión (grace window)
  disconnected: boolean; // true mientras espera reconexión (no la borramos de inmediato)
  voiceFlags: number; // último estado de voz (mic/hablando/sordo) → sync al que entra
  // La gracia de coyote/buffer del salto (airTime/jumpBuffer/jumpHeld) vive en `state` (EntityState) y VIAJA
  // por red desde v11 (D115 P4): la reconciliación del cliente la siembra del ANCLA en vez de reconstruir
  // Infinity → sin pop cuando el ancla está en el aire. `grounded` se sigue derivando cada tick; y/vy también viajan.
};

const AOI_ENTER_SQ = AOI_ENTER_M * AOI_ENTER_M;
const AOI_EXIT_SQ = AOI_EXIT_M * AOI_EXIT_M;
/** Radio (m) para juntar árboles-obstáculo alrededor del jugador (cubre el paso de un input + el alcance
 *  de colisión; con caché por chunk es barato). Los árboles del mundo son SÓLIDOS igual que los del claro. */
const COLLIDER_CULL_M = 3;
/** Cerca del origen se añaden también los obstáculos del CLARO (bosque curado + monolito); lejos no aplican. */
const CLARO_OBSTACLE_RANGE_SQ = 60 * 60;

export class Instance {
  readonly id: string;
  readonly entities = new Map<EntityId, EntityRuntime>();
  /** viewerId → ids de entidades actualmente visibles para ese viewer (AOI con histéresis). */
  private readonly visible = new Map<EntityId, Set<EntityId>>();
  // Reutilizado en step() (cero asignaciones/tick). v10: incluye el eje vertical + caché de coyote/buffer;
  // el salto/gravedad solo se activan si hay `sampler` (prod) — sin él (tests), la sim ignora `y` (2.5D).
  private readonly scratch: MoveState = { x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, grounded: true, airTime: 0, jumpBuffer: Infinity, jumpHeld: false, swimming: false };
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
    const rt: EntityRuntime = {
      state: { id, handle, accentColor, x: spawn.x, z: spawn.z, yaw: 0, vx: 0, vz: 0, y, vy: 0, grounded: true, airTime: 0, jumpBuffer: Infinity, jumpHeld: false, swimming: false },
      inputs: [],
      lastSeq: 0,
      simBank: SIM_BANK_CAP_S, // arranca lleno: los primeros inputs entran sin espera
      token,
      disconnected: false,
      voiceFlags: 0,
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
    for (const rt of this.entities.values()) {
      // Refill del crédito de simulación SIEMPRE (aunque no haya inputs): el bucket sigue el reloj
      // del server, no la llegada de paquetes.
      rt.simBank = Math.min(SIM_BANK_CAP_S, rt.simBank + (TICK_MS / 1000) * SIM_BANK_REFILL_RATE);
      if (rt.inputs.length === 0) continue; // sin inputs este tick → la entidad no avanza
      rt.inputs.sort((a, b) => a.seq - b.seq);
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
      }
    }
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
   * estado autoritativo para reconciliar) + las visibles por AOI. En F0 el claro entero
   * cae dentro del AOI, así que no excluye a nadie; el mecanismo queda listo para hubs llenos.
   */
  visibleDeltaFor(viewerId: EntityId): DeltaEntity[] {
    const set = this.visible.get(viewerId);
    // Reutiliza el buffer + los objetos DeltaEntity (cero asignaciones/tick con roster estable, §7).
    // El consumidor (loop: encode) lee el array SINCRÓNICAMENTE antes de la próxima llamada.
    const out = this.deltaScratch;
    let n = 0;
    for (const e of this.entities.values()) {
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
          slot.airTime = e.state.airTime; // gracia del salto (v11)
          slot.jumpBuffer = e.state.jumpBuffer;
          slot.jumpHeld = e.state.jumpHeld;
        }
        n++;
      }
    }
    out.length = n; // recorta al conteo real (mantiene la capacidad para el siguiente tick)
    return out;
  }
}
