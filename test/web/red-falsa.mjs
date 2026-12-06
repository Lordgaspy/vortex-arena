/**
 * Red falsa en memoria para probar sala.js sin WebRTC ni servidor.
 * Los mensajes no se entregan al enviarlos: se encolan y salen con `red.entregar()`, así cada
 * test decide cuándo "pasa" la red y en qué orden.
 */
export function crearRed() {
  const peers = new Map();
  let cola = [];
  let auto = 0;
  const red = {
    /** Entrega todo lo encolado (y lo que eso genere), como si pasara el tiempo de la red. */
    entregar() {
      for (let vueltas = 0; cola.length && vueltas < 100; vueltas++) {
        const ahora = cola;
        cola = [];
        for (const f of ahora) f();
      }
    },
    /** Ids registrados en el "servidor de señalización". */
    ids: () => [...peers.keys()],
    /** Nuevo transporte con la interfaz que espera sala.js. */
    transporte({ fallarAbrir = null, fallarConectar = null } = {}) {
      let id = null;
      const cbs = { entrante: () => {}, error: () => {} };
      const t = {
        abiertas: [],
        async abrir(pedido) {
          if (fallarAbrir) throw { tipo: fallarAbrir };
          id = pedido ?? 'anon-' + auto++;
          if (peers.has(id)) throw { tipo: 'unavailable-id' };
          peers.set(id, t);
          return id;
        },
        async conectar(destino) {
          if (fallarConectar) throw { tipo: fallarConectar };
          const otro = peers.get(destino);
          if (!otro) throw { tipo: 'peer-unavailable' };
          const [a, b] = par();
          t.abiertas.push(a);
          otro.abiertas.push(b);
          cola.push(() => otro._entrante(b));
          return a;
        },
        _entrante: c => cbs.entrante(c),
        alEntrante: cb => (cbs.entrante = cb),
        alError: cb => (cbs.error = cb),
        /** Simula un error del servidor de señalización. */
        romper: tipo => cbs.error({ tipo }),
        cerrar() {
          if (id) peers.delete(id);
          for (const c of t.abiertas) c.cerrar();
        },
      };
      return t;
    },
  };

  /** Dos extremos de una conexión fiable y ordenada (como un DataChannel). */
  function par() {
    const mk = () => ({ msg: [], cerrar: [], abierta: true, enviados: [] });
    const A = mk(),
      B = mk();
    const extremo = (yo, otro) => ({
      enviar(texto) {
        if (!yo.abierta) return;
        yo.enviados.push(texto);
        cola.push(() => otro.abierta && otro.msg.forEach(cb => cb(texto)));
      },
      alMensaje: cb => yo.msg.push(cb),
      alCerrar: cb => yo.cerrar.push(cb),
      cerrar() {
        if (!yo.abierta) return;
        yo.abierta = false;
        cola.push(() => {
          if (otro.abierta) {
            otro.abierta = false;
            otro.cerrar.forEach(cb => cb());
          }
        });
      },
      /** Corta la conexión sin avisar a nadie (cable desenchufado). */
      cortar() {
        yo.abierta = false;
        otro.abierta = false;
      },
      enviados: yo.enviados,
    });
    return [extremo(A, B), extremo(B, A)];
  }
  return red;
}
