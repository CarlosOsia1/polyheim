# Método de diseño de armas: de héroe MOBA a arma de Polyheim

> Decisión D22 (Carlos, 2026-07-08). Cada arma de Polyheim Online se diseña
> transformando la IDEA de un héroe de Mobile Legends en un arma con kit propio.
> Este documento define el proceso; el catálogo de héroes vive en `catalogo-ml.md`.

## La idea (de Carlos, textual en espíritu)

«Cada héroe puede ser un arma»: se toma un héroe de Mobile Legends, su rol y su fantasía
definen la **familia de arma** (tirador → arco; luchador pesado → martillo; asesino →
dagas/shurikens), y sus habilidades se **adaptan y remezclan** al formato de kit nuestro.

## Reglas de adaptación (vinculantes)

0. **1 HÉROE = 1 ARMA (D25, regla de Carlos — por ahora).** Un arma NUNCA combina
   habilidades de dos héroes distintos: TODO su kit sale de SU único héroe fuente.
   Las piezas que falten se INVENTAN alineadas a la fantasía de ese héroe — jamás se
   toman prestadas de otro héroe. Y un mismo héroe no alimenta dos armas.
1. **Inspiración, NO copia.** Se renombra TODO (nada de nombres de héroes ni habilidades
   de ML), se adaptan los efectos, cero arte/lore de ML. Las mecánicas se ajustan al
   contexto MMO-PvE de Polyheim (los héroes ML están pensados para arena PvP 5v5).
2. **Mapeo al kit D6.** Un héroe ML tiene pasiva + 3 habilidades (skill1, skill2, ulti).
   Nuestro kit es más grande: ligero · fuerte/cargado · pasiva · **4 activas** · ultimate.
   Mapeo estándar (respetando la regla 0):
   - Pasiva ML → **pasiva** (o se adapta/deriva de la identidad de ESE héroe, D12).
   - Skills ML → activas (normalmente 2 utilizables tras quitar dashes, D23).
   - Las activas FALTANTES (2 aprox.) → se **inventan** desde la fantasía del mismo
     héroe (variaciones de sus mecánicas, nunca de otro héroe).
   - Ulti ML → **ultimate** (adaptada).
3. **Regla D23 — nada de dashes en las activas.** Si una habilidad del héroe es un
   dash/parpadeo (Balmond skill1, Saber skill2), se **replantea o se elimina**: la
   movilidad ya la da el dash universal (D10) y su modificador por arma. **Las ULTIMATES
   sí pueden ser dashes** (ej.: ulti de corte-en-carrera).
4. **Encaje PvE.** Cada efecto se revisa contra el combate de Polyheim: acción pura (D14
   — los proyectiles/áreas tienen hitbox real, se puede fallar), TTK «ágil con peso»
   (D18), telegrafía legible para el parry (D11), mobs y jefes en vez de héroes enemigos.
   Los CC (stun/slow) se calibran para PvE (y duelos F1).
5. **Varios héroes comparten familia** (muchos tiradores). Cada uno da UN ARMA DISTINTA
   de esa familia (dos «arcos» diferentes pueden coexistir, como dos tiradores en un
   MOBA) — pero cada arma tiene UN solo héroe fuente (regla 0), y para el roster v1
   (D21: 6 armas) se elige un representante por nicho.
   *Excepción registrada:* la **hacha lanzable** es concepto propio de Carlos [F]
   (God of War), anterior al método — no tiene héroe ML fuente.
6. **Todo queda grabado.** Cada héroe procesado se registra en `catalogo-ml.md` con su
   kit original resumido y su propuesta de adaptación. Nada se pierde entre sesiones.

## Plantilla de ficha de adaptación

```
## <Héroe ML> → <ARMA de Polyheim> (nombre propio por definir)
- Familia: arco | espada | hacha | martillo | dagas | bastón | lanza | escudo | otra
- Dificultad: ★1–5 (D35: qué tan duro es ser FUNCIONAL con ella — visible al jugador)
- Fantasía: (una línea: qué se siente jugarla)
- Pasiva: (adaptación de la pasiva ML o nueva)
- Activa 1-4: (efectos adaptados; marcar cuál se inventa)
- Ultimate: (adaptación de la ulti ML)
- Dash modificado: (cómo altera el dash universal, D10)
- Notas: (qué se quitó/cambió y por qué; riesgos de balance/PvE)
- Estado: 💡 concepto | 🟡 borrador aprobado | ✍ ficha completa | ✅ diseño cerrado
```

## Proceso por sesión

1. Investigar el kit real del héroe (wiki de ML) → resumen al catálogo.
2. Proponer la adaptación con la plantilla (Claude propone, Carlos corrige/aprueba).
3. Las aprobadas pasan a ficha completa (documento propio por arma, con números:
   daños, cooldowns, frames, costos de estamina del dash, maestría).
