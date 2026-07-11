# 15 — Social, Chat y Voz

> Estado: ✍ **base aprobada S3** (D95 — consolida F2 ✅ + canales, amigos, emotes
> y moderación básica). La voz espacial ya está VALIDADA en el prototipo (P2P en
> malla, gating 15/20 m, espacialización).

## Propósito

La presencia social: cómo se habla, se escribe, se gesticula y se encuentra la
gente en un juego cuyo pilar es «vivir dentro de un mundo compartido».

## 1. Voz (F2 ✅ — resuelta en S0, aquí consolidada)

- **Proximidad espacial** (el patrón del prototipo: escuchas a quien tienes
  cerca, ~15/20 m con atenuación) + **canal privado de party** audible a
  cualquier distancia.
- **Toggles independientes** de oír y hablar (por canal); push-to-talk u
  open-mic a elección; indicador visual de quién habla.
- Voz de GREMIO: candidato post-v1 (requiere SFU — doc 22).
- La voz es AMBIENTE, no sistema: activa desde el minuto 0, jamás obligatoria
  (doc 10 §5).

## 2. Canales de texto (D95)

| Canal | Alcance | Nota |
|---|---|---|
| **Piso** | todos en tu piso | el canal social por defecto |
| **Comercio** | por piso | separa el spam de venta del canal social (anti-ruido; el mercado D75 igual hace el trabajo pesado) |
| **Party** | tus 4 | |
| **Gremio** | tus 50 | D94 |
| **Privados** | 1:1 | entre pisos |
| **Local** | burbuja sobre el avatar, ~20 m | **burbujas de chat heredadas del prototipo ✅** — hablar «en persona» sin voz |

- Anti-spam: rate-limit por canal 🟡 · cuentas <nivel 5 no escriben en
  Piso/Comercio 🟡 (espejo de la fricción anti-bot D75).

## 3. Amigos y presencia (D95)

- Lista de amigos (solicitud + aceptación); presencia: conectado, piso, zona
  gruesa 🟡 (nunca posición exacta — la privacidad del explorador).
- Invitar a party/gremio/duelo/parcela desde la lista o el contexto del mundo
  (mirar al jugador).
- Bloquear = no ver su texto, no oír su voz, no recibir sus invitaciones.

## 4. Emotes (D95 — set básico v1)

- **~12 gestos** 🟡 (saludar, reverencia, aplaudir, sentarse, señalar, reír,
  asentir, negar, encogerse, bailar 🟡, dormir, desafiar-a-duelo) con animación
  low-poly del gamut. En un juego de «vivir el mundo», sentarse junto al lago ES
  contenido.
- El emote «desafiar» es el ritual de entrada al duelo (D96) — el gesto público
  frente a la taberna.
- Más emotes = candidatos cosméticos post-v1 (D77, cero poder).

## 5. Moderación social (P-S4 — reglas base; herramientas en doc 23)

- **Reportar** jugador (chat/voz/nombre/conducta) desde su placa; mute local
  instantáneo (tu cliente, sin esperar a nadie).
- Filtro de lenguaje por lista en el chat público (activable por el usuario;
  los privados entre amigos no se filtran) 🟡.
- Nombres de jugador: filtro al crear + reporte + renombre forzado en
  infracción (política y sanciones → doc 23).
- La voz de proximidad se modera por reporte + mute (no se graba por defecto 🟡
  — decisión de privacidad para doc 23).

## 6. Riesgos honestos

1. **El canal de Piso en lanzamiento** será una cascada (miles en P1): rate-limit
   + el canal Comercio como desagüe + quizás sharding del canal por zona 🟡 si
   duele — vigilar, no sobre-diseñar antes de datos.
2. **La voz de proximidad con desconocidos** es la mejor y la peor feature del
   juego (magia social vs micrófono abierto tóxico): el mute local instantáneo y
   el reporte tienen que ser DE UNA PULSACIÓN — el diseño de esa UI importa más
   que la política (doc 19).
3. **P2P en malla escala hasta cierto punto** (validado a 12): el pueblo lleno
   necesita gating por AOI estricto o migrar a SFU — decisión técnica en el TDD
   (doc 22), no de diseño.
