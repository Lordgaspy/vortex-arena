# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Sin publicar]
### Seguridad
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

### Cambiado
- En inglés, el grito del lanzamiento pasa de "LET IT RIP!" (lema de una franquicia comercial) a
  "SPIN IT!", en línea con el cambio de nombres de los finales.
- Versión web dividida en módulos ES (`docs/js/`): modelo, física, IA, partida, audio, efectos, entrada y render.
  Mismo comportamiento (comprobado frame a frame con azar sembrado).
- Los finales pasan a llamarse **Desgaste**, **Expulsión** y **Estallido**, y la barra "Burst" pasa a
  **Integridad**, en Java y en la web: nombres propios en vez de términos de una franquicia comercial.
### Añadido
- IA del rival de la web como sistema basado en conocimiento: motor de inferencia de encadenamiento
  hacia delante (`motorReglas.js`), base de reglas por dificultad (`reglasIA.js`), reconocimiento del
  estilo del rival (`patrones.js`) y modo "explicar IA" en el overlay F3. Sección en el README que
  vincula el curso IFCT155PO con el código.
- Tests de la versión web con `node --test` (sin dependencias) en la CI, incluido un test de paridad que
  lee el código Java y comprueba catálogo, estadios y constantes físicas.
- Web: vista previa al compartir el enlace (Open Graph y Twitter Card con imagen 1200×630), favicon
  propio (SVG, PNG y `apple-touch-icon`), título de pestaña descriptivo y licencia MIT declarada en la página.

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
