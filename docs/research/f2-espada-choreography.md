# Research — Coreografía de los ataques de espada (F2·A / D155 / D114)

> Estado: ✅ **investigación cerrada (S11).** Insumo para la dirección de los cortes de la Espada
> «Filosangre». Método D114: fuentes REALES, verificación adversaria (25 claims → 21 confirmadas 3-0,
> 4 refutadas). La coreografía final es SÍNTESIS de diseño anclada en fuentes, no un dato citado — se
> valida con los OJOS de Carlos en runtime (D120). Decisión tomada: **opción A** (ver abajo, D155).

## La pregunta

¿Cómo coreografían los juegos de acción/action-RPG las cadenas de espada (dirección del corte:
vertical/overhead, diagonal, horizontal, estocada) y cómo se alternan para que el arma se sienta bien
y sea legible? La ficha de la Espada clava la MECÁNICA (frames/coeficientes) pero no las DIRECCIONES.

## Principios verificados

1. **Nunca se repite el mismo swing.** Cada golpe usa una animación distinta; el sistema elige el
   siguiente según la pose actual (energía horaria/antihoraria) y **encadena por momentum sin volver
   al idle** (figura-de-8). Fuentes: Elden Ring wiki; **Jonathan Colin** (lead gameplay animator,
   Horizon/Godfall). Repetir dirección = monotonía + ilegibilidad.
2. **La cadena escala:** los golpes posteriores van más rápidos y **el remate pega más fuerte**
   (finisher premiado; ej. Twinblade Talisman +20% al último golpe). Ligero = rápido/barato/débil;
   pesado = lento/fuerte/**cargable** (maximiza daño de un golpe + daño de stance/poise).
3. **Patrón dominante:** **horizontal** para los ligeros de apertura → **vertical/overhead o estocada**
   para el pesado/remate. Verificado en Souls/Demon's Souls (espada recta 1H R1 = «Horizontal Swipe»;
   Large Sword R2 = «Overhead vertical Chop»; el pesado 1H de la recta es una **estocada**) y en
   Monster Hunter SnS (cadena Chop overhead → Side Slash horizontal → finisher; estocada interjectable).
4. **Anatomía de cada golpe:** anticipación (**windup único y legible** — «drásticamente distinto», que
   las sutilezas se pierden en combate) → arco activo → **follow-through** (vende el peso; más pesado el
   golpe, más follow-through). Windup: *poco* = sin peso, *mucho* = sin agencia (**Jonathan Cooper**,
   *Game Anim*). Coincide con el frame-data startup/active/recovery y los 12 principios de Disney.

## Coreografía DECIDIDA (D155, opción A — respeta la ficha de la Espada §2)

| Golpe | Dirección | Notas |
|---|---|---|
| **L1** (60%, rápido) | **Horizontal** der→izq | windup mínimo, altura del pecho, bajo compromiso |
| **L2** (70%) | **Horizontal INVERSO** izq→der | más rotación de torso; fin de L1 = anticipación de L2 (figura-8) |
| **L3 remate** (100%, lento) | **DIAGONAL descendente** (alto-der → bajo-izq) | rompe la horizontalidad; +windup + follow-through (pesa) |
| **Fuerte/cargado** | **OVERHEAD vertical** «cae como veredicto» | la ficha (D31); distinto de la cadena; cargable |

*Opción B descartada por Carlos:* L3 overhead + fuerte estocada/thrust (era la recomendación textbook
del research y la más «duelista» tipo Alucard, pero cambiaba la ficha —el fuerte deja de «caer de
arriba»— y el thrust ideal pide un lunge que toca netcode/PvP; la ficha veta «desplazamientos
prohibidos»). Queda anotada por si algún día se re-abre la identidad del fuerte.

## Errores a evitar (verificados)

Repetir la misma dirección entre golpes · anticipaciones no-únicas · arcos sin silueta distinta ·
cortes sin follow-through (sin peso) · windup largo en el ligero de apertura (mata responsividad) ·
volver al idle entre golpes en vez de encadenar por momentum.

## Caveats (honestidad de la evidencia)

- El núcleo direccional se apoya en **wikis de movesets** (Fextralife, demonssouls.com, KQM —
  secundarias, adecuadas para datos de juego estables) + **dos animadores AAA** (Cooper, Colin —
  la mayor autoridad) anclados en los 12 principios de Disney (atemporales).
- La plantilla «hit 1 horizontal / hit 2 inverso» viene de un blog de mocap (calidad media),
  corroborada como plantilla COMÚN, no ley universal (hay movesets AAA que abren en vertical/diagonal).
- **REFUTADO (0-3, no usar):** (a) que un ligero corra 6-12f y un pesado ~el doble a 30fps; (b) la
  fórmula «reacción+trigger+buffer» para el timing de anticipación; (c) que el R2/rolling-R1 del
  Greatsword de Dark Souls sean thrusts; (d) que el heavy en carrera sea un overhead con AoE designada.
- La coreografía final es **inferencia de diseño**, no cita literal → **validar con los ojos** (D120):
  ningún principio garantiza el feel sin ver la animación real. Los valores eulerianos de
  `avatarCombat.ts` son BASE a afinar.

## Fuentes clave

- Animadores AAA: [Jonathan Cooper — 12 principios en videojuegos (gameanim.com)](https://www.gameanim.com/2019/05/15/the-12-principles-of-animation-in-video-games/) · [Jonathan Colin — legibilidad/silueta/animación de gameplay (animotionx)](https://www.animotionx.com/en/post/interview-jonathan-colin-readability-silhouette-and-gameplay-animation-secrets).
- Diseño de combate: [GDKeys — Anatomy of an Attack](https://gdkeys.com/keys-to-combat-design-1-anatomy-of-an-attack/) · [MoCap Online — Sword Melee Animation Guide](https://mocaponline.com/blogs/mocap-news/sword-melee-animation-guide).
- Movesets: [Demon's Souls — Move Set](https://www.demonssouls.com/Move_Set) · [Elden Ring — Attacking](https://eldenring.wiki.fextralife.com/Attacking) · [MH World — Sword & Shield](https://monsterhunterworld.wiki.fextralife.com/Sword+&+Shield) · [Genshin frame data (KQM)](https://library.keqingmains.com/combat-mechanics/frames).
