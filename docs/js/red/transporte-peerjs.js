/**
 * Transporte real para sala.js usando PeerJS (WebRTC). Solo para el navegador.
 *
 * PeerJS (MIT) está copiado tal cual en docs/vendor/ con la versión fijada, y se carga con una
 * etiqueta <script> solo al entrar en el modo online: el resto del juego no lo descarga.
 *
 * Señalización: servidor cloud gratuito de PeerJS (0.peerjs.com). Solo sirve para que los dos
 * navegadores se encuentren; después los datos van directos entre ellos.
 * ICE: se usa la configuración por defecto de PeerJS, que incluye STUN de Google y el TURN público
 * de PeerJS (sin garantías). Ver docs/MULTIJUGADOR.md.
 */

export const URL_PEERJS = new URL('../../vendor/peerjs-1.5.4.min.js', import.meta.url).href;
/**
 * Huella (SRI) del fichero de PeerJS, idéntico al dist/peerjs.min.js de npm 1.5.4. Si alguien lo
 * cambia en el repo o en el camino, el navegador no lo ejecuta y el online avisa de "carga fallida".
 * Al actualizar PeerJS: openssl dgst -sha384 -binary fichero | base64
 */
export const SRI_PEERJS = 'sha384-nlUQ8ZqCbvStErob+biJNzSgltf6urV3VGqhfIfzhmg9RXmpeRm76ELw0pYnKlTR';
/**
 * Si la conexión directa no se abre en este tiempo, se da por bloqueada (NAT/firewall). Tiene que
 * ser mayor que lo que tarda el servidor en avisar de que la sala no existe (hasta ~10 s).
 */
export const TIMEOUT_CONEXION_MS = 20000;

/** Serialización de PeerJS que usa el juego (el protocolo ya va en texto JSON). Ninguna otra se acepta. */
export const SERIALIZACION = 'json';

/**
 * Servidores ICE por defecto de PeerJS 1.5.4 (STUN de Google y TURN público de PeerJS). Se repiten
 * aquí porque pasar `config` a new Peer() sustituye los suyos.
 */
export const ICE_PEERJS = Object.freeze([
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
]);

/**
 * Opciones de PeerJS para "ocultar mi IP": solo candidatos relay, así que todo pasa por el TURN y
 * el otro jugador ve la IP del servidor, no la tuya. Es más lento y depende de un TURN público sin
 * garantías (ver docs/MULTIJUGADOR.md).
 */
export function opcionesRelay(base = {}) {
  return { ...base, config: { ...(base.config ?? {}), iceServers: base.config?.iceServers ?? ICE_PEERJS, iceTransportPolicy: 'relay' } };
}

let carga = null;
/** Carga PeerJS una sola vez y devuelve la clase Peer. */
export function cargarPeerJS(url = URL_PEERJS, integridad = SRI_PEERJS) {
  if (globalThis.Peer) return Promise.resolve(globalThis.Peer);
  carga ??= new Promise((ok, mal) => {
    const s = document.createElement('script');
    if (integridad) s.integrity = integridad;
    s.src = url;
    s.onload = () => (globalThis.Peer ? ok(globalThis.Peer) : mal({ tipo: 'carga-fallida' }));
    s.onerror = () => {
      carga = null;
      mal({ tipo: 'carga-fallida' });
    };
    document.head.appendChild(s);
  });
  return carga;
}

/** Adapta un DataConnection de PeerJS a la Conexion que espera sala.js. */
function envolver(dc) {
  return {
    enviar: texto => dc.open && dc.send(texto),
    // Solo texto: un cliente trucado puede abrir el canal con otra serialización y mandar objetos
    // o binario; eso no es un mensaje del protocolo y se descarta antes de llegar a leer()
    alMensaje: cb => dc.on('data', d => typeof d === 'string' && cb(d)),
    alCerrar: cb => {
      dc.on('close', cb);
      dc.on('error', cb);
      dc.on('iceStateChanged', s => s === 'failed' && cb());
    },
    cerrar: () => dc.close(),
  };
}

/**
 * Crea el transporte. `opciones` se pasan a new Peer() (por ejemplo `config.iceServers`).
 * Por defecto toma `globalThis.VORTEX_PEERJS` si existe: así las pruebas con Playwright apuntan a
 * un servidor de señalización local sin tocar el código (ver docs/MULTIJUGADOR.md).
 */
export function crearTransportePeerJS(opciones = globalThis.VORTEX_PEERJS ?? {}) {
  let peer = null;
  /** @type {{entrante: (enlace: object) => void, error: (e: {tipo: string}) => void}} */
  const cbs = { entrante: () => {}, error: () => {} };

  return {
    async abrir(id) {
      const Peer = await cargarPeerJS();
      peer = id ? new Peer(id, { debug: 1, ...opciones }) : new Peer({ debug: 1, ...opciones });
      await new Promise((ok, mal) => {
        peer.once('open', ok);
        peer.once('error', e => mal({ tipo: e.type }));
      });
      peer.on('error', e => {
        // peer-unavailable llega aquí al conectar; lo gestiona conectar()
        if (e.type !== 'peer-unavailable') cbs.error({ tipo: e.type });
      });
      // Si se cae solo la señalización, las partidas abiertas siguen: se reintenta en silencio
      peer.on('disconnected', () => !peer.destroyed && peer.reconnect());
      peer.on('connection', dc => {
        // Solo se acepta la serialización que usa el juego (JSON). Con 'binary', PeerJS junta en
        // memoria mensajes troceados de cualquier tamaño y los decodifica antes de que el juego
        // pueda filtrarlos: un cliente trucado podía hacer gastar memoria y CPU al host.
        if (dc.serialization !== SERIALIZACION) {
          dc.close();
          return;
        }
        // Una conexión entrante que no llega a abrirse (NAT, o alguien probando) se cierra: si no,
        // cada intento dejaba un RTCPeerConnection vivo en el host
        const reloj = setTimeout(() => dc.close(), TIMEOUT_CONEXION_MS);
        dc.on('open', () => {
          clearTimeout(reloj);
          cbs.entrante(envolver(dc));
        });
      });
      return peer.id;
    },
    conectar(id) {
      return new Promise((ok, mal) => {
        const dc = peer.connect(id, { reliable: true, serialization: SERIALIZACION });
        let hecho = false;
        const fin = (fn, v) => {
          if (hecho) return;
          hecho = true;
          clearTimeout(reloj);
          peer.off('error', alError);
          // Intento fallido: se cierra el canal. Antes quedaba abierto a medias y la reconexión
          // (un intento cada 2 s durante 30 s) acumulaba conexiones WebRTC sin cerrar
          if (fn === mal) dc.close();
          fn(v);
        };
        const alError = e => e.type === 'peer-unavailable' && fin(mal, { tipo: 'peer-unavailable' });
        const reloj = setTimeout(() => fin(mal, { tipo: 'webrtc' }), TIMEOUT_CONEXION_MS);
        peer.on('error', alError);
        dc.on('open', () => fin(ok, envolver(dc)));
        dc.on('iceStateChanged', s => s === 'failed' && fin(mal, { tipo: 'webrtc' }));
        dc.on('error', () => fin(mal, { tipo: 'webrtc' }));
      });
    },
    alEntrante(cb) {
      cbs.entrante = cb;
    },
    alError(cb) {
      cbs.error = cb;
    },
    cerrar() {
      peer?.destroy();
    },
  };
}
