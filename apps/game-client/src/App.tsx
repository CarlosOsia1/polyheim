import WorldCanvas from './world/WorldCanvas';
import PerfHUD from './world/PerfHUD';
import CombatHUD from './world/CombatHUD';
import SettingsMenu from './settings/SettingsMenu';
import AutoBenchmark from './settings/AutoBenchmark';
import { useNetState } from './net/useNet';

/** Chip discreto de estado de conexión (herramienta de F1, no el HUD del juego — doc 19). */
function NetChip() {
  const { status, count } = useNetState();
  const label =
    status === 'connected'
      ? `en línea · ${count}`
      : status === 'connecting' || status === 'reconnecting'
        ? 'conectando…'
        : 'sin conexión';
  const color = status === 'connected' ? '#cbb89a' : '#c0564f';
  return (
    <div
      style={{
        position: 'absolute',
        bottom: 16,
        left: 16,
        padding: '4px 10px',
        borderRadius: 999,
        font: '12px/1.4 system-ui, sans-serif',
        color: '#f5f1e8',
        background: 'rgba(10, 9, 7, 0.6)',
        border: `1px solid ${color}55`,
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      {label}
    </div>
  );
}

/**
 * App del cliente F1: el mundo a pantalla completa + overlays de dev (perf, conexión).
 * El HUD real del juego (brújula, mapa que se dibuja, HUD que respira) llega con el doc 19.
 */
export default function App() {
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <WorldCanvas />
      <PerfHUD />
      {/* HUD de combate (F2·A, D28/D98): barras de vida + estamina, estilo de la casa (D142). */}
      <CombatHUD />
      <NetChip />
      {/* Menú del juego (Escape · D142): gráficos por ahora; guarda en localStorage (configs de ESTE PC). */}
      <SettingsMenu />
      {/* Benchmark del PRIMER arranque (D143): mide fps y aplica el preset que corresponda, una vez por PC. */}
      <AutoBenchmark />
    </div>
  );
}
