import * as THREE from 'three';
import { abs, cameraPosition, float, fract, instanceIndex, positionLocal, sin, smoothstep, uniform, vec2 } from 'three/tsl';
import type { FloatNode, Vec3Node } from './nodeTypes';

/**
 * occlusionNode (F4 S4.2-H4 · fuente ÚNICA de la OCLUSIÓN + DITHER) — el "granulado transparente" en GPU.
 *
 * Lo que se interpone entre la cámara y el avatar se DESVANECE con dither (Hashed Alpha Testing, sin
 * transparencia ordenada ni sorting) en vez de empujar la cámara — el patrón de la industria
 * (Genshin/Zelda/Fortnite: foliage fade). Antes el claro lo hacía en CPU (un raycast por árbol/frame,
 * `cameraRayHitsCylinder`): sirve para 14, no para miles. Aquí el mismo test corre POR INSTANCIA en el
 * shader: se proyecta el árbol sobre el segmento cámara→avatar; si cae EN MEDIO (t∈(0,1)) y cerca de la
 * línea, ocluye → se atenúa. El grano usa el hash 3D ESTABLE del claro sembrado en `positionLocal +
 * instanceIndex` (NO la posición mecida por el viento) para que el grano NO "hierva".
 */

/** Opacidad del oclusor (= claro OCCLUDER_ALPHA): lo que tapa al avatar baja a este alfa (dither ~82%). */
export const OCCLUDER_ALPHA = 0.18;
/** El árbol pegado al avatar NO se difumina (regla de Carlos). METROS absolutos, = `cameraRay.ts`. */
const NEAR_EXCLUDE_M = 0.9;
/**
 * Pluma del corredor de oclusión (m): borde suave del anillo alrededor de la línea de visión.
 * Ensanchada de 0.3 → 1.0 (D109, RD-2): con 0.3 m un árbol entraba al corredor y saltaba de opaco
 * a ~82% transparente en ~2-4 frames caminando (se leía como un "blink"). A 1.0 m la entrada dura
 * ~10-15 frames al caminar/esprintar → transición suave, no parpadeo. (Si el corredor se siente
 * demasiado "fantasma", bajar este valor; es render-only y ortogonal al resto.)
 */
const RING_FEATHER = 1.0;

/** Posición del avatar (XZ, y=0) — el test es en el plano, igual que el `cameraRayHitsCylinder` que reemplaza. */
const avatarU = uniform(new THREE.Vector3());

/** Fija la posición del avatar para el test de oclusión. Una llamada por frame (desde `localPlayer`). */
export function setAvatar(x: number, z: number): void {
  avatarU.value.set(x, 0, z);
}

/**
 * Factor de oclusión [0..1] por instancia (1 = ocluye de lleno → más transparente; 0 = no se interpone).
 * Cápsula cámara→avatar en XZ: proyección `t` sobre el segmento + distancia perpendicular al radio de copa.
 * Depende solo de datos POR INSTANCIA (origen, cámara, avatar) → constante dentro del triángulo.
 */
export function occlusionFactor(originNode: Vec3Node, canopyRadiusNode: FloatNode): FloatNode {
  const camXZ = vec2(cameraPosition.x, cameraPosition.z);
  const avaXZ = vec2(avatarU.x, avatarU.z);
  const treeXZ = vec2(originNode.x, originNode.z);

  const ca = avaXZ.sub(camXZ); // segmento cámara→avatar
  const co = treeXZ.sub(camXZ);
  const caLen2 = ca.dot(ca).max(1e-6);
  const tRaw = co.dot(ca).div(caLen2); // proyección normalizada: 0=cámara, 1=avatar
  const closest = camXZ.add(ca.mul(tRaw));
  const perp = treeXZ.sub(closest).length();

  const radius = canopyRadiusNode.add(RING_FEATHER);
  const ring = float(1).sub(smoothstep(radius.sub(RING_FEATHER), radius, perp)); // 1 dentro, 0 fuera (suave)
  const inFront = smoothstep(float(0), float(0.05), tRaw); // debe estar DELANTE de la cámara (t>0)
  const beforeAvatar = float(1).sub(smoothstep(float(0.98), float(1), tRaw)); // y ANTES del avatar (t<1)
  // Gate near-avatar en METROS (no fracción): el árbol a <0.9 m del avatar NO se difumina, sea cual sea
  // la distancia de cámara. distDesdeAvatar = (1−t)·|cámara→avatar|.
  const distFromAvatar = float(1).sub(tRaw).mul(ca.length());
  const nearGate = smoothstep(float(NEAR_EXCLUDE_M), float(NEAR_EXCLUDE_M + 0.15), distFromAvatar);

  return ring.mul(inFront).mul(beforeAvatar).mul(nearGate).clamp(0, 1);
}

/**
 * Hash 3D ESTABLE (Hashed Alpha Testing de three) — el grano fino del granulado transparente, pegado a
 * la superficie (positionLocal), con un desplazamiento POR INSTANCIA que descorrelaciona árboles vecinos.
 * Se usa como `alphaTestNode`: el fragmento se descarta cuando la opacidad cae por debajo del umbral.
 *
 * CLAVE (D109, RD-1/SCT-1 — la causa raíz del parpadeo residual del bosque LEJANO): la semilla por
 * instancia DEBE ser un dato ESTABLE ante los rebuilds del streaming. Con `instanceIndex`, cada vez que
 * `ScatterManager.rebuild()` re-empaqueta los pools (a cada cruce de chunk, ~cada 64 m caminados) los
 * índices se reasignan → TODO el anillo de árboles a media transparencia (fade DH 120-165 m) re-sorteaba
 * su grano en UN frame = parpadeo simultáneo del bosque. La solución (misma que ya se hizo para la fase
 * del viento, `phaseFromOrigin`): sembrar en la POSICIÓN-MUNDO de la instancia (`instOrigin`), invariante
 * a los rebuilds. Es el estándar de industria del Hashed Alpha Testing: sembrar SIEMPRE en coordenadas
 * estables al objeto, jamás en el id de slot que el streaming reasigna. El claro curado (que nunca
 * re-hornea el orden) puede seguir con el índice → se le pasa `undefined`.
 */
export function ditherHash(stableSeed?: Vec3Node): FloatNode {
  const hp = stableSeed ?? positionLocal.add(instanceIndex.toFloat().mul(7.77));
  const hxy = fract(
    sin(hp.x.mul(17).add(hp.y.mul(0.1)))
      .mul(1e4)
      .mul(abs(sin(hp.y.mul(13).add(hp.x))).add(0.1)),
  );
  return fract(
    sin(hxy.mul(17).add(hp.z.mul(0.1)))
      .mul(1e4)
      .mul(abs(sin(hp.z.mul(13).add(hxy))).add(0.1)),
  );
}
