# Investigación — Ataque de CARGA por mantener→soltar en un solo botón (F2·A, D159)

> Regla D114 «investigar antes de codear». Deep-research con verificación adversarial (102 agentes,
> 20 fuentes, 25 claims verificados → 20 confirmados / 5 refutados). Fecha: S11.
> **Pregunta:** fusionar ligero+fuerte en el clic izquierdo por CARGA (presionar = anticipación;
> soltar rápido = ligero de cadena; mantener pasado un umbral = fuerte overhead), en un MMO de acción
> server-authoritative a 20 Hz con predicción de cliente + reconciliación. ¿Dónde se decide? ¿La carga
> vive en el server o es visual del cliente? ¿Cómo se estructura el frame-data sin desincronía?

## Veredicto (aplicado en la implementación)

La arquitectura que se implementó quedó **validada por el consenso de la industria**; la alternativa
peligrosa quedó **refutada 0-3**. En una frase: **se decide AL SOLTAR, la carga es anticipación VISUAL
del cliente, y el server solo recibe el `ATTACK(ligero|fuerte)` ya resuelto.**

## Hallazgos confirmados (voto 3-0 salvo nota)

1. **Decidir al SOLTAR, no al presionar.** En un botón que fusiona tap/hold es IMPOSIBLE saber en el
   press si será toque o mantenido: hay que arrancar un timer en el press y medir la duración en el
   release. Patrón probado en producción (Reaper de Overwatch: mantener <1 s vs ≥1 s ramifica en el
   release; interacción SlowTap/Tap de Unity: «confirm on release, not on press»). La mayoría de AAA
   (Elden Ring) ponen ligero/fuerte en botones **separados** y la carga solo en el fuerte — nuestra
   fusión de un botón es más rara pero válida. *(El ejemplo Reaper es una demo didáctica de GDC 2017,
   no una mecánica viva; el patrón es real, la atribución no.)*
2. **NO disparar el ligero en el press** (anti-patrón «warning shot»): produciría un ligero espurio cada
   vez que intentas cargar. Retener hasta soltar. *(Refutado como anti-patrón fuerte 1-2 por sourcing
   débil, pero la dirección — retener hasta soltar — es la correcta y coincide con lo demás.)*
3. **La carga = anticipación VISUAL del cliente; el server solo recibe el ATTACK final.** La hipótesis
   contraria — «la FSM de carga debe vivir en el server» (estilo Statescript server-authoritative de
   Overwatch) — fue **REFUTADA 0-3**. No hay respaldo para poner el estado de carga en el server. → sin
   estado de carga en el protocolo, sin bump de versión; el server confía el botón resuelto (como ya
   confía el ligero/fuerte de hoy). *(Inferencia por descarte, no una fuente que lo diga literal.)*
4. **Predecir el golpe local al soltar + reconciliar.** El cliente corre el MISMO código determinista
   que el server y predice el chop en el instante del release; el server tiene autoridad final y
   reconcilia por rollback+replay (bucle Gambetta/Valve; Overwatch: Rollback→Replicate→Simulate).
   Fuentes primarias (Gambetta, Valve wiki, GDC 2017 Blizzard).
5. **El windup vive en el MANTENER** (riesgo-recompensa): el ataque cargado es lento de alzar y te deja
   vulnerable DURANTE la carga; si te golpean/esquivas, pierdes la carga (Monster Hunter Great Sword).
   Valida mover el alzado del fuerte al tiempo de sostener el clic.
6. **Telegrafiar el cruce del umbral** con señal audiovisual distinta (MH: un gran destello marca la
   carga máxima). En nuestra implementación, la SUBIDA de la hoja al windup ES ese telegraph; el
   destello/sonido queda como pulido (D101 VFX contenidos).
7. **Feedback inmediato en el press mantiene la responsividad.** Responsividad = latencia press→FEEDBACK,
   no press→golpe. Aunque el golpe se resuelva al soltar, la espada aparece al instante en el press →
   se siente responsivo (Bloodborne: mantener R2 da pose de windup + sonido; soltar dispara). *(Blog de
   industria, confianza media.)*
8. **Cuantización por tick + timestamp sub-tick.** El server actúa el release en el tick que procesa el
   comando; para precisión y anti-forja del nivel, sellar el input con timestamp (patrón sub-tick CS2).
   En nuestro caso la decisión es **binaria** (ligero|fuerte) y se toma en el cliente → no hay «nivel de
   carga» que forjar; el server resuelve con su propio frame-data. La resolución sub-tick queda como
   mejora si algún día el nivel de carga escala daño server-side.
9. **Cancelar/abortar la carga (feint) es estándar.** For Honor: feint cancela pesados (~400 ms antes
   del impacto, solo pesados/cargas). Elden Ring: tocar esquiva a mitad de la carga la cancela con una
   animación propia. → soltar no TIENE que disparar siempre; una acción DEFENSIVA puede interrumpir la
   carga. **Aplicado:** el parry (clic der) aborta la carga (Carlos S11).

## Refutados (NO seguir)

- ❌ «La FSM de carga debe correr server-authoritative» (Overwatch Statescript) — **0-3**. → carga visual del cliente.
- ❌ «Source: el server es autoritativo del PROCESAMIENTO de input, la decisión debe resolverla su sim» — **0-3**.
- ❌ «MH World Great Sword: un solo mantenido encadena 3 niveles hasta el True Charged Slash» — **0-3** (impreciso; su carga es por pulsaciones encadenadas, no un solo hold multinivel). Irrelevante: nuestro caso es binario.

## Número faltante (decisión de diseño, sin cifra citable)

Ninguna fuente fija un umbral tap→carga para un botón **fusionado** ligero/fuerte (Reaper=1000 ms es una
habilidad deliberada; MH/Elden Ring usan niveles de cientos de ms a >1 s). El ballpark sugerido es
~120–200 ms para el toque más el input-delay. **Elegido: `chargeMs = 300` (Carlos), a calibrar a ojo.**

## Cómo se aterrizó en el código

- **Cliente** (`Player.tsx`): press izq arranca `charge` (timer, muestra el arma quieta); soltar decide
  por `now − startMs ≥ chargeMs` → `sendAttack(1)` (fuerte) o `sendAttack(0)` (ligero, avanza cadena);
  el fuerte reinicia la cadena. La pose de carga (`chargePose`, `avatarCombat.ts`) enlaza sin salto con
  el swing (mismo `from`). El parry (clic der) aborta la carga. Blur/pérdida de lock cancelan la carga.
- **Arma** (`weapons.ts`): `WeaponDef.chargeMs` (umbral) + fuerte reestructurado — startup 30f→**5f**
  (el windup vive en el mantener; al soltar, chop pronto), **sin `cooldownMs`** (el costo es el tiempo
  de carga). Balance del daño = pendiente (F2·B, cuando haya blanco).
- **Server** (`instance.ts`): `enqueueAttack` botón 1 (fuerte) ahora **reinicia `chainPos`**. Sin estado
  de carga; recibe solo el ATTACK resuelto al soltar.

## Pendiente / abierto

- **Nivel de carga que escala daño** (ficha espada §2: 0.6 s→0.9 s → 300→360% + super-armor): NO
  implementado — el fuerte es de coeficiente único (binario). Se decide con daño real en **F2·B**.
- **El «fuerte tap» de la ficha** (260%, CD 5 s) desaparece con la fusión — requiere decisión de Carlos
  para reconciliar la ficha (ver registro D159 + P-C13).
- **Telegraph audiovisual** del cruce de umbral (destello/sonido) — pulido, F1.5/F2·B.
- **Buffering del press** durante una acción comprometida (nicety, 0.2–0.5 s) — no implementado.

## Fuentes (calidad)

Primarias: Valve Source Multiplayer Networking · Gambetta (client-side prediction/reconciliation) ·
GDC 2017 «Networking Scripted Weapons and Abilities in Overwatch» (Dan Reed) · Ubisoft «Input Delay in
For Honor» · Capcom MH Generations manual. Secundarias/blog: Fextralife (Elden Ring/MHW), game8,
gamepressure, gamedeveloper.com (Bloodborne responsive controls, For Honor deep-dive), hylu.dev
(responsive melee), CS2 sub-tick (vredux), Unity Input System (SlowTap).
