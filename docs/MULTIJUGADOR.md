# Multijugador online

Partidas 1 contra 1 entre dos ordenadores, desde GitHub Pages y sin servidor propio.

## Cómo funciona

```mermaid
sequenceDiagram
  participant H as Host (simula)
  participant S as Servidor de señalización PeerJS
  participant I as Invitado
  H->>S: registra vortex-arena-<código>
  I->>S: quiero conectar con vortex-arena-<código>
  S-->>H: oferta WebRTC
  H-->>I: canal de datos directo (o vía TURN)
  I->>H: HOLA (versión, nombre, token)
  H->>I: BIENVENIDA
  loop cada frame
    I->>H: INPUT (secuencia, inclinación, acciones)
    H->>I: SNAP x30/s (peonzas, fase, marcador, eventos)
  end
```

- **Host autoritativo.** Solo el host ejecuta la física (60 UPS) y el azar. El invitado manda sus
  mandos y dibuja lo que recibe, 100 ms por detrás e interpolando entre fotos colocadas por su
  tick (no por cuándo llegaron, que con pérdidas llegan a ráfagas); si faltan fotos, extrapola con
  la velocidad hasta 100 ms. No hay dos físicas que se puedan desincronizar.
- **Todo lo que llega se valida** (`red/protocolo.js`): tipos conocidos, números finitos y en rango,
  inclinación de módulo ≤ 1, acciones de una lista cerrada. Lo inválido se descarta en silencio.
  Los eventos de una foto solo pueden ser CHOQUE, PARED, EXPULSION o ESTALLIDO, con todos sus campos.
- **Blindaje contra clientes trucados** (auditoría dic. 2026, `test/web/blindaje.test.mjs`): quien
  conecta tiene 10 s para saludar o se le cierra, y como mucho se atienden 4 saludos a la vez; la
  cola de acciones del invitado tiene tope; la potencia del lanzamiento la acota el host a lo que la
  barra ha marcado de verdad en la última fracción de segundo (`potenciaCreible`, con una ventana de
  0,25 a 0,45 s según el ping: tiene tope porque el invitado puede inflar su ping retrasando los
  ecos del latido; con más de unos 300 ms de ping real se le puede recortar algo de potencia); solo se aceptan
  mensajes de texto; los canales que no llegan a abrirse se cierran. La página lleva una CSP que
  solo deja ejecutar JS propio y conectar con el servidor de salas.
- **Latidos** cada segundo: miden el ping y, si en 5 s no llega nada, se da la conexión por caída.
- **Nombres.** Cada jugador escribe su nombre al crear la sala o al abrir el enlace (se guarda en
  `localStorage`). Viaja en HOLA y BIENVENIDA, limpio de caracteres de control y con 16 letras como
  mucho (`limpiarNombre`), y se ve en el marcador y en la barra de estado.
- **Reconexión tras un corte.** Si la conexión se cae en plena partida (no al salir a propósito),
  los dos pasan a `RECONECTANDO` y el host congela la partida. El invitado reintenta cada 2 s con
  el mismo `token` que mandó en su primer HOLA; el host solo acepta ese token (cualquier otro recibe
  "sala llena") y la conexión nueva sustituye a la vieja aunque el host aún no haya notado el corte.
  Si en 30 s no vuelve, la sala se cierra como antes. Los números de input y de foto siguen, así
  que la partida continúa donde estaba. Si el que se cae es el host, la sala desaparece con él.

## Código

| Fichero | Qué hace | Tests |
|---|---|---|
| `docs/js/red/protocolo.js` | Mensajes, validación, versión, códigos y enlaces de sala | `red-protocolo.test.mjs` |
| `docs/js/red/host.js` | Cola de inputs del invitado (orden, duplicados) y emisión de fotos | `red-host-invitado.test.mjs` |
| `docs/js/red/invitado.js` | Búfer de fotos con interpolación y envío de inputs | `red-host-invitado.test.mjs` |
| `docs/js/red/sala.js` | Sala: saludo, sala llena, versión, latidos, errores con texto claro | `red-sala.test.mjs` (red falsa) |
| `docs/js/red/transporte-peerjs.js` | Adaptador de PeerJS (solo navegador) | prueba manual / Playwright |
| `docs/vendor/peerjs-1.5.4.min.js` | PeerJS 1.5.4 tal cual de npm (MIT, licencia al lado) | — |

`sala.js` no conoce PeerJS: recibe un "transporte". En los tests se usa uno en memoria
(`test/web/red-falsa.mjs`) que decide cuándo y en qué orden llegan los mensajes.

## Riesgos conocidos

1. **Redes que bloquean WebRTC.** Con NAT simétrico o firewalls que cortan UDP (institutos,
   empresas, algunos datos móviles) la conexión directa falla. PeerJS trae por defecto un TURN
   público suyo (`eu-0` / `us-0.turn.peerjs.com`) que lo arregla a veces, pero no tiene garantías.
   Si falla, el juego lo dice ("probad otra red"). Arreglo de verdad: un TURN propio o de pago
   (Metered, Cloudflare), que necesita credenciales y queda para más adelante.
2. **Servidor de señalización sin SLA.** `0.peerjs.com` es gratuito. Si se cae no se pueden crear
   salas; las partidas ya conectadas siguen. Alternativa: desplegar `peer` (npm) en un hosting gratis.
3. **Privacidad.** WebRTC enseña la IP pública de cada uno al otro jugador; el panel online lo avisa
   antes de crear o unirse. La casilla "Ocultar mi IP" conecta solo por TURN
   (`iceTransportPolicy: 'relay'`), así el otro ve la IP del servidor y no la tuya; es más lento y
   depende del TURN público de PeerJS. Jugad con gente conocida.
4. **Trampas.** El host manda: podría modificar su física y el invitado no tiene forma de
   comprobarlo (no hay servidor). Es un riesgo aceptado: el online es una demo técnica para jugar
   entre amigos. El invitado, en cambio, no puede hacer trampas: ver "Defensas" más abajo.
5. **Latencia del invitado.** Ve el juego ~100 ms + ping por detrás. Sin predicción en cliente (v1).
6. **Ids compartidos.** El servidor cloud lo usan otras webs; por eso los ids llevan el prefijo
   `vortex-arena-` y el código tiene 10 caracteres aleatorios (31^10 combinaciones).

## Defensas

Lo que llega por la red se trata como hostil. Cada defensa tiene su test en
`test/web/blindaje.test.mjs` (10-dic) o `test/web/seguridad.test.mjs` (11-dic, Issue #49).

| Ataque | Defensa |
|---|---|
| Mensajes trucados (valores fuera de rango, -1, NaN, tipos inventados) | `leer()` valida tipo, rangos y listas cerradas; lo inválido se tira sin lanzar |
| El invitado se hace pasar por el host (o al revés) | Cada lado solo acepta los tipos del otro (`DEL_INVITADO` / `DEL_HOST`) |
| Alguien con el código ocupa el id de la sala tras un corte y se hace pasar por el host | La primera bienvenida da al invitado un secreto; al reconectar, el host firma su reto con HMAC-SHA-256 (`red/firma.js`) y, si no cuadra, el invitado corta |
| Potencia de lanzamiento inventada | `potenciaCreible()`: solo vale una potencia que la barra haya tenido, con ventana acotada |
| Repetir SELECCION o LANZ fuera de su momento | El host solo los acepta en el garaje y en el lanzamiento |
| Inundación de mensajes (miles por segundo) | Cubo de fichas por conexión: 120/s con ráfagas de 240; el resto se tira sin parsear |
| Mensajes enormes o serialización binaria de PeerJS | Otro cubo de 64 KB/s (ráfagas de 128 KB) y solo se aceptan conexiones con serialización JSON |
| Conexiones que no saludan o que llenan la sala | Tiempo máximo de saludo, como mucho 4 pendientes y el sitio es del primero que saluda bien |
| Script o caracteres bidi en el nombre | `limpiarNombre()`, todo se pinta con `textContent` o en el canvas, CSP sin scripts en línea y un test que prohíbe `innerHTML`/`eval` en `docs/js` |
| Adivinar o cambiar el código de la sala en la URL | 10 caracteres aleatorios con `crypto.getRandomValues` (31^10); el enlace se valida antes de usarse |
| PeerJS cambiado en el repo o por el camino | Copia idéntica a la de npm y carga con huella SRI |
| Claves en el cliente | No hay ninguna, y un test lo vigila en todo `docs/` |

## Probarlo en local

```bash
python3 -m http.server -d docs     # http://localhost:8000
```

Para probar sin internet, levanta un servidor de señalización local (`npx peer --port 9000`) y, antes
de que cargue la página, define en la consola o con `page.addInitScript` de Playwright:

```js
globalThis.VORTEX_PEERJS = { host: 'localhost', port: 9000, path: '/', secure: false };
```

La CSP de `index.html` solo deja conectar con `0.peerjs.com`, no con `localhost`. Para usar el
servidor local, crea el contexto de Playwright con `browser.newContext({ bypassCSP: true })`.
