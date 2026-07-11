# 23 — Seguridad y Anticheat

> Estado: ✍ **base aprobada S3** (D103: validación total en servidor + detección
> de anomalías + política de sanciones de dos vías). Consolida lo sembrado por
> media biblia: velado D79, logs D75/D79, reportes D95, anti-dupe doc 22 §6.

## Propósito

Proteger el juego, la economía y la comunidad. Doctrina base (G1, ratificada):
**el cliente es hostil por definición; el servidor es la única verdad.** No hay
anticheat de cliente que perseguir — no confiamos en el cliente para NADA.

## 1. El anticheat es la arquitectura (canon)

- **El cliente envía INPUTS, jamás resultados** (G1): posición, daño, cooldowns,
  recursos, XP, oro, loot — todo se computa y valida en servidor.
- Patrones validados (prototipo): token bucket de tiempo simulado (anti
  speed-hack) · clamps de input · tickets JWT de un solo uso · rate-limits en
  el borde.
- **VAC no aplica a este stack y NO se necesita**: VAC caza clientes
  modificados; nuestro modelo asume el cliente modificado desde el día 0. Lo
  que un cliente trucho puede lograr: verse cosas raras A SÍ MISMO — jamás
  daño, teleport, oro o loot que el servidor no haya simulado.

## 2. Validación por sistema (el checklist del servidor)

| Sistema | El servidor valida |
|---|---|
| Movimiento | física completa (velocidad/salto/nado D20/D46), presupuesto de desplazamiento por tick (anti teleport/fly), colisión activada (D82) |
| Combate | frames de cada acción (startup/CD reales de las fichas), línea de visión y alcance de habilidades, la ventana del parry con timestamp (05 §4), presupuesto de acciones/seg |
| Loot/XP | solo el servidor tira dados (D71/D88); atribución de daño D60 server-side |
| Economía | **transaccional puro** (doc 22 §6): comercio, mercado y compras son transacciones atómicas — el dupe clásico (trade + desconexión) muere en la base de datos, no en un parche |
| Construcción | Build Cost/módulos/altura/huella re-validados en servidor al GUARDAR (el editor del cliente es cortesía; la parcela ilegal jamás persiste); log por pieza y autor (D79) |
| Chat/voz | rate-limits, filtros (D95), reportes con contexto capturado 🟡 |

## 3. Detección de anomalías (D103)

- **Telemetría económica por cuenta**: oro/XP/kills/materiales por hora contra
  bandas esperadas (las tasas de referencia de los docs 07/12 SON el baseline);
  outliers → cola de revisión, no baneo automático.
- **Grafo de comercio**: detección de mulas/RMT (cuentas nuevas que solo
  reciben, cadenas de transferencia, horarios de bot). Las fricciones ya
  decididas (nivel 5, topes <20 h, D75) reducen la señal a revisar.
- **Bots de farmeo**: patrones de ruta/tiempo inhumanos en celdas (el spawning
  por presión D64 da la telemetría gratis); challenge pasivo 🟡 (nunca captcha
  in-game — fricción solo al sospechoso confirmado).
- Regla: **la máquina detecta, el humano confirma** — el permaban de integridad
  (§4) siempre pasa por revisión humana en v1 (el volumen lo permite).

## 4. Política de sanciones (D103 — dos vías, decisión de Carlos)

**Vía CONDUCTA** (chat, voz, nombres, construcciones D79, acoso):
> aviso → mute/velo temporal → suspensión 3 días → 30 días → permaban.
> Con **apelación humana** en cada escalón; strikes caducan a los ~6 meses 🟡.

**Vía INTEGRIDAD** (cheats de combate, dupes, bots, RMT, exploits de economía):
> **PERMABAN directo al confirmarse.** Sin escalada — dañan a TODOS los demás.
> Apelación posible (error técnico), pero la vara de confirmación ya fue alta.

- **Transparencia**: reglas públicas y claras; toda sanción llega con motivo y
  evidencia resumida. Sin shadow-bans (excepto rate-limits técnicos).
- **Exploits de buena fe**: quien REPORTA un exploit sin abusarlo tiene
  garantía escrita de cero sanción (y crédito si quiere) — la comunidad es el
  mejor QA; quien lo abusa antes de reportarlo, vía integridad.
- Rollbacks económicos: ante un exploit de duplicación, la herramienta es el
  log transaccional (§2) — revertir quirúrgico, jamás wipe general.

## 5. Herramientas de moderación (v1, mínimas pero reales)

- Consola de moderador: cola de reportes (construcciones D79 + chat/voz D95 +
  anomalías §3), historial por cuenta, velar/mutear/suspender, notas.
- **El rol de moderación se presupuesta desde el lanzamiento** (doc 13 §10 lo
  exige: «un juego con casas y sin moderadores es una galería de penes
  esperando a pasar»).
- GM in-game 🟡 post-v1; en v1 la consola basta (todo es velable/muteable
  remoto).

## 6. Riesgos honestos

1. **El servidor-válida-todo tiene costo de CPU** (combate de 250 × frames):
   el presupuesto vive en doc 22 §10; la palanca es granularidad de validación
   (frames exactos en combate PvE cercano, presupuestos gruesos en lo lejano) —
   jamás confiar en el cliente como optimización.
2. **RMT nunca muere del todo** (A10 lo castró, no lo mató: parcelas y oro de
   comodidad valen dinero real para alguien): el grafo de comercio es carrera
   armamentista permanente — presupuestar horas de revisión, no solo código.
3. **La primera ola de baneos define la cultura**: aplicar la política desde la
   ALPHA (con cuentas gratis la gente prueba límites) — el lanzamiento no es el
   momento de estrenar el músculo.
