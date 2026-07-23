import { useEffect, useSyncExternalStore } from 'react';
import { useState } from 'react';
import {
  getSettings,
  subscribeSettings,
  updateSettings,
  setMenuOpen,
  RECOMMENDED_SETTINGS,
  VIEW_DISTANCE_PRESETS,
  DETAIL_DISTANCE_MIN,
  DETAIL_DISTANCE_MAX,
  SHADOW_DISTANCE_MIN,
  SHADOW_DISTANCE_MAX,
  type ViewDistancePreset,
} from './settingsStore';

/**
 * SettingsMenu (D142) — el MENÚ del juego (tecla Escape). HTML fuera del Canvas, con el ESTILO DE UI DE LA
 * CASA (regla permanente en CLAUDE.md, pedido de Carlos: «el mismo estilo de UI y fonts que ya tenemos»):
 * monospace 12px, crema #f5f1e8 sobre panel oscuro rgba(10,9,7), borde dorado tenue, radio 8.
 *
 * Comportamiento: Escape (o perder el pointer lock — el mouse «aparece», que ya lo hacía el navegador) ABRE
 * el modal; con el menú abierto las teclas de jugabilidad quedan bloqueadas (`setMenuOpen` → Player lo lee) y
 * solo vive el mouse. Escape o «Volver al juego» CIERRAN; clic en el mundo re-captura el mouse (handler
 * existente del Player). Pestañas: hoy GRÁFICOS; Audio/Controles llegarán después.
 *
 * TODO se guarda EN ESTE PC (localStorage vía settingsStore): configs PERSONALES del jugador, jamás en el
 * server (decisión de Carlos, D142).
 */

const FONT = '12px/1.6 ui-monospace, monospace';
const CREAM = '#f5f1e8';
const GOLD = '#cbb89a';
const PANEL_BG = 'rgba(10, 9, 7, 0.88)';
const BORDER = '1px solid rgba(203, 184, 154, 0.25)';

const VIEW_LABEL: Record<ViewDistancePreset, string> = {
  cerca: 'cerca',
  media: 'media',
  lejos: 'lejos',
  epica: 'épica',
};

function SectionTitle({ children }: { children: string }) {
  return <div style={{ opacity: 0.65, letterSpacing: 1, marginTop: 14, marginBottom: 6 }}>{children}</div>;
}

function Toggle({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, cursor: 'pointer', padding: '2px 0' }}>
      <span>
        {label}
        {hint ? <span style={{ opacity: 0.5 }}> · {hint}</span> : null}
      </span>
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} style={{ accentColor: GOLD, width: 14, height: 14 }} />
    </label>
  );
}

function Slider({
  label,
  hint,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <div style={{ padding: '2px 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
        <span>
          {label}
          {hint ? <span style={{ opacity: 0.5 }}> · {hint}</span> : null}
        </span>
        <span style={{ color: GOLD }}>
          {value} {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: '100%', accentColor: GOLD }}
      />
    </div>
  );
}

export default function SettingsMenu() {
  const s = useSyncExternalStore(subscribeSettings, getSettings);
  const [open, setOpen] = useState(false);

  // Abrir/cerrar: Escape togglea; PERDER el pointer lock (Esc dentro del juego — el navegador no entrega esa
  // tecla, solo el evento de lock) también ABRE. Capturar el lock de nuevo (clic en el mundo) CIERRA.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen((v) => !v);
    };
    const onLockChange = () => {
      setOpen(document.pointerLockElement === null);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerlockchange', onLockChange);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerlockchange', onLockChange);
    };
  }, []);

  // Lock de INPUT de jugabilidad mientras el menú está abierto (Player lo lee vía isMenuOpen).
  useEffect(() => {
    setMenuOpen(open);
    return () => setMenuOpen(false);
  }, [open]);

  if (!open) return null;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'grid',
        placeItems: 'center',
        background: 'rgba(0, 0, 0, 0.45)',
        font: FONT,
        color: CREAM,
        userSelect: 'none',
        zIndex: 20,
      }}
    >
      <div style={{ width: 440, maxWidth: '92vw', maxHeight: '86vh', overflowY: 'auto', padding: '16px 18px', background: PANEL_BG, border: BORDER, borderRadius: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div style={{ letterSpacing: 2, opacity: 0.9 }}>MENÚ</div>
          <button
            onClick={() => setOpen(false)}
            style={{ font: FONT, color: CREAM, background: 'transparent', border: 'none', cursor: 'pointer', opacity: 0.65 }}
          >
            esc ✕
          </button>
        </div>

        {/* Pestañas — hoy solo GRÁFICOS está viva; las demás llegan con sus sistemas. */}
        <div style={{ display: 'flex', gap: 8, marginTop: 10, borderBottom: BORDER, paddingBottom: 8 }}>
          <span style={{ color: GOLD, borderBottom: `2px solid ${GOLD}`, paddingBottom: 2 }}>GRÁFICOS</span>
          <span style={{ opacity: 0.35 }}>AUDIO (pronto)</span>
          <span style={{ opacity: 0.35 }}>CONTROLES (pronto)</span>
        </div>

        <SectionTitle>MUNDO</SectionTitle>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, padding: '2px 0' }}>
          <span>
            distancia de visión<span style={{ opacity: 0.5 }}> · terreno</span>
          </span>
          <span style={{ display: 'flex', gap: 6 }}>
            {VIEW_DISTANCE_PRESETS.map((p) => (
              <button
                key={p}
                onClick={() => updateSettings({ viewDistance: p })}
                style={{
                  font: FONT,
                  padding: '2px 8px',
                  cursor: 'pointer',
                  color: s.viewDistance === p ? '#1a1712' : CREAM,
                  background: s.viewDistance === p ? GOLD : 'transparent',
                  border: BORDER,
                  borderRadius: 5,
                }}
              >
                {VIEW_LABEL[p]}
              </button>
            ))}
          </span>
        </div>
        <Slider
          label="distancia de detalle"
          hint="árboles, agua viva, vegetación"
          value={s.detailDistance}
          min={DETAIL_DISTANCE_MIN}
          max={DETAIL_DISTANCE_MAX}
          step={5}
          unit="m"
          onChange={(v) => updateSettings({ detailDistance: v })}
        />
        <Slider
          label="distancia de sombras"
          value={s.shadowDistance}
          min={SHADOW_DISTANCE_MIN}
          max={SHADOW_DISTANCE_MAX}
          step={16}
          unit="m"
          onChange={(v) => updateSettings({ shadowDistance: v })}
        />

        <SectionTitle>AGUA</SectionTitle>
        <Toggle label="olas" value={s.waterWaves} onChange={(v) => updateSettings({ waterWaves: v })} />
        <Toggle label="espuma" hint="cuesta GPU" value={s.waterFoam} onChange={(v) => updateSettings({ waterFoam: v })} />
        <Toggle
          label="refracción"
          hint="ver el fondo — gráficos altos"
          value={s.waterRefraction}
          onChange={(v) => updateSettings({ waterRefraction: v })}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16, gap: 8 }}>
          <button
            onClick={() => updateSettings(RECOMMENDED_SETTINGS)}
            style={{ font: FONT, padding: '4px 10px', cursor: 'pointer', color: CREAM, background: 'transparent', border: BORDER, borderRadius: 5 }}
          >
            restaurar recomendado
          </button>
          <button
            onClick={() => setOpen(false)}
            style={{ font: FONT, padding: '4px 10px', cursor: 'pointer', color: '#1a1712', background: GOLD, border: BORDER, borderRadius: 5 }}
          >
            volver al juego
          </button>
        </div>
        <div style={{ opacity: 0.45, marginTop: 8 }}>se guarda en este PC · clic en el mundo para recapturar el mouse</div>
      </div>
    </div>
  );
}
