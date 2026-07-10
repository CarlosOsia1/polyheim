# 15 — Social, Chat y Voz

> Estado: 🟡 esqueleto. La voz P2P espacial ya está VALIDADA en el prototipo.

## Propósito
Comunicación y presencia social: chat de texto, voz, amigos, emotes.

## Decidido hasta ahora
- **Chat de voz global** activable/desactivable (F2).
- **Chat de texto global por piso** + **privados** (F2).
- Herencia del prototipo: voz P2P en malla con gating por proximidad (15/20 m) y
  espacialización — el patrón «escuchas a quien tienes cerca» ya funciona.

## Por diseñar
- [ ] Aclarar «voz global»: ¿canal global real o voz de proximidad como el prototipo?
      (global de cientos de personas es inviable/indeseable — proponer: proximidad +
      party + ¿canal de gremio?)
- [ ] Canales de texto: piso, party, gremio, privados, comercio; anti-spam
- [ ] Lista de amigos, presencia (en qué piso está), invitaciones
- [ ] Emotes/gestos (valor enorme en un juego de «vivir el mundo»)
- [ ] Moderación (P-S4): reportes, mute, filtros
- [ ] Burbujas de chat sobre el avatar (el prototipo las tiene)
