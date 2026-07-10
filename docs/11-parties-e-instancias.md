# 11 — Parties e Instancias

> Estado: ✍ **base aprobada S3** (D70 formación social + tablón · D71 loot personal
> + XP sin split · D72 puerta abierta al intento · D73 sin mecánica de nivel dispar).
> Los límites técnicos duros (jugadores por instancia, AOI) se ratifican en el TDD
> (doc 22).

## Propósito

Cómo se forman los grupos, cómo reparten recompensas, y las reglas exactas de la
transición mundo compartido ↔ instancia privada de jefe (B5/D38).

## 1. La party

- **Tamaño máximo 4** (F3): íntimo, cada aporte se siente; los jefes escalan 1–4
  (B14). Sin roles obligatorios (D3: armas, no clases; D19: sin healer).
- **Líder:** quien invita; solo administra (invitar/expulsar). Cero poderes de
  loot (no hay loot que administrar, §3).
- **Voz y chat:** canal de voz privado de party audible a distancia + voz de
  proximidad (F2, canon). Marco visual: barras de vida de los 4 siempre visibles
  (necesario para leer el Derribado de D40).
- La party persiste entre pisos y sesiones (se disuelve manualmente o al quedar
  1 miembro conectado por >24 h 🟡).

## 2. Formación (D70 — social con herramienta pasiva, SIN matchmaking)

- **Invitación directa:** click en un jugador cercano o por nombre.
- **La bandera «busco grupo»:** cualquier jugador puede izarla; lo marca
  visualmente (icono discreto sobre la cabeza) y lo lista en el **tablón de
  búsqueda por piso** (accesible desde cualquier pueblo): nombre, nivel, armas,
  nota libre corta («voy al jefe», «farmeo la Senda»).
- **Nadie te empareja automáticamente.** Tú eliges con quién — coherente con la
  voz de proximidad (te conoces ANTES de agruparte) y con B14 (el solitario hábil
  nunca está bloqueado). Matchmaking automático: descartado para v1.

## 3. Reparto en party (D71 — nadie pierde por agruparse)

- **Loot PERSONAL:** cada miembro recibe su PROPIA tirada de botín por kill
  (invisible para los demás; intercambiable después vía comercio F4). Cero
  ninja-loot, cero reglas que administrar.
- **XP de nivel: COMPLETA por participación** — participar = estar a ≤50 m 🟡 del
  kill de tu party. La party acelera por kills/hora, no divide.
- **XP de maestría: regla D60 estricta** (más exigente que la de nivel,
  deliberado): solo cobra el arma que HIRIÓ al enemigo. Estar cerca sube tu
  nivel, no tu maestría.
- Los cofres custodiados (D50) dan tirada personal a cada presente 🟡.

## 4. La instancia del jefe (consolida B5/D38/D39/D40 + D72)

**Flujo del umbral:**
1. La party llega al umbral físico (puerta-de-niebla, D38). Anuncio visible tipo
   «zona peligrosa — no hay reaparición» (B5).
2. Cruzar = la party entra a SU copia del sub-mundo del jefe (sala + antesala si
   el jefe la tiene, D38; el P1 no la tiene, D43). Sin pantalla de carga.
3. El jefe escala al número de jugadores DENTRO al iniciar el combate (B14).

**Puerta ABIERTA al intento (D72):**
- La instancia pertenece al **intento de la party**, no a los presentes del
  primer segundo: un miembro puede cruzar el umbral tarde y **unirse a la pelea
  en curso** (aparece en la entrada de la sala). El escalado del jefe se ajusta
  al alza al entrar alguien 🟡 (nunca a la baja a mitad de pelea).
- **Desconexión dentro:** el personaje queda **Derribado sin timer** (los
  enemigos lo ignoran, D40); el jugador tiene **2 min** para reconectar y volver
  a su cuerpo (un aliado puede reanimarlo mientras tanto, gastando la
  reanimación normal). Pasados los 2 min: espectador.
- **Crédito del rito (B13/D40 intacto):** lo cobran todos los que estén DENTRO
  de la instancia al caer el jefe — vivos, derribados o espectadores.
- **Wipe (D39):** expulsión al umbral, jefe resetea, sin costo D16, reintento
  inmediato. **Abandonar intento** disponible por menú (cuenta como wipe personal:
  sales al umbral; si quedan compañeros dentro, el intento sigue sin ti y el
  escalado NO baja).

## 5. Niveles dispares en party (D73 — ninguna mecánica en v1)

- El diseño existente ya lo cubre: el término anti-piso-viejo de la fórmula de
  daño derrite el contenido bajo para el veterano (ayudar amigos es rápido,
  B13/B17), la XP de grises paga miseria (el power-leveling no renta, doc 07 §4)
  y el novato en zona alta muere solo (E7 pone el muro).
- Level-sync opcional: candidato post-v1. Mentoría con recompensas: **descartada**
  (crearía una moneda nueva — viola la regla de la moneda única D58).

## 6. Raids y grupos grandes (resto de P-S1 — abierto 🟢)

- v1: NADA por encima de 4. Si post-v1 aparece contenido de 8+ (raid de torre,
  jefe de temporada), se diseña con su propia estructura — los jefes de piso
  JAMÁS se re-balancean a raid (son el rito personal, B13).

## 7. Límites técnicos (→ doc 22 para ratificar)

- Prototipo validado: 12 jugadores por instancia de servidor, AOI de voz 40 m.
- Objetivo v1: party 4 + espectadores en instancia de jefe = techo 4; el mundo
  abierto necesita AOI de decenas (P-T4 abierta: concurrencia por piso).

## 8. Riesgos honestos

1. **La bandera LFG puede quedar desierta** en horas valle (población baja):
   el listado por piso ayuda, pero si el playtest muestra solitarios varados, la
   palanca es un canal de chat dedicado «#buscar-grupo» por piso ANTES que
   matchmaking.
2. **Puerta abierta + escalado al alza a mitad de pelea** es la regla más
   delicada técnicamente (re-escalar vida del jefe en caliente): si se vuelve
   fea, la palanca es congelar la entrada una vez iniciado el combate (los
   tardíos esperan el siguiente intento) — anotada, no elegida.
3. **XP por cercanía (≤50 m) invita al leech social** (seguir a un grupo sin
   pelear): asumido y barato — el leech no sube maestría (D60), no obtiene loot
   de cofres custodiados sin llegar, y 4 slots de party son caros para cargar
   peso muerto.
