# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Sin publicar]
Será la 3.0.0: el juego entero en 3D (#102).

### Añadido
- Versión 3D en `docs/3d.html`, enlazada desde el inicio y el menú, con la misma física, reglas, IA y sonido que el 2D:
  combate rápido, torneo de 4 rivales con 3 vidas, online por enlace, español e inglés, pausa, controles táctiles,
  tamaño de los efectos y paleta para daltonismo. El juego 2D sigue igual y los dos comparten récords y ajustes.
- Garaje 3D por piezas: las 81 combinaciones, con la peonza abierta por la pieza que se está cambiando.
- Peonzas montadas con sus cuatro piezas, sombras, brillo, repetición con otra cámara y calidad automática según los FPS,
  con un tope de píxeles por nivel y aviso si el navegador no usa la tarjeta gráfica.
- three.js 0.188.0 (MIT) copiado en `docs/vendor/`; solo lo descarga la página 3D.
- Pruebas E2E del 3D: garaje, torneo, pausa y una partida online entre dos pestañas.

## [2.0.1] - 2026-12-20
Versión de mantenimiento: los 22 arreglos de la auditoría de la 2.0.0 (#68) y el juego adaptado a la
pantalla del móvil (#82). Sin cambios en Java. 237 tests web (`node --test`), 61 tests Java y pruebas
E2E en Chromium en la CI.

### Corregido
- Móvil: el juego se adapta a la pantalla. En la pantalla de inicio se llega al título y al idioma, en vertical el estadio
  queda centrado con el aviso de girar el móvil, y en horizontal usa toda la altura y los botones del menú pasan a una
  columna a la derecha en vez de tapar el título (`docs/movil.css`) (#82, PR #83).
- R solo repite el lanzamiento en los primeros 1,5 s del combate rápido; en el torneo ya no reinicia la ronda sin coste (#68).
- Cada ronda empieza sin el enfriamiento de choques de la anterior y las chispas salen del color de la peonza que embiste (#68).
- Online: un corte del servidor de salas ya no cierra una partida en marcha (el canal directo sigue vivo); LLENA durante una reconexión se reintenta, y una conexión que no saluda ya no ocupa el sitio del invitado (#68).
- Esc en partida abre la pausa (también en escritorio) en vez de rendirse al momento: en el torneo costaba una vida sin preguntar (#68).
- Online: tras una reconexión, el host reenvía la partida en curso y el invitado su elección o su lanzamiento, que podían perderse en el corte y dejar a los dos esperando; al empezar partida, el invitado olvida las fotos de la anterior (#68).
- Online: la red se atiende con un temporizador propio y no solo desde requestAnimationFrame. Cambiar de pestaña o bloquear el móvil ya no corta la partida (se queda quieta y sigue); el invitado que oculta la pestaña suelta el mando y ve un aviso si es el host quien la oculta (#68).
- Online: el invitado coloca las fotos del host por su tick y no por cuándo llegan, y extrapola hasta 100 ms si faltan; con pérdidas de red el movimiento ya no da tirones (#68).
- Online: si el invitado recarga la pestaña en plena partida, vuelve solo como el mismo jugador (sesión en sessionStorage, comprobando al host); el fin de ronda y de partida sigue cuando confirman los dos, o 10 s después del primero (#68).
- Ningún lado del estadio tiene ventaja: las peonzas salen a 150° y a 30° (entre dos troneras) en vez de a 180° y 0°. Antes el lado derecho ganaba el 53 % de los combates espejo; ahora el 50,6 %. Daño 0,71 → 0,67 y la Defensa (1,08, anclaje 0,7) reajustados para mantener los finales y el ciclo de tipos (#68).
### Seguridad
- Online: solo se aceptan conexiones con serialización JSON y hay un límite de bytes por segundo además del de mensajes (#68).
- Online: al reconectar, el host demuestra que es el mismo (firma con HMAC-SHA-256 un reto del invitado con el secreto de la sala); quien ocupe el id de la sala sabiendo el código ya no puede suplantarlo. Protocolo v3 (#68).
- Online: aviso de que el rival ve tu IP pública y casilla «Ocultar mi IP» (solo TURN, `iceTransportPolicy: relay`) (#68).
- Los estilos pasan a `docs/estilo.css` y la CSP quita `'unsafe-inline'` de `style-src` (#68).
### Cambiado
- CI: caché del JAR de JUnit (Maven Central responde 429), acciones fijadas por SHA con Dependabot, sin ejecuciones dobles, con tiempo máximo, y la simulación de Java falla si un estilo pasa del 75 %. Si las huellas fallan con otro Node, el test lo avisa (#68).
- El ping online es el menor de las últimas 5 medidas (no salta con el jitter y no se infla con un eco retrasado); las traducciones al inglés se recuerdan (unas 10 veces más rápidas por frame) y la lista de textos sin traducir tiene tope (#68).
- Las capturas y los GIF del README pasan de `docs/img/` a `media/`: GitHub Pages ya no publica ~9 MB que la web no usa. Un test lo vigila (#68).
- Playwright de las pruebas E2E 1.63.0 → 1.66.0 (PR #93).
- Dependabot solo propone parches y versiones menores de las acciones; las mayores se revisan a mano (#68).
- La repetición sale de `partida.js` a `repeticion.js` (sin ciclo de imports) y el panel y las preferencias del online a `online-ui.js`; un test de arquitectura vigila las dos fronteras (#68).
- Capturas del README rehechas con la versión actual: salida girada, letra del tipo y paleta nueva del menú y el garaje (#68).
- GIF del README rehecho con la versión actual (salida girada y letra del tipo), en español y en inglés (#68).
### Añadido
- Accesibilidad: paleta para daltonismo (botón *Colores* o tecla C), letra del tipo junto a cada peonza y región `aria-live` que anuncia fase, marcador y resultado (#68).
- Pruebas de extremo a extremo en Chromium (`test/e2e/`, Playwright) dentro de la CI: partida contra la IA con la CSP de producción y online entre dos pestañas con señalización local, fin de ronda compartido y recarga del invitado (#68).
- Comprobación de tipos de todo `docs/js` con los JSDoc (`tsconfig.json`, `tsc` 7.0.2 en la CI, sin compilar). Encontró una traducción repetida y varios accesos al DOM sin tipo (#68).

## [2.0.0] - 2026-12-16
La versión web pasa a ser la principal: juego completo en el navegador, online con amigos, tipos de
peonza con un ciclo real de ventajas y una IA explicable. Java queda congelado como referencia.
202 tests web (`node --test`) y 61 tests Java.

### Añadido
- **Animales**: cada peonza se llama como un animal de su tipo (León, Erizo, Tortuga, Rinoceronte...)
  en ES y EN, y el Núcleo de Defensa pasa a ser el **Cangrejo Titán** en la web (PR #60).
- **El animal aparece al usar la habilidad**: silueta de neón propia (12 trazos SVG dibujados con
  `Path2D`) durante 0,75 s sobre la peonza (PR #63).
- **Game feel**: cámara lenta y zoom en el golpe final, estela con el color del tipo que brilla con
  las RPM y botón **Efectos** (todos / suaves / no, tecla E, se recuerda). Las chispas usan su propio
  azar y ya no cambian una partida con semilla (PR #61).
- **Sonido real**: golpes metálicos CC0 de Kenney, giro hecho con ruido filtrado y silencio que se
  recuerda entre visitas (PR #64).
- GIF de un combate real de la web (ES y EN) arriba del README.
- **Multijugador online** con salas privadas por enlace (PeerJS / WebRTC), host autoritativo,
  nombres de jugador y reconexión tras un corte (PR #20, #26).
- **Controles táctiles**: joystick analógico y botones de juego solo en pantallas táctiles (PR #22).
- **Paso fijo** a 60 actualizaciones por segundo con interpolación y overlay de depuración F3 (PR #18).
- **Tipos de peonza** (Ataque, Defensa, Resistencia, Equilibrio) con stats y pantalla de selección,
  persecución guiada y más expulsiones (PR #24).
- **Contrapesos entre tipos**: Anclaje de la Defensa (menos retroceso) y Roce de la Resistencia (menos
  daño en roces lentos). Ciclo Ataque > Resistencia > Defensa > Ataque con un 56-60 %, y el Equilibrio
  sin puntos débiles (46-51 % contra todos) (PR #57).
- **IA con máquina de estados**, 3 dificultades e IA contra IA con semilla (PR #23).
- IA del rival como sistema basado en conocimiento: motor de inferencia de encadenamiento hacia
  delante (`motorReglas.js`), base de reglas por dificultad (`reglasIA.js`), reconocimiento del estilo
  del rival (`patrones.js`) y modo "explicar IA" en F3. Sección en el README que vincula el curso
  IFCT155PO con el código (PR #34).
- **Pantalla de inicio** con instrucciones e **idioma ES / EN** (PR #27).
- README de portfolio en español e inglés (PR #28).
- Web: vista previa al compartir el enlace (Open Graph y Twitter Card 1200×630), favicon propio,
  título de pestaña descriptivo y licencia MIT declarada en la página (PR #19).
- Herramientas de medición con IA contra IA y semilla: `test/web/jugabilidad.mjs` (PR #35) y
  `test/web/finales.mjs` (PR #56).
- Tests de la versión web con `node --test` (sin dependencias) en la CI: test de paridad que lee el
  código Java, huellas guardadas de combates con semilla (PR #46) y test de arquitectura (PR #47).

### Cambiado
- Versión web dividida en módulos ES (`docs/js/`): modelo, física, IA, partida, audio, efectos, entrada
  y render. Mismo comportamiento, comprobado frame a frame con azar sembrado (PR #1).
- Los finales pasan a llamarse **Desgaste**, **Expulsión** y **Estallido**, y la barra "Burst" pasa a
  **Integridad**, en Java y en la web: nombres propios en vez de términos de una franquicia comercial.
- En inglés, el grito del lanzamiento pasa de "LET IT RIP!" a "SPIN IT!".
- Física más creíble con todos los parámetros en un único catálogo (PR #21).
- Equilibrado de piezas, tipos y lanzamiento medido con datos (PR #39).
- Reparto de finales: más Expulsiones, Estallido en rango y desempate de dobles KO (PR #56). Tras el
  ciclo de tipos: Desgaste 47-54 %, Expulsión 23-29 % y Estallido 19-25 % según el estadio (PR #57).
- Textos de estadios, tipos y pantalla de inicio acordes con la física, en ES y EN (PR #57).
- El lanzamiento pasa al núcleo de la lógica, fuera de la vista (PR #47).
- `partida.js` se parte: los rivales del torneo, los récords y la dificultad guardada pasan a
  `torneo.js`, y los efectos y el sonido de cada evento a `reacciones.js` (sin ciclos con la
  partida). `partida.js` ya no importa `efectos.js`; el test de arquitectura lo vigila. Misma
  partida sembrada antes y después: 47 capturas del canvas idénticas (PR #66).

### Corregido
- El rasgo "carga" de la IA medía la velocidad relativa en vez de la del rival (PR #48).

### Seguridad
- Auditoría de seguridad y blindaje del online y la web (PR #36).
- `test.sh` comprueba el sha256 del JAR de JUnit en cada ejecución y la CI corre con
  `permissions: contents: read` (PR #41).
- La fuente Rajdhani va en `docs/fonts/` (licencia OFL) en vez de Google Fonts; la CSP queda en
  `font-src 'self'` y ya no permite `localhost` (PR #42).
- Online: la ventana de potencia que acepta el host tiene tope (0,25-0,45 s); antes el invitado podía
  ampliarla hasta 1 s inflando su ping (PR #43).
- Online: límite de 120 mensajes por segundo por conexión; una inundación ya no congela al otro (PR #50).
- Online: cada lado solo acepta los tipos de mensaje del otro, y el host solo acepta la elección de
  peonza en el garaje (PR #51).
- Tests que prohíben `innerHTML`/`eval` en el juego y claves en `docs/`; PeerJS se carga con SRI (PR #52).
- La física y la IA no se fían de mandos ni estados imposibles: un mando de 50 ya no da 50 veces más
  fuerza y un NaN no rompe la peonza ni la lectura de estilo de la IA (PR #53).
- Topes de memoria y de voces ante un host online trucado: partículas (700, también los fragmentos
  del estallido), ondas (48) y sonidos a la vez (24). Antes un host podía mandar unos 3.800 eventos
  por segundo y llenar la memoria o colgar el audio del invitado (PR #66).
- `siluetaDe()` comprueba el nombre del animal con `hasOwn` ("constructor" no es una silueta) y la
  caché de dibujos solo guarda animales que existen (PR #66).

### Pendiente
- Probar el online entre dos ordenadores reales en redes distintas (#30); entre dos navegadores ya
  funciona sin errores.
- Para la 3.0: ranking mundial con API propia (Spring Boot + PostgreSQL), online de 3 jugadores y
  torneo online.

## [1.0.0] - 2026-12-03
### Añadido
- Menú principal: combate rápido (con elección de estadio) o torneo.
- Estadios Clásico, Plano y Profundo.
- Modo torneo: 4 rivales fijos con dificultad creciente, 3 vidas y consejo antes de cada combate.
- Dificultad de la IA (0..1) y rivales con piezas, estrategia y estadio propios.
- Récords persistentes (Preferences API en Java, `localStorage` en la web).
- Repetición a cámara lenta tras un estallido o una expulsión (patrón Memento).
- Integración continua con GitHub Actions. 61 tests.
- Demo web jugable en `docs/` (GitHub Pages).

### Cambiado
- Nombre del proyecto: JavaBlade Arena → **Vortex Arena**, con terminología propia.
- Velocidad de expulsión por estadio (más expulsiones).

### Corregido
- La pantalla de victoria del torneo mostraba al siguiente rival.
- La repetición se solapaba con el marcador.

## [0.5.0]
### Cambiado
- `Main` en el paquete `app`.
- Peonza encapsulada con invariantes.
- Vista dividida en 16 clases (renderers y pantallas).
- Patrón State en `Partida`.

### Añadido
- 35 tests JUnit 5 y `test.sh`.

## [0.4.0]
### Añadido
- Habilidades por núcleo: Embestida, Escudo y Renacer.
- Sonido sintetizado por código y mezclador propio. Tecla M para silenciar.

### Corregido
- Chasquidos al final de los sonidos (fundido de salida).

## [0.3.0]
### Añadido
- Manejo libre con teclado, ratón o dedo, con coste de giro.

## [0.2.0]
### Añadido
- Versión web en HTML5 Canvas con controles táctiles.

## [0.1.0]
### Añadido
- Juego base: garaje, lanzamiento, física, IA con 4 estrategias, desgaste / expulsión / estallido y efectos.
- Simulador de equilibrio IA contra IA.
