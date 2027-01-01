# 🌀 Vortex Arena

🇬🇧 [English version](README.en.md)

[![CI](https://github.com/Lordgaspy/vortex-arena/actions/workflows/ci.yml/badge.svg)](https://github.com/Lordgaspy/vortex-arena/actions/workflows/ci.yml)
![Java 21](https://img.shields.io/badge/Java-21-orange?logo=openjdk)
![Sin dependencias](https://img.shields.io/badge/dependencias-0-brightgreen)
![Tests](https://img.shields.io/badge/tests-Java%2061%20·%20web%20243-brightgreen)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)](LICENSE)

**Juego 2D de combates de peonzas** hecho en **Java 21 puro** (Swing + Java2D): física de peonza, IA con
estrategias, modo torneo, habilidades, repetición a cámara lenta y sonido generado por código.
Sin motores de juego ni librerías. La versión web suena con golpes metálicos reales de dominio
público (CC0, de Kenney; ver [créditos](docs/sonidos/CREDITOS.md)); el resto está programado.

![Combate real de la versión web: el León sale desde abajo a la izquierda, usa su Embestida y hace estallar a la Tortuga; luego, la repetición a cámara lenta](media/combate-es.gif)

### ▶ [Juégalo en el navegador](https://Lordgaspy.github.io/vortex-arena/) · o descárgalo y ejecútalo con Java ([cómo](#cómo-ejecutarlo))

La versión web es hoy la principal: tiene todo lo de Java y además **multijugador online** con un
enlace, **IA con tres dificultades**, **tipos de peonza**, **controles táctiles** y está en
**español e inglés**. La 2.0.1 es la versión final del juego 2D y la 3.0 añade el juego entero en 3D; lo hecho y las ideas para el futuro están en la [hoja de ruta](ROADMAP.md).

---

## Sobre el proyecto

Soy estudiante de **1.º de Desarrollo de Aplicaciones Multiplataforma (DAM)**. Vortex Arena empezó como
un proyecto de entretenimiento para aplicar lo que estoy aprendiendo en clase (programación orientada a
objetos, Java, estructuras de datos, buenas prácticas) en algo que se pudiera jugar.

Lo que empezó como "una peonza que gira en un círculo" acabó siendo un juego completo con su menú, su
torneo y su repetición, y sobre todo un proyecto con **arquitectura por capas, patrones de diseño,
61 tests automáticos e integración continua**. En [la historia del proyecto](docs/HISTORIA.md) cuento
cada versión, los fallos que encontré y cómo los resolví.

## Qué tiene la versión web

| | |
|---|---|
| 🧊 **Versión 3D** | El mismo juego con otra vista: peonzas de metal montadas con sus piezas, sombras, brillo y cámara de retransmisión. Está en [`3d.html`](https://lordgaspy.github.io/vortex-arena/3d.html) con combate rápido, torneo, garaje por piezas, online por enlace, táctil y los dos idiomas. |
| 🌐 **Online 1 contra 1** | Creas una sala, mandas el enlace y jugáis desde dos ordenadores, sin servidor propio (WebRTC con PeerJS). Cada uno pone su nombre y, si se corta la conexión, la partida espera 30 s a que vuelva el otro. Está probado entre dos ordenadores reales ([#30](https://github.com/Lordgaspy/vortex-arena/issues/30)) y con pruebas E2E entre dos pestañas en la CI; aguanta cambiar de pestaña, recargar la del invitado y cortes del servidor de salas. Si no quieres que el rival vea tu IP pública, marca *Ocultar mi IP*. El anfitrión juega sin retardo mientras el invitado ve el combate unos 150 ms tarde. |
| 🤖 **IA con 3 dificultades** | Un sistema basado en reglas con motor de inferencia propio (atacar, esquivar o aguantar) que decide según el giro y la Integridad de las dos peonzas y **reconoce tu estilo de juego**. Pulsa `F3` en combate y te explica qué regla ha disparado y por qué. [Más abajo](#ia-basada-en-conocimiento-curso-de-ia) cómo apliqué el curso de IA. |
| 🧩 **Tipos de peonza** | Ataque, Defensa, Resistencia y Equilibrio, según el estilo de tus piezas. Forman un ciclo: el Ataque gana a la Resistencia, la Resistencia a la Defensa (sus roces le dañan menos) y la Defensa al Ataque (casi no retrocede), cada uno alrededor del 63 %. El Equilibrio queda entre el 45 % y el 47 % contra todos. Las dos peonzas salen a 150° y a 30°, entre dos troneras, para que ningún lado tenga ventaja. |
| 🦁 **Animales** | Cada peonza se llama como un animal de su tipo: depredadores en Ataque (León, Tigre, Pantera), coraza o púas en Defensa (Erizo, Armadillo, Pangolín), aguante en Resistencia (Tortuga, Lobo, Camello) y animales que solo atacan si los molestas en Equilibrio (Rinoceronte, Hipopótamo, Abeja). El Núcleo decide cuál. Al usar la habilidad, su animal aparece sobre la peonza con un destello (siluetas propias en `docs/js/siluetas.js`). |
| ✨ **Efectos** | Chispas, temblor, estela del color del tipo que brilla más cuanto más gira, y zoom a cámara lenta en el golpe final. Botón *Efectos* (o tecla E): todos, suaves (sin temblor ni zoom, para móviles lentos o si mareas) o ninguno. No cambian la partida: tienen su propio azar. |
| ♿ **Accesibilidad** | Botón *Colores* (o tecla C) con una paleta para daltonismo (Okabe-Ito), la letra del tipo junto a cada peonza (A, D, R, E) y una región `aria-live` que anuncia fase, marcador y resultado a los lectores de pantalla. Teclado completo y efectos suaves si el sistema pide menos movimiento. |
| 📱 **Móvil** | Joystick virtual y botones que solo aparecen en pantallas táctiles. La pantalla se adapta al móvil; se juega mejor en horizontal. |
| 🗣️ **ES / EN** | Sale en el idioma del navegador y se puede cambiar. |

![Dos peonzas chocando en la versión 3D](media/13-3d.jpg)

## Cómo se juega

| | |
|---|---|
| ![Pantalla de inicio](media/10-inicio.png) | ![Sala online creada](media/11-online-sala.png) |
| **Inicio**: cómo se juega y a qué modo entrar (ES / EN) | **Online**: creas la sala y mandas el enlace |
| ![Menú](media/01-menu.png) | ![Torneo](media/03-torneo.png) |
| **Menú**: combate rápido (eliges estadio) o torneo | **Torneo**: 4 rivales cada vez más difíciles, 3 vidas |
| ![Garaje](media/02-garaje.png) | ![Lanzamiento](media/04-lanzamiento.png) |
| **Garaje**: montas tu peonza con 4 piezas (81 combinaciones) | **Lanzamiento**: fijas la potencia (4500–6000 rpm) y el ángulo |
| ![Combate](media/05-combate.png) | ![Habilidad](media/06-habilidad.png) |
| **Combate**: guías tu peonza mientras pierde giro | **Habilidades**: cada núcleo tiene la suya (aquí, el Escudo) |
| ![Repetición](media/07-repeticion.png) | ![Victoria](media/08-victoria.png) |
| **Repetición** a cámara lenta tras un estallido o una expulsión | **Victoria**: y a por el siguiente rival |

![Combate online visto desde las dos ventanas: cada jugador ve su peonza como «TÚ»](media/12-online.png)

**Online 1 contra 1**: la misma partida en las dos ventanas. Cada uno ve su peonza como «TÚ» y el marcador desde su lado.

**Objetivo:** el primero en llegar a 3 puntos gana la partida.

| Final | Cómo se consigue | Puntos |
|---|---|---|
| **Desgaste** | La peonza rival se queda sin giro | 1 |
| **Expulsión** | La sacas por una de las 3 troneras del borde | 1 |
| **Estallido** | Su integridad llega a 0 tras los choques y salta en pedazos | 2 |

**Piezas.** Cada peonza se monta con un *Núcleo*, un *Anillo de Ataque*, un *Disco de Peso* y una
*Punta*, en tres estilos: **ataque**, **defensa** y **resistencia**. Las puntas planas orbitan rápido por
fuera pero gastan giro; las afiladas caen al centro y aguantan. Con 3 o 4 piezas del mismo estilo la
peonza es de ese tipo, y los tipos forman un ciclo: **Ataque** > **Resistencia** > **Defensa** > **Ataque**.
La Defensa tiene *Anclaje* (recibe un 70 % menos de retroceso) y a la Resistencia los roces lentos le hacen
menos daño. Las mezclas son **Equilibrio**: sin ventaja ni desventaja clara contra nadie.

**Habilidades** (al llenar la barra de espíritu chocando):
- **Embestida** (núcleo Dragón): impulso hacia el rival con el doble de impacto.
- **Escudo** (Cangrejo): 1,6 s sin daño a la integridad y con la mitad de retroceso.
- **Renacer** (Fénix): recupera el 25 % del giro, una vez por ronda.

**Estadios:** **Clásico** (troneras anchas: el que más expulsiones da), **Plano** (poca pendiente: combates
más largos) y **Profundo** (mucha pendiente y salidas difíciles: más estallidos). En la web, alrededor de la
mitad de los combates acaban por Desgaste, tres de cada diez por Expulsión y uno de cada cinco por Estallido.

### Controles

| Fase | Controles |
|---|---|
| Menú | `↑ ↓` fila (estadio, dificultad o torneo) · `← →` cambiar · `ENTER` jugar |
| Garaje | `↑ ↓` pieza o tipo · `← →` cambiar · `ENTER` combatir · `ESC` volver |
| Lanzamiento | `ESPACIO` o clic: fijar potencia · `← →` ángulo |
| Combate | `WASD`/flechas o mantener y arrastrar el ratón: mover la peonza · `ESPACIO` habilidad · `R` reiniciar ronda (en la web, solo en los primeros 1,5 s del combate rápido) · `ESC` volver (en la web, en partida abre la pausa: seguir, repetir o rendirse) · `M` silenciar · `F3` FPS/UPS y explicar la IA (solo web) |
| Repetición | `ENTER` saltar |

En la versión web también se puede jugar con el dedo en el móvil.

## Cómo ejecutarlo

Solo necesitas el **JDK 21**. En Linux (Ubuntu / Pop!_OS): `sudo apt install openjdk-21-jdk`.

```bash
git clone https://github.com/Lordgaspy/vortex-arena.git
cd vortex-arena
./run.sh          # compila y abre el juego
./test.sh         # compila y pasa los 61 tests (descarga JUnit 5 la primera vez)
node --test test/web/*.test.mjs   # tests de la versión web (Node 22, sin instalar nada)
(cd test/e2e && npm ci && npx playwright install chromium && node e2e.cjs)   # E2E en Chromium: IA y online
python3 -m http.server -d docs    # versión web en local: http://localhost:8000 (los módulos ES no cargan con file://)
```

Sin scripts: `javac -d bin $(find src -name '*.java') && java -cp bin app.Main`

## Tecnología

- **Java 21** estándar: Swing + Java2D para dibujar, `javax.sound.sampled` para el audio y la
  Preferences API para guardar los récords. **Cero dependencias** en el juego. En la web, lo único de
  fuera es PeerJS 1.5.4 para el online y three.js 0.188.0 para la versión 3D, copiados en `docs/vendor/`
  con su licencia, y la fuente Rajdhani
  (licencia OFL), alojada en `docs/fonts/`: la página no pide nada a otros dominios.
- Java moderno: `record` (con validación en el constructor compacto), `enum` con `switch` exhaustivo y colecciones inmutables.
- **JUnit 5** solo para los tests.
- **GitHub Actions**: en cada *push* compila con `-Xlint:all -Werror`, pasa los tests y ejecuta el
  simulador de equilibrio en los tres estadios.
- La [versión web](docs/index.html) es una versión en JavaScript (Canvas + Web Audio) que parte del mismo
  catálogo, estadios y constantes que Java y amplía la física (inercia, arrastre de la punta, borde cóncavo)
  y la IA (motor de reglas), para poder probarlo sin instalar nada. Está dividida en **módulos ES** (`docs/js/`), sin
  *bundler* ni dependencias, y tiene sus propios tests con `node --test` (`test/web/`), incluido uno que
  **lee el código Java y comprueba que catálogo, estadios y constantes físicas coinciden** con la web.

### Arquitectura

```
src/
├── app/        Main (ventana, teclado y ratón, game loop de paso fijo 1/60 s), récords en disco
├── model/      Pieza (record + catálogo), Peonza (estado encapsulado + invariantes), Estadio
├── physics/    MotorFisico: gravedad del cuenco, tracción de la punta, giro, choques, habilidades
├── ai/         ControladorIA (estrategias y dificultad), Rival
├── game/       Partida + una clase por fase (State), Torneo, Records, Efectos, SimulacionCombate
├── audio/      Sintetizador (recetas de sonido) y MotorAudio (mezclador por software)
└── view/       ArenaPanel (coordinador) + render/ y pantalla/ (una clase por cosa que se dibuja)
test/           61 tests JUnit 5: física, modelo, IA, torneo y reglas de la partida
tools/          SimulacionIA (combates IA contra IA para equilibrar) y ExportarSonidos (WAV)
test/web/       tests de la versión web (node --test): física, IA, partida y paridad con Java
test/e2e/       E2E en Chromium con Playwright (partida contra la IA y online entre dos pestañas), solo CI
docs/           versión web jugable (index.html + js/), capturas e historia del proyecto
docs/js/        modelo, fisica, ia (+ motorReglas, reglasIA, patrones), partida (+ torneo, reacciones), audio, efectos, input, main y render/
```

La web sigue la misma idea, en módulos ES sin *bundler*:

```mermaid
flowchart LR
  main[main.js<br/>bucle de paso fijo] --> partida[partida.js<br/>fases y marcador]
  main --> render[render/<br/>lienzo, HUD y pantallas]
  partida --> fisica[fisica.js] & ia[ia.js<br/>percepción y movimiento]
  partida --> torneo[torneo.js<br/>rivales y récords] & reacciones[reacciones.js<br/>efectos y sonido de cada evento]
  fisica --> modelo[modelo.js + parametros.js<br/>piezas, tipos, estadios]
  ia --> modelo
  ia --> reglas[reglasIA.js<br/>base de conocimiento] & motor[motorReglas.js<br/>motor de inferencia] & patrones[patrones.js<br/>estilo del rival]
  online[online.js] --> red[red/<br/>sala, protocolo, host, invitado] --> peerjs[(PeerJS / WebRTC)]
  online -. ganchos .-> partida
  render --> i18n[i18n.js<br/>ES / EN]
  inicio[inicio.js] --> i18n
```

Las dependencias van en un solo sentido: `view → game → physics / ai → model`. La lógica del juego no
sabe que existe Swing ni el audio, y por eso se puede testear y simular sin ventana.

**Patrones y técnicas que he aplicado:**

| Técnica | Dónde | Para qué |
|---|---|---|
| **State** | `game/Fase*` | Cada fase (menú, garaje, combate...) es una clase. Añadir una fase no toca las demás |
| **Memento** | `Peonza.Instantanea` | Grabar y reproducir la repetición sin exponer el estado interno |
| **Observer** | `Partida.Oyente` | La lógica avisa de los sonidos sin depender del sistema de audio |
| **Inyección de dependencias** | `Records`, `Random` con semilla | Tests deterministas y récords en memoria o en disco |
| **Encapsulación con invariantes** | `Peonza` | Las RPM nunca son negativas, el escudo no se puede saltar... lo garantiza la propia clase |
| **Game loop de paso fijo** | `app.Main` | La física avanza igual en un PC rápido que en uno lento |
| **Responsabilidad única** | `view/render`, `view/pantalla` | Ninguna clase de dibujo pasa de 250 líneas |

## IA basada en conocimiento (curso de IA)

Entre septiembre y noviembre de 2026 hice el curso **IFCT155PO, *Introducción a la Inteligencia
Artificial y los Algoritmos*** (180 h). Para aplicarlo a algo real, rehíce la IA del rival de la web:
antes era una máquina de estados con los `if` escritos a mano; ahora es un **sistema basado en
conocimiento** con un motor de inferencia que he escrito yo, sin librerías.

![Modo explicar IA (F3)](media/09-explicar-ia.png)

```mermaid
flowchart LR
  combate[Combate<br/>posiciones, giro, Integridad] -->|percibir<br/>umbrales| hechos[Hechos simbólicos<br/>amenaza, presion_a_favor...]
  rival[Lo que hace el rival] -->|EMA + umbrales| patron[Patrón<br/>CAMPERO / AGRESIVO]
  patron --> hechos
  hechos --> motor[Motor de inferencia<br/>encadenamiento hacia delante]
  base[(Base de reglas<br/>una por dificultad)] --> motor
  motor -->|accion| estado[ATACAR / ESQUIVAR / AGUANTAR]
  motor -->|traza| f3[F3: explicar IA]
```

| Tema del curso | Dónde está en el código | Qué hace |
|---|---|---|
| **Nociones de IA: agentes** | [`ia.js`](docs/js/ia.js) | La IA es un agente que percibe, decide y actúa cada pocas décimas de segundo. Cada instancia tiene su propio estado. |
| **Símbolos y métodos numéricos** | `percibir()` en [`ia.js`](docs/js/ia.js) | Traduce números (distancias, velocidades, vida de giro estimada con una integral) a hechos simbólicos como `amenaza` o `pierdo_en_giro`. Lo numérico se queda en la percepción y el movimiento; el razonamiento es simbólico. |
| **Sistemas basados en conocimiento** | [`reglasIA.js`](docs/js/reglasIA.js) | La base de conocimiento: reglas declarativas `si … entonces …` con prioridad y una explicación en lenguaje natural. Separada del motor: cambiar la IA es cambiar datos, no código. |
| **Motores de inferencia** | [`motorReglas.js`](docs/js/motorReglas.js) | Encadenamiento hacia delante con ciclo reconocer-actuar, memoria de trabajo monótona, refracción y resolución de conflictos por prioridad y especificidad. Genérico: no sabe nada del juego. |
| **Reglas** | [`reglasIA.js`](docs/js/reglasIA.js) | Reglas en capas (hechos intermedios → deseo → restricciones → acción) que encadenan: `amenaza ∧ chocar_no_conviene ⇒ peligro_de_choque ⇒ ESQUIVAR`. Cada dificultad es un conjunto de reglas: Fácil no tiene la de esquivar. |
| **Restricciones** | `estado_asentado`, `esquivar_no_espera` y `validarBase()` | La histéresis es una restricción (no cambiar de estado antes de 0,35 s salvo para esquivar). Y la base se valida al cargar: ids únicos y **estratificación** (quien deriva un hecho tiene más prioridad que quien lo usa), para que la negación por fallo no se equivoque. |
| **Patrones** | [`patrones.js`](docs/js/patrones.js) | Reconocimiento del estilo del rival: extrae rasgos con medias móviles exponenciales y lo clasifica con umbrales e histéresis. Si te quedas en el centro esperando, la IA lo detecta y aplica `contra_campero`. |
| **Algoritmos y su evaluación** | [`test/web/patrones.mjs`](test/web/patrones.mjs), [`dificultad.mjs`](test/web/dificultad.mjs) | Cada regla se mide con combates IA contra IA con semilla antes de entrar. Las que no mejoraban nada se quedaron fuera (ver abajo). |
| **Explicabilidad** | `explicarDecision()` en [`ia.js`](docs/js/ia.js) | Pulsa `F3` en combate: la regla que decidió, por qué, la cadena de reglas disparadas, los hechos y el patrón que ha visto en ti. |

**Cómo comprobé que no rompía nada.** Primero pasé la máquina de estados a reglas sin cambiar su
comportamiento: 60 combates con semilla dan **exactamente** el mismo resultado que antes, y un test
compara 20 000 decisiones de las reglas con las de la máquina de estados original. Después añadí los
patrones y medí (`node test/web/patrones.mjs`, 600 combates por cifra):

| | Con patrones contra sí misma sin ellos |
|---|---|
| Difícil, peonzas iguales | **54 %** |
| Normal, peonzas iguales | **55 %** |
| Con peonzas al azar | 50-51 % (sin efecto apreciable) |

Lo que **no** funcionó también cuenta: ir a por el rival que espera en el centro empeoraba a Difícil
(47 %), porque en esta física atacar cuesta giro; y esquivar más a un rival agresivo no cambiaba nada
medible. Esas reglas no están.

## Calidad

- **61 tests en Java y 243 en la web** que comprueban leyes (conservación del momento, restitución, que el muro contenga...) en
  vez de números concretos, para que sigan siendo válidos aunque se reequilibre el juego.
- **Simulador de equilibrio**: combates IA contra IA con semilla para medir qué estilo gana y cuánto
  dura una ronda (`node test/web/jugabilidad.mjs garaje 1000 21` y `node test/web/finales.mjs`). Estado
  actual de la web: las 81 combinaciones del garaje ganan entre el 28 % y el 79 % contra rivales al azar;
  los finales se reparten en Desgaste 47-54 %, Expulsión 23-29 % y Estallido 19-25 % según el estadio; y los
  tipos forman un ciclo en el que cada uno gana alrededor del 60 % a su presa. Hay tests que vigilan el
  reparto de finales, el ciclo y el determinismo. Todo está medido IA contra IA, no con jugadores.
- **Refactorizaciones verificadas**: tras cada cambio de estructura comprobé que el simulador daba
  exactamente los mismos resultados y que las capturas coincidían **píxel a píxel**.

## Decisiones técnicas

- **Java congelado como referencia histórica, de catálogo y de constantes.** La versión Java queda
  como motor original y todo lo nuevo va en la web. Un test lee el código Java y comprueba que lo que
  comparten (catálogo, estadios y constantes marcadas "= Java" en `parametros.js`) sigue igual. La física
  y la IA de la web son más amplias y no se comparan con Java en comportamiento. Cuando la web cambia algo a propósito, se saca del test y se explica en el PR.
- **Paso fijo con interpolación.** La lógica va siempre a 60 actualizaciones por segundo y el dibujo
  interpola entre pasos, así se juega igual en una pantalla de 60 Hz que en una de 144 Hz.
- **Refactors demostrados con capturas.** Misma partida con `Math.random` sembrado y
  `requestAnimationFrame` controlado en Playwright: si las capturas del canvas coinciden, el refactor
  no ha cambiado nada.
- **Equilibrio con simulaciones con semilla.** Las partidas IA contra IA son deterministas con una
  semilla. Con ellas mido cuánto gana cada dificultad y cada tipo de peonza antes de tocar un número,
  y los tests vigilan que ningún tipo domine a otro con piezas mezcladas.
- **Online con host autoritativo.** Solo el anfitrión simula la física y el invitado manda sus mandos,
  así no hay dos físicas que se desincronicen. Todo lo que llega por la red se valida. Detalles y
  riesgos en [docs/MULTIJUGADOR.md](docs/MULTIJUGADOR.md).
- **Traducción al pintar.** El código sigue en español y `t()` traduce justo antes de dibujar, así
  no hubo que tocar cada pantalla. Un test comprueba que ningún texto se queda sin versión inglesa.

## Evolución

| Versión | Qué añadió |
|---|---|
| 0.1 | Juego base: garaje, lanzamiento, física, IA, 3 tipos de final, efectos visuales |
| 0.2 | Versión web para probarlo en el navegador y en el móvil |
| 0.3 | Manejo libre de la peonza con teclado, ratón o dedo |
| 0.4 | Habilidades por núcleo y sonido sintetizado |
| 0.5 | Refactorización profesional: paquetes, tests, encapsulación, renderers, patrón State |
| 1.0 | Menú, torneo, estadios, repetición, dificultad de la IA, récords, CI y nuevo nombre |
| 2.0 | Web como versión principal: paso fijo, física más creíble, táctil, IA con máquina de estados y basada en reglas, tipos de peonza con ciclo de ventajas, online, inicio e idioma ES/EN, animales con su silueta en la habilidad, cámara lenta en el golpe final y sonido real CC0 ([ROADMAP](ROADMAP.md)) |
| 2.0.1 | Arreglos de la auditoría de la 2.0: online más robusto (reconexión, pestaña en segundo plano, recarga del invitado, host autenticado, ocultar la IP), salidas sin ventaja de lado, accesibilidad, pruebas E2E y adaptación a la pantalla del móvil ([CHANGELOG](CHANGELOG.md)). **Versión final**: lo que queda está en [Ideas futuras](ROADMAP.md#ideas-futuras) |

👉 Detalle completo, fallos y soluciones en **[docs/HISTORIA.md](docs/HISTORIA.md)** · [CHANGELOG](CHANGELOG.md)

## Cómo lo he desarrollado

Este proyecto es el resultado de trabajar mano a mano con Claude (la IA de Anthropic) bajo una dinámica de pair programming y revisión de código.

Desde la idea inicial hasta las pruebas de cada versión, he liderado el desarrollo, la toma de decisiones y la implementación del juego, apoyándome en Claude para contrastar código, refactorizar y pulir la arquitectura. Juntos hemos aterrizado conceptos clave como la separación entre lógica y vista, los patrones State y Memento, la encapsulación y la creación de tests para comprobar las físicas.

Ha sido una forma práctica de simular el ritmo de un equipo real: escribir código teniendo a un perfil técnico al lado que audita tus cambios y te obliga a defender cada decisión.

## Licencia

[MIT](LICENSE) © 2026 Lordgaspy. Proyecto educativo y sin ánimo de lucro.
