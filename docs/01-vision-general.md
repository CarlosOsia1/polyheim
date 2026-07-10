# 01 — Visión General

> Estado: ✍ base escrita. Documento vivo.

## Nombre

**POLYHEIM ONLINE** (A8, provisional-vigente).

## Elevator pitch

**Polyheim Online** es un **MMORPG de acción en tercera persona, low-poly y hermoso**, donde un servidor global
persistente aloja una torre de mundos: **pisos** (visión: 100; inicio: 20), cada uno un
mundo circular finito (~20–50 km²) generado proceduralmente desde una **semilla eterna**,
con identidad climática propia. Los jugadores exploran, farmean, dominan armas que se
sienten como campeones de MOBA, forman parties para derrotar al jefe del piso en
instancias privadas estilo Destiny… y a la vez **viven** ahí: compran parcelas, construyen
libremente, comercian, fundan gremios y conversan por voz.

## Género y arquitectura

- **MMORPG de acción** en tercera persona (tiempo real, WASD + mouse; no por turnos).
- Arquitectura **«Shared World RPG»**: todos se ven en ciudades y mundo abierto; los
  jefes y actividades clave crean automáticamente una **instancia privada** para tu party.
- Servidor global persistente, siempre encendido.

## Inspiraciones — y qué tomamos de cada una

| Fuente | Qué tomamos | Qué NO tomamos |
|---|---|---|
| Sword Art Online | Progresión por pisos; derrotar al jefe abre el siguiente; sensación de MMO vivo | La copia literal; la premisa narrativa (por definir la nuestra) |
| World of Warcraft | Mundo persistente, zonas seguras/farmeo/peligrosas, combate dinámico, duelos consentidos | Clases fijas; tab-target clásico (por confirmar el targeting) |
| Destiny 2 | Zonas de actividad que anuncian «zona peligrosa / sin reaparición» y te mueven a instancia privada con tu party | — |
| Minecraft | Generación procedural determinista por semilla, chunks, streaming | Construcción por cubos en grilla |
| Distant Horizons (mod) | LOD por distancia: cerca completo → medio menos resolución → lejos color sólido → más lejos no carga | — |
| God of War | Armas con identidad física (hacha que se lanza y regresa) | — |
| MOBAs (LoL / Mobile Legends) | Cada arma = un campeón: kit, ritmo y curva de aprendizaje propios; maestría | Estructura de partidas |
| **El Mundo (OSIA)** | **La base estética y técnica completa: atmósfera, cielos, estaciones, clima, viento, low-poly colorido, sonido por bioma** | — |

## El mundo en resumen

- **Pisos**: cada piso es un mundo independiente con pueblo(s) seguro(s), mundo abierto
  no seguro (farmeo), zonas peligrosas («mazmorras» — pueden ser al aire libre, castillos,
  bosques…), la zona del **jefe final** y el portal al piso siguiente.
- **Temática por piso, biomas múltiples**: P1 Reino Verde (llanuras, bosques, bosque
  denso, colinas, lagos, ríos, praderas florales, jungla), P2 Reino Helado (tundra,
  bosque nevado, montañas, glaciares, lagos congelados, cuevas de hielo), P3 Reino Árido
  (dunas, oasis, cañones — incluido un gran cañón —, mesetas, ruinas, acantilados,
  tormentas de arena)… **Las reglas de juego son las mismas en todos los pisos.**
- **Determinismo**: semilla fija por piso, nunca cambia; todos ven el mismo mundo, hoy y
  en diez años. Dos capas: terreno procedural (automático) + contenido diseñado a mano
  (ciudades, mazmorras, castillos, ruinas, campamentos, torres, jefe, portales, eventos).
- Matar al jefe desbloquea el piso siguiente; el viaje entre pisos desbloqueados es libre.

## El jugador en resumen

- **Sin clases.** El arma define el estilo de combate; se pueden aprender **todas**
  (con gates de nivel/precio/piso).
- Sale de zona segura con **máximo 2 armas**; puede alternarlas en el campo; el loadout
  solo se cambia en zonas seguras.
- **Dos ejes de progresión independientes**: nivel de personaje (vida, energía, stats,
  acceso) y **maestría por arma** (desbloquea habilidades, combos y técnicas usándola).
- Dash/esquiva universal (modificado por arma) y **parry universal** (solo contra ataques
  básicos; éxito = aturde una fracción de segundo y abre ventana de castigo).

## Cámara

Tercera persona **moderna**: detrás del personaje, un poco elevada, mouse totalmente
libre, zoom configurable, alejamiento automático contra jefes grandes, acercamiento
automático en interiores.

## Estilo visual

**Low poly, colorido, hermoso** — heredero directo de El Mundo de OSIA: mismos principios
de color (OKLCH), atmósfera viva (cielos por bioma, clima, estaciones, día/noche de 30
min o el ciclo que se defina), viento en la vegetación, sonido ambiente por bioma.
Detalle en `21-arte-y-atmosfera-visual.md`.

## Plataforma

**Decisión activa** (ver `preguntas-abiertas.md` §Plataforma). Restricción dura: el stack
debe permitir que Claude trabaje al 100% mediante prompts. Inclinación: **PC en Steam
manteniendo el stack web de OSIA (TypeScript + Three.js/WebGPU) empaquetado con Electron**,
con posible build web paralela para playtests.

## Estado del proyecto

- OSIA/El Mundo = **prototipo técnico validado** (60 fps, 4 km de visión, terreno
  infinito determinista, netcode con predicción, voz P2P, atmósfera).
- Este proyecto = **el juego serio**. Fase actual: documentación completa de todos los
  sistemas antes de escribir código.
