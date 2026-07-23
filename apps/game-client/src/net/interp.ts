/**
 * interp — la interpolación PURA de remotos (D151, extraída de NetClient para ser TESTEABLE en Node
 * sin las dependencias de browser del cliente: WebSocket/RTCPeerConnection/performance/sessionStorage).
 * Es la matemática de netcode más crítica de cara a F2 (el parry se apoya en que la posición del
 * remoto sea la correcta), así que merece cobertura unitaria directa.
 *
 * `t` vive en la TIMELINE DEL SERVER (tick × TICK_MS), NO en la hora de llegada (D147). `vx/vz` es la
 * velocidad AUTORITATIVA del cable (anima al remoto con la misma señal suave que el jugador local).
 */

export type Sample = {
  t: number;
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  y?: number;
  vy?: number; // D148: reconstruye la parábola del salto (Hermite vertical) en vez de acordarla
  grounded?: boolean;
  swimming?: boolean;
};

const TWO_PI = Math.PI * 2;
/** Extrapolación MÁXIMA (s) cuando el buffer se agota (snapshot tardío): se avanza con la última
 *  velocidad del cable hasta este tope y luego se congela. Estándar de la industria (Source ~0.25 s);
 *  corto para no dispararse lejos ante un stall real. */
export const EXTRAP_MAX_S = 0.2;

/** Copia un Sample completo a `out` (clamps de sampleFromBuffer; cero asignaciones). */
export function copySample(s: Sample, out: Sample): void {
  out.t = s.t;
  out.x = s.x;
  out.z = s.z;
  out.yaw = s.yaw;
  out.vx = s.vx;
  out.vz = s.vz;
  out.y = s.y;
  out.vy = s.vy;
  out.grounded = s.grounded;
  out.swimming = s.swimming;
}

/**
 * Muestra interpolada del buffer `buf` en `renderTime`, ESCRITA en `out` (reutilizable, cero
 * asignaciones por frame — §7). Devuelve true si hubo muestra (buf no vacío), false si no.
 * Clamp al primero si `renderTime` es anterior; HERMITE cúbica entre el par que lo encierra;
 * EXTRAPOLACIÓN acotada con la última velocidad si el buffer se agotó (snapshot tardío).
 */
export function sampleFromBuffer(buf: Sample[], renderTime: number, out: Sample): boolean {
  if (buf.length === 0) return false;
  const first = buf[0]!;
  if (renderTime <= first.t) {
    copySample(first, out);
    return true;
  }
  for (let i = 0; i < buf.length - 1; i++) {
    const a = buf[i]!;
    const b = buf[i + 1]!;
    if (renderTime >= a.t && renderTime <= b.t) {
      const span = Math.max(1, b.t - a.t);
      const k = (renderTime - a.t) / span;
      out.t = renderTime;
      // HERMITE cúbica (D148, patrón Source): posición + velocidad en ambos extremos definen la
      // curva real del movimiento, no la cuerda. A 20 Hz la lineal cortaba las esquinas (giros) y
      // aplanaba la parábola del salto; la cúbica pasa por los mismos puntos con la MISMA suavidad
      // que la sim. h00/h10/h01/h11 = base estándar; las velocidades van en m/s → ×(span/1000).
      const k2 = k * k;
      const k3 = k2 * k;
      const h00 = 2 * k3 - 3 * k2 + 1;
      const h10 = k3 - 2 * k2 + k;
      const h01 = -2 * k3 + 3 * k2;
      const h11 = k3 - k2;
      const dtS = span / 1000;
      out.x = h00 * a.x + h10 * a.vx * dtS + h01 * b.x + h11 * b.vx * dtS;
      out.z = h00 * a.z + h10 * a.vz * dtS + h01 * b.z + h11 * b.vz * dtS;
      // Velocidad del CABLE interpolada (D147): la señal que anima al remoto (bob/lean/heading) —
      // suave por construcción, igual que la del jugador local (nunca derivar de la posición).
      out.vx = a.vx + (b.vx - a.vx) * k;
      out.vz = a.vz + (b.vz - a.vz) * k;
      // v10: altura del salto (D148: la parábola ya no se acuerda — se reconstruye con vy cuando
      // AMBOS extremos están en el aire; en suelo la y del caller la pisa el relieve igual).
      const ay = a.y ?? 0;
      const by = b.y ?? 0;
      out.y =
        a.grounded === false && b.grounded === false && a.vy !== undefined && b.vy !== undefined
          ? h00 * ay + h10 * a.vy * dtS + h01 * by + h11 * b.vy * dtS
          : ay + (by - ay) * k;
      out.grounded = (a.grounded ?? true) && (b.grounded ?? true); // en el aire si CUALQUIER extremo lo está
      out.swimming = (k < 0.5 ? a.swimming : b.swimming) ?? false; // booleano: el extremo más cercano
      // Yaw es un ángulo: interpolar por el ARCO CORTO (normalizar el delta a [-π, π]). Sin esto,
      // cruzar ±π gira el camino largo (~360° fantasma) y desalinea el audio espacial del remoto.
      let dyaw = b.yaw - a.yaw;
      if (dyaw > Math.PI) dyaw -= TWO_PI;
      else if (dyaw < -Math.PI) dyaw += TWO_PI;
      out.yaw = a.yaw + dyaw * k;
      return true;
    }
  }
  // Buffer agotado (snapshot tardío): EXTRAPOLAR con la última velocidad del cable, acotado a
  // EXTRAP_MAX_S (D147). Antes se congelaba en seco → microtirones con cada llegada tardía; ahora
  // el remoto sigue su inercia 1-2 ticks y el próximo snapshot lo re-engancha casi sin costura.
  const last = buf[buf.length - 1]!;
  copySample(last, out);
  const ahead = Math.min((renderTime - last.t) / 1000, EXTRAP_MAX_S);
  if (ahead > 0 && last.grounded !== false) {
    // Solo en SUELO/AGUA (movimiento ~lineal). En el AIRE no: la parábola extrapolada linealmente
    // dispara el arco del salto (mejor sostener el último punto que inventar uno peor).
    out.x += last.vx * ahead;
    out.z += last.vz * ahead;
  }
  return true;
}
