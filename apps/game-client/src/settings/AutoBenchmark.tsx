import { useEffect, useState } from 'react';
import { getPerf } from '../world/perfStore';
import { GRAPHICS_PRESETS, updateSettings, isMenuOpen, type GraphicsPreset } from './settingsStore';

/**
 * AutoBenchmark (D143) — «configuración recomendada» AUTOMÁTICA del PRIMER arranque en este PC: con los
 * defaults («medio») puestos, espera a que el mundo renderice, calienta 8 s, MIDE el fps real 6 s y aplica
 * el preset que corresponde (≥56 → ALTO · 42–56 → MEDIO, se queda · <42 → BAJO). Nunca aplica ULTRA solo
 * (refracción/4k shadows son opt-in del jugador). Corre UNA vez por PC (flag en localStorage) y se ABORTA
 * respetando al jugador si: ya tenía configs guardadas (v1/v2) o abre el menú durante la medición.
 * El resultado se anuncia con un toast (estilo de UI de la casa, CLAUDE.md D142).
 */

const DONE_KEY = 'polyheim.benchmark.v1';
const WARMUP_MS = 8000; //  calentamiento tras el primer frame real (shaders compilando, streaming inicial)
const SAMPLE_MS = 6000; //  ventana de medición
const TICK_MS = 500; //     muestreo (el fps del perfStore ya viene suavizado)

export default function AutoBenchmark() {
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(DONE_KEY)) return;
      // Jugador con configs previas: respetar lo suyo — el benchmark JAMÁS pisa una elección humana.
      if (window.localStorage.getItem('polyheim.settings.v2') || window.localStorage.getItem('polyheim.settings.v1')) {
        window.localStorage.setItem(DONE_KEY, 'skip');
        return;
      }
    } catch {
      return; // sin storage no hay dónde recordar el resultado: mejor no medir cada arranque
    }

    let phase: 'wait' | 'warmup' | 'sample' = 'wait';
    let phaseStart = performance.now();
    const samples: number[] = [];
    const finish = (msg: string | null): void => {
      clearInterval(iv);
      try {
        window.localStorage.setItem(DONE_KEY, 'done');
      } catch {
        /* sin storage: al menos no repetimos esta sesión (el efecto no re-corre) */
      }
      if (msg) {
        setToast(msg);
        setTimeout(() => setToast(null), 12000);
      }
    };
    const iv = setInterval(() => {
      if (isMenuOpen()) {
        finish(null); // el jugador ya está ajustando a mano: su criterio manda
        return;
      }
      const fps = getPerf().fps;
      const now = performance.now();
      if (phase === 'wait') {
        if (fps > 5) {
          phase = 'warmup';
          phaseStart = now;
        }
        return;
      }
      if (phase === 'warmup') {
        if (now - phaseStart >= WARMUP_MS) {
          phase = 'sample';
          phaseStart = now;
        }
        return;
      }
      samples.push(fps);
      if (now - phaseStart < SAMPLE_MS) return;
      const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
      let preset: GraphicsPreset;
      if (avg >= 56) preset = 'alto';
      else if (avg >= 42) preset = 'medio';
      else preset = 'bajo';
      if (preset !== 'medio') updateSettings(GRAPHICS_PRESETS[preset]); // medio = ya son los defaults
      finish(`gráficos automáticos: ${preset.toUpperCase()} · ${Math.round(avg)} fps medidos · ajústalos con esc`);
    }, TICK_MS);
    return () => clearInterval(iv);
  }, []);

  if (!toast) return null;
  return (
    <div
      style={{
        position: 'absolute',
        bottom: 48,
        left: '50%',
        transform: 'translateX(-50%)',
        padding: '8px 14px',
        font: '12px/1.6 ui-monospace, monospace',
        color: '#f5f1e8',
        background: 'rgba(10, 9, 7, 0.85)',
        border: '1px solid rgba(203, 184, 154, 0.25)',
        borderRadius: 8,
        pointerEvents: 'none',
        userSelect: 'none',
        zIndex: 15,
      }}
    >
      {toast}
    </div>
  );
}
