# Research — Netcode del parry en red (F2·B / P-C11 / D114)

> Estado: ✅ **investigación cerrada (S11).** Insumo para la decisión del modelo de reconciliación del
> parry (P-C11, gate técnico de F2·B, backlog B9). Método D114: fuentes REALES, verificación adversaria
> (25 claims → 21 confirmadas / 4 refutadas). **NO es una decisión aún** — es el terreno firme sobre el
> que Carlos y Claude deciden. La síntesis final (Finding 7) es una recomendación, no un precedente copiado.

## La pregunta

Nuestra lag-comp (D148) rebobina al **blanco** para favorecer al **atacante** (estándar Source). El doc 05
pide favorecer al **defensor** para el parry (9f/150 ms). ¿Cómo reconciliar filosofías opuestas a 80–120 ms
de ping, en un MMO server-authoritative a 20 Hz (50 ms/tick), sin volver el parry explotable ni injusto?

## Hallazgo central

**El conflicto favor-atacante vs favor-defensor NO es una ley física: es una propiedad del *rewind
autoritativo específicamente*.** La industria lo resuelve en dos familias:

- **Familia 1 — For Honor** (el juego de parry por excelencia): **elimina el conflicto tirando la
  autoridad del server.** Simulación determinista NO-autoritativa P2P (solo viajan inputs, todos simulan,
  «no authority»), con rollback estilo GGPO («time travel», ~5 s de historial de inputs, re-simular desde
  el input tardío). Encima, un truco **favor-the-defender explícito**: los inputs OFENSIVOS se **retrasan
  33 ms** mientras los DEFENSIVOS (parry, Counter-Guard-Break) tienen **retraso cero** → la «parte oculta»
  del ataque baja de 100 → 66 ms, agrandando la ventana de reacción del defensor.
  *Límite para nosotros:* es P2P/relay, no autoritativo. No es drop-in para un MMO a 20 Hz sobre WebRTC
  no-confiable (descarta autoridad, trae input delay + artefactos de rollback + quejas de conexión).

- **Familia 2 — Valve/Source, Overwatch** (favor-the-shooter): mantienen autoridad y rebobinan **solo a
  los demás** a la vista-tiempo del atacante (latencia saliente + interpolación), con cap **1.0 s (Source)
  / ~250 ms (Overwatch/BF)**. Aceptan CONSCIENTEMENTE la injusticia «me mataron tras cubrirme». *Esa
  injusticia es justo lo que un parry no tolera — es el conflicto a resolver.* Nuestra lag-comp D148 (cap
  250 ms) es exactamente este linaje, y su rewind usa **tiempo continuo (latencia+interp), NO cuantizado
  al tick** — la primitiva sub-tick que necesitamos ya vive en esta familia.

## Recomendación (síntesis — Finding 7, a decidir con Carlos)

Como debemos **conservar la autoridad** (WebRTC no-confiable, muchos clientes), el modelo recomendado es
**HÍBRIDO, SUB-TICK, con PRIORIDAD AL DEFENSOR**:

1. **El GOLPE = favor-the-shooter, como ya está construido:** rebobinar los otros cuerpos a la vista-tiempo
   del atacante con la lag-comp D148, conservando el cap de 250 ms.
2. **El PARRY = autoridad del DEFENSOR en el TIEMPO:** cuando un golpe aterrizaría en el tick T, evaluar la
   ventana de parry del defensor **en el instante en que el defensor percibió el golpe en su pantalla**
   (= el timestamp de su input), usando **rewind de ESTADO COMPLETO de la entidad** (patrón SnapNet: «¿la
   ventana defensiva estaba activa cuando el atacante disparó Y cuando el defensor reaccionó?»). Así «¿este
   golpe cuenta?» pasa de ser un artefacto de red a ser una **decisión de diseño**.
3. **SUB-TICK:** 150 ms = 3 ticks → la cobertura sobra, pero los **bordes** de la ventana NO deben pegarse
   a la rejilla de 50 ms: ligar la activación del parry al **timestamp continuo del cliente** (clampeado al
   anillo), igual que Source rebobina en tiempo continuo, no en fronteras de tick. **(Esto valida el
   enfoque de `combat/actions.ts`: la fase se resuelve en ms — el incremento 1 de F2·A ya dejó la base.)**
4. **INPUT DELAY (opcional):** un pequeño retraso de telegrafía del ATACANTE (For Honor usa 33 ms) con el
   input del defensor SIN retrasar → ensancha la ventana de reacción honesta.

Esto combina las opciones del menú de la pregunta: (a) sub-tick por timestamp, (b) ventana favor-defensor,
(c) el híbrido (parry en tiempo-del-defensor / golpe con rewind al blanco) y (d) input delay. El rollback
completo (e) es innecesario y demasiado caro para un sim autoritativo a 20 Hz sobre transporte no-confiable.

## Explotación y mitigación (crítico)

- **Forja de timestamp:** JAMÁS confiar en el reloj del cliente. Clampear todo timestamp declarado a
  `[now − 250 ms, now]` y a una banda de plausibilidad derivada del **RTT medido por el server**; rechazar
  lo que caiga fuera del anillo de 32 ticks. (Source ya hace este cross-check: sobreescribe el cmd-tick del
  cliente con una estimación por latencia cuando `|delta| > 0.2 s`.)
- **Doble-favorecimiento** (que un intercambio registre golpe-Y-parry, o ninguno): **UN solo orden de
  desempate determinista** — el parry se chequea PRIMERO contra la línea de tiempo del defensor; un parry
  válido anula el golpe (el defensor gana los empates dentro de la ventana).
- **Simetría de cap:** el rewind del parry y el del golpe DEBEN usar el mismo cap (250 ms) y el mismo búfer,
  o se crean exploits asimétricos (un atacante fuera de cap se vuelve imparreable, o viceversa).

## Caveats (honestidad de la evidencia)

- Findings 1–5 (For Honor determinista + 33 ms · Valve favor-shooter + rewind continuo · cap 1.0 s Source /
  250 ms OW/BF · Overwatch favor-shooter): **fuentes primarias, votos 3-0** → alta confianza.
- Finding 6 (rewind de estado completo «check-at-both-times», SnapNet): **una sola fuente comercial**, voto
  2-1 → técnica estándar y sólida, pero trátese como guía de vendor, no hecho verificado por fuente neutral.
- Finding 7 (la recomendación): **síntesis**, no un precedente. **NINGÚN MMO con este stack exacto**
  (20 Hz autoritativo + parry ~150 ms + WebRTC no-confiable) apareció como precedente directo — el modelo
  se ensambla de piezas transferibles. Los números de For Honor (33 ms, 100→66 ms) ilustran el PRINCIPIO,
  no son valores drop-in.
- **REFUTADO explícitamente (no apoyarse en esto):** que Overwatch corra a ~20 Hz (voto 0-3 — así que el
  argumento «Overwatch es el mismo régimen de tick bajo que nosotros» es INVÁLIDO); y que el tick bajo
  cause «directamente» la injusticia al defensor (0-3). La injusticia viene del rewind, no del tickrate.

## Preguntas abiertas (para afinar en F2·B)

1. ¿Cómo adjudica Overwatch específicamente las habilidades DEFENSIVAS (Genji Deflect, escudos) bajo
   favor-the-shooter? Es el análogo real más cercano al parry; vale un dig dirigido a la charla GDC 2017.
2. ¿Hay un motor de tick bajo (20–30 Hz) documentado que resuelva ventanas más finas que su tick con el
   timestamp del input (CS2 «sub-tick», OW high-precision)? El paso sub-tick se infiere de Source, no de un
   precedente de tick bajo verificado.
3. ¿Cuánto input delay de telegrafía tolera un MMO de acción a 80–120 ms antes de que el ataque se sienta
   pesado? Los 33 ms de For Honor son P2P-específicos.
4. Mapeo fino de GGPO/fighting games a un MMO autoritativo a 20 Hz (ningún claim de GGPO sobrevivió la
   verificación → path sin cuantificar).

## Fuentes primarias

- For Honor: [GDC 2019 «Back to the Future! Deterministic Simulation»](https://www.gdcvault.com/play/1026322/Back-to-the-Future-Working) (Jennifer Henry, Ubisoft) · [«Input Delay in For Honor»](https://www.ubisoft.com/en-us/game/for-honor/news-updates/4qgcoZf3m61lpWD8GlN4JO/input-delay-in-for-honor) (blog de ingeniería).
- Overwatch: [GDC 2017 «Overwatch Gameplay Architecture and Netcode»](https://www.gdcvault.com/play/1024001/-Overwatch-Gameplay-Architecture-and) (Tim Ford).
- Valve/Source: [Lag Compensation — Valve Developer Wiki](https://developer.valvesoftware.com/wiki/Lag_Compensation) · [Bernier, GDC 2001 (paper)](http://web.cs.wpi.edu/~claypool/courses/4513-B03/papers/games/bernier.pdf) · [player_lagcompensation.cpp (Source SDK)](https://github.com/VSES/SourceEngine2007/blob/master/se2007/game/server/player_lagcompensation.cpp).
- Rewind de estado completo: [SnapNet — Server Rewind](https://snapnet.dev/docs/unreal-engine-sdk/manual/server-rewind/).
