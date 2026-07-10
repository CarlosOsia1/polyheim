# 09 — Jefes

> Estado: ✍ estructura decidida (D38–D40, D43) — **primera ficha completa y
> APROBADA: [Piso 1 «Colmillo Viejo»](jefes/piso-01-alfa.md) (D42 ✅)**.

## Propósito
Los jefes de piso (y futuros jefes intermedios): diseño de encuentro, fases, instanciado,
recompensas y su papel como llave del piso siguiente.

## Decidido

### Estructura (registro)
- Jefe final por piso, en una zona específica (B4). Matarlo desbloquea el piso
  siguiente (B6), **por jugador/party** (B13) — rito de paso personal.
- **Instanciado estilo Destiny** (B5): anuncio al cruzar el umbral, instancia privada
  por party; cada grupo pelea su propia copia.
- **Escala 1–4, diseñado para 4** (B14): soloable para un jugador hábil.
- **Farmeable sin lockout, botín premium la 1.ª vez** (B17).
- El parry vs jefes: stun reducido 0,4 s sin cancelar patrones; pesados y gap-closers
  no parreables (D27 + bestiario 05 §5).

### Sesión S2 (2026-07-09) — decisiones de Carlos
- **P-J3 CERRADA (→ D38, corregida por Carlos en la misma sesión): los monstruos del
  mundo abierto son GLOBALES** (world server compartido, zonas de farmeo incluidas);
  **el SUB-MUNDO del jefe se instancia COMPLETO**: sala del jefe + mazmorra previa
  (si la tiene) + súbditos + mini-jefes, todo tras un **umbral físico sin pantalla
  de carga** (lenguaje visual tipo puerta-de-niebla; tecnología Destiny por debajo).
- **T7 RESUELTA (→ D39): wipe = «solo el viaje»** — expulsión al umbral, jefe resetea,
  **sin costo D16**, reintento inmediato. Opción «abandonar intento» disponible.
- **Jefe del P1: LOBO ALFA COLOSAL** («el origen» de los lobos del claro), **con adds
  en la fase media** (llama lobos del claro estándar).

### Reanimación (→ D40 ✅ RATIFICADA COMPLETA en la revisión guiada de S2)
- Nació del pedido de Carlos («trabajar bien el castigo de muerte para parties»).
  Ámbito: **SOLO instancias de jefe** (en mundo abierto toda muerte es D16 directa).
  Derribado máx. 30 s (los enemigos lo ignoran) + canal de **5,0 s** por un aliado
  → te levantas con **40 % de vida**; **1 reanimación por jugador por intento**; el
  2.º derribo = **espectador** hasta victoria/wipe. Crédito del rito (B13) para
  todos los que estén dentro de la instancia al caer el jefe, vivos o caídos.
  Detalle completo: ficha §3.3.

## Plantilla de diseño de jefe (estándar de las fichas — derivada de la 1.ª)

Toda ficha de jefe define, en este orden:
1. **Identidad y fantasía** — qué ES, qué enseña el piso que él examina, semilla de
   misterio (A15), anuncio del umbral, momento de muerte.
2. **Stats y escalado 1–4** — vida ×(1+0,9·(j−1)), daño ×(1+0,05·(j−1)), adds y
   reanimaciones por tamaño de party; TTK objetivo (300 s × 0,7 uptime, 05 §5).
3. **Reglas del encuentro** — umbral, wipe, abandono, quién cruza.
4. **Fases por % de vida** (patrón: 3 fases 100–70–40) — cada ataque con telegraph/
   activo/recovery en frames, daño efectivo, flag de parry; cadencia por fase;
   transiciones únicas; regla de aggro.
5. **Parry y ventanas de castigo** — qué cabe en el stun 0,4 s; dónde vive el burst
   (whiffs); presupuesto de pociones.
6. **Adds** (si tiene) — reusar mobs que el jugador YA conoce (prioridad, no lectura
   nueva — Filosofía §7).
7. **Arena** — geometría, cobertura, legibilidad low-poly, música por capas.
8. **Descubrimiento** — pistas ambientales + encargo (E9), sin quest obligatoria.
9. **Recompensas** — primer kill vs repetición (B17).
10. **Aritmética de verificación** + **riesgos honestos** con palancas de ajuste.

Reglas duras de jefe: super-armor permanente (sin flinch/knockdown) · el único CC que
entra es el stun de parry 0,4 s (congela sin cancelar patrón; los CC de las armas se
degradan a slow según cada ficha de arma) · el golpe que mata (pesado) SIEMPRE
conserva telegraph largo (≥1,0 s) aunque la fase acelere los demás.

## Fichas

| Jefe | Piso | Estado |
|---|---|---|
| [«COLMILLO VIEJO» — lobo alfa colosal](jefes/piso-01-alfa.md) | 1 | ✅ v1.0 APROBADA (D42) — la plantilla |

## Por diseñar
- [ ] Números de oro/loot del jefe (esperan docs 12/17)
- [ ] Jefes de pisos 2–5 (tras el layout de sus pisos)
- [x] ¿Mini-jefes de mundo abierto con plantilla propia? — RESUELTO (S3, D66):
      existen como arquetipo «mini-jefe global» del bestiario (doc 08 §2), con
      mini-ficha dentro del doc 08 (no ficha aparte). Primera: **la Loba Blanca**
      (doc 08 §5) — el ensayo general del jefe instanciado, mismo lenguaje
      (manada, salto al lejano, aullido) un escalón antes del rito.

> Enlaces S3: los adds y el ecosistema del jefe viven en el **bestiario completo
> del P1** (doc 08, D63–D66); las reglas de instancia (puerta abierta al intento,
> desconexión, crédito) quedaron consolidadas en el **doc 11 §4** (D72).
