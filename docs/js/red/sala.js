/**
 * Sala privada 1 contra 1: conexión, saludo, latidos y errores con mensajes claros.
 *
 * No sabe nada de PeerJS: recibe un "transporte" con esta forma, que en el navegador da
 * transporte-peerjs.js y en los tests uno falso en memoria:
 *
 *   transporte.abrir(id | null)  → Promise<miId>      se registra en el servidor de señalización
 *   transporte.conectar(id)      → Promise<Conexion>  conexión saliente (invitado)
 *   transporte.alEntrante(cb)    cb(Conexion)         conexión entrante (host)
 *   transporte.alError(cb)       cb({ tipo })         errores del transporte, ver MENSAJES_ERROR
 *   transporte.cerrar()
 *   Conexion: enviar(texto), alMensaje(cb(texto)), alCerrar(cb()), cerrar()
 *
 * El tiempo no se lee del reloj: `tick(ahoraMs)` se llama desde el bucle del juego. Así los
 * latidos y los tiempos de espera se prueban sin esperar de verdad.
 */
import { DEL_HOST, DEL_INVITADO, MOTIVO, VERSION, codigoValido, crearCodigoSala, escribir, idPeer, leer, limpiarNombre, msg } from './protocolo.js';
import { hmac, iguales } from './firma.js';

export const LATIDO_MS = 1000;
/** Medidas de ping que se recuerdan (una por latido). */
export const MEDIDAS_PING = 5;
/** Sin recibir nada durante este tiempo, se da al otro por desconectado. */
export const TIMEOUT_MS = 5000;
/** Tiempo máximo para que el host conteste al saludo. */
export const ESPERA_SALUDO_MS = 10000;
/** Tras un corte, tiempo que se espera a que el invitado vuelva antes de dar la partida por perdida. */
export const RECONEXION_MS = 30000;
/** Cada cuánto reintenta conectar el invitado durante la reconexión. */
export const REINTENTO_MS = 2000;
/** Conexiones entrantes que el host atiende a la vez mientras saludan. El resto: sala llena. */
export const MAX_PENDIENTES = 4;
/**
 * Límite de mensajes por conexión (cubo de fichas). Un cliente normal manda como mucho unos 60
 * INPUT por segundo (invitado) o 30 SNAP (host), más latidos y lanzamientos: 120/s con ráfagas de
 * 240 sobra. Un cliente trucado que mande miles por segundo ya no hace que el otro navegador
 * gaste la CPU parseando JSON: lo que pasa del límite se tira antes de leerlo.
 */
export const MENSAJES_POR_SEG = 120;
export const RAFAGA_MENSAJES = 240;
/**
 * Límite de bytes por conexión (otro cubo de fichas): el de mensajes no basta, porque 120 mensajes
 * de 16 KB por segundo siguen siendo 2 MB/s de JSON que parsear. Un SNAP pesa menos de 1 KB y van
 * 30 por segundo: 64 KB/s con ráfagas de 128 KB deja mucho margen al tráfico normal.
 */
export const BYTES_POR_SEG = 64 * 1024;
export const RAFAGA_BYTES = 128 * 1024;

export const ESTADO = {
  ABRIENDO: 'ABRIENDO',
  ESPERANDO: 'ESPERANDO', // host: sala creada, falta el invitado
  CONECTANDO: 'CONECTANDO', // invitado: conectado al host, esperando su bienvenida
  CONECTADO: 'CONECTADO',
  RECONECTANDO: 'RECONECTANDO', // corte en plena partida: se espera al mismo invitado (token)
  CERRADO: 'CERRADO',
};

/** Textos para el jugador. Las claves son los tipos de error de PeerJS y los propios. */
export const MENSAJES_ERROR = {
  'peer-unavailable': 'La sala no existe o ya se cerró. Pide a tu amigo un enlace nuevo.',
  'unavailable-id': 'Ese código de sala ya está en uso. Crea otra sala.',
  'invalid-id': 'El enlace de la sala no es válido.',
  network: 'Se perdió la conexión con el servidor de salas. Revisa tu conexión a internet.',
  'server-error': 'El servidor de salas no responde. Prueba de nuevo en un rato.',
  'socket-error': 'El servidor de salas no responde. Prueba de nuevo en un rato.',
  'socket-closed': 'Se perdió la conexión con el servidor de salas.',
  'browser-incompatible': 'Tu navegador no admite WebRTC. Prueba con Chrome, Firefox o Edge actualizados.',
  webrtc:
    'No se pudo conectar directamente con el otro ordenador. Suele pasar en redes de instituto, ' +
    'empresa o datos móviles que bloquean WebRTC. Probad otra red (por ejemplo, la de casa).',
  'carga-fallida': 'No se pudo cargar el modo online. Recarga la página.',
  [MOTIVO.LLENA]: 'La sala ya está llena: solo caben dos jugadores.',
  [MOTIVO.VERSION]: 'El otro jugador tiene otra versión del juego. Recargad los dos la página.',
  [MOTIVO.SALIR]: 'El otro jugador ha salido de la sala.',
  [MOTIVO.SUPLANTACION]:
    'Al reconectar contestó alguien que no es el host de la partida (no conoce el secreto de la sala). ' +
    'Por seguridad se ha cortado. Pedid un enlace nuevo.',
  'sin-respuesta': 'El host no responde. Puede que haya cerrado la pestaña.',
  desconexion: 'Se ha perdido la conexión con el otro jugador.',
};
export const textoError = tipo => MENSAJES_ERROR[tipo] || 'Error de conexión (' + tipo + ').';

/**
 * Errores del servidor de señalización. Solo hacen falta para encontrarse: con la partida ya en
 * marcha los datos van directos entre los dos navegadores, así que un corte de la señalización
 * (wifi que parpadea, 0.peerjs.com que se reinicia) no debe cerrar una sala que sigue viva. PeerJS
 * ya reintenta conectar con el servidor solo (transporte-peerjs.js, 'disconnected').
 */
export const ERRORES_SENALIZACION = Object.freeze(['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected']);

/** Avisa del motivo y cierra (con un margen para que salga el aviso). Vale para Conexion y Enlace. */
function rechazar(c, motivo) {
  c.enviar(c instanceof Enlace ? msg.adios(motivo) : escribir(msg.adios(motivo)));
  setTimeout(() => c.cerrar(), 300);
}

/** Envoltorio de una conexión: valida lo que entra y vigila los latidos. */
class Enlace {
  constructor(con, ahora, { alMensaje, alCerrar, permitidos = null }) {
    this.con = con;
    this.ultimoRecibido = ahora;
    this.ultimoLatido = ahora;
    this.ping = null;
    this.pings = [];
    this.vivo = true;
    /** Host: conexión que aún no ha mandado un HOLA válido, y desde cuándo (ms). */
    this.pendiente = false;
    this.desde = 0;
    this.fichas = RAFAGA_MENSAJES;
    this.bytes = RAFAGA_BYTES;
    this.ultimoRelleno = ahora;
    /** Mensajes tirados por pasar del límite (para depurar). */
    this.descartados = 0;
    con.alMensaje(texto => {
      const largo = typeof texto === 'string' ? texto.length : 0;
      if (this.fichas < 1 || this.bytes < largo) {
        this.descartados++;
        return;
      }
      this.fichas--;
      this.bytes -= largo;
      const m = leer(texto, permitidos);
      if (!m || !this.vivo) return; // lo inválido se descarta sin más
      this.recibido = true; // tick() lo convierte en marca de tiempo
      if (m.t === 'LATIDO') {
        if (m.eco === null) this.enviar(msg.latido(m.ms, m.ms));
        else if (this.ahora != null) {
          // El ping que se usa es el menor de las últimas medidas: no salta con el jitter y, como
          // decide la ventana que el host concede a la potencia del lanzamiento (red/host.js), al
          // invitado no le sirve de nada retrasar algún eco suelto para agrandarla.
          this.pings.push(Math.max(0, this.ahora - m.eco));
          if (this.pings.length > MEDIDAS_PING) this.pings.shift();
          this.ping = Math.min(...this.pings);
        }
        return;
      }
      alMensaje(m);
    });
    con.alCerrar(() => {
      if (this.vivo) {
        this.vivo = false;
        alCerrar();
      }
    });
  }
  enviar(m) {
    if (this.vivo) this.con.enviar(escribir(m));
  }
  /** @returns true si sigue vivo */
  tick(ahora) {
    this.ahora = ahora;
    const pasado = Math.max(0, ahora - this.ultimoRelleno);
    this.ultimoRelleno = ahora;
    this.fichas = Math.min(RAFAGA_MENSAJES, this.fichas + (pasado * MENSAJES_POR_SEG) / 1000);
    this.bytes = Math.min(RAFAGA_BYTES, this.bytes + (pasado * BYTES_POR_SEG) / 1000);
    if (this.recibido) {
      this.ultimoRecibido = ahora;
      this.recibido = false;
    }
    if (ahora - this.ultimoLatido >= LATIDO_MS) {
      this.ultimoLatido = ahora;
      this.enviar(msg.latido(ahora));
    }
    return ahora - this.ultimoRecibido < TIMEOUT_MS;
  }
  cerrar() {
    this.vivo = false;
    this.con.cerrar();
  }
}

/** Base común: estado, avisos y envío. */
class Sala {
  constructor(transporte, nombre, ahora) {
    this.t = transporte;
    this.nombre = limpiarNombre(nombre);
    this.ahora = ahora;
    /** Veces que la sala ha vuelto de un corte (online.js lo usa para no reiniciar la partida). */
    this.reconexiones = 0;
    this.estado = ESTADO.ABRIENDO;
    this.error = null;
    this.rival = null; // nombre del otro jugador
    this.enlace = null;
    this.oyentes = { estado: [], mensaje: [] };
    /** Último error de señalización ignorado porque la partida seguía viva (para depurar). */
    this.avisoSenal = null;
    transporte.alError(e => this.errorTransporte(e && e.tipo ? e.tipo : 'server-error'));
  }
  /**
   * Se perdió un enlace. Cada sala (host o invitado) decide qué hacer.
   * @abstract
   * @param {string} motivo
   * @param {Enlace} [enlace]
   */
  perdido(motivo, enlace) {
    throw new Error(`perdido(${motivo}) sin implementar`);
  }
  /**
   * Error del transporte. Con los dos jugadores ya conectados (o esperando una reconexión), los de
   * la señalización solo se apuntan; antes cualquier error cerraba la sala aunque el canal directo
   * siguiera vivo. Si el canal se cae de verdad, los latidos lo detectan igual.
   */
  errorTransporte(tipo) {
    const enPartida = this.estado === ESTADO.CONECTADO || this.estado === ESTADO.RECONECTANDO;
    if (enPartida && ERRORES_SENALIZACION.includes(tipo)) this.avisoSenal = tipo;
    else this.fallar(tipo);
  }
  /** Suscribe a 'estado' (sin argumentos; leer sala.estado y sala.error) o 'mensaje' (m). */
  on(evento, cb) {
    this.oyentes[evento].push(cb);
    return this;
  }
  emitir(evento, arg) {
    for (const cb of this.oyentes[evento]) cb(arg);
  }
  cambiar(estado) {
    this.estado = estado;
    this.emitir('estado');
  }
  /** Cierra la sala por un error; el texto para el jugador está en `textoError(sala.error)`. */
  fallar(tipo) {
    if (this.estado === ESTADO.CERRADO) return;
    this.error = tipo;
    this.soltar();
    this.cambiar(ESTADO.CERRADO);
  }
  soltar() {
    this.enlace?.cerrar();
    this.enlace = null;
    this.t.cerrar();
  }
  /** Envía un mensaje al otro jugador (solo si la sala está CONECTADA). */
  enviar(m) {
    if (this.estado === ESTADO.CONECTADO) this.enlace.enviar(m);
  }
  /** Ping en ms medido con los latidos, o null si aún no hay medida. */
  get ping() {
    return this.enlace?.ping ?? null;
  }
  /** Llamar en cada frame con el tiempo actual en ms. */
  tick(ahora) {
    this.ahora = ahora;
    if (this.enlace && !this.enlace.tick(ahora)) this.perdido(this.estado === ESTADO.CONECTADO ? 'desconexion' : 'sin-respuesta');
    if (this.estado === ESTADO.RECONECTANDO && ahora - this.desdeCorte > RECONEXION_MS) this.fallar('desconexion');
  }
  /** Segundos que quedan para dar por perdida la reconexión (0 si no está reconectando). */
  get quedaReconexion() {
    return this.estado === ESTADO.RECONECTANDO ? Math.max(0, (RECONEXION_MS - (this.ahora - this.desdeCorte)) / 1000) : 0;
  }
  /** Pasa a esperar la vuelta del otro tras un corte. */
  corte() {
    this.desdeCorte = this.ahora;
    this.cambiar(ESTADO.RECONECTANDO);
  }
  /** Salir a propósito: avisa al otro y cierra. */
  salir() {
    if (this.estado === ESTADO.CERRADO) return;
    this.enlace?.enviar(msg.adios(MOTIVO.SALIR));
    this.soltar();
    this.cambiar(ESTADO.CERRADO);
  }
}

/** Sala del anfitrión: acepta al primer invitado con la versión correcta y rechaza al resto. */
export class SalaHost extends Sala {
  constructor(transporte, codigo, { nombre = 'Host', ahora = 0 } = {}) {
    super(transporte, nombre, ahora);
    this.codigo = codigo;
    /**
     * Conexiones que aún no han saludado. Tienen ESPERA_SALUDO_MS para mandar un HOLA válido; si no,
     * se cierran. Antes, una conexión que solo mandaba latidos (o ninguna, en plena partida) se
     * quedaba abierta para siempre: ocupaba la sala y cada intento dejaba un DataChannel colgado.
     */
    this.pendientes = new Set();
    transporte.alEntrante(con => this.entrante(con));
  }
  async abrir() {
    try {
      await this.t.abrir(idPeer(this.codigo));
    } catch (e) {
      this.fallar(e && e.tipo ? e.tipo : 'server-error');
      return this;
    }
    if (this.estado === ESTADO.ABRIENDO) this.cambiar(ESTADO.ESPERANDO);
    return this;
  }
  /**
   * Conexión entrante. Se escucha su saludo antes de decidir: en una sala en juego (o en un corte)
   * solo se acepta al mismo invitado de antes (mismo token), que sustituye a la conexión vieja
   * aunque el host aún no se haya dado cuenta de que se cayó. Al resto: sala llena.
   */
  entrante(con) {
    if (this.estado === ESTADO.CERRADO || this.estado === ESTADO.ABRIENDO) {
      con.cerrar();
      return;
    }
    if (this.pendientes.size >= MAX_PENDIENTES) {
      rechazar(con, MOTIVO.LLENA); // demasiadas conexiones saludando a la vez
      return;
    }
    const enlace = new Enlace(con, this.ahora, {
      permitidos: DEL_INVITADO,
      alMensaje: m => this.recibir(enlace, m),
      alCerrar: () => {
        this.pendientes.delete(enlace);
        this.perdido('desconexion', enlace);
      },
    });
    enlace.pendiente = true;
    enlace.desde = this.ahora;
    // No se le reserva el sitio hasta que mande un HOLA válido: antes, una conexión que no saludaba
    // ocupaba la sala 10 s y el invitado de verdad que llegaba en ese rato se encontraba "sala llena".
    // Entra el primero que salude bien; los que saluden después reciben LLENA.
    this.pendientes.add(enlace);
  }
  tick(ahora) {
    super.tick(ahora);
    for (const e of this.pendientes) {
      if (!e.pendiente || !e.vivo) this.pendientes.delete(e);
      else if (ahora - e.desde > ESPERA_SALUDO_MS) {
        this.pendientes.delete(e);
        if (this.enlace === e) this.enlace = null;
        e.cerrar();
      }
    }
  }
  soltar() {
    for (const e of this.pendientes) e.cerrar();
    this.pendientes.clear();
    super.soltar();
  }
  recibir(enlace, m) {
    if (enlace.pendiente) {
      if (m.t !== 'HOLA') return;
      const vuelve = this.estado === ESTADO.CONECTADO || this.estado === ESTADO.RECONECTANDO;
      if (m.v !== VERSION || (vuelve && m.token !== this.token)) {
        rechazar(enlace, m.v !== VERSION ? MOTIVO.VERSION : MOTIVO.LLENA);
        this.pendientes.delete(enlace);
        enlace.pendiente = false; // ya no cuenta como saludo pendiente ni recibe más
        enlace.vivo = false; // lo que llegue hasta que se cierre se ignora
        if (this.enlace === enlace) this.enlace = null;
        return;
      }
      if (vuelve) {
        // Es el mismo invitado tras un corte: la conexión nueva sustituye a la vieja
        if (this.enlace && this.enlace !== enlace) {
          const viejo = this.enlace;
          this.enlace = null;
          viejo.cerrar();
        }
        this.reconexiones++;
      }
      enlace.pendiente = false;
      this.pendientes.delete(enlace);
      this.enlace = enlace;
      this.token = m.token;
      this.rival = limpiarNombre(m.nombre);
      // La primera vez se le da al invitado un secreto de la sala; al volver, se le demuestra que
      // este host lo conoce firmando su reto. Quien se quede con el id de la sala en el servidor
      // de señalización (sabiendo el código) no puede hacerse pasar por el host.
      if (!vuelve) this.secreto = crearCodigoSala();
      enlace.enviar(
        msg.bienvenida(this.nombre, vuelve ? { prueba: m.reto ? hmac(this.secreto, m.reto) : null } : { secreto: this.secreto }),
      );
      this.cambiar(ESTADO.CONECTADO);
      return;
    }
    if (m.t === 'ADIOS') {
      this.perdido(m.motivo, enlace);
      return;
    }
    this.emitir('mensaje', m);
  }
  /**
   * El invitado se fue. Si aún no había saludado, la sala sigue como estaba (esperando o
   * reconectando). Si salió a propósito, se cierra. Si fue un corte, se le espera RECONEXION_MS.
   */
  perdido(motivo, enlace = this.enlace) {
    if (enlace !== this.enlace || !enlace) return;
    const jugando = !enlace.pendiente;
    enlace.cerrar();
    this.enlace = null;
    if (!jugando) return;
    if (motivo === 'desconexion' && this.estado === ESTADO.CONECTADO) this.corte();
    else this.fallar(motivo);
  }
}

/** Sala del invitado: se une con el código del enlace y espera la bienvenida del host. */
export class SalaInvitado extends Sala {
  /**
   * @param {object} transporte
   * @param {string} codigo
   * @param {{nombre?: string, ahora?: number, sesion?: {token: string, secretoHost: string}|null}} [opciones]
   *   `sesion`: token y secreto del host de una conexión anterior a esta misma sala (guardada en
   *   sessionStorage): así, si el invitado recarga la pestaña en plena partida, vuelve como el mismo
   *   jugador y comprueba que el host es el mismo de antes.
   */
  constructor(transporte, codigo, { nombre = 'Invitado', ahora = 0, sesion = null } = {}) {
    super(transporte, nombre, ahora);
    this.codigo = codigo;
    const valida = sesion && codigoValido(sesion.token) && codigoValido(sesion.secretoHost);
    /** Identifica a este invitado ante el host para poder volver tras un corte. */
    this.token = valida ? sesion.token : crearCodigoSala();
    /** Secreto que dio el host en la primera bienvenida (para comprobarlo al reconectar). */
    this.secretoHost = valida ? sesion.secretoHost : null;
  }
  /** Lo que hay que guardar para volver a esta sala tras recargar, o null si aún no hay nada. */
  get sesion() {
    return this.secretoHost ? { token: this.token, secretoHost: this.secretoHost } : null;
  }
  async unirse() {
    let con;
    try {
      await this.t.abrir(null);
      con = await this.t.conectar(idPeer(this.codigo));
    } catch (e) {
      this.fallar(e && e.tipo ? e.tipo : 'peer-unavailable');
      return this;
    }
    if (this.estado === ESTADO.CERRADO) return this;
    this.desde = this.ahora;
    this.engancharse(con);
    this.cambiar(ESTADO.CONECTANDO);
    return this;
  }
  /** Crea el enlace sobre una conexión nueva y saluda. */
  engancharse(con) {
    const enlace = new Enlace(con, this.ahora, {
      permitidos: DEL_HOST,
      alMensaje: m => this.recibir(m),
      alCerrar: () => enlace === this.enlace && this.perdido(this.estado === ESTADO.CONECTANDO ? 'sin-respuesta' : 'desconexion'),
    });
    this.enlace = enlace;
    // Al reconectar, un reto nuevo que solo el host de verdad (el que conoce el secreto) sabe firmar
    this.reto = this.estado === ESTADO.RECONECTANDO || this.secretoHost ? crearCodigoSala() : null;
    enlace.enviar(msg.hola(this.nombre, this.token, this.reto));
  }
  /** Un intento de volver a conectar durante RECONECTANDO. */
  async reintentar() {
    this.intentando = true;
    try {
      const con = await this.t.conectar(idPeer(this.codigo));
      if (this.estado === ESTADO.RECONECTANDO) this.engancharse(con);
      else con.cerrar();
    } catch (e) {
      // El host aún no está o la red sigue caída: se prueba otra vez en REINTENTO_MS
    }
    this.intentando = false;
    this.proximoIntento = this.ahora + REINTENTO_MS;
  }
  recibir(m) {
    if (m.t === 'ADIOS') {
      // Durante una reconexión, LLENA solo dice que el host está ocupado con otras conexiones
      // saludando (o aún no ha visto caer la vieja): es un intento fallido y se reintenta hasta
      // agotar RECONEXION_MS. Antes cerraba la partida.
      if (this.estado === ESTADO.RECONECTANDO && m.motivo === MOTIVO.LLENA) {
        this.perdido('desconexion');
        return;
      }
      this.fallar(m.motivo);
      return;
    }
    if (this.estado === ESTADO.CONECTANDO || this.estado === ESTADO.RECONECTANDO) {
      if (m.t !== 'BIENVENIDA') return;
      if (m.v !== VERSION) {
        this.fallar(MOTIVO.VERSION);
        return;
      }
      if (!this.reto) {
        // Primera vez en esta sala: el host da su secreto
        if (!m.secreto) {
          this.fallar(MOTIVO.VERSION); // un host de esta versión siempre lo manda
          return;
        }
        this.secretoHost = m.secreto;
      } else {
        // Vuelta (tras un corte o tras recargar la pestaña): el host tiene que probar que lo conoce
        if (!iguales(m.prueba, hmac(this.secretoHost, this.reto))) {
          this.fallar(MOTIVO.SUPLANTACION);
          return;
        }
        this.reconexiones++;
      }
      this.rival = limpiarNombre(m.nombre);
      this.cambiar(ESTADO.CONECTADO);
      return;
    }
    this.emitir('mensaje', m);
  }
  tick(ahora) {
    super.tick(ahora);
    if (this.estado === ESTADO.CONECTANDO && ahora - this.desde > ESPERA_SALUDO_MS) this.fallar('sin-respuesta');
    if (this.estado === ESTADO.RECONECTANDO && !this.intentando && ahora >= this.proximoIntento) this.reintentar();
  }
  /** Corte en plena partida: a reconectar. Antes de entrar, o en una reconexión, un fallo cierra. */
  perdido(motivo) {
    if (motivo === 'desconexion' && this.estado === ESTADO.CONECTADO) {
      this.enlace?.cerrar();
      this.enlace = null;
      this.proximoIntento = this.ahora;
      this.corte();
    } else if (this.estado === ESTADO.RECONECTANDO) {
      // El intento se cayó: se sigue probando hasta agotar RECONEXION_MS
      this.enlace?.cerrar();
      this.enlace = null;
    } else this.fallar(motivo);
  }
}
