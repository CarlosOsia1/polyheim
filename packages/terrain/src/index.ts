/**
 * @polyheim/terrain — Generación procedural del mundo de OSIA (lógica PURA compartida, S4.1).
 * Sin Three.js, sin red, sin DB, sin `Date.now`, sin `Math.random`: cliente y servidor derivan el
 * MISMO relieve desde una `WORLD_SEED` global, bit a bit. Ver docs/backlog/fase-4-la-travesia.md.
 */

export * from './types';
export * from './noise/hash';
export * from './noise/openSimplex2';
export * from './field/fbm';
export * from './field/domainWarp';
export * from './field/ridged';
export * from './config';
export * from './originClearing';
export * from './height';
export * from './water';
export * from './drainage';
export * from './riverNet';
export * from './chunk';
export * from './biome/types';
export * from './biome/catalog';
export * from './biome/climate';
export * from './biome/select';
export * from './biome/cells';
export * from './biome/relief';
export * from './biome/sky';
export * from './biome/soil';
export * from './biome/waterColor';
export * from './biome/scatter';
