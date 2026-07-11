# 05 — Combate

> ES EL CORAZÓN DEL JUEGO. Estado: ✍ en construcción — **números base v0.4**: v0.3
> corregida por 3 lentes adversariales **+ decisiones de Carlos 2026-07-08** (D26 sin
> puntos débiles · D27 parry aprobado · D28 estamina aprobada).

## Propósito
El núcleo del combate: inputs, targeting, daño, defensa (parry/dash), recursos,
estados alterados, feel (hitstop, stagger), y las reglas universales que toda arma cumple.

## Decidido (registro)
- Tiempo real, WASD + mouse, dinámico (D1). Cámara tercera persona moderna (D2).
- **Targeting: ACCIÓN PURA** (D14) — mouse/retícula, hitboxes reales, fallar es posible.
- **SIN críticos aleatorios y SIN puntos débiles por ubicación (D26, por ahora):**
  pegar en cualquier parte hace siempre el mismo daño. El **castigo ×2,0 al aturdido SE
  MANTIENE** (recompensa del parry, no un crítico). Puntos débiles: archivado post-v1.
- **Recurso: cooldowns + estamina defensiva** (D15); **economía de estamina APROBADA
  (D28)**: pool 100 plana (la «energía» de E1 queda reinterpretada: el nivel sube
  vida/ATK/DEF; la estamina solo por equipo +20).
- **Parry APROBADO provisionalmente (D27)**: ventana 150 ms, aturdimiento 0,8 s,
  castigo ×2,0 — «después se ajusta» jugando.
- Kit universal por arma (D6). Sin ataque aéreo (D7). Activas nunca dashes; ultis sí
  (D23). **Dash universal** modificado por arma (D10). **Salto libre** (D20).
- **Ritmo «ágil con peso»** (D18): mob ~5–10 s, élite 30–60 s, 3–4 golpes te matan.
- **Nivel vs habilidad** (E7): la habilidad compensa ~10–15 niveles.
- **Curación** (D19): pociones con cooldown individual. **Muerte** (D16): respawn en
  pueblo + costo moderado (números → economía/progresión); wipe de jefe = expulsión
  al umbral SIN costo D16 (D39); muerte parcial en party DENTRO de instancias de
  jefe → **Reanimación** (D40 ✅: canal 5 s, 40 % vida, 1/jugador, espectador —
  detalle en `09-jefes.md` y la ficha de Colmillo Viejo §3.3). **En mundo abierto
  NO hay derribado**: toda muerte es D16 directa, en party o solo.
- Sin sinergias mecánicas entre las 2 armas en v1 (D9). Sin cargas/colores (D17).

## ⚠️ Pendientes de ratificación de Carlos
1. **Regen fuera de combate** (resto de D19): propuesta — 5 %/s tras 6 s sin daño ni
   aggro; 0 en combate.
2. **Eco/gemelas del arco sin hitbox propia** (simplificación de la letra de D14): la
   flecha espectral duplica el resultado del tiro original (si falla, falla).
3. **Pociones**: CD 30 s por poción, canalizado 1,0 s interrumpible, porte máx. 5.

---

# NÚMEROS BASE v0.4 — 🟡 PROPUESTA

> Convención: 60 fps → 1 frame (f) = 16,67 ms. Arma patrón = **espada** (Alucard, D21).

## 1. Stats del jugador (crecimiento LINEAL, anti-inflación)

**Mapa nivel↔piso — RATIFICADO CON CAMBIO en S3 (D91, decisión de Carlos;
reemplaza el supuesto 2,6/piso):** **10 niveles por piso** — P1 1–10 · P2 11–20 ·
P3 21–30 · P4 31–40 · P5 41–50 (**cap v1 = 50**, D91 reemplaza D55); la torre
suma +10 por piso (P20 = nivel 200). **La curva de PODER no cambia**: nv 1–10
idénticos (pendiente escuela); de nv 11 en adelante la pendiente por nivel baja a
**~26 %** de la del P1, de modo que **N50 nuevo = N20 viejo** y **P20 = N60
viejo** — más dings, mismo poder (E7/D57/anti-inflación intactas).

| Stat | Fórmula nv 1–10 (n) | N1 | N10 | pendiente nv 11+ 🟡 | N50 (fin v1) | P20 (tope diseño) |
|---|---|---|---|---|---|---|
| **Vida (HP)** | `280 + 20n` | 300 | 480 | +5/nivel | 680 | 1 480 |
| **Estamina** | **100 plana** (D28 ✅) | 100 | 100 | — | 100 | 100 |
| **Ataque (ATK)** | `18 + 2n` | 20 | 38 | +0,5/nivel | 58 | 138 |
| **Defensa (DEF)** | `8 + 1,5n` (redondeo al más cercano, ,5 arriba) | 10 | 23 | +0,375/nivel | 38 | 98 |

- ⚠ **Recalibración pendiente 🟡 (D91):** las fórmulas de mobs (`DEF = 5N` etc.)
  y el término `10·Nivel` de la fórmula de daño se re-derivan para la nueva
  escala ANTES de diseñar el bestiario del P2 (el P1 nv 1–10 y toda su
  aritmética verificada quedan INTACTOS — el jefe nv 12 incluido). E7 se relee:
  «la habilidad compensa ~10–15 niveles» ahora significa ~1–1,5 pisos (misma
  brecha de poder).

- Las fórmulas son **presupuesto total** (base + equipo E8 estándar del tramo, ~15–20 %
  de vida/DEF). Sin equipo del tramo, el mob normal te mata al 3.er golpe en vez del
  4.º: el loot compra exactamente un error más (E8).
- **Crecimiento contenido:** HP ×4,9 y ATK ×6,9 en 60 niveles.
- **Pociones (D19 + ratificación 3):** curan 30 % de la vida máx. · CD 30 s por poción ·
  canalizado 1,0 s (movimiento al 50 %, se interrumpe al recibir golpe o dashear) ·
  porte máx. 5. En el élite caben ~2 usos; en el jefe el tope es 720 HP = 1,5× tu vida:
  sin inmortalidad por sustain.
- **Regen fuera de combate (🟡 ratificar):** 5 %/s tras 6 s sin daño ni aggro.

## 2. Fórmula de daño

```
Daño = ATK × Coef × M_castigo × (1 − Mit)      [redondeado a entero]
Mit  = DEF_objetivo / (DEF_objetivo + 50 + 10 × Nivel_del_ATACANTE)
```

- **Mitigación PORCENTUAL** (equidad del roster, sin muros binarios); el término
  `10·Nivel_atacante` derrite los pisos viejos al volver a ayudar (B13/B17).
  Invariante: **tu mitigación a nivel parejo ~13 % SIEMPRE**; mob normal 25–32 %.
- **CERO crítico aleatorio y CERO multiplicador por ubicación (D26).** El único
  multiplicador es el **castigo ×2,0** al enemigo aturdido (parry D11 / stagger) — la
  recompensa determinista de la defensa activa.
- **La expresión de habilidad** vive en: no fallar (acción pura — fallar es 0 daño),
  uptime (posicionamiento), parry/castigos, y tejer el kit (cooldowns + cancelaciones).

**Ventanas del arma patrón (espada):**

| Acción | Startup | Activos | Recovery | Total | Coef | Compromiso |
|---|---|---|---|---|---|---|
| Ligero 1 | 12f | 5f | 19f | 36f / 600 ms | 60 % | cancelable por dash desde f24 |
| Ligero 2 | 10f | 5f | 21f | 36f / 600 ms | 70 % | cancelable por dash desde f22 |
| Ligero 3 (remate) | 16f | 6f | 26f | 48f / 800 ms | 100 % | cancelable por dash desde f30 |
| Fuerte (tap) | 20f | 6f | 28f | 54f / 900 ms | 260 % | **CD interno 5 s** (anti-spam, hallazgo ALTA); no retorno en f10 |
| Fuerte cargado | carga 0,6 s (300 %) → 0,9 s (**360 %**, lineal) + **liberación 14f** | 6f | 28f | ~1,7–2,0 s | 300→360 % | no cancelable tras soltar; ¿super-armor? → P-C7. Post-parry: 0,6+0,23 ≈ 0,83 s > 0,8 → NO entra al stun ✓ |

- Cadena ligera completa = 2,0 s por 230 % → **1,15×ATK/s** de piso. El arco: 1,125
  (prima de seguridad del rango).
- **Persistencia de cadena (regla del patrón):** usar una activa o dashear NO reinicia
  la cadena — la posición persiste **2,5 s**. (Sin esto, el tejido activa↔básico de las
  fichas no es reproducible.)
- **Medidores de arma (Compás, Inercia…):** viven su duración natural en combate y
  **se limpian al cambiar de arma** (D5). 🟡 Regla propuesta al detectarse el hueco en
  la 3ª ficha — ratificar.
- **Flinch y cooldowns:** una activa interrumpida por hit-flinch durante su startup
  **no gasta CD**; una ultimate interrumpida en su activación recibe **CD de gracia de
  5 s** (super-armor de activación: candidata P-C7).
- **Activas**: coef **180–350 %**, CD 8–20 s — **salvo activas de utilidad diseñadas
  neutras al DPS** (ej.: A3 del arco 150 %, Expolio de la espada 60 %). **Ultimate:**
  800–1 000 %, CD 60–90 s.
- **Regla de normalización (v0.4, sin multiplicador de puntería):** toda arma **bien
  jugada rinde DPS ≈ 1,6×ATK** (bruto: la rotación de referencia de la espada da
  19,1×ATK/12 s = 1,59). Flojo (solo ligeros): ~0,95–1,15. Techo (castigos de parry
  tejidos): ~1,75. La identidad cambia la *forma*, no el total.
- **Reacción al ser golpeado:** hit-flinch de 12f que interrumpe startups y cargas
  (la carga interrumpida pierde la flecha/golpe) pero NO recoveries; embestidas y
  pesados: **knockdown 40f + 20f de i-frames al levantarse**; super-armor solo P-C7.

## 3. Economía de estamina (D15 + D28 ✅)

| Parámetro | Valor | Nota |
|---|---|---|
| Pool | 100 plana (+20 máx. por equipo E8) | |
| Costo del dash | **25** | → 4 dashes seguidos; sin estamina no hay dash |
| Regen | **20/s** | vaciarse cuesta **5,8 s** de vulnerabilidad |
| Retraso de regen | **0,8 s** tras cada gasto (dash, soltar/cortarse el sprint) | recibir golpes NO lo reinicia |
| Ritmo sostenible | ~1 dash / 2,05 s | no puedes esquivarlo todo: parry y posición |
| Dash (universal) | 27f / 450 ms, 4 m | **i-frames f4–f15 (200 ms)** · cancelable en ataque desde f21 · armas ±20 % (D10) |
| Sprint (5,0→7,5 m/s) | gratis fuera de combate; **con aggro drena 10/s** + congela regen; atacar lo cancela; a 0 se corta | ~10 s máx. en combate |
| Salto (D20) | gratis | ataque/parry en el aire se ignoran (buffer 6f al aterrizar); sin dash aéreo |
| Parry | **0 estamina** | su costo es el recovery del fallo |

## 4. Ventanas del parry (D11 + D27 ✅)

| Fase | Frames @60 | Tiempo |
|---|---|---|
| Startup | 3f | 50 ms |
| **Ventana activa** | **9f** | **150 ms** |
| Recovery al FALLAR | 36f | 600 ms vulnerable |
| Recovery al ACERTAR | 0 | cancela en cualquier acción |
| **Aturdimiento** | 48f | **0,8 s** + cancela el ataque enemigo |
| Castigo | — | **×2,0** durante el stun |

- Se parrea **leyendo el telegraph** (600 ms del mob normal). El parry también cancela
  cargas propias (pierde la flecha/golpe, sin CD).
- **Qué cabe en 0,8 s:** 2 ligeros o 1 fuerte tap. Castigo espada N10 vs mob normal:
  fuerte tap ×2 = **148 = 46 %** de su vida — enorme, ganado contra 150 ms; el whiff
  regala 600 ms en los que el mob te mete 135 (28 % de tu vida).
- Nota técnica (→TDD): servidor autoritativo, timestamp del input, favor-the-defender
  ~100 ms (+2f).

## 5. Bestiario de referencia — Piso 1 (v0.4, re-derivado sin puntos débiles)

> Este trío (normal/élite/jefe) es la REFERENCIA de balance. El bestiario completo
> del P1 (13 especies + la Loba Blanca, arquetipos, IA, spawning) vive en el
> **doc 08** desde S3 (D63–D66) — las fórmulas generadoras de abajo siguen siendo
> la fuente de verdad numérica.

**Fórmulas generadoras (válidas los 20 pisos):**
`DEF_mob = 5N` (élite ×1,6 · jefe ×2) · `ATK_mob = 90 + 6,6N` bruto (élite ×1,4; jefe:
básico ajustado a 3 golpes, pesado ≈ ×1,8) · `Vida_normal = 7 s × DPS efectivo del
jugador a la par` (élite ×5) · `Vida_jefe = 300 s × 0,7 uptime × DPS efectivo`.
**Excepción «escuela» (nv 1–5):** vida = 6 s × DPS de solo-básicos del jugador un
nivel abajo (E3).

| | Normal «lobo del claro» (nv 10) | Élite «jabalí corona de hierro» (nv 10) | Jefe P1 (nv 12, 1 jugador) |
|---|---|---|---|
| Vida | **320** | **1 600** | **7 100** |
| DEF | 50 | 80 | 120 |
| Golpe (bruto) | 156 | 218 | básico **230** · pesado **420** |
| Velocidad | 5,5 m/s + embestida (6 m, CD 6 s) | 6,5 m/s + embestida | 3,5–5,5 por fase; gap-closers 12 m/s |
| Telegraph | 600 ms, ataca cada ~2 s | 500 ms, combos de 2–3 | patrones 0,5–1,2 s |
| **¿Parreable? (D11/D27)** | básico SÍ · embestida NO | combos SÍ · embestida NO | básico SÍ con **stun 0,4 s** sin cancelar patrones · pesado y gap-closers NO |

**Aggro y leash:** aggro **20 m** (25 de noche, B16) · leash **40 m** con regen total ·
des-aggro 8 s sin línea de visión. Anti-kiting verificado: 10 s de sprint = 25 m
ganados < 40 m de leash ✓.

**Aritmética (jugador N10: ATK 38 · DPS bruto bien jugado 1,6×38 = 60,8):**
- **TTK normal:** mit. 25 % → 45,6 DPS → 320/45,6 = **7,0 s** ✓ (flojo ~12 s, fuera de
  banda: la banda D18 es «combo bien hecho»).
- **TTK élite:** mit. 34,8 % → 39,6 × uptime 0,85 = 33,7 → **47,5 s** ✓.
- **TTK jefe solo:** mit. 44,4 % → 33,8 × 0,7 = 23,7 → **300 s = 5 min** — rito de
  paso. *(TTK sin ulti; con ella −6–8 %.)*
- **Golpes que te matan:** normal → el 4.º ✓ (sin equipo: el 3.º) · élite → el 3.º ✓ ·
  jefe: básico el 3.º; pesado **370 = 77 %** de tu vida ✓ *(re-derivado en S2 con la
  fórmula exacta: 420×0,881; antes decía 364)*.
- **Escalado jefe 1–4 (B14):** vida ×(1+0,9·(j−1)) → 7 100/13 490/19 880/26 270 · daño
  ×(1+0,05·(j−1)) → sigue el 3.er golpe a 4 ✓; per cápita 6 570 < 7 100 ⇒ agrupar es
  eficiente (B13/B17).
- **Nivel 1 (excepción escuela):** TTK ~6 s ✓; 4.º golpe mata ✓.
- **Invariante nv 60:** D18 se sostiene los 20 pisos por construcción ✓.
- **E7 (corregida):** vs mob +15: TTK ×~2,3 y sus 2 golpes te dejan en ~6 HP (sin
  equipo: 2-shot); **2-shot estricto con equipo desde ~+20**. El muro E7 lo pone el
  daño entrante. Palanca reservada: −4 %/nivel sobre Δ>15.

## 6. Riesgos honestos (a vigilar en la vertical slice)

1. **El parry de 9f vive o muere con el netcode.** Playtest EN RED antes de cerrar.
2. **«1,6×ATK» es hipótesis 1v1**; presupuesto AoE vs packs sin definir.
3. **Kiting con arco:** mitigado (sprint-drenaje + aggro/leash); vigilar.
4. **El castigo ×2 favorece armas lentas** (1 fuerte ≫ 2 ligeros en 0,8 s). Cada ficha
   define QUÉ cabe en su stun; palanca: ×1,5.
5. **Sin puntos débiles (D26), el techo de skill se estrecha** (~0,95→1,75 en vez de
   ~0,95→2,1): la expresión queda en no-fallar/uptime/parry/tejido. Si en playtest el
   combate se siente «plano» contra jefes largos, la palanca natural es revivir los
   puntos débiles (archivados) — decisión de Carlos.
6. **La progresión puede no «sentirse»** (~+5 %/piso): el crecimiento emocional viene
   de maestría y kit.
7. *(menor)* Mapa nivel↔piso sin validar; margen del jefe a 4 fino.

---

## Por diseñar (restante)
- [ ] Netcode del combate (hit registration, favor-the-defender, proyectiles)
- [ ] ¿El CD interno de 5 s del fuerte debe ser COMPARTIDO tap+cargado en el PATRÓN?
      (El bastón lo adoptó por obligación — a 28 m nada gatea el spam del cargado; en
      melee el flinch lo gatea naturalmente. Unificar o dejar por-arma: decidir.)
- [ ] Regla global «recibir daño = entrar en aggro» (hueco detectado: la Chispa a 32 m
      y el arco a 30 m disparan desde fuera del radio de aggro de 20–25 m)
- [ ] Estados alterados / ¿elementos? — hoy: stun/slow/root/knockdown
- [ ] Presupuesto AoE vs packs · super-armor (P-C7)
- [ ] Feel: hitstop, screen shake, feedback low-poly (estética OSIA)
- [ ] Fricción de agua/vadeo
- [ ] Matriz CC completa (patrón de degradación pleno→reducido→inmune ya sembrado)
