import { positionLocal } from 'three/tsl';

/**
 * Tipos de nodo TSL (proxy) para las firmas compartidas de los builders de scatter. `@types/three` NO
 * exporta el tipo `Node` con nombre (es el default interno de `nodes/core/Node`), así que tomamos el tipo
 * ANCHO `Node<T>` que PRODUCEN los operadores desde el retorno de `.mul` sobre un nodo canónico
 * (`positionLocal` y sus swizzles). A ese tipo son asignables `float(const)`, swizzles, atributos y
 * cualquier resultado de operación (a diferencia de `typeof positionLocal`, que es un `AttributeNode`
 * demasiado estrecho). Solo se usan en posición de TIPO (cero runtime).
 */
export type Vec3Node = typeof positionLocal.xyz;
export type FloatNode = typeof positionLocal.y;
export type Vec2Node = typeof positionLocal.xz;
