import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { seasonAt } from '@polyheim/atmosphere';
import { subscribePerf, getPerf, type PerfStats } from './perfStore';
import { worldClock, setTimeOfDay, setPaused, resetClock } from './worldClockRuntime';
import { biomeTracker } from './biomeTracker';
import { swimDebug } from './swimDebug';
import { scatterDebug } from './scatter/scatterDebug';
import { getNetClient } from '../net/useNet';
import { genPool } from './chunks/genPool';

/** Nombre visible de la estación (los ids viven sin tilde: 'otono'). */
const SEASON_LABEL: Record<string, string> = {
  primavera: 'primavera',
  verano: 'verano',
  otono: 'otoño',
  invierno: 'invierno',
};

function horaDelDia(tod: number): string {
  const min = Math.floor((((tod % 1) + 1) % 1) * 1440);
  const hh = Math.floor(min / 60) % 24;
  const mm = min % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/**
 * PerfHUD — overlay de métricas (herencia del prototipo). HTML fuera del Canvas.
 *
 * Herramienta de DEV (no UI de producto: el HUD real llega con el doc 19). Se suscribe a
 * perfStore (≈5 Hz). Toggle con la tecla `\`` (backtick). Colorea según los presupuestos
 * del doc 22 §10: 60 fps objetivo (G4), draw calls ≤ ~150.
 */

const C_OK = '#cbb89a';
const C_WARN = '#d9a441';
const C_BAD = '#c0564f';

function fpsColor(fps: number): string {
  if (fps > 0 && fps < 50) return C_BAD;
  if (fps > 0 && fps < 58) return C_WARN;
  return C_OK;
}

function drawCallColor(dc: number): string {
  if (dc > 150) return C_BAD;
  if (dc > 120) return C_WARN;
  return C_OK;
}

function Row({ label, value, color = C_OK }: { label: string; value: string; color?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
      <span style={{ opacity: 0.65 }}>{label}</span>
      <span style={{ color }}>{value}</span>
    </div>
  );
}

export default function PerfHUD() {
  const s: PerfStats = useSyncExternalStore(subscribePerf, getPerf, getPerf);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    // Teclas de DEV. La hora ([ ] p 0) toma el reloj en modo `manual` (local, solo para inspección
    // visual — no toca el server ni el determinismo); `0` la devuelve al reloj del server.
    function onKey(e: KeyboardEvent) {
      if (e.key === '`') {
        setVisible((v) => !v);
      } else if (e.key === '[') {
        setTimeOfDay(worldClock.tod - 1 / 24); // −1 h (mantener presionado = barrer hacia atrás)
      } else if (e.key === ']') {
        setTimeOfDay(worldClock.tod + 1 / 24); // +1 h (barrer hasta 12:00 = mediodía como la referencia)
      } else if (e.key === 'p' || e.key === 'P') {
        setPaused(!worldClock.paused); // congela/reanuda el momento
      } else if (e.key === '0') {
        resetClock(); // vuelve al tiempo REAL del server
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!visible) return null;

  return (
    <div
      style={{
        position: 'absolute',
        top: 16,
        right: 16,
        minWidth: 190,
        padding: '12px 14px',
        display: 'grid',
        gap: 4,
        font: '12px/1.6 ui-monospace, monospace',
        color: '#f5f1e8',
        background: 'rgba(10, 9, 7, 0.72)',
        border: '1px solid rgba(203, 184, 154, 0.25)',
        borderRadius: 8,
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <div style={{ opacity: 0.65, marginBottom: 6, letterSpacing: 1 }}>PERF · {s.backend}</div>
      <Row label="hora" value={horaDelDia(worldClock.tod)} />
      <Row label="estación" value={SEASON_LABEL[seasonAt(worldClock.toy).id] ?? '—'} />
      <Row label="bioma" value={biomeTracker.currentId} />
      <Row label="fps" value={s.fps.toFixed(0)} color={fpsColor(s.fps)} />
      <Row label="draw calls" value={String(s.drawCalls)} color={drawCallColor(s.drawCalls)} />
      <Row label="triángulos" value={s.triangles.toLocaleString('es-CO')} />
      <Row label="geometrías" value={String(s.geometries)} />
      <Row label="texturas" value={String(s.textures)} />
      <Row label="escala render" value={`${s.pixelRatio.toFixed(2)}×`} />
      <Row
        label="scatter pool"
        value={`${scatterDebug.fillMaxPct.toFixed(0)}%${scatterDebug.overflow ? ' OVF!' : ''}`}
        color={scatterDebug.overflow ? C_BAD : scatterDebug.fillMaxPct > 90 ? C_WARN : C_OK}
      />
      <Row
        label="fade follaje"
        value={scatterDebug.fadeLegacy ? 'LEGADO·dither' : 'determinista'}
        color={scatterDebug.fadeLegacy ? C_WARN : C_OK}
      />
      {/* RED (D148) — instrumento OBSERVABLE (D114): transporte del hot path (rtc = datachannel
          no-confiable · ws = fallback TCP) + delay de interpolación ADAPTATIVO vigente (D147). */}
      <Row
        label="red"
        value={`${getNetClient().transport} · interp ${getNetClient().interpolationDelayMs.toFixed(0)} ms`}
        color={getNetClient().transport === 'rtc' ? C_OK : C_WARN}
      />
      {/* Estado del pool de generación (D151): 'workers' = OK; 'broken'/'sync' = generando en el hilo
          principal (hitches sin señal, por eso se muestra). `pending` = jobs de terreno/scatter/pasto en vuelo. */}
      <Row
        label="gen"
        value={`${genPool.status.mode} · ${genPool.status.pending} en vuelo`}
        color={genPool.status.mode === 'workers' ? C_OK : C_WARN}
      />
      {/* DEBUG del NADO / CÁMARA SUBMARINA (P3) — instrumento OBSERVABLE (D114): dice qué CREE el runtime,
          para no diagnosticar a ciegas. Se retira cuando el nado esté confirmado por los ojos de Carlos. */}
      <Row
        label="nadando"
        value={swimDebug.swimming ? 'SÍ' : 'no'}
        color={swimDebug.swimming ? C_WARN : C_OK}
      />
      <Row
        label="y jug / agua"
        value={
          Number.isNaN(swimDebug.waterY)
            ? `${swimDebug.playerY.toFixed(2)} / seco`
            : `${swimDebug.playerY.toFixed(2)} / ${swimDebug.waterY.toFixed(2)}`
        }
      />
      <Row
        label="cámara"
        value={
          Number.isNaN(swimDebug.camWaterY)
            ? `${swimDebug.camY.toFixed(2)} / seco`
            : `${swimDebug.camY.toFixed(2)} / ${swimDebug.camWaterY.toFixed(2)} ${swimDebug.submerged ? '· BAJO' : '· fuera'}`
        }
        color={swimDebug.submerged ? C_WARN : C_OK}
      />
      <div style={{ opacity: 0.65, marginTop: 6 }}>` ocultar · [ ] hora · p pausa · 0 real · 9 fade · l líneas río</div>
      {/* El bisector del agua (D139) se retiró en D142: las opciones del agua viven en el menú Escape. */}
      <div style={{ opacity: 0.65 }}>esc · menú de opciones</div>
    </div>
  );
}
