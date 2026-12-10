# Hoja de ruta

Objetivo: que Vortex Arena se juegue entero desde el navegador (GitHub Pages), también online con
amigos, y que sirva como proyecto de portfolio. Un PR por paso; cada paso tiene su Issue con los
criterios de "terminado".

## Pasos

| # | Paso | Estado | Issue |
|---|---|---|---|
| 0 | Nombres propios (Desgaste / Expulsión / Estallido), web en módulos ES y tests JS en la CI | ✅ Hecho (PR #1) | — |
| 1 | Game loop con fixed timestep, interpolación y overlay F3 | ✅ Hecho (PR #18) | #2 |
| 1b | Controles táctiles para móvil: joystick virtual y botones solo en pantallas táctiles (prioridad alta) | ✅ Hecho (PR #22) | #11 |
| 2 | Física de Desgaste / Integridad más creíble, parámetros en un único catálogo | ✅ Hecho (PR #21) | #3 |
| 3 | Tipos de peonza con stats y pantalla de selección | ✅ Hecho (PR #24) | #4 |
| 4 | IA con máquina de estados, 3 dificultades, IA contra IA con semilla | ✅ Hecho (PR #23) | #5 |
| 5 | Multijugador online: salas privadas con enlace (PeerJS / WebRTC) | ✅ Hecho (PR #20) · ⚠️ falta la prueba real (#30) | #6 |
| 6 | Game feel activable desde opciones | Pendiente | #7 |
| 7 | README de portfolio ES / EN | ✅ Hecho (PR #28) | #8 |
| 8 | Ranking mundial con Supabase (opcional) | Pendiente | #9 |

> **Pendiente del paso 5:** el online solo se ha probado con dos navegadores en la misma máquina y
> un servidor de señalización local. Falta jugar una partida entre dos ordenadores reales, en redes
> distintas (por ejemplo, casa y datos del móvil), con el servidor de PeerJS. Si no conecta, ver los
> riesgos de NAT/TURN en [docs/MULTIJUGADOR.md](docs/MULTIJUGADOR.md).

## Mejoras de presentación

Fuera de la numeración porque no dependen de la lógica del juego. Las pequeñas van juntas en un
PR; las grandes, en el suyo.

| Mejora | Estado | Issue |
|---|---|---|
| Etiquetas Open Graph con imagen de vista previa 1200×630 | ✅ Hecho (PR #19) | #12 |
| Favicon y título de pestaña | ✅ Hecho (PR #19) | #13 |
| Licencia MIT visible también en la web (`LICENSE` ya existía) | ✅ Hecho (PR #19) | #14 |
| Pantalla de inicio con instrucciones y botones *Jugar contra IA* / *Crear sala online* | ✅ Hecho (PR #27) | #15 |
| Idioma ES / EN | ✅ Hecho (PR #27) | #16 |
| Botón de silencio visible siempre y preferencia guardada (el sonido ya existe) | Pendiente | #17 |
| GIF y capturas nuevas para el README | Pendiente | #32 |

## Mejoras de la IA

| Mejora | Estado | Issue |
|---|---|---|
| IA basada en conocimiento: motor de inferencia, reglas por dificultad, patrones del rival y "explicar IA" en F3 (curso IFCT155PO) | 🔍 En revisión | #33 |

## Mejoras de jugabilidad

Medidas con `node test/web/jugabilidad.mjs` (IA contra IA con semilla).

| Mejora | Estado | Issue |
|---|---|---|
| Script de medición de jugabilidad | ✅ Hecho (PR #35) | — |
| Equilibrar piezas, tipos y lanzamiento | 🔍 En revisión | #37 |
| Contrapesos reales entre tipos de peonza | Pendiente | #38 |

## Mejoras del online

| Mejora | Estado | Issue |
|---|---|---|
| Nombres de jugador y reconexión tras un corte | ✅ Hecho (PR #26) | #25 |
| Prueba real entre dos ordenadores (también cortando el wifi) | ⏳ Siguiente | #30 |
| Servidor TURN propio para redes que bloquean WebRTC | Pendiente | #29 |
| Revancha, migración de host y predicción en cliente | Pendiente | #31 |

## Decisiones

- **Java congelado (6-dic-2026).** La versión Java 21 queda tal como está en `main` como motor
  original. Todo lo nuevo se hace solo en la web (`docs/js/`). El test de paridad
  (`test/web/paridad-java.test.mjs`) vigila solo lo que existe en las dos versiones; cuando la web
  cambie algo a propósito, ese punto se saca del test y se explica en el PR.
- **Todo jugable desde GitHub Pages**, sin descargas ni instalación.
- **Multijugador online con host autoritativo.** Salas privadas por enlace con PeerJS (WebRTC,
  sin servidor propio). El host simula la física y el invitado solo envía sus inputs, así no hay
  dos físicas que se desincronicen. Riesgo conocido: algunas redes necesitan un servidor TURN.
- **Ranking mundial al final y opcional** (Supabase con Row Level Security). El juego tiene que
  funcionar igual sin él.
- **Forma de trabajar:** ver [CLAUDE.md](CLAUDE.md).
