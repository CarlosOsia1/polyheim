# 13 — Parcelas y Construcción (v2 — REBUILD desde cero, S3)

> Estado: ✍ **v2 aprobada en estructura (S3, D83–D85)** — sistema RECONSTRUIDO
> desde cero a pedido de Carlos, desafiando cada decisión previa. Resultado del
> juicio: **parcelas físicas RATIFICADAS** (F15/D68 sobrevivieron a todas las
> alternativas) · **paradigma NUEVO de dos capas** (D83, reemplaza la letra de
> F8/F9) · **sets de materiales por reino** (D84, reemplaza la paleta plana F13;
> su espíritu —el gamut— sobrevive) · **costo en materiales + oro** (D85).
> Las protecciones D76/D79/D80/D81/D82 se RE-MONTAN intactas (§6–§8): no eran
> «ideas viejas», son universales. Números 🟡.

## Propósito

El sistema de vivienda y construcción: el diferenciador del juego. Diseñado
alrededor de cuatro verdades elegidas conscientemente en el rebuild: la casa
vive EN el mundo compartido, construir debe quedar bien SIN talento, los
materiales cuentan la historia de la torre, y el ladrillo se paga con mundo.

## 1. Dónde: parcelas físicas en los pueblos (RATIFICADA)

- Desafiada contra barrios instanciados, refugios personales y claims de mundo
  abierto — **Carlos re-eligió las parcelas físicas**: tu casa está AHÍ, con
  vecinos reales, visible desde el camino (F15). La escasez es real y deliberada
  (D68: 330 en P1 — 160/80/90; D76 la hace rotar).
- Consecuencia asumida de nuevo: la mayoría no tendrá casa en P1; la válvula es
  la torre (cada piso añade lotes) y el mantenimiento (rotación de inactivos).

## 2. Cómo: el paradigma de DOS CAPAS (D83 — el corazón del rebuild)

### Capa 1 — ESTRUCTURA modular con sockets
- Kit arquitectónico por set (~20 módulos v1 🟡): cimiento/piso 3×3 m · muro 3×3 ·
  muro-ventana · muro-puerta · medio muro · esquina · pilar · viga · techo plano /
  a dos aguas / pico (por segmento) · escalera · baranda.
- **Los módulos se ENGANCHAN por sockets** (piso→piso por bordes, muro sobre
  borde de piso, techo sobre muro): colocar es rápido, intuitivo y **todo queda
  arquitectónicamente coherente por construcción** — la abuela hace una casa
  linda en 20 minutos; el piso estético del pueblo entero sube solo (protege A7
  sin policía).
- El **cimiento inicial se planta libre** en el lote (posición y rotación
  libres); desde ahí todo encadena. Regla de conectividad: ningún módulo
  huérfano (sin física estructural — fantasía low-poly, pero sin muros
  flotando solos).
- Fantasma verde/rojo al colocar; rotación de socket en pasos de 45°.

### Capa 2 — DECORACIÓN paramétrica libre (la herencia [F] viva)
- Primitivas (cubos, esferas, cilindros, conos, arcos…) y mobiliario con
  **posición, rotación y escala LIBRES** — la libertad total de F8 sobrevive
  donde más importa: el arte, el detalle, el mueble imposible, la escultura.
- Puede flotar, puede intersecar, puede ser locura — dentro del volumen del
  lote (§6) y su presupuesto (§4).

> Por qué dos capas gana (honesto): la paramétrica pura tenía techo creativo
> máximo y PISO estético mínimo (la casa del sin-talento era un montón de cubos
> torcidos). Ahora la estructura es hermosa por defecto y la expresión fina vive
> encima. Trade-off asumido: el genio estructural pierde la casa-esfera
> escheriana — mitigación: primitivas decorativas a gran escala dentro del
> volumen permiten casi todo lo demás.

## 3. Estética: SETS de materiales por reino (D84)

- Los materiales vienen en **sets coherentes por reino**: el P1 lanza el **Set
  del Reino Verde** (🟡 nombres: Roble del Claro, Piedra de Albor, Teja Musgo,
  Caliza del Manso + ~12 tintes del gamut); cada piso nuevo trae SU set (P2:
  pino oscuro, hielo, pizarra…) — **subir la torre desbloquea estética**: razón
  nueva de viajar, farmear y comerciar (F12 amplificada).
- **Mezclar sets es libre**, y todo convive porque **cada set nace dentro del
  gamut OSIA** — la «regla del gamut» es el espíritu de F13 que sobrevive al
  rebuild: sin RGB libre, sin neón, jamás.
- **La piedra de umbral NO es construible, nunca** (doc 25: lo antiguo no es
  tuyo — regla de imaginería protegida por diseño).

## 4. Costo: materiales + oro (D85 — el ladrillo se paga con mundo)

- **Módulos estructurales → MATERIALES** del mundo (🟡 ej.: muro = 4 madera +
  2 piedra): la madera sale de la Espesura, la piedra de la Cañada, las fibras y
  tintes de la Fronda — **las zonas peligrosas alimentan tu casa** y el mercado
  (D75) tiene su producto estrella.
- **Piezas decorativas → tarifa pequeña de ORO** (2–10 🟡 por pieza; las luces
  más) — el sumidero de la economía (doc 12 §2 actualizado) vive aquí.
- **Iterar es gratis**: mover o deshacer piezas dentro de tu lote devuelve el
  100 % de materiales y tarifa 🟡 — construir jamás castiga el arrepentimiento
  (el juego ES iterar tu casa).
- Presupuestos por lote (dual, 🟡): **módulos** 300 / 450 / 600 (aldea /
  estándar / premium) · **Build Cost decorativo** 2 000 / 3 000 / 4 000 (costos
  por pieza 2–40, escala multiplica ×2/×4, luces 40 con cap 20).

## 5. El editor (UX v1)

- **Dos modos**: Estructura (snapping automático por sockets, contador de
  módulos) y Decoración (libre; snap OPCIONAL de 0,25 m / 15° como ayuda).
- Grupos, copiar/pegar, espejo, **deshacer 50 pasos**, medidores duales siempre
  visibles.
- **Planos (blueprints)**: guardar diseños propios re-usables — y el mecanismo
  de rescate de D76 (lote perdido ⇒ plano + materiales guardados). Compartir
  planos: post-v1 🟡.
- Solo el dueño y co-constructores (§8), solo dentro del lote, guía translúcida
  del volumen (§6).

## 6. Volumen, altura y colisión (D80 re-montada)

- **Altura por distrito** (🟡 aldeas 12 m, Terrazas 16 m): el skyline lo
  diseñamos nosotros; la creatividad vive dentro del volumen huella × altura.
- Todo lo construido **colisiona** (se camina dentro y encima); interior = zona
  segura; la huella es la ley (ni un centímetro fuera, jamás bloquear al vecino).

## 7. Anti-lag (D78 pipeline + D82 endurecimiento — RE-MONTADOS y mejorados)

El rebuild REFUERZA el rendimiento: los módulos con sockets son instancias
perfectas y su estructura conocida genera **automáticamente** el hull de LOD y
el BVH de colisión (antes había que derivarlos de sopa de primitivas).

1. Catálogo cerrado (jamás importar mallas/texturas/imágenes) ⇒ instancing GPU.
2. Horneado por parcela (~1–3 draw calls) con **caché LRU** (~10 cercanas en
   VRAM); streaming asíncrono color → cáscara → detalle.
3. **Presupuesto GLOBAL por distrito** además del individual (el layout paga el
   agregado antes de vender lotes).
4. Colisión de servidor **por activación** (parcela sin visitantes = 0 CPU; BVH
   pre-cocido al guardar).
5. **Slider del cliente «detalle de vecindario»** con piso en cáscaras — nadie
   te laguea por encima de TU configuración.
6. **GATE vinculante**: el «distrito del infierno» (10 vecinos al tope legal) a
   **60 fps / ≤3 ms en el PC objetivo (G4: gama media 2018)**. Ningún lote se
   vende en beta sin el gate en verde.
7. Telemetría por parcela + velo de rendimiento (degradar a cáscara desde el
   servidor mientras se re-tarifica el truco patológico).
8. Sin física dinámica; luces emisivas falsas; topes duros: 1 500 piezas
   totales, 20 luces.

## 8. Moderación y permisos (D79/D81 re-montadas)

- **SIN texto libre** (solo nombre de parcela corto y filtrado 🟡); pictogramas
  curados como única concesión posible post-v1.
- **Auto-velado**: N reportes únicos/24 h (🟡 5) ⇒ lona automática (nada se
  borra, nadie lo ve) → cola de moderación → veredicto (desvelar + strikes al
  falso reporte / corregir velado / suspensión / demolición+sanción, doc 23).
  Log de construcción por autor. Moderadores humanos presupuestados desde el
  lanzamiento (doc 24).
- **Permisos**: público (default 🟡) / amigos / gremio / party / privado;
  co-construcción por permiso explícito revocable.
- **Funcionalidad v1** (D81): almacén + respawn en tu cama + banco de trabajo
  (F12) + trofeos (D42). Jardines/mascotas/tiendas/parcelas de gremio: post-v1.

## 9. Riesgos honestos del rebuild

1. **Dos capas = dos sistemas de editor**: más costo de desarrollo que uno solo
   (sockets + libre). Mitigación: la capa 1 es un patrón resueltísimo en la
   industria (Valheim/Conan/Fortnite — investigar el estándar antes de inventar,
   regla 4 de OSIA); la capa 2 ya estaba diseñada.
2. **El snap de sockets frustra al 5 % más creativo** («quiero el muro TORCIDO»):
   la respuesta es la capa 2 (primitivas libres a escala muro) — vigilar en
   playtest si basta.
3. **Sets por reino retrasan la variedad día 1** (solo el set Verde al
   lanzamiento del P1): correcto y deliberado — la torre paga estética; pero el
   set v1 debe ser GENEROSO (~20 módulos × materiales × 12 tintes) para no
   sentirse uniforme.
4. **Materiales como costo reabre el grind para el decorador puro**: los
   comunes deben ser BARATOS y líquidos en el mercado (el que odia farmear,
   compra) — si el playtest muestra fricción, la palanca es bajar recetas, no
   volver al solo-oro.
5. Los riesgos de moderación/velado/telemetría de la v1 del doc siguen vigentes
   (brigadas de reporte, costo del rol humano, Build Cost como aproximación).
