import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  getSettings,
  subscribeSettings,
  updateSettings,
  setMenuOpen,
  matchingPreset,
  RECOMMENDED_SETTINGS,
  GRAPHICS_PRESETS,
  GRAPHICS_PRESET_IDS,
  VIEW_DISTANCE_PRESETS,
  REFLECTION_QUALITIES,
  SHADOW_MAP_SIZES,
  DETAIL_DISTANCE_MIN,
  DETAIL_DISTANCE_MAX,
  SHADOW_DISTANCE_MIN,
  SHADOW_DISTANCE_MAX,
  RENDER_SCALE_MIN,
  RENDER_SCALE_MAX,
  RIVER_WATER_DIST_MIN,
  RIVER_WATER_DIST_MAX,
  type ViewDistancePreset,
  type ReflectionQuality,
  type ShadowMapSize,
} from './settingsStore';

/**
 * SettingsMenu (D142/D143) — el MENÚ del juego (tecla Escape). HTML fuera del Canvas, con el ESTILO DE UI DE
 * LA CASA (regla permanente en CLAUDE.md): monospace 12px, crema #f5f1e8 sobre panel oscuro rgba(10,9,7),
 * borde dorado tenue, radio 8.
 *
 * Comportamiento: Escape (o perder el pointer lock — el mouse «aparece») ABRE el modal; con el menú abierto
 * las teclas de jugabilidad quedan bloqueadas (`setMenuOpen` → Player) y solo vive el mouse. Escape o
 * «Volver al juego» CIERRAN; clic en el mundo re-captura el mouse. Pestañas: hoy GRÁFICOS (con PRESETS
 * bajo/medio/alto/ultra, D143); Audio/Controles llegarán después.
 *
 * TODO se guarda EN ESTE PC (localStorage vía settingsStore): configs PERSONALES del jugador, jamás en el
 * server (decisión de Carlos, D142).
 */

const FONT = '12px/1.6 ui-monospace, monospace';
const CREAM = '#f5f1e8';
const GOLD = '#cbb89a';
const INK = '#1a1712';
const PANEL_BG = 'rgba(10, 9, 7, 0.88)';
const BORDER = '1px solid rgba(203, 184, 154, 0.25)';

const VIEW_LABEL: Record<ViewDistancePreset, string> = {
  cerca: 'cerca',
  media: 'media',
  lejos: 'lejos',
  epica: 'épica',
};
const SHADOW_MAP_LABEL: Record<ShadowMapSize, string> = { 1024: 'baja', 2048: 'media', 4096: 'alta' };

function SectionTitle({ children }: { children: string }) {
  return <div style={{ opacity: 0.65, letterSpacing: 1, marginTop: 14, marginBottom: 6 }}>{children}</div>;
}

function Chip({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        font: FONT,
        padding: '2px 8px',
        cursor: 'pointer',
        color: active ? INK : CREAM,
        background: active ? GOLD : 'transparent',
        border: BORDER,
        borderRadius: 5,
      }}
    >
      {label}
    </button>
  );
}

function ChipRow({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, padding: '2px 0' }}>
      <span>
        {label}
        {hint ? <span style={{ opacity: 0.5 }}> · {hint}</span> : null}
      </span>
      <span style={{ display: 'flex', gap: 6 }}>{children}</span>
    </div>
  );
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
  display,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  /** Texto del valor (default: el número tal cual). */
  display?: string;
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
          {display ?? value} {unit}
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
  const activePreset = matchingPreset(s);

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
      <div style={{ width: 460, maxWidth: '92vw', maxHeight: '86vh', overflowY: 'auto', padding: '16px 18px', background: PANEL_BG, border: BORDER, borderRadius: 8 }}>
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

        {/* PRESETS (D143): un clic mueve TODO. «medio» = la recomendada. Se resalta solo si coincide exacto. */}
        <ChipRow label="calidad" hint="presets">
          {GRAPHICS_PRESET_IDS.map((id) => (
            <Chip key={id} active={activePreset === id} label={id} onClick={() => updateSettings(GRAPHICS_PRESETS[id])} />
          ))}
        </ChipRow>

        <SectionTitle>MUNDO</SectionTitle>
        <ChipRow label="distancia de visión" hint="terreno">
          {VIEW_DISTANCE_PRESETS.map((p) => (
            <Chip key={p} active={s.viewDistance === p} label={VIEW_LABEL[p]} onClick={() => updateSettings({ viewDistance: p })} />
          ))}
        </ChipRow>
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
          label="escala de resolución"
          hint="la palanca de fps más grande"
          value={Math.round(s.renderScale * 100)}
          min={Math.round(RENDER_SCALE_MIN * 100)}
          max={Math.round(RENDER_SCALE_MAX * 100)}
          step={5}
          unit="%"
          onChange={(v) => updateSettings({ renderScale: v / 100 })}
        />

        <SectionTitle>SOMBRAS</SectionTitle>
        <Slider
          label="distancia de sombras"
          value={s.shadowDistance}
          min={SHADOW_DISTANCE_MIN}
          max={SHADOW_DISTANCE_MAX}
          step={16}
          unit="m"
          onChange={(v) => updateSettings({ shadowDistance: v })}
        />
        <ChipRow label="calidad de sombras" hint={`mapa ${s.shadowMapSize}px`}>
          {SHADOW_MAP_SIZES.map((n) => (
            <Chip key={n} active={s.shadowMapSize === n} label={SHADOW_MAP_LABEL[n]} onClick={() => updateSettings({ shadowMapSize: n })} />
          ))}
        </ChipRow>

        <SectionTitle>AGUA</SectionTitle>
        <Toggle label="olas" value={s.waterWaves} onChange={(v) => updateSettings({ waterWaves: v })} />
        <Toggle label="espuma" hint="cuesta GPU" value={s.waterFoam} onChange={(v) => updateSettings({ waterFoam: v })} />
        <Toggle
          label="refracción"
          hint="ver el fondo — gráficos altos"
          value={s.waterRefraction}
          onChange={(v) => updateSettings({ waterRefraction: v })}
        />
        <Toggle label="reflejos" hint="lagos y ríos" value={s.waterReflections} onChange={(v) => updateSettings({ waterReflections: v })} />
        {s.waterReflections ? (
          <ChipRow label="calidad de reflejos">
            {REFLECTION_QUALITIES.map((q: ReflectionQuality) => (
              <Chip key={q} active={s.reflectionQuality === q} label={q} onClick={() => updateSettings({ reflectionQuality: q })} />
            ))}
          </ChipRow>
        ) : null}
        {s.waterReflections ? (
          // D150 (C6): modo del reflejo — clásico (reflector planar) vs espacio de pantalla (BETA, casi
          // gratis en GPU; lo que la pantalla no ve no se refleja). La calidad de arriba solo aplica al clásico.
          <ChipRow label="modo de reflejo" hint="pantalla = beta, casi gratis">
            <Chip active={s.reflectionMode === 'planar'} label="clásico" onClick={() => updateSettings({ reflectionMode: 'planar' })} />
            <Chip active={s.reflectionMode === 'sspr'} label="pantalla" onClick={() => updateSettings({ reflectionMode: 'sspr' })} />
          </ChipRow>
        ) : null}
        <Slider
          label="alcance del agua de ríos"
          hint="la niebla esconde el resto"
          value={s.riverWaterDistance}
          min={RIVER_WATER_DIST_MIN}
          max={RIVER_WATER_DIST_MAX}
          step={40}
          unit="m"
          onChange={(v) => updateSettings({ riverWaterDistance: v })}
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
            style={{ font: FONT, padding: '4px 10px', cursor: 'pointer', color: INK, background: GOLD, border: BORDER, borderRadius: 5 }}
          >
            volver al juego
          </button>
        </div>
        <div style={{ opacity: 0.45, marginTop: 8 }}>se guarda en este PC · clic en el mundo para recapturar el mouse</div>
      </div>
    </div>
  );
}
