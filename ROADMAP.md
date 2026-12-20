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
| 5 | Multijugador online: salas privadas con enlace (PeerJS / WebRTC) | ✅ Hecho (PR #20; probado entre dos ordenadores, #30) | #6 |
| 6 | Game feel activable desde opciones: zoom en el golpe final, estela por tipo y botón Efectos (todos / suaves / no) | ✅ Hecho (PR #61) | #7 |
| 7 | README de portfolio ES / EN | ✅ Hecho (PR #28) | #8 |
| 8 | Ranking mundial con API propia (Spring Boot + PostgreSQL) en vez de Supabase | Pendiente: va en la v3.0 | #9 |

> **Paso 5:** el 1 contra 1 se probó el 16-dic entre dos ordenadores reales con el servidor de PeerJS
> (#30). En redes que bloquean WebRTC hará falta un servidor TURN propio (#29); ver
> [docs/MULTIJUGADOR.md](docs/MULTIJUGADOR.md).

## Versiones

- **2.0.0**: todo lo hecho hasta el 16-dic-2026 (pasos 0-7, mejoras de abajo, animales, efectos,
  sonido y seguridad). Detalle en el [CHANGELOG](CHANGELOG.md).
- **2.0.1**: versión de mantenimiento del 20-dic-2026. Los 22 arreglos de la auditoría de la 2.0.0
  (#68) y la adaptación a la pantalla del móvil (#82). Sin funciones nuevas grandes.
- **3.0.0**: los cambios grandes. Ranking mundial con una API propia en Spring Boot y PostgreSQL
  (paso 8), online de 3 jugadores y torneo online.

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
| Botón de silencio visible siempre y preferencia guardada (el sonido ya existe) | ✅ Hecho (PR #64) | #17 |
| GIF y capturas nuevas para el README | GIF (ES / EN) y capturas del juego rehechos (PR #97, #98); faltan las de inicio, online e inglés | #32 |

## Mejoras de la IA

| Mejora | Estado | Issue |
|---|---|---|
| IA basada en conocimiento: motor de inferencia, reglas por dificultad, patrones del rival y "explicar IA" en F3 (curso IFCT155PO) | ✅ Hecho (PR #34) | #33 |

## Mejoras de jugabilidad

Medidas con `node test/web/jugabilidad.mjs` (IA contra IA con semilla).

| Mejora | Estado | Issue |
|---|---|---|
| Script de medición de jugabilidad | ✅ Hecho (PR #35) | — |
| Equilibrar piezas, tipos y lanzamiento | ✅ Hecho (PR #39) | #37 |
| Contrapesos reales entre tipos de peonza: Anclaje de la Defensa y Roce de la Resistencia | ✅ Hecho (PR #57) | #38 |
| El Equilibrio deja de perder contra el Ataque (46-51 % contra todos) | ✅ Hecho (PR #57) | — |
| Textos de estadios, tipos y pantalla de inicio acordes con la física (ES / EN) | ✅ Hecho (PR #57) | — |
| README ES / EN con el reparto de finales y el ciclo de tipos | ✅ Hecho (PR #57) | — |
| Reparto de finales: más Expulsiones, Estallido en rango y desempate de dobles KO (`test/web/finales.mjs`) | ✅ Hecho (PR #56) | #55 |

## Remediación de la auditoría técnica (10-dic-2026)

Arreglos de la auditoría de portfolio, de menos a más riesgo. Lo crítico (refactor del estado
global a un objeto `Mundo`, reconexión del online) queda para cuando se pueda revisar con calma.

| Mejora | Estado | Issue |
|---|---|---|
| `test.sh` comprueba el sha256 de JUnit y la CI corre con permisos de solo lectura | ✅ Hecho (PR #41) | #40 |
| Fuente Rajdhani propia y CSP sin orígenes externos ni `localhost` | ✅ Hecho (PR #42) | #40 |
| Ventana de `potenciaCreible()` con tope: el invitado no la amplía inflando su ping | ✅ Hecho (PR #43) | #40 |
| README, ROADMAP y CHANGELOG con los datos reales (tests, paridad, online, equilibrio) | ✅ Hecho | #40 |
| Huellas guardadas de combates con semilla para detectar cambios silenciosos | ✅ Hecho | #45 |
| `potenciaEn` y `lanzarBey` al núcleo y test de arquitectura (el núcleo no importa de `red/`) | ✅ Hecho | #45 |
| Rasgo `carga` de `patrones.js`: medir la carga del rival, no la velocidad relativa | ✅ Hecho | #45 |
| Estado global a un objeto `Mundo` (sin romper huellas ni paridad) | Pendiente: va en la v3.0 (online de 3) | — |
| Reconexión: `LLENA` como reintento, identidad del host y errores de señalización no fatales | ✅ Hecho (2.0.1) | #68 |

## Mejoras del online

| Mejora | Estado | Issue |
|---|---|---|
| Nombres de jugador y reconexión tras un corte | ✅ Hecho (PR #26) | #25 |
| Prueba real entre dos ordenadores (también cortando el wifi) | ✅ Hecho (16-dic) | #30 |
| Reenvío tras un corte, pestaña en segundo plano, recarga del invitado, host autenticado (HMAC) y *Ocultar mi IP* | ✅ Hecho (2.0.1) | #68 |
| Servidor TURN propio para redes que bloquean WebRTC | Pendiente | #29 |
| Revancha, migración de host y predicción en cliente | Pendiente | #31 |

## Auditoría de la 2.0.0 y móvil (2.0.1)

| Mejora | Estado | Issue |
|---|---|---|
| 22 arreglos de la auditoría: online, salidas sin ventaja de lado, Esc abre la pausa, accesibilidad, CSP sin `unsafe-inline`, E2E y `tsc` en la CI (PR #69-#73, #78-#81, #84-#92, #94-#98) | ✅ Hecho | #68 |
| El juego se adapta a la pantalla del móvil (`docs/movil.css`) | ✅ Hecho (PR #83) | #82 |

## Decisiones

- **Java congelado (6-dic-2026).** La versión Java 21 queda tal como está en `main` como motor
  original. Todo lo nuevo se hace solo en la web (`docs/js/`). El test de paridad
  (`test/web/paridad-java.test.mjs`) vigila solo lo que existe en las dos versiones; cuando la web
  cambie algo a propósito, ese punto se saca del test y se explica en el PR.
- **Todo jugable desde GitHub Pages**, sin descargas ni instalación.
- **Multijugador online con host autoritativo.** Salas privadas por enlace con PeerJS (WebRTC,
  sin servidor propio). El host simula la física y el invitado solo envía sus inputs, así no hay
  dos físicas que se desincronicen. Riesgo conocido: algunas redes necesitan un servidor TURN.
- **Ranking mundial al final y opcional** (API propia en Spring Boot + PostgreSQL, en la 3.0). El
  juego tiene que funcionar igual sin él.
- **Forma de trabajar:** ver [CLAUDE.md](CLAUDE.md).
