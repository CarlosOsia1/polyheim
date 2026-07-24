# Preguntas abiertas

> Todo lo pendiente de decidir, agrupado por área. Cuando se decida, la respuesta pasa a
> `registro-decisiones.md` y aquí se marca resuelta.
> Prioridad: 🔴 estructural (bloquea otros documentos) · 🟠 importante · 🟢 puede esperar.

## 🟢 F2 — EL CORAZÓN DEL COMBATE (EN CURSO, S11)

> Arrancó F2 con el re-slicing **D154** (A «contra nada» → B «mobs de prueba» → C diferido: lobo+arena).
> Backlog completo: [`f2-backlog.md`](f2-backlog.md). Aquí van solo las decisiones de combate aún
> abiertas, etiquetadas por el tramo donde se resuelven.

- **🔴 P-C11 — Modelo de reconciliación del parry en red (favor-DEFENSOR ↔ lag-comp D148).** El riesgo
  nº1. La lag-comp D148 rebobina al BLANCO (favorece al atacante, estándar Source); el doc 05 §4 pide
  favorecer al DEFENSOR (~100 ms). Filosofías opuestas en el mismo golpe. **Research CERRADO** (D114,
  25 claims verificadas → [`research/f2-netcode-parry.md`](research/f2-netcode-parry.md)). **Recomendación
  a decidir con Carlos:** modelo **HÍBRIDO sub-tick con prioridad al defensor** — el GOLPE se resuelve con
  favor-the-shooter (la lag-comp D148 ya construida), pero el PARRY se adjudica en el **timestamp del
  defensor** con rewind de estado completo (patrón SnapNet), bordes de ventana ligados al **timestamp
  continuo** (no a la rejilla de 50 ms — validado por `combat/actions.ts`), + opcional un input-delay de
  telegrafía del atacante estilo For Honor (33 ms). Mitigar forja de timestamp (clamp al reloj server +
  cap 250 ms) y doble-favorecimiento (el parry se chequea PRIMERO y gana los empates). Se aplica en
  **F2·B [B9]**. Sigue abierto: **cap de rewind 250 ms (D148) vs ~150 ms (doc 22 §4)** — reconciliar a uno.
- **🟠 P-C12 — Daño provisional del mob de prueba.** La tabla 08 §3 dice **156** (lobo nv10 bruto); el
  ejemplo de balance 05 §4 dice **135**. Gobierna el «te matan al 4º golpe» y el castigo del whiff.
  Fijar un valor provisional para **F2·B** (aplica cuando el mob ataca).
- **🟠 P-C7 (reactivada) — super-armor / hit-flinch.** ¿El mob de prueba tiene super-armor o cada golpe
  lo hace flinch (por defecto: sin super-armor)? ¿El fuerte cargado de la Espada tiene super-armor en su
  startup comprometido? Y falta la **duración** del hit-flinch del mob. Se necesita en **F2·B [B6/B10]**.
- **🟠 P-C13 — Binding de input + reconciliar la ficha de espada con la fusión ligero/fuerte.**
  **Estado S11 tras D159 (EN CÓDIGO, provisional, a confirmar con ojos/playtest):** **clic izq = CARGA**
  (mantener→soltar: soltar rápido = cadena ligera L1→L4 · soltar tras `chargeMs`≈300 ms = FUERTE, que
  reinicia la cadena) · **clic der = PARRY** (al presionar; aborta la carga) · **F = dash** · Q libre.
  Reemplaza el mapa anterior (Q=dash, F=parry). Pendiente el binding definitivo (¿mouse-side buttons?).
  **🔴 Sub-pregunta de diseño abierta por D159 (reconciliar la ficha `armas/espada.md` §2 + `f2-backlog`):**
  la ficha define el fuerte con DOS variantes en su input — *fuerte tap* (260%, CD 5 s) y *fuerte cargado*
  (0.6→0.9 s → 300→360% + super-armor, con NIVEL de carga que escala daño). La fusión de D159 **elimina el
  «fuerte tap»** y hoy el fuerte es de coeficiente ÚNICO (binario, sin nivel que escale). Decidir con
  Carlos: (1) ¿el tap-fuerte desaparece de verdad? (2) ¿el fuerte por-mantener conserva NIVEL de carga que
  escala daño (mantener más = más daño, hasta un tope) o se queda binario? (3) el super-armor. Afecta el
  balance §10 de la ficha — se aterriza en **F2·B** (cuando haya blanco y daño real); por ahora F2·A es
  feel sin daño, así que binario alcanza para probar la sensación.
- **🟢 P-C14 — Autocuración en el feel-test.** ¿El sandbox incluye poción (30%, CD 30 s, D19) o es feel
  puro sin curas? Cambia el tuning de estamina/TTK. Decidir al llegar a **F2·A/B**.
- **🟢 P-C15 — Evento de muerte limpio del mob.** F2·B debe emitir un evento de muerte limpio (para que
  XP/loot lo consuman en F3) aunque F2 no otorgue nada.
- **🟢 (DIFERIDO F2·C) — Arena + «lobo solitario».** Dónde se pelea el combate canónico (claro del Reino
  Verde, D117) y cómo se reconcilia «el reino que enseña con un lobo» con «los lobos son manadas nv6–10»
  (los docs no tienen un lobo solitario de bajo nivel). Se decide en **F2·C**, pausado por ahora.
- *STUN/TURN del WebRTC para prod: ya rastreado como **P-T9** (abajo, F1) — se ejecuta en **F2·B [B17]**.*

## ✅ F1 (FUNDACIONES DE CÓDIGO) — CERRADA (S10, medida y aprobada por Carlos: «ya medí el F1 y me gusta todo»)

> **F1 cumplió sus criterios de SALIDA (doc 24):** paridad (D113) · locomoción COMPLETA en red —
> caminar/correr/saltar/**nadar** — sobre el Reino Verde (mundo circular finito 2,5 km + anillo de niebla,
> D152) · **fps/feel confirmados por Carlos**. La fundación de red/render/terreno es de nivel industria
> (tick fijo autoritativo, predicción+reconciliación, netcode WebRTC con lag-comp D148, workers, SSPR).
>
> **Coletazos DIFERIDOS por decisión (no bloquean F1 ni el arranque de F2):** sonido → **fase F1.5**
> (P-F1a) · **Electron** → sesión dedicada (P-F1c) · pulido 🟠 (luz plana de día P-A2 · geomorph del
> terreno P-T8) · opcionales (falloff de ALTURA del terreno hacia la niebla; cascadas P5) · STUN/TURN
> del canal WebRTC para prod (P-T9, se decide en F2). **SIGUIENTE FASE: F2 — combate** (doc 24 §2).
>
> Verificar SIEMPRE con `pnpm typecheck && pnpm test` en la raíz + build del cliente + `pnpm verify` en
> game-server. Claude NO commitea; Carlos decide. (Historial de cómo se construyó F1: abajo y en D104–D152.)

**✅ HECHO Y CONFIRMADO (ojos de Carlos):**
- **Gate de paridad visual** (D113): El Mundo se reconoce en Polyheim.
- **Parpadeo de árboles** muerto (D112: render absoluto por piso, sin floating-origin).
- **SALTO / gravedad (D20 → D115): COMPLETO.** Sim 3D-vertical (`applyMovement3D`), protocolo
  **v10** (bit de salto en INPUT + `y/vy/grounded` en entidades), predicción/reconciliación sin
  snap. Carlos: «me encanta». Rol en combate = **evasión POSICIONAL** (esquiva ataques bajos por
  estar en el aire, SIN i-frames); el pago se siente en F2. Pulidos opcionales pendientes (aterrizaje
  pesado, slide activo en pendiente, preset expresivo, Hermite de remotos).

**🚧 EN CURSO — AGUA + NADO (D116 arquitectura · D117 regla bioma/estación). Plan por fases:**
- ✅ **P0** esqueleto de API: `waterLevelAt(seed,x,z)` en `@polyheim/terrain` (fuente única, determinista).
- ✅ **P1** LAGO-TEST = **cuenca CONTENIDA** (fondo hundido + labio que contiene el agua, `composeLakeTest`
  en `water.ts`; golden de determinismo + contención). Está en **(130,−30)**, ~133 m del spawn.
  *(El «lago flotante» que vio Carlos se arregló: el labio queda sobre el nivel en todo el perímetro.)*
- ✅ **P2 → REESCRITO con DEPTH-BUFFER (D118), ✅ CONFIRMADO por Carlos** («me encanta»): clon del asset Unity
  «Low Poly Water 100% GPU». `MeshBasicNodeMaterial` UNLIT; profundidad en metros (ruta viewZ) + **refracción**
  (se ve el fondo) + **espuma de intersección** (Roystan) + **olas Gerstner por zonas** + recorte de orilla
  **CONFORMADO al terreno por depth** (mató el «gran problema» del disco analítico que no casaba con la malla) +
  **rocas** que el depth envuelve con espuma + `pass({samples:0})`+**FXAA** en AtmosphereFX. Paleta **DERIVA del
  bioma+estación** (`waterBaseAt`, superficie `'water'`; D117/D119). Bugs corregidos: psicodélico bajo el agua,
  manchones de espuma en hondo. Perillas de espuma/olas/paleta 🟡 (se siguen afinando con los ojos de Carlos).
- ✅ **ARQUITECTURA REVISADA (D119): veredicto «SANA»** — refactor aplicado (código muerto borrado, `tintBySeason`
  reusado como patrón vivo, `waterBaseAt` puro, `'agua'`→`'water'`); + **garantía «nunca más»** de D117 (regla dura
  en CLAUDE.md + guardrail en `cells.test.ts`). El agua es la plantilla honesta que los arbustos/props copiarán.
- ✅ **P2 CERRADO — EL AGUA QUEDÓ LISTA (D122, confirmado por Carlos).** Pulido final: iluminación **por HORA**
  (Lambert sobre la elevación del sol; se separó el gate `sunUp` del brillo `dayLight` — antes era por baldes
  día/noche/amanecer/atardecer) · agua alimentada del sol/luna REALES del bus `atmo` · **reflejo de la LUNA** (nunca
  existió: el glint iba gateado por `sunOn`) · noche viva (cielo lunar en el fresnel + grado nocturno Purkinje que
  mató el verde «ácido») · gradiente de profundidad que se pierde de noche · espuma **worley celular** · variación de
  triángulos restaurada (`nShade`: regresión de `WAVE_SCALE` 0.9→0.2) · lluvia/nieve ya no quedan detrás del agua.
- ⏳ **SIGUIENTE: P3 = el NADO** (moveMode suelo/aire/agua derivado+almacenado que VIAJA por el wire como
  `grounded`, flotación amortiguada+clampeada, `WATER_DRAG` ~0.5, `SWIM_SPEED` 2.5 m/s, salto deshabilitado en
  agua + exit-hop, sin atacar D46 — **YA investigado**; síntesis completa, listo para implementar sobre
  `applyMovement3D`). **Decisión previa pendiente:** la cámara submarina (ver 🆕 abajo).
- ⬜ **P4** ríos por drenaje (agua procedural REAL; regiones fluviales 512 m + Red Blob + Priority-Flood;
  el lago-test es un PUENTE) · **P5** cascadas + enlace canónico Lago Espejo/Manso (D52) por stamp Capa 2.

**📋 PENDIENTES DE F1 (tras agua+nado):** semilla/máscara circular del P1 (D99) · sonido ambiente (D102) ·
Electron (D106). Luego **F2** (combate/parry EN RED — el riesgo nº1 de diseño).

**🆕 PREGUNTAS ABIERTAS QUE SALIERON DE D122 (S5):**
- 🟠 **P-A1. CÁMARA SUBMARINA — ¿se reabre?** (pedido de Carlos, S5). **D116 la había descartado** («cámara
  submarina: NO, D46 es superficial»), pero ese razonamiento tiene un HUECO: se dijo que no porque no hay buceo
  (D46), y eso ignora que la cámara es de **TERCERA PERSONA** — se hunde bajo la lámina aunque el jugador nade en
  superficie (ya pasó: el bug «bajo el agua me veo psicodélico» de D118). O sea: **NO contradice el «sin buceo»**;
  es render/cámara, no contenido subacuático. Sub-preguntas: (a) ¿efecto de pantalla completa conmutado en el centro
  de la cámara (barato, estándar, «salta» en el borde) o **línea de agua real** partiendo la pantalla (Subnautica /
  Sea of Thieves / AC Black Flag — necesita la lámina renderizada DESDE ABAJO + máscara en screen-space, bastante
  más trabajo)? (b) ¿entra en P3 (nado) o queda como pulido posterior? Nota técnica: hoy el material del agua es
  `FrontSide` → desde abajo la lámina **se culea** (no se ve), así que cualquier opción necesita al menos
  `DoubleSide` + su tratamiento.
- 🟠 **P-A2. LA LUZ DEL MUNDO ES PLANA DE ~8am A ~3pm.** Hallazgo de D122: los keyframes `dia` (t=0.333) y
  `dia-tardio` (t=0.625) de `biomes.ts`/`presets.ts` son **IDÉNTICOS** (sunIntensity 2.4, sunColor, ambiente y
  exposición) → **todo el mundo** (terreno/árboles, no solo el agua) tiene la misma luz ~7 h de juego; lo único que
  cambia es la dirección del sol y las sombras. El AGUA ya se independizó (va por elevación, D122), pero el resto
  no. ¿Se meten keyframes intermedios (mediodía real más intenso/cenital)? **Toca la atmósfera heredada de OSIA
  (D100 «el clima de OSIA tal cual»)** → sería una divergencia CONSCIENTE a registrar, como la niebla de D108.

**🆕 PREGUNTAS ABIERTAS QUE SALIERON DE D126 (S9 — revisión adversarial de los ríos):**
- 🟠 **P-A3. VALLES-CAÑÓN: ¿se consagran o se re-arquitecta el tallado?** La revisión multi-agente midió
  (empíricamente, seed 1337) que `riverFloorAt` **sobre-cava ~3–5× el perfil diseñado**: el fold de `smin`
  NO es idempotente (`smin(a,a,5)=a−1.25`) y los buckets del índice espacial repiten cada segmento **×25 sin
  dedup** → lecho real 4–6+ m bajo el diseño de −2.2 m, y una franja de terreno BAJO la lámina mucho más ancha
  que el corredor de agua (mediana ~28 m, «trinchera» seca bajo el nivel del agua). *(Mitigada después en la
  misma S9: el corredor pasó a cubrir el pie del valle completo — `RIVER_WATER_MARGIN = RIVER_VALLEY_HALF` —
  así que el valle inundable queda CON agua; solo persiste trinchera residual donde el sobre-tallado excede
  `rValley`, cola p90.)* *(S9 FINAL, D126.8: el síntoma visible quedó NEUTRALIZADO — la lámina ahora se hornea
  del piso REAL (`riverFloorOn + fill`), así que el agua reposa en el fondo tal cual esté de sobre-tallado, y
  si esta pregunta algún día re-arquitectura el fold, la lámina lo sigue sola. Lo que queda de P-A3 es la
  cuestión ESTÉTICA/de deuda: ¿consagrar los valles-cañón (hoy el look aprobado) o volver al perfil diseñado?
  El intento de re-tallado (dedup + min duro por cadena) quedó documentado en D126.7 como implementación de
  referencia si un día se decide (b) — Carlos lo frenó a tiempo en S9: «los valles no se tocan».)* ⚠️ **PERO ese sobre-tallado
  ES el look que Carlos aprobó con ojos** («me gusta muchísimo como genera los valles») — profundidad nadable
  en todo el corredor incluida (≥2.75 m medidos, el nado engancha bien). Preexistente de D125 (el cambio D126 lo
  REDUJO); NO se «arregló» en silencio a propósito. Decisión de Carlos: (a) consagrarlo como diseño (documentar
  el mecanismo real y re-nombrar perillas — lo hondo dejaría de ser «bug»), o (b) re-arquitectar la combinación
  (dedup de segmentos + min duro intra-cadena + UN smin contra el terreno, k menor) y **re-calibrar el look con
  ojos desde cero** (los valles cambiarían). La trinchera-bajo-lámina empuja hacia (b) o hacia un híbrido.
- 🟢 **P-A4. AGUA COLGADA en laderas empinadas/borde del dominio.** En tramos donde un río baja un escalón
  fuerte (p. ej. (1433,−24)), la lámina del segmento MÁS CERCANO queda hasta ~13 m sobre el terreno tallado a
  5–7 m del eje — agua al borde de un vacío sin derramarse (el perfil del río no tiene «labio» de contención
  lateral como el lago). Preexistente de D125 («zonas inclinadas: aceptadas»), D126 lo mitigó 1.55 m. Candidatas:
  labio lateral tipo `basinProfile`, o cascadas/rápidos de P5 que lo conviertan en feature. Verificar con ojos
  cuánto se NOTA de verdad antes de invertir aquí.
- 🔴 **P-A6. FPS: presupuesto roto por el agua ancha.** Tras D126.4 (corredor = pie del valle) el HUD marca
  **34–38 fps con ~870–960 k tris** (antes 60 fps / ~780 k). Sospechosos, por orden: fill-rate/overdraw de la
  sábana transparente (malla de agua ~2× más ancha), el reflector planar (re-renderiza la escena), y la densidad
  `RIVER_MESH_STEP = 2.5 m`. Palancas: subir el paso a 3–3.5 m, bajar `across`, aprovechar el colapso de
  contención (ya recorta), perfilar con `escala render`. Regla doc 22 §10: «un presupuesto roto detiene la
  feature, no al revés» — esto va ANTES de más pulido de ríos. *(ESTADO tras la campaña S9 de medición con
  bisector, D127–D136: sesión limpia = SIN agua 60 fps ESTABLES; con agua ~47–50. DESCARTADOS con datos:
  sombras (~2-3 fps), vegetación (0), post-FX (0), churn de chunks (stream/s 0·0·0), valles/tallado (no es
  per-frame), reflector del río (~8 fps — Carlos decidió restaurarlo: «agua full»), vértices de la malla
  (tiles D135 no movieron la aguja). SOSPECHOSO RESTANTE (~13 fps): el COSTO FIJO del material del agua — las
  copias de framebuffer por frame para la refracción (`viewportSharedTexture`) y la lectura de depth
  (`viewportDepthTexture`), que se pagan con CUALQUIER agua en pantalla. Verificarlo/atacarlo implica tocar el
  material (p. ej. río sin refracción, o refracción solo cerca) = SACRIFICIO VISUAL → decisión de Carlos.
  Palancas vivas sin costo visual: `RIVER_VIEW_DIST` (320 m, D136) y `RIVER_REFLECTION` (off = +8 fps).)*
- 🟢 **P-A5. Lecho «∝ semiancho» saturado.** `riverBed` da 1.2 m constante para todo el rango real de `half`
  (2–3): la jerarquía Leopold-Maddock del hondo no engancha (troncos y arroyos tallan igual). Documentado en el
  código + test-guardián del invariante render=física (D126). Si se quiere que los troncos caven más hondo:
  subir `RIVER_BED_K` a ≥0.6 (y entonces UNIFICAR el orden de conversión de la lámina — el guardián avisa).

**📝 PENDIENTES DE DOC (mantener la biblia coherente con el código):**
- **doc 05-combate:** matriz de defensa (salto = evasión posicional de ataques bajos, sin i-frames — D115).
- **doc 22-arquitectura:** netcode vertical v10 (D115).
- **doc 03-generacion + D99:** hidrología PROCEDURAL para F1 (D116 actualiza el ORDEN de D99); cuerpos con
  nombre (Lago Espejo/el Manso, D52) por stamp de Capa 2 → anotar en D52.

## Identidad del proyecto

- ~~✅ **P-I1. Nombre** — RESUELTA (provisional): **Polyheim Online** (→ A8).~~
- ~~✅ **P-I2. Marca** — RESUELTA: marca propia del juego; hereda el lenguaje visual del
  mundo 3D, no el branding OSIA (→ A12).~~
- ~~✅ **P-I3. Narrativa** — RESUELTA: lore ambiental ligero (→ A13), refinada a
  MISTERIO TOTAL (→ A15). El «mito fundacional» quedó reemplazado por la **guía
  interna de misterio** (`docs/25-guia-misterio-interna.md`, D53): 3 verdades en
  competencia, glifos, teorías folclóricas — 🟡 contenido en revisión de Carlos.~~
- 🟠 **P-I4. Público objetivo y rating.**
- ~~✅ **P-I5. Modelo de negocio** — RESUELTA: pago único (B2P), cero pay-to-win;
  cosméticos opcionales podrían llegar después (→ A10). Ojo a la tensión T3
  (sostenibilidad de servidores).~~

## Plataforma y técnica

- ~~✅ **P-T1. Stack y plataforma** — RESUELTA: PC en Steam + stack web (TS +
  Three.js/WebGPU + Electron), servidor Node, build web opcional (→ A9, confirmada).~~
- ~~✅ **P-T2. Código del prototipo** — RESUELTA: reusar los paquetes puros (terrain,
  atmosphere, protocolo/movimiento, clipmap, voz), apps nuevas limpias (→ G3).~~
- ~~✅ **P-T3. Specs mínimas objetivo** — RESUELTA (→ G4): gama media ~2018
  (GTX 1060 / RX 580, 8–16 GB RAM) a 60 fps; es la vara de TODOS los presupuestos
  de rendimiento. Máquinas menores: slider «detalle de vecindario» + ajustes.~~
- ~~✅ **P-T4. Concurrencia objetivo** — RESUELTA (→ G5): 150–250 por piso +
  canales con mundo persistente único; escalado por AOI+VAT+celdas dormidas.~~
- ~~✅ **P-T5. Región inicial** — RESUELTA (→ G6): NA-Este/Miami única al
  lanzamiento (Colombia ~50–80 ms); multi-región post-v1 si la población paga.~~
- 🟢 **P-T6. Costos de infraestructura aceptables/mes.**
- 🟠 **P-F1a. SONIDO AMBIENTE → MOVIDO A FASE F1.5 (decisión de Carlos, S10).** Ya NO es parte de F1: se
  hace una **fase F1.5 dedicada** a la infraestructura de audio (para que cada acción nueva a partir de ahí
  tenga su sonido). Sigue bloqueado por ASSETS (no hay audio en el repo): al abrir F1.5 hay que decidir de
  dónde salen (OSIA o nuevos), PositionalAudio espacial vs lecho estéreo, y qué suena por proximidad.
- ~~✅ **P-F1b. MUNDO CIRCULAR vs INFINITO — RESUELTA (D152, S10).** Carlos: «ningún mundo es infinito,
  todos tienen radio definido, son mundos circulares». Se corrigió el «mundo infinito» de F4 hacia lo YA
  decidido (D44: P1 = radio 2,5 km; D49: borde = anillo de niebla + empuje suave). IMPLEMENTADO: frontera
  suave server-authoritative + anillo de niebla en todos los materiales del mundo, confirmado por ojos. La
  «semilla-madre por piso» sí es multi-piso (fase posterior); para F1 (un piso) basta la seed actual.~~
- 🟠 **P-F1c. WRAPPER ELECTRON (D106) — necesita DECISIONES + no verificable en esta sesión (D151).** Andamiaje
  listo para hacer, pero requiere: ¿arranca en fullscreen o ventana (y tamaño)?, ¿título/ícono?, ¿auto-update
  ya o post-alpha?, y no se puede verificar que lanza sin un display. Es aditivo (no bloquea arrancar F2). Se
  hace en una sesión dedicada con esas respuestas.
- 🟠 **P-T9. Canal WebRTC en PRODUCCIÓN (D148, S10).** El hot path ya corre por DataChannel
  no-confiable con fallback WS. Para que levante FUERA de LAN faltan: (a) **STUN/TURN** por
  config (¿coturn propio en el mismo Miami de G6, o servicio?); (b) medir % de jugadores tras
  NAT/firewall que caen a WS y si el fallback les basta; (c) **cuantización q16** del DELTA
  cuando el hub crezca hacia 250 (doc 22 §10 — hoy f64 a propósito por la reconciliación bit a
  bit, SHD-02). Decidir en F2 cuando el netcode de combate lo exija.
- ~~✅ **P-T7. Framework de la app cliente** — RESUELTA: **Vite + React + R3F +
  Electron** (recomendación de Claude aprobada por Carlos; → D106). Electron se
  cablea más adelante en F1.~~
- 🟠 **P-T8. Pulido de LOD/streaming (tier-2 del parpadeo, → D109).** Confirmados
  por simulación, no aplicados (mayor cambio; son «pop»/«stutter», no el «blink»
  ya resuelto): (a) **TERR-02** — geomorphing o crossfade dithered en la promoción
  de tiles del terreno (el pop de silueta/sombreado cada ~8 s al caminar); (b)
  **SCT-4** — rebuild INCREMENTAL del ScatterManager (hoy re-hornea los 6 pools
  completos a cada cruce de chunk = hitch de 10-17 ms; rangos de slot estables por
  chunk). Decidir cuándo (¿tras el gate de paridad, con fps medidos en G4?).
- 🟢 **P-T9. Robustez latente de streaming (→ D109).** Sin urgencia (hoy no
  disparan): (a) presupuesto de pool priorizado por DISTANCIA en scatter/pasto
  (el descarte por orden de inserción tiraría el frente de marcha si desbordara)
  + test dorado que ate CAPACITY a la densidad del catálogo; (b) **RD-3** —
  shadow-camera del sol anclada al jugador (hoy al origen: no hay sombras de sol
  fuera del claro), decidir si la paridad con OSIA lo exige.

## Mundo y pisos

- ~~✅ **P-M1. Desbloqueo del jefe** — RESUELTA: por jugador/party, rito de paso
  personal (→ B13).~~
- ~~✅ **P-M2. Muerte** — RESUELTA: respawn en último pueblo seguro + costo moderado;
  wipe en jefe = expulsión + reintento; sin drop de items (→ D16). Falta calibrar los
  números del costo (oro/¿XP parcial?).~~
- ~~✅ **P-M3. Viaje rápido** — RESUELTA: waypoints entre pueblos descubiertos, pagando
  oro; primera vez a pie; monturas post-v1 (→ B15).~~
- ~~✅ **P-M4. Agua** — RESUELTA: nado superficial sin buceo en v1; lento, sin
  atacar, drena estamina; subacuático post-v1 (→ D46).~~
- ~~✅ **P-M5. Cuevas/subsuelo** — RESUELTA para v1: terreno una-altura + cuevas
  falsas por stamps; el subsuelo REAL se investiga en serio para P2+ aunque tome
  meses (→ D47). Queda viva como línea de investigación técnica (→ doc 22).~~
- ~~✅ **P-M6. Noche** — RESUELTA COMPLETA: noche más peligrosa y jugosa (→ B16);
  ciclo de ~40–45 min con noche de ~12–15 (→ C6).~~
- ~~✅ **P-M7. «El bioma define los niveles»** — RESUELTA: anillos de nivel SUAVES
  por distancia a la ciudad, deformados por el terreno; era nivel de zona/mobs
  (→ D45).~~
- ~~✅ **P-M8. ¿Eventos de mundo?** — RESUELTA (→ D93): NO en v1 (el ritmo vivo ya
  existe: noche B16, clima C4/D92, la Loba); eventos programados = contenido-
  servicio post-lanzamiento.~~
- ~~✅ **P-M9. NPCs** — RESUELTA (→ D67 + D69): «funcionales con chispa» (nombre +
  oficio + 3–5 líneas rotativas, sin árboles de diálogo); roster canónico de 17 del
  P1 en `mundo/piso-01-asentamientos-y-pois.md`. Queda 🟡 el pase de escritura de
  las líneas exactas (de una sola mano, reglas doc 25).~~

## Combate

- ~~✅ **P-C1. Targeting** — RESUELTA: acción pura (→ D14).~~
- ~~✅ **P-C2. Recurso** — RESUELTA: cooldowns + estamina defensiva (→ D15). Falta
  calibrar: costo por dash, regen, ¿sprint consume?~~
- ~~✅ **P-C3. Curación** — RESUELTA en lo central: pociones con cooldown individual,
  sin healer obligatorio (→ D19). Falta: ¿regen fuera de combate?, tipos de poción,
  ¿algún arma con soporte suave a futuro?~~
- ~~✅ **P-C4. TTK/ritmo** — RESUELTA: «ágil con peso» (→ D18). Los números finos van
  en las hojas de balance.~~
- ~~✅ **P-C5. Armas de lanzamiento** — RESUELTA COMPLETA: Arco (Miya), Espada
  (Alucard), Hacha ([F]), Bastón (Eudora), Shurikens (Saber), Lanza (Zilong);
  martillo = 1ª post-v1 (→ D21).~~
- ~~✅ **P-C6. Sinergias con la segunda arma** — RESUELTA: ninguna mecánica en v1
  (→ D9).~~
- 🟠 **P-C7. Stagger/poise:** ¿los golpes interrumpen? ¿super-armor en armas pesadas?
- ~~✅ **P-C8. Ventanas del parry** — RESUELTA provisionalmente (D27): ventana 150 ms,
  stun 0,8 s, castigo ×2; «después se ajusta» jugando.~~
- 🟢 **P-C9. Friendly fire en party** (¿las AoE dañan aliados?).
- 🟠 **P-C10. Aclarar la intención de Carlos [F]:** «que el resto de habilidades se
  activen con dash o algo» — ¿significa que lo que no se parrea se esquiva con el dash
  (defensa residual)? Confirmar y documentar la matriz defensa (parry/dash/bloqueo?).
- ~~✅ **P-C11. «Cargas de color»** — RESUELTA: era solo un ejemplo, no hay mecánica
  (→ D17).~~

## Progresión y economía

- ~~✅ **P-P1. Filosofía de progresión global** — RESUELTA, aprobada «por ahora»
  (→ D58 ✅, `docs/10-progresion.md`): regla de la moneda única + mapa de monedas +
  ritmo «nunca dos barras nuevas a la vez». T8 resuelta de paso (→ D54).~~
- 🟠 **P-P2. Curva de XP fina** — el cap ya está (→ D55: ligado al piso techo, v1 =
  20); quedan los números (XP por nivel, tiempo-a-cap objetivo ~25–35 h 🟡, XP por
  fuente) — con playtest.
- ~~✅ **P-P3. Equipo** — RESUELTA COMPLETA: equipo ligero, 4 slots, stats simples
  (→ E8) + 3 rarezas suaves Común/Fino/Excepcional, sin durabilidad (→ D87).~~
- ~~✅ **P-P4. Loot** — RESUELTA en estructura (→ doc 17 §4 + D87/D88): tabla de
  4 líneas por enemigo (oro/materiales/equipo/raros), loot personal D71, jefe
  premium 1.ª vez B17, pity suave oculto. Números exactos 🟡 con beta.~~
- ~~✅ **P-P5. Crafting** — RESUELTA COMPLETA: v1 mínimo (F12) + ejecución D89
  (nodos deterministas, interacción directa sin herramientas, taller público +
  banco de parcela, sin profesiones, comida solo fuera de combate). Recetas
  exactas 🟡 en doc 18 §3.~~
- ~~✅ **P-P6. Economía** — RESUELTA en estructura (→ D74–D77, doc 12): oro único ·
  mercado por piso a precio fijo · mantenimiento suave de parcelas · anti-RMT
  (binding + fricciones) · T3 saldada (cosméticos post-v1, regla dura cero
  poder/territorio). Quedan 🟡 los precios ancla (con beta) y P-T6 (costos de
  infra).~~
- ~~✅ **P-P7. Formato exacto de las pruebas de maestría** — RESUELTA (→ D61 + fichas
  §8): las 3 pruebas (M10/M30/M50) son instancias del maestro del arma, gratis, CD
  5 min, escaladas a tu nivel; M10 = mini-M30 de comprensión (criterios 🟡 doc 07
  §6), M30 desempeño 90 s, M50 dominio contrarreloj — estas dos ya vivían en las
  fichas.~~
- 🟢 **P-P8. Contenido de los hitos de expresión de maestría** (D59/D54): títulos y
  cosméticos de M10/M34/M42/M46 (nombres, arte dentro de la paleta F13) — puede
  esperar al doc 19/21.

## Social y vivienda

- ~~✅ **P-S1. Tamaño de party** — RESUELTA: 4 (→ F3); formación, reparto, puerta
  del jefe y niveles dispares cerrados en S3 (→ D70–D73, doc 11).~~ Queda: ¿raids
  más grandes post-v1? 🟢 (regla ya fijada: los jefes de piso JAMÁS se
  re-balancean a raid)
- ~~✅ **P-S2. Gremios** — RESUELTA (→ D94): identidad pura (emblema, chat,
  roster/rangos), 50 miembros, sin banco/progresión/territorio en v1 (todos
  candidatos post-v1 conscientes).~~
- ~~✅ **P-S3. Parcelas** — RESUELTA COMPLETA: físicas (F15) · cantidad D68
  (330 = 160/80/90) · impuestos D76 (mantenimiento suave) · visitas/permisos D81
  (público/amigos/gremio/party/privado + co-construcción) · tiendas de jugador =
  post-v1. Sistema completo en doc 13 (D78–D81).~~
- 🟢 **P-S4. Moderación (parcialmente resuelta):** construcciones ✅ (D79:
  auto-velado + sin texto libre + sanciones escaladas). **Quedan** para doc 23:
  chat/voz (mute, reportes), nombres de jugador, herramientas de GM, presupuesto
  del rol de moderación (doc 13 §10 lo exige desde el lanzamiento).

## Instancias y jefes

- ~~✅ **P-J1. Escalado del jefe** — RESUELTA: escala 1–4, diseñado para 4, soloable
  (→ B14).~~
- ~~✅ **P-J2. Lockout** — RESUELTA: farmeable sin lockout, botín premium la 1ª vez
  (→ B17).~~
- ~~✅ **P-J3. ¿Mazmorras intermedias instanciadas o compartidas?** — RESUELTA
  (corregida por Carlos en S2): el mundo abierto es global; el SUB-MUNDO del jefe
  (sala + mazmorra previa + súbditos) se instancia completo tras el umbral (→ D38).~~
- ~~✅ **P-J4. Reanimación** — RESUELTA COMPLETA (→ D40 ✅): SOLO instancias de jefe,
  canal 5,0 s, 40 % vida, derribado 30 s, 1 por jugador, espectador tras el 2.º
  derribo; en mundo abierto toda muerte es D16 directa.~~
- ~~✅ **P-J6. Antesala del jefe P1** — RESUELTA (→ D43): sin antesala instanciada,
  umbral directo al Cubil.~~
- 🟢 **P-J5. Números de loot del jefe** (oro primer kill/repetición, tabla de
  materiales) — esperan los docs 12/17.
