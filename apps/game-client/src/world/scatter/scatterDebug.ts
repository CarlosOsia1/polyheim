/**
 * scatterDebug — estado de DEBUG del bosque para el PerfHUD (herramienta de dev, no UI de producto).
 *
 * Singleton de módulo (como `localPlayer`): lo MUTA `WorldScatter` por frame (sin re-render de React) y lo
 * LEE el `PerfHUD` en sus ticks (~5 Hz). Expone el llenado del pool (¿desborda? → riesgo de recorte).
 */
export const scatterDebug = {
  /** Llenado del pool de scatter más cargado (0..100 %). ~100 % sostenido = riesgo de recorte. */
  fillMaxPct: 0,
  /** true si algún pool desbordó CAPACITY alguna vez (con empaquetado por cercanía, recorta solo lejanos). */
  overflow: false,
  /** Nº total de instancias de scatter vivas. */
  treeTotal: 0,
};
