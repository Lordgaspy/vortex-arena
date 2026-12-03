# Historia de Vortex Arena

Cómo pasó de una idea a un proyecto con arquitectura, tests e integración continua: lo que añadí en cada
versión, por qué, los fallos que encontré por el camino y cómo los resolví.

[← Volver al README](../README.md)

---

## El punto de partida

Quería hacer un juego de peonzas en 2D usando **solo Java 21 estándar**: sin Maven, sin Gradle, sin
JavaFX ni motores de juego, para que compilara y arrancara al instante en mi Linux (Pop!_OS) y para
entender de verdad lo que pasa por debajo: el bucle del juego, la física, el dibujado y el sonido.

## Versión 0.1: el juego base

- **Garaje:** cada peonza se monta con 4 piezas (núcleo, anillo, disco y punta), con 3 opciones cada una:
  81 combinaciones. Cada pieza tiene peso, fricción, agresividad e impacto, y las barras de estadísticas
  cambian al elegir.
- **Lanzamiento:** barra de potencia oscilante (3000–6000 rpm) y ángulo. Lanzar inclinado a favor del
  giro produce el *flower pattern*, la órbita en forma de flor.
- **Física:**
  - El estadio es un cuenco: atrae hacia el centro con una aceleración proporcional a la distancia.
  - La punta empuja la peonza: las planas orbitan rápido por fuera, las afiladas caen al centro.
  - El giro se pierde de forma exponencial según la fricción, y por debajo del 25 % la peonza se tambalea.
  - Los choques son elásticos según la masa, con una repulsión extra por el giro de los anillos
    (*spin clash*) y golpes críticos al azar.
- **IA** con 4 estrategias: agresiva, defensiva, resistencia y equilibrada.
- **Finales:** Spin (1 punto), Over (1) y Burst (2). Gana el primero en llegar a 3.
- **Efectos:** estelas, chispas, *hit-stop* (congelar 35 ms en los golpes fuertes), temblor de cámara y
  peonzas dibujadas por código con cuchillas distintas según el estilo.
- **Game loop de paso fijo** a 60 FPS: la física avanza en bloques de 1/60 s aunque el dibujado tarde más.

## Versión 0.2: demo web

El juego en Java hay que descargarlo para probarlo, así que hice una versión en HTML5 Canvas con la
misma física, IA y equilibrio, con botones táctiles para el móvil.

## Versión 0.3: manejo libre

Al principio solo podías "inclinar el estadio" un poco. Ahora mueves tu peonza por todo el mapa con el
teclado, el ratón o el dedo, que da mucha más vida al combate. Para que no fuera un coche de choque:
- moverse **gasta giro** (50 rpm por segundo a pleno control),
- con poco giro la peonza **responde peor**,
- y la pendiente sigue tirando hacia el centro.

## Versión 0.4: habilidades y sonido

- **Una habilidad por núcleo:** Embestida (Dragón), Escudo (Tortuga) y Renacer (Fénix). La IA aprende a
  usar cada una en su momento.
- **Sonido sintetizado por código**, sin archivos: un zumbido de giro que se vuelve más grave al perder
  RPM y tiembla al tambalearse, golpes metálicos, Burst, cuenta atrás, victoria... Un mezclador propio
  en su hilo escribe directamente a la tarjeta de sonido.

## Versión 0.5: refactorización profesional

El juego funcionaba, pero el código tenía problemas que un revisor señalaría. Los arreglé en este orden,
con tests primero para poder cambiar la estructura sin miedo:

1. **`Main` en un paquete** (`app`). Las clases del paquete por defecto no se pueden importar ni testear.
2. **Tests con JUnit 5:** los primeros 35, centrados en leyes físicas y reglas del juego.
3. **Encapsulación:** la peonza tenía los campos públicos. Pasaron a privados y solo cambian con métodos
   con significado (`recibirGolpe`, `perderRpm`...), así que las reglas se cumplen siempre. Lo hice con
   TDD: primero los tests de esas reglas y después el código.
4. **La vista dividida:** el panel de dibujo tenía **1.022 líneas**. Lo repartí en 16 clases, una por
   cosa que se dibuja, y el panel quedó como coordinador de 92 líneas.
5. **Patrón State:** la partida tenía `switch (fase)` repetidos. Cada fase pasó a ser una clase.

Después de cada paso comprobé que el comportamiento era **idéntico**: el simulador daba exactamente los
mismos resultados con la misma semilla, y las capturas coincidían píxel a píxel.

## Versión 1.0: Vortex Arena

- **Menú principal** con combate rápido o torneo.
- **3 estadios:** Clásico, Plano y Profundo, cada uno con su pendiente, sus troneras y su color.
- **Modo torneo:** 4 rivales con nombre, piezas, estrategia y estadio propios, y dificultad creciente.
  Antes de cada combate ves su peonza y un consejo para elegir tus piezas. 3 vidas.
- **Dificultad de la IA** de 0 a 1: cambia sus reflejos, su agresividad y su lanzamiento.
- **Récords** guardados entre sesiones.
- **Repetición** a cámara lenta del golpe final, con patrón Memento.
- **Integración continua** con GitHub Actions y **61 tests**.
- **Nuevo nombre:** el proyecto se llamaba *JavaBlade Arena* y usaba términos de una serie con marca
  registrada. Lo renombré a **Vortex Arena** y cambié esos términos por otros propios.

---

## Fallos que encontré y cómo los resolví

| Problema | Causa | Solución |
|---|---|---|
| La peonza parecía girar al revés o quieta | A 6000 rpm gira 100 veces por segundo y la pantalla solo dibuja 60: efecto "rueda de carro" | Velocidad de giro **visual** proporcional a las RPM, pero a escala (máx. 7 vueltas/s) |
| El estilo de ataque perdía el 70 % de los combates | El equilibrio se hacía "a ojo" | **Simulador** de 600 combates IA contra IA para medir y ajustar las fricciones con datos |
| Salía "¡TAMBALEO!" antes de lanzar | Antes del lanzamiento las RPM son 0, y 0 es menos del 25 % | La condición exige además que la peonza tenga giro |
| El marcador tapaba el estadio y las troneras se cortaban | Todo se dibujaba a la misma escala | Arena dibujada al 92 % y marcador recolocado |
| Con las habilidades nuevas, la resistencia ganaba el 73 % | Renacer se podía usar una y otra vez | Renacer **una vez por ronda** y nuevo ajuste de fricciones (de nuevo con el simulador) |
| Chasquidos al final de los sonidos | La onda se cortaba a media amplitud | Fundido de salida de 12 ms. Lo detecté **exportando los sonidos a WAV y analizándolos** |
| Los golpes fuertes distorsionaban en la web | Picos de volumen por encima de 1 | Saturación suave `x / (1 + |x|)`, igual que el mezclador de Java |
| Cualquier clase podía poner RPM negativas | Campos públicos | Encapsulación con invariantes y tests que lo demuestran |
| Clase de dibujo de 1.022 líneas | Todo en un sitio | 16 clases de responsabilidad única, verificadas píxel a píxel |
| Casi no había Over Finish | El diagnóstico demostró que **ninguna peonza toca el borde por sí sola** | Estadio Plano y menor velocidad de expulsión. Con juego agresivo, ~14 % de los finales |
| La pantalla de victoria del torneo mostraba al siguiente rival | El torneo avanzaba antes de salir de la pantalla | El nombre del rival se fija al empezar la partida, con un **test de regresión** |
| La repetición se solapaba con el marcador | Se dibujaban todas las capas | Durante la repetición no se dibuja el marcador |
| Un test fallaba al pasar a la pantalla final | El juego ignora pulsaciones 0,6 s (a propósito) y el test pulsaba antes | El fallo estaba en el **test**, no en el juego: se corrigió el test |
| Al dividir la vista se perdieron dos métodos | El script de extracción no reconocía métodos de una línea | Lo detectó el compilador. Por eso refactorizo con compilador y tests como red |

## Lo que he aprendido

- **Medir antes de ajustar.** El equilibrio "a ojo" fallaba siempre; con el simulador, cada cambio tenía
  un número detrás.
- **Los tests dan libertad.** Con 61 tests pude reorganizar todo el proyecto sabiendo que nada se rompía.
- **Encapsular no es poner getters y setters:** es que las reglas vivan en la clase que las conoce.
- **Separar la lógica de la vista** permite simular, testear y hasta portar el juego a otra plataforma.
- **Los patrones tienen sentido cuando resuelven un problema real:** State apareció cuando los `switch`
  repetidos empezaron a molestar, no antes.
- **Un fallo puede estar en el test.** Antes de "arreglar" el código hay que entender qué falla.

## Herramientas

- Java 21 (OpenJDK) en Pop!_OS, JUnit 5, Git y GitHub Actions.
- Claude (Anthropic) como mentor: generó buena parte del código a partir de mis especificaciones, lo
  revisó y me explicó cada decisión. Las ideas, los requisitos, las decisiones y las pruebas de cada
  versión son míos.
