'use client';

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useKeyboardControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  applyMovement,
  ActionKind,
  actionDone,
  canChainInto,
  nextChainAction,
  DEFAULT_WEAPON,
  STAMINA_MAX,
  MAX_INPUT_DT_S,
  WORLD_OBSTACLES,
  WORLD_RADIUS,
  type HeightSampler,
  type WaterSampler,
  type MoveState,
  type Obstacle,
} from '@polyheim/shared';
import { surfaceHeightAt, treeCollidersNearInto, waterLevelAt } from '@polyheim/terrain';
import { getNetClient } from '../net/useNet';
import { isChatTyping } from '../net/store';
import { isMenuOpen } from '../settings/settingsStore';
import { prefersReducedMotion } from './motionPrefs';
import { isGod } from './godMode';
import { stepFlight, FLY_DOUBLE_TAP_MS, type FlyState, type FlyInput } from './flight';
import { zoomedFovDeg, sensScaleForFov, ZOOM_LAMBDA } from './zoom';
import { createAvatarMotionState, stepAvatarMotion, type AvatarParts } from './avatarMotion';
import { applyWeaponPose, applyChargePose } from './avatarCombat';
import { occludedCameraDistance } from './cameraOcclusion';
import { setCameraRay } from './cameraRay';
import { localPlayer } from './localPlayer';
import { swimDebug } from './swimDebug';
import AvatarMesh from './AvatarMesh';
import SwordTrail from './SwordTrail';
import { combatHud } from './CombatHUD';

/**
 * Player — el avatar local de OSIA (S0.3 + S0.5).
 *
 * Movimiento A PIE relativo a la cámara (WASD/flechas), mouse-look estándar
 * (pointer lock). En red (S0.5): predicción LOCAL inmediata + envío de INPUT (intención
 * f/r/yaw, nunca posiciones) UNA VEZ POR FRAME de render + reconciliación suave con el
 * estado autoritativo del servidor (snap solo ante desync grande). El dt se clampa a
 * MAX_INPUT_DT_S antes de predecir Y de enviar (misma cota que el server) para que un
 * tab-switch/stutter no diverja entre predicción y autoridad. Usa la MISMA `applyMovement` (con el
 * mismo `sampler` de altura ligado a `worldSeed`) que el server → predicción 2.5D casi sin error.
 */

export type Controls = 'forward' | 'back' | 'left' | 'right' | 'sprint' | 'jump' | 'dash';

/** El modo god (vuelo creativo, herramienta de DEV): solo se honra en dev o con
 *  VITE_DEBUG_HUD=1. En producción, aunque quedara persistido, se ignora. El zoom
 *  (C) sí es NATIVO y siempre está activo. */
const GOD_ALLOWED = import.meta.env.DEV || import.meta.env.VITE_DEBUG_HUD === '1';

const CAM_DIST = 7.5;
const SENS = 0.0022; // rad por píxel de mouse
const ELEV_MIN = -0.12; // permite bajar la cámara bajo la horizontal (mirar más hacia arriba)
const ELEV_MAX = 1.3;
const FOLLOW_LAMBDA = 14; // suavizado del pivote de cámara
const CAM_RECOVER_LAMBDA = 5; // la cámara ocluida se ACERCA al instante y se re-aleja suave (M4)
const MIN_CAM_DIST = 1.2; // piso: nunca pegada al cuello (near plane lejos del avatar)
/** Zoom (C): al hacer zoom, la cámara se ADELANTA por el rayo de vista hasta casi el ojo del jugador
 *  (dejándolo ~esto detrás) y el avatar se oculta → el telefoto mira el PAISAJE, no al avatar. */
const ZOOM_EYE_BACK = 0.45;

/** Obstáculos alrededor de (x,z): árboles del mundo (sólidos, F4 S4.2-H4c) + los del CLARO cerca del
 *  origen. La MISMA lista que arma el server → predicción = autoridad, sin desync. Reusa un scratch
 *  de módulo (un solo jugador local; §7 sin asignar por frame). */
const COLLIDER_CULL_M = 3;
const CLARO_OBSTACLE_RANGE_SQ = 60 * 60;
const _obstacleScratch: Obstacle[] = [];
function obstaclesAround(seed: number, x: number, z: number): readonly Obstacle[] {
  const os = _obstacleScratch;
  os.length = 0;
  if (x * x + z * z < CLARO_OBSTACLE_RANGE_SQ) for (const o of WORLD_OBSTACLES) os.push(o);
  treeCollidersNearInto(os, seed, x, z, COLLIDER_CULL_M);
  return os;
}
/**
 * Techo de INPUTs por segundo (M4): a ≤60 fps se envía 1 por frame (igual que siempre); en
 * monitores de 120/144 Hz los frames se COALESCEN (dt acumulado + último f/r/yaw) → mismo tiempo
 * simulado con la mitad de paquetes. El tramo aún no enviado se predice como preview local.
 */
const INPUT_SEND_HZ = 60;
const SEND_INTERVAL_S = 1 / INPUT_SEND_HZ;
// Ventana de BUFFER de input de combate (D160, research D114: 0.2–0.5 s): un tap encolado durante un
// lockout que no alcanza a ejecutarse en este tiempo se DESCARTA (no un golpe fantasma tardío). El HOLD
// (clic mantenido) NO expira: el jugador lo sostiene a propósito hasta poder cargar.
const INPUT_BUFFER_MS = 250;

export default function Player() {
  const group = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera);
  const dom = useThree((s) => s.gl.domElement);
  const [, getKeys] = useKeyboardControls<Controls>();
  const net = useRef(getNetClient()).current;
  // Sampler de altura ligado al mundo (F4 S4.1): la MISMA sim 2.5D que el server (freno de pendiente).
  // Closure estable (creada una vez): lee `net.worldSeed` al llamar → cero asignaciones por frame (§7).
  const sampler = useRef<HeightSampler>((x, z) => surfaceHeightAt(net.worldSeed, x, z)).current;
  // Agua (P3, D46/D116): la MISMA fuente única determinista que el server (`waterLevelAt`) → el nado predicho
  // coincide bit a bit con el autoritativo, igual que el salto.
  const water = useRef<WaterSampler>((x, z) => waterLevelAt(net.worldSeed, x, z)?.level ?? null).current;

  const yaw = useRef(0);
  const elev = useRef(0.42);

  const fwd = useRef(new THREE.Vector3()).current;
  const right = useRef(new THREE.Vector3()).current;
  const move = useRef(new THREE.Vector3()).current;
  const pivot = useRef(new THREE.Vector3(0, 0, 6)).current;
  const offset = useRef(new THREE.Vector3()).current;
  const lookAt = useRef(new THREE.Vector3()).current;
  // Estado cinemático reconciliado (server + replay). Con locomoción con peso (M1) el replay parte
  // de la MISMA posición Y velocidad autoritativas; en modo local, la velocidad persiste entre frames.
  // v10 (D115): + eje VERTICAL (y/vy/grounded/coyote/buffer) para predecir el salto igual que el server.
  const recon = useRef<MoveState>({ x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, grounded: true, airTime: 0, jumpBuffer: Infinity, jumpHeld: false, stamina: STAMINA_MAX, dashT: 0 }).current;
  // Animación procedural (M3): partes del cuerpo + estado de la marcha (sin alloc por frame).
  const parts = useRef<AvatarParts>({ outer: null, body: null, cloak: null, spark: null, weapon: null });
  const motion = useRef(createAvatarMotionState()).current;
  // Acción de combate PREDICHA (F2·A, D154/D155): kind + ms transcurridos + estado de CADENA (posición
  // del próximo golpe + deadline de persistencia). Se predice LOCAL para feedback INMEDIATO (como el
  // movimiento); el server la resuelve autoritativo con la MISMA lógica pura (canChainInto/nextChainAction).
  const action = useRef({ kind: ActionKind.NONE as number, elapsedMs: 0, chainPos: 0, chainDeadline: 0, lastAttack: 0, lastHeavy: 0 }).current;
  // CARGA por MANTENER el clic izq (D159, F2·A): al presionar arranca (muestra el arma quieta); al SOLTAR se
  // decide ligero (soltar antes de `chargeMs`) o fuerte (soltar después). Es anticipación VISUAL local: el
  // server solo recibe el ATTACK ya resuelto al soltar (research D114, refutada la FSM-de-carga-en-server).
  const charge = useRef({ active: false, startMs: 0, nextLight: ActionKind.LIGHT1 as number }).current;
  // BUFFER de input de combate (D160): el clic se guarda como INTENCIÓN CRUDA y se DRENA por frame en cuanto
  // el personaje puede actuar (`canChainInto`) → permisivo con los timings (research D114: buffer 0.2–0.5 s).
  // Mantener el clic durante un ligero SÍ arranca la carga al terminar; un tap durante el lockout se ENCOLA.
  // leftPressMs/leftReleaseMs = −1 sin intención pendiente. parryMs = −1 sin parry en cola.
  const combatIn = useRef({ leftDown: false, leftPressMs: -1, leftReleaseMs: -1, parryMs: -1 }).current;
  // Input a tasa fija (M4): dt acumulado aún no enviado + preview local de ese tramo.
  const sendAccum = useRef(0);
  const preview = useRef<MoveState>({ x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, grounded: true, airTime: 0, jumpBuffer: Infinity, jumpHeld: false, stamina: STAMINA_MAX, dashT: 0 }).current;
  const inputScratch = useRef({ f: 0, r: 0, yaw: 0, sprint: false, jump: false, dash: false }).current; // §7: sin literales por frame
  // Cámara con oclusión (M4): rayo mirada→cámara y distancia suavizada.
  const camRay = useRef(new THREE.Vector3()).current;
  const camDist = useRef(CAM_DIST);
  const viewDir = useRef(new THREE.Vector3()).current; // dirección de vista (cámara→escena) para el zoom
  // Modo god / vuelo creativo LOCAL (panel de TEST): estado cinemático desacoplado del servidor.
  const local = useRef<FlyState>({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }).current;
  const flyInput = useRef<FlyInput>({ f: 0, r: 0, yaw: 0, up: 0 }).current;
  const flying = useRef(false);
  const wasGod = useRef(false);
  // Salto (v10): flanco de Espacio latido hasta el próximo envío + estado previo de la tecla (para el edge).
  const jumpQueued = useRef(false);
  const prevJumpKey = useRef(false);
  // Dash (v16, D10): flanco de la tecla de dash (Q) latido hasta el próximo envío + estado previo (para el edge).
  const dashQueued = useRef(false);
  const prevDashKey = useRef(false);
  // Zoom estilo OptiFine (tecla C, NATIVO): FOV base del canvas + sensibilidad escalada al hacer zoom.
  const zoomHeld = useRef(false);
  const zoomAmt = useRef(0); // 0..1 suavizado: gobierna FOV, adelanto de cámara y ocultado del avatar
  const baseFov = useRef(0);
  const sensScale = useRef(1);

  // Mouse-look estándar con pointer lock (clic captura, ESC suelta).
  useEffect(() => {
    const requestLock = () => {
      if (document.pointerLockElement === dom) return;
      // requestPointerLock rechaza con SecurityError si se llama justo tras salir
      // del lock (cooldown del navegador); lo ignoramos (funciona al siguiente clic).
      const req = dom.requestPointerLock() as unknown;
      if (req && typeof (req as { catch?: unknown }).catch === 'function') {
        (req as Promise<void>).catch(() => {});
      }
    };
    const onMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== dom) return;
      // Con zoom (C) la sensibilidad baja en proporción → apuntar preciso, como OptiFine.
      const s = SENS * sensScale.current;
      yaw.current -= e.movementX * s;
      elev.current = THREE.MathUtils.clamp(elev.current + e.movementY * s, ELEV_MIN, ELEV_MAX);
    };
    dom.addEventListener('click', requestLock);
    document.addEventListener('mousemove', onMove);
    return () => {
      dom.removeEventListener('click', requestLock);
      document.removeEventListener('mousemove', onMove);
    };
  }, [dom]);

  // COMBATE (F2·A, D154/D155/D156/D159): clic IZQUIERDO = CARGA por mantener→soltar (soltar antes de
  // `chargeMs` = cadena ligera L1→L4; soltar después = FUERTE overhead, reinicia la cadena) · clic DERECHO
  // = PARRY (al presionar; cancela una carga en curso). El PRIMER clic solo CAPTURA el pointer lock (no
  // ataca). La carga es anticipación VISUAL local (research D114): al SOLTAR se decide y se predice el golpe
  // + se envía el ATTACK ya resuelto (el server valida, G1/D103). Silenciado por chat/menú.
  // Los handlers SOLO registran la INTENCIÓN cruda (D160): no deciden ni disparan aquí (eso lo hace el
  // drenado por frame en useFrame, que reintenta hasta que `canChainInto` deja actuar). Así, presionar
  // durante un ligero no se PIERDE: se encola y sale apenas termina. Silenciado por chat/menú.
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (document.pointerLockElement !== dom) return; // el clic que captura el lock no ataca
      if (isChatTyping() || isMenuOpen()) return;
      const now = performance.now();
      if (e.button === 0) {
        // CLIC IZQUIERDO: intención de ataque. SIEMPRE re-marca el press (el más reciente gana → un hold nunca
        // se pierde detrás de un tap encolado); el estado de «mantenido» lo lleva `leftDown` (físico). El
        // tap intermedio que se pisa al spamear más rápido que la cadena es correcto perderlo (no se puede
        // atacar más rápido que el frame-data). ligero/fuerte se decide al SOLTAR por la duración física.
        combatIn.leftDown = true;
        combatIn.leftPressMs = now;
        combatIn.leftReleaseMs = -1;
      } else if (e.button === 2) {
        combatIn.parryMs = now; // CLIC DERECHO: encola un PARRY (prioridad defensiva; drena antes que el izq)
      }
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        combatIn.leftDown = false; // fin del mantenido físico → el drenado resolverá ligero/fuerte por duración
        combatIn.leftReleaseMs = performance.now();
      }
    };
    const onContextMenu = (e: Event) => e.preventDefault(); // el clic derecho parrea, no abre el menú
    // Perder foco / pointer lock: descarta las intenciones crudas y la carga (ni golpe fantasma ni carga atascada).
    const clearCombatIn = () => {
      combatIn.leftDown = false;
      combatIn.leftPressMs = -1;
      combatIn.leftReleaseMs = -1;
      combatIn.parryMs = -1;
      charge.active = false;
    };
    const onLockChange = () => {
      if (document.pointerLockElement !== dom) clearCombatIn();
    };
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    dom.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('blur', clearCombatIn);
    document.addEventListener('pointerlockchange', onLockChange);
    return () => {
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      dom.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('blur', clearCombatIn);
      document.removeEventListener('pointerlockchange', onLockChange);
    };
  }, [dom, net, action, charge, combatIn]);

  // Teclas NATIVAS extra: C = zoom (mantener, estilo OptiFine); Espacio×2 = volar (solo en modo god).
  useEffect(() => {
    // El chat abierto / menú abierto silencian ambas (no robar la tecla al escribir).
    const typing = (): boolean => isChatTyping() || isMenuOpen();
    // Foco en un control (botón/input): solo bloquea el Espacio (no re-disparar un botón del panel de
    // TEST recién pulsado). El zoom (C) es NATIVO/siempre activo: no lo bloquea el foco de un botón.
    const uiFocused = (): boolean => {
      const el = document.activeElement as HTMLElement | null;
      return !!(
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'BUTTON' ||
          el.isContentEditable)
      );
    };
    let lastSpaceTap = 0;
    const onDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || typing()) return;
      if (e.code === 'KeyC') {
        zoomHeld.current = true;
        return;
      }
      // DEBUG (D152, solo dev): tecla `b` teletransporta al BORDE del mundo para probar la frontera y su
      // visual. El server valida `isProd` (no-op en prod). Se pide en el eje +X, a 25 m dentro del radio.
      if (e.code === 'KeyB' && GOD_ALLOWED && !uiFocused()) {
        net.sendDebugTp(WORLD_RADIUS - 25, 0);
        return;
      }
      if (e.code === 'Space' && GOD_ALLOWED && isGod() && !uiFocused()) {
        const now = performance.now();
        if (now - lastSpaceTap < FLY_DOUBLE_TAP_MS) {
          flying.current = !flying.current;
          local.vy = 0; // arranca/aterriza sin arrastre vertical
          lastSpaceTap = 0;
          e.preventDefault(); // no desplazar la página con el doble Espacio
        } else {
          lastSpaceTap = now;
        }
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyC') zoomHeld.current = false;
    };
    // Al perder el foco / ocultarse la pestaña, el keyup de C NO llega (mismo caso que el push-to-talk
    // de VoiceHUD): soltar el zoom para no quedar con el FOV telefoto atascado al volver.
    const release = () => {
      zoomHeld.current = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', release);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', release);
    };
  }, [local]);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const k = getKeys();

    fwd.set(-Math.sin(yaw.current), 0, -Math.cos(yaw.current));
    right.set(-fwd.z, 0, fwd.x);
    // Input bloqueado mientras se escribe en el chat O el menú de ajustes está abierto: no mover ni rotar.
    const inputLocked = isChatTyping() || isMenuOpen();
    const f = inputLocked ? 0 : (k.forward ? 1 : 0) - (k.back ? 1 : 0);
    const r = inputLocked ? 0 : (k.right ? 1 : 0) - (k.left ? 1 : 0);
    // Sprint (Shift, estilo Minecraft): para todos, sin cooldown. Solo corre al avanzar (lo decide
    // applyMovement con f>0). No mientras se escribe en el chat ni con el menú abierto.
    const sprint = !inputLocked && k.sprint;
    const moving = f !== 0 || r !== 0;
    // Clamp del dt a la MISMA cota que aplica el server (MAX_INPUT_DT_S): tras un tab-switch o
    // stutter, R3F entrega un delta grande; sin clamp, la predicción local avanzaría más que la
    // autoridad (que sí recorta) → snap visible al reconciliar. Clampado, ambos coinciden.
    const dt = Math.min(delta, MAX_INPUT_DT_S);
    const reduced = prefersReducedMotion();
    // Zoom (C): un solo escalar suavizado 0..1 gobierna FOV + adelanto de cámara + ocultado del avatar.
    zoomAmt.current += ((zoomHeld.current ? 1 : 0) - zoomAmt.current) * (reduced ? 1 : 1 - Math.exp(-ZOOM_LAMBDA * delta));
    if (zoomAmt.current < 1e-4) zoomAmt.current = 0;
    // Modo god (vuelo creativo LOCAL, panel de TEST): la simulación del jugador se desacopla del server.
    const god = GOD_ALLOWED && isGod();
    const isFlying = god && flying.current;

    // Salto (v10): flanco de subida de Espacio en modo NORMAL (en god, Espacio VUELA). Se late hasta el
    // próximo envío (sobrevive al coalescing 60→20 Hz); el server valida el suelo → jamás salto aéreo.
    const jumpKeyDown = !inputLocked && !god && k.jump === true;
    if (jumpKeyDown && !prevJumpKey.current) jumpQueued.current = true;
    prevJumpKey.current = jumpKeyDown;
    // Dash (v16, D10): flanco de la tecla de dash (Q), latido hasta el próximo envío (como el salto). En god no dashea.
    const dashKeyDown = !inputLocked && !god && k.dash === true;
    if (dashKeyDown && !prevDashKey.current) dashQueued.current = true;
    prevDashKey.current = dashKeyDown;

    // Heading objetivo del cuerpo: hacia donde se mueve (el giro con damping lo aplica M3 abajo).
    let targetHeading: number | null = null;
    if (moving) {
      move.set(0, 0, 0).addScaledVector(fwd, f).addScaledVector(right, r).normalize();
      targetHeading = Math.atan2(move.x, move.z);
    } else if ((preview.dashT ?? 0) > 0 && Math.hypot(preview.vx, preview.vz) > 0.5) {
      // Dasheando SIN dirección: el avatar debe MIRAR hacia donde dashea (la velocidad del dash). (Carlos, S11)
      targetHeading = Math.atan2(preview.vx, preview.vz);
    } else if (dashQueued.current) {
      // Frame de arranque del dash sin input: aún no hay velocidad → encara el frente de la cámara (= dirección del dash).
      targetHeading = Math.atan2(-Math.sin(yaw.current), -Math.cos(yaw.current));
    }

    // --- INPUT a tasa fija COALESCIDA (M4) → NetClient lo guarda en `pending` ---
    // (también parado, para reportar f=0). El server lo encola y lo drena por tick. El acumulado
    // se capa a MAX_INPUT_DT_S: lo enviado y lo previsto usan EXACTAMENTE el mismo dt.
    sendAccum.current = Math.min(sendAccum.current + dt, MAX_INPUT_DT_S);
    if (sendAccum.current >= SEND_INTERVAL_S - 1e-6) {
      // Al VOLAR (god) se envía input NULO: aparca la entidad del servidor donde despegaste y mantiene
      // viva la conexión (el vuelo es puramente local). A pie o en normal se envía el input real, así el
      // servidor sigue tu posición y los demás jugadores te ven caminar.
      if (isFlying) net.sendInput(0, 0, yaw.current, sendAccum.current, false);
      else {
        net.sendInput(f, r, yaw.current, sendAccum.current, sprint, jumpQueued.current, dashQueued.current);
        jumpQueued.current = false; // el flanco de salto se consume al enviarlo (una pulsación = un salto)
        dashQueued.current = false; // el flanco de dash se consume al enviarlo (una pulsación = un dash)
      }
      sendAccum.current = 0;
    }

    // Posición ABSOLUTA de mundo a renderizar (fp64). La SIMULACIÓN y el RENDER viven ambos en absoluto
    // (D112 — sin floating-origin): el avatar se dibuja en su coord de mundo y Three lo lleva camera-relative
    // por su modelView fp64. `g.position` ES la posición absoluta.
    let absX = 0;
    let absY = 0;
    let absZ = 0;
    if (god) {
      // --- MODO GOD (creativo LOCAL): el jugador se simula en el cliente, desacoplado del server ---
      // Al ENTRAR a god, se siembra el estado local desde la posición renderizada AHORA (= absoluta).
      if (!wasGod.current) {
        local.x = g.position.x;
        local.y = g.position.y;
        local.z = g.position.z;
        local.vx = preview.vx;
        local.vz = preview.vz;
        local.vy = 0;
        flying.current = false;
      }
      if (isFlying) {
        // Vuelo libre (noclip, sin gravedad): WASD horizontal, Espacio sube, Shift baja.
        const up = inputLocked ? 0 : (k.jump ? 1 : 0) - (k.sprint ? 1 : 0);
        flyInput.f = f;
        flyInput.r = r;
        flyInput.yaw = yaw.current;
        flyInput.up = up;
        stepFlight(local, flyInput, dt, surfaceHeightAt(net.worldSeed, local.x, local.z));
      } else {
        // A pie en god: MISMA locomoción con peso/colisión, pegada al relieve (aterrizado). El estado
        // es LOCAL-autoritativo (no se reconcilia con serverSelf) a propósito: así, tras volar lejos,
        // aterrizas DONDE ESTÁS y no te teletransporta al punto de despegue (que el server tiene
        // aparcado). Precio aceptado (herramienta de DEV): en pantallas >60 Hz puede desviarse unos cm
        // del server por el submuestreo del integrador — irrelevante; se re-sincroniza al salir de god.
        inputScratch.f = f;
        inputScratch.r = r;
        inputScratch.yaw = yaw.current;
        inputScratch.sprint = sprint;
        inputScratch.jump = false; // en god-walk no se salta (la altura se re-pega al relieve abajo)
        inputScratch.dash = false; // ni se dashea en god
        // SIN agua a propósito: god-walk es noclip de DEV y re-pega la `y` al relieve justo debajo — pasarle el
        // sampler dejaría `swimming=true` con la altura pisada (estado incoherente). El nado vive en la predicción real.
        applyMovement(local, inputScratch, dt, obstaclesAround(net.worldSeed, local.x, local.z), sampler);
        local.y = surfaceHeightAt(net.worldSeed, local.x, local.z);
      }
      absX = local.x;
      absY = local.y;
      absZ = local.z;
      preview.vx = local.vx;
      preview.vz = local.vz;
    } else {
      // Al SALIR de god, se abandona el vuelo; la reconciliación de abajo re-ancla al servidor.
      if (wasGod.current) flying.current = false;
      // --- posición = estado AUTORITATIVO + REPLAY de los inputs pendientes (Gambetta/Valve) ---
      // El server procesa EXACTAMENTE los mismos inputs (misma applyMovement determinista), así la
      // posición mostrada es la predicción correcta anclada al server: cero rubber-band, sin lag.
      const ss = net.serverSelf;
      if (ss) {
        recon.x = ss.x;
        recon.z = ss.z;
        recon.vx = ss.vx;
        recon.vz = ss.vz;
        // Eje VERTICAL (v10) + GRACIA (v11, D115 P4): ancla el estado autoritativo del salto (y/vy/grounded)
        // Y la gracia de coyote/buffer (airTime/jumpBuffer/jumpHeld), que AHORA VIAJA por red. Antes se
        // reconstruía como Infinity → si el ancla estaba en el aire, el cliente NO predecía el salto de
        // coyote/buffer que el server SÍ ejecutaba → tirón vertical al reconciliar (RTT bajo). Sembrarla del
        // ancla lo mata: la predicción parte del MISMO estado de gracia que el server.
        recon.y = ss.y;
        recon.vy = ss.vy;
        recon.grounded = ss.grounded;
        recon.airTime = ss.airTime;
        recon.jumpBuffer = ss.jumpBuffer;
        recon.jumpHeld = ss.jumpHeld;
        recon.swimming = ss.swimming; // v12: se SIEMBRA del ancla (lleva histéresis: re-derivarla divergiría)
        recon.stamina = ss.stamina; // v15: estamina reconciliada del ancla (como la posición)
        recon.dashT = ss.dashT; // v16: dash reconciliado del ancla (override sin pop)
        for (const inp of net.pending) applyMovement(recon, inp, inp.dt, obstaclesAround(net.worldSeed, recon.x, recon.z), sampler, water);
        // Preview del tramo coalescido AÚN no enviado (M4): continuidad exacta — al enviarse, ese
        // mismo dt entra a `pending` y el preview se vuelve replay. Render de 120/144 Hz suave.
        preview.x = recon.x;
        preview.z = recon.z;
        preview.vx = recon.vx;
        preview.vz = recon.vz;
        preview.y = recon.y;
        preview.vy = recon.vy;
        preview.grounded = recon.grounded;
        preview.swimming = recon.swimming;
        preview.airTime = recon.airTime;
        preview.jumpBuffer = recon.jumpBuffer;
        preview.jumpHeld = recon.jumpHeld;
        preview.stamina = recon.stamina;
        preview.dashT = recon.dashT;
        if (sendAccum.current > 0) {
          inputScratch.f = f;
          inputScratch.r = r;
          inputScratch.yaw = yaw.current;
          inputScratch.sprint = sprint;
          inputScratch.jump = jumpQueued.current; // el flanco aún no enviado se predice YA (salto inmediato)
          inputScratch.dash = dashQueued.current; // el dash aún no enviado se predice YA (dash inmediato)
          // ⚠️ El `water` va SÍ O SÍ aquí: este paso es el que produce la `y` RENDERIZADA (`absY = preview.y`).
          // Sin él, el preview corre la rama SUELO/AIRE (gravedad / pegado al lecho) sobre un estado que venía
          // NADANDO → cada frame hundía al jugador y el recon lo devolvía a la línea = el avatar «brincando».
          applyMovement(preview, inputScratch, sendAccum.current, obstaclesAround(net.worldSeed, preview.x, preview.z), sampler, water);
        }
        absX = preview.x;
        absZ = preview.z;
        // v10: la altura del jugador local ya NO se deriva del terreno — se INTEGRA (salto/gravedad). La
        // predicción es determinista (mismo dt del replay que el server) → sin snap vertical, igual que
        // el horizontal; el offset de suavizado ante pérdida de paquetes se añade en P4 si los ojos lo piden.
        absY = preview.y;
      } else {
        // Sin servidor todavía: dead-reckoning local por frame (misma función pura). Corre TAMBIÉN
        // sin input: con peso, al soltar las teclas hay que seguir frenando (la velocidad persiste
        // en `recon` entre frames; quieto y sin inercia, applyMovement es un no-op barato).
        // g.position ES la coord absoluta (D112 — sin floating-origin).
        recon.x = g.position.x;
        recon.z = g.position.z;
        // Velocidad desde `preview` (lo último RENDERIZADO, que sí se escribe en modo god): sin esto,
        // al salir de god sin servidor, recon.vx/vz quedarían con la velocidad previa a entrar a god
        // (jamás reescrita durante el vuelo) → un deslizamiento fantasma. No-op en el flujo normal.
        recon.vx = preview.vx;
        recon.vz = preview.vz;
        // Pre-servidor: pegado al relieve (aún no hay salto en red) → mantiene la sim 3D en tierra.
        recon.y = g.position.y;
        recon.vy = 0;
        recon.grounded = true;
        inputScratch.f = f;
        inputScratch.r = r;
        inputScratch.yaw = yaw.current;
        inputScratch.sprint = sprint;
        inputScratch.jump = false;
        inputScratch.dash = false;
        applyMovement(recon, inputScratch, dt, obstaclesAround(net.worldSeed, recon.x, recon.z), sampler);
        absX = recon.x;
        absZ = recon.z;
        preview.vx = recon.vx;
        preview.vz = recon.vz;
        // Pre-servidor la altura se DERIVA del relieve (2.5D); el salto en red arranca con el WELCOME.
        absY = surfaceHeightAt(net.worldSeed, absX, absZ);
      }
    }
    wasGod.current = god;

    // Render en coord ABSOLUTA (D112 — sin floating-origin): el avatar se dibuja en su coord de mundo;
    // Three lo lleva camera-relative por su modelView fp64 (preciso a cualquier escala, sin «línea»).
    // DEBUG observable (P3): qué cree la sim predicha sobre el nado, para verlo en el PerfHUD.
    swimDebug.swimming = preview.swimming === true;
    swimDebug.playerY = absY;
    swimDebug.waterY = waterLevelAt(net.worldSeed, absX, absZ)?.level ?? NaN;
    // HUD de combate (F2·A, D28): estamina PREDICHA local (la sim la drena/regenera; reconciliada del ancla).
    combatHud.stamina = preview.stamina ?? STAMINA_MAX;

    g.position.set(absX, absY, absZ);

    // Animación procedural (M3): giro con damping, bob de paso, lean, manto y chispa — desde la
    // velocidad del estado que se RENDERIZA (reconciliación + preview), no desde el input crudo.
    stepAvatarMotion(motion, parts.current, preview.vx, preview.vz, targetHeading, delta, reduced);

    // --- DRENADO del BUFFER de combate (D160): resuelve las intenciones crudas EN CUANTO se puede actuar ---
    // Por qué por frame y no en el evento: al mantener/soltar el clic durante un ligero, el flanco ya pasó;
    // reintentar por frame deja que la carga/golpe salga apenas el ligero deja de ser comprometido. El parry
    // tiene prioridad (drena primero y aborta la carga). `canChainInto` con NONE = libre → siempre actuable.
    {
      const nowC = performance.now();
      const actionable =
        canChainInto(DEFAULT_WEAPON, action.kind, action.elapsedMs) &&
        nowC - action.lastAttack >= DEFAULT_WEAPON.slashCooldownMs;
      // 1) PARRY encolado (defensivo, prioridad). Expira si no logra ejecutarse dentro de la ventana.
      if (combatIn.parryMs >= 0) {
        if (nowC - combatIn.parryMs > INPUT_BUFFER_MS) {
          combatIn.parryMs = -1;
        } else if (actionable) {
          combatIn.leftPressMs = -1; // el parry ABORTA cualquier intención/carga izquierda
          combatIn.leftReleaseMs = -1;
          charge.active = false;
          action.kind = ActionKind.PARRY;
          action.elapsedMs = 0;
          action.lastAttack = nowC;
          net.sendAttack(2);
          combatIn.parryMs = -1;
        }
      }
      // 2) CLIC IZQUIERDO (carga/tap). Solo si no hay parry en cola. Hold-vivo vs soltado lo dice `leftDown`
      //    (el botón FÍSICO), NO `leftReleaseMs` (que puede ser rancio de un ciclo previo). La decisión
      //    ligero/fuerte usa la duración FÍSICA (release − press), así lo mantenido durante el lockout cuenta.
      if (combatIn.parryMs < 0 && combatIn.leftPressMs >= 0) {
        if (combatIn.leftDown) {
          // MANTENIDO ahora mismo → CARGA. Al poder actuar, timer desde el press físico (refleja el lockout).
          if (actionable) {
            if (nowC > action.chainDeadline) action.chainPos = 0;
            action.kind = ActionKind.NONE; // consume/cancela el swing previo; la pose de carga toma el arma
            action.elapsedMs = 0;
            charge.active = true;
            charge.startMs = combatIn.leftPressMs;
            charge.nextLight = nextChainAction(DEFAULT_WEAPON, action.chainPos).kind;
          } else {
            charge.active = false; // aún comprometido: el hold ESPERA (no expira; el jugador lo sostiene)
          }
        } else if (actionable) {
          // Ya soltó y se puede actuar → ejecuta por duración: ≥ chargeMs = FUERTE (reinicia cadena); si no = ligero.
          if (combatIn.leftReleaseMs - combatIn.leftPressMs >= DEFAULT_WEAPON.chargeMs) {
            action.kind = ActionKind.HEAVY;
            action.chainPos = 0;
            net.sendAttack(1);
          } else {
            if (nowC > action.chainDeadline) action.chainPos = 0; // expiró la persistencia
            const { kind, nextPos } = nextChainAction(DEFAULT_WEAPON, action.chainPos);
            action.kind = kind;
            action.chainPos = nextPos;
            action.chainDeadline = nowC + DEFAULT_WEAPON.chainWindowMs;
            net.sendAttack(0);
          }
          action.elapsedMs = 0;
          action.lastAttack = nowC;
          charge.active = false;
          combatIn.leftPressMs = -1;
          combatIn.leftReleaseMs = -1;
        } else {
          // Soltado pero aún comprometido: el tap ESPERA (buffered) y expira tras la ventana (sin golpe fantasma).
          charge.active = false;
          if (nowC - combatIn.leftReleaseMs > INPUT_BUFFER_MS) {
            combatIn.leftPressMs = -1;
            combatIn.leftReleaseMs = -1;
          }
        }
      }
    }

    // Acción de combate (F2·A, D154/D159): la CARGA (mantener clic izq) tiene prioridad visual sobre el
    // swing. Cargando → pose de carga (quieta en el ligero; sube al windup pasado el umbral). Si no →
    // avanza la predicción del swing en MS y posa el arco. Con el `delta` de useFrame para avanzar la
    // acción (D120: JAMÁS state.clock.elapsedTime — AtmosphereFX lo congela); el tiempo de carga usa
    // performance.now() (reloj real, no congelado; MISMO reloj que decide ligero/fuerte al soltar).
    if (charge.active) {
      applyChargePose(parts.current.weapon, charge.nextLight, performance.now() - charge.startMs);
    } else {
      if (action.kind !== ActionKind.NONE) {
        action.elapsedMs += delta * 1000;
        if (actionDone(DEFAULT_WEAPON, action.kind, action.elapsedMs)) {
          action.kind = ActionKind.NONE;
          action.elapsedMs = 0;
        }
      }
      applyWeaponPose(parts.current.weapon, action.kind, action.elapsedMs);
    }
    parts.current.charging = charge.active; // la estela no traza mientras se carga (SwordTrail)

    // --- cámara de tercera persona (pivote suavizado + oclusión M4) ---
    // El pivote sigue a `g.position` (coord ABSOLUTA); sin floating-origin no hay rebase que re-anclar.
    pivot.lerp(g.position, 1 - Math.exp(-FOLLOW_LAMBDA * delta));
    const horiz = Math.cos(elev.current) * CAM_DIST;
    offset.set(
      Math.sin(yaw.current) * horiz,
      Math.sin(elev.current) * CAM_DIST + 1.0,
      Math.cos(yaw.current) * horiz,
    );
    lookAt.copy(pivot);
    lookAt.y += 1.2;
    // Rayo mirada→cámara deseada: si un árbol/monolito/loma se interpone, la cámara se ACERCA
    // (al instante, para no clipear) y se re-aleja con suavizado cuando el paso queda libre.
    camRay.copy(pivot).add(offset).sub(lookAt);
    // Invariante: con ELEV_MAX < π/2 el rayo nunca es ~0; el max() lo blinda si alguien lo sube.
    const rayLen = Math.max(camRay.length(), 1e-6);
    camRay.multiplyScalar(1 / rayLen);
    // La oclusión de cámara MUESTREA EL MUNDO (alturas del terreno + colisores de árboles). `lookAt` ya
    // está en coord ABSOLUTA (D112 — sin floating-origin) → se pasa tal cual.
    const allowed = Math.max(
      MIN_CAM_DIST,
      occludedCameraDistance(
        net.worldSeed,
        lookAt.x,
        lookAt.y,
        lookAt.z,
        camRay.x,
        camRay.y,
        camRay.z,
        rayLen,
      ),
    );
    camDist.current =
      allowed < camDist.current
        ? allowed
        : Math.min(rayLen, camDist.current + (allowed - camDist.current) * (1 - Math.exp(-CAM_RECOVER_LAMBDA * delta)));
    camera.position.copy(lookAt).addScaledVector(camRay, camDist.current);
    // Zoom (C): adelanta la cámara POR EL MISMO rayo de vista hasta casi el ojo del jugador y oculta tu
    // avatar → el telefoto encuadra el PAISAJE (lo que apunta el centro), no tu avatar tapando la vista.
    // Como es el mismo rayo, el centro de pantalla no cambia: solo desaparece el primer plano (tú).
    const zt = zoomAmt.current;
    if (zt > 0) {
      viewDir.copy(camRay).multiplyScalar(-1); // rayo de vista (cámara→escena)
      camera.position.addScaledVector(viewDir, zt * Math.max(0, camDist.current - ZOOM_EYE_BACK));
    }
    if (parts.current.outer) parts.current.outer.visible = zt < 0.06; // no renderizar tu avatar al hacer zoom
    camera.lookAt(lookAt);
    // Publica el rayo del frame: Forest/Monolith se DESVANECEN si se interponen (M5, cameraRay.ts).
    setCameraRay(lookAt.x, lookAt.y, lookAt.z, camRay.x, camRay.y, camRay.z, camDist.current);
    // Publica la posición ABSOLUTA del jugador (floating origin D110): la leen el rastreador de bioma
    // (muestrea la generación en coord absoluta) y el streaming de terreno/scatter/pasto. NO la relativa.
    localPlayer.x = absX;
    localPlayer.z = absZ;
    localPlayer.ready = true;

    // --- Zoom estilo OptiFine (tecla C): FOV telefoto + sensibilidad proporcional, del mismo `zoomAmt` ---
    const cam = camera as THREE.PerspectiveCamera;
    if (baseFov.current === 0) baseFov.current = cam.fov; // captura el FOV base del canvas (una sola vez)
    const targetFov = baseFov.current + (zoomedFovDeg(baseFov.current) - baseFov.current) * zt;
    if (Math.abs(cam.fov - targetFov) > 1e-3) {
      cam.fov = targetFov;
      cam.updateProjectionMatrix();
    }
    sensScale.current = sensScaleForFov(cam.fov, baseFov.current);
  });

  return (
    <>
      <group
        ref={(g) => {
          group.current = g;
          parts.current.outer = g;
        }}
        position={[0, 0, 6]}
      >
        <AvatarMesh partsRef={parts} />
      </group>
      {/* La estela vive en el ESPACIO DE MUNDO (fuera del grupo del avatar) y lee la pose del arma por el
          ref compartido: traza el filo del swing y se desvanece (F2·A, D155). */}
      <SwordTrail partsRef={parts} />
    </>
  );
}
