'use client';

import { useEffect, useRef } from 'react';
import { DASH_COST } from '@polyheim/shared';

/**
 * CombatHUD (F2·A, D28/D98) — barras de VIDA y ESTAMINA del jugador local. Estilo de la casa (D142):
 * monospace 12px, crema #f5f1e8, dorado #cbb89a, panel oscuro, borde tenue, radio 8. Lee `combatHud`
 * (escrito por Player) en un rAF y ajusta el ancho de las barras por ref → cero re-render de React.
 * La estamina se pone ÁMBAR (warn) cuando baja de un dash (25, D28). La vida es placeholder (F2·B trae daño).
 */

/**
 * Estado de combate del jugador local — escrito por Player cada frame, leído por este HUD (fuera de React,
 * patrón swimDebug/localPlayer). Vive AQUÍ (no en un módulo aparte) para evitar la colisión de mayúsculas
 * `combatHud.ts` vs `CombatHUD.tsx` en sistemas de archivos case-insensitive (Windows).
 */
export const combatHud = {
  stamina: 100, // predicha local (la sim la drena/regenera)
  maxStamina: 100,
  hp: 100, // placeholder: aún NO hay daño (llega en F2·B con los mobs)
  maxHp: 100,
};

const CREMA = '#f5f1e8';
const DORADO = '#cbb89a';
const WARN = '#d9a441';
const BAD = '#c0564f';
// DASH_COST viene de @polyheim/shared (fuente única): el aviso ámbar se ajusta solo si Carlos lo cambia.

const panel: React.CSSProperties = {
  position: 'fixed',
  left: 16,
  bottom: 52, // por encima del NetChip de conexión (abajo-izquierda)
  padding: '10px 12px',
  background: 'rgba(10,9,7,0.78)',
  border: '1px solid rgba(203,184,154,0.25)',
  borderRadius: 8,
  font: '12px/1.5 ui-monospace, monospace',
  color: CREMA,
  userSelect: 'none',
  pointerEvents: 'none',
  zIndex: 20,
};
const label: React.CSSProperties = { fontSize: 10, letterSpacing: 1, opacity: 0.75, marginBottom: 3 };
const track: React.CSSProperties = {
  width: 190,
  height: 9,
  background: 'rgba(203,184,154,0.14)',
  borderRadius: 4,
  overflow: 'hidden',
};
const fill: React.CSSProperties = { height: '100%', borderRadius: 4, transition: 'width 60ms linear' };

export default function CombatHUD() {
  const hpFill = useRef<HTMLDivElement>(null);
  const staFill = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const tick = (): void => {
      const hf = hpFill.current;
      const sf = staFill.current;
      if (hf) hf.style.width = `${Math.max(0, Math.min(100, (combatHud.hp / combatHud.maxHp) * 100))}%`;
      if (sf) {
        sf.style.width = `${Math.max(0, Math.min(100, (combatHud.stamina / combatHud.maxStamina) * 100))}%`;
        sf.style.background = combatHud.stamina < DASH_COST ? WARN : DORADO; // ámbar si no alcanza un dash (D28)
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div style={panel}>
      <div style={label}>VIDA</div>
      <div style={{ ...track, marginBottom: 8 }}>
        <div ref={hpFill} style={{ ...fill, background: BAD, width: '100%' }} />
      </div>
      <div style={label}>ESTAMINA</div>
      <div style={track}>
        <div ref={staFill} style={{ ...fill, background: DORADO, width: '100%' }} />
      </div>
    </div>
  );
}
