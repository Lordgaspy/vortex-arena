/** Interfaz de la versión 3D (HTML encima del 3D): panel de elección, marcador, carteles y mandos. */
import { SND } from '../js/audio.js';
import { DIFICULTADES, DIF_IDS } from '../js/ia.js';
import { TIPOS, TIPOS_PEONZA, TIPO_IDS, TIPO_PEONZA_IDS, EST, habDisponible, ratio } from '../js/modelo.js';
import { DUR_LANZ, FIN, G, PTS_VICT, configurarEstadio, elegirTipo, pulsar } from '../js/partida.js';
import { pomoJoystick, vectorJoystick } from '../js/tactil.js';

const $ = id => document.getElementById(id);
const TECLAS = {
  ArrowUp: 'ARRIBA', KeyW: 'ARRIBA', ArrowDown: 'ABAJO', KeyS: 'ABAJO',
  ArrowLeft: 'IZQUIERDA', KeyA: 'IZQUIERDA', ArrowRight: 'DERECHA', KeyD: 'DERECHA',
  Space: 'ACCION', Enter: 'CONFIRMAR', NumpadEnter: 'CONFIRMAR', KeyR: 'REINICIAR', Escape: 'SALIR',
};
/** Botón único de la partida: hace lo que toca en cada fase. */
const ACCION = {
  LANZAMIENTO: ['ACCION', 'Lanzar'],
  COMBATE: ['ACCION', 'Habilidad'],
  FIN_RONDA: ['CONFIRMAR', 'Seguir'],
  REPETICION: ['CONFIRMAR', 'Saltar'],
  FIN_PARTIDA: ['CONFIRMAR', 'Seguir'],
};

function opciones(id, ids, nombre, elegida, elegir) {
  const botones = ids.map(k => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = nombre(k);
    b.addEventListener('click', () => {
      SND.init();
      SND.play('UI');
      elegir(k);
      marcar();
    });
    $(id).append(b);
    return b;
  });
  const marcar = () => botones.forEach((b, i) => b.setAttribute('aria-pressed', String(ids[i] === elegida())));
  marcar();
}

export function instalarInterfaz(escena, lienzo) {
  opciones('op-tipo', TIPO_PEONZA_IDS, k => TIPOS_PEONZA[k].nombre, () => G.preview.tipo, elegirTipo);
  opciones('op-estadio', TIPO_IDS, k => TIPOS[k].nombre, () => EST.tipo, configurarEstadio);
  opciones('op-dificultad', DIF_IDS, k => DIFICULTADES[k].nombre, () => G.dificultad, k => (G.dificultad = k));
  $('combate').addEventListener('click', () => {
    SND.init();
    pulsar('CONFIRMAR');
    lienzo.focus();
  });
  $('salir').addEventListener('click', () => pulsar('SALIR'));
  $('volver').addEventListener('click', () => location.assign('./'));
  const camara = () => {
    escena.camara = escena.camara === 'TV' ? 'CENITAL' : 'TV';
    $('camara').textContent = escena.camara === 'TV' ? 'Cámara: TV' : 'Cámara: desde arriba';
  };
  $('camara').addEventListener('click', camara);
  $('sonido').addEventListener('click', () => {
    SND.init();
    SND.alternar();
  });

  addEventListener('keydown', e => {
    // Con el foco en un botón, Enter y espacio son del botón
    if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return;
    SND.init();
    if (e.code === 'KeyV' && !e.repeat) camara();
    const a = TECLAS[e.code];
    if (!a) return;
    e.preventDefault();
    G.held[a] = true;
    // En el garaje la elección va con los botones: del teclado solo vale empezar
    if (!e.repeat && (G.fase !== 'GARAJE' || a === 'CONFIRMAR' || a === 'ACCION')) pulsar(a);
  });
  addEventListener('keyup', e => {
    if (TECLAS[e.code]) G.held[TECLAS[e.code]] = false;
  });
  addEventListener('blur', () => {
    G.held = {};
    G.stick = G.obj = null;
  });

  // Ratón o dedo sobre la arena: la peonza va hacia ese punto, como en el juego 2D
  lienzo.addEventListener('pointerdown', e => {
    SND.init();
    lienzo.focus();
    if (G.fase === 'COMBATE') {
      lienzo.setPointerCapture(e.pointerId);
      G.obj = escena.aArena(e.clientX, e.clientY);
    } else if (ACCION[G.fase]) pulsar(ACCION[G.fase][0]);
  });
  lienzo.addEventListener('pointermove', e => {
    if (G.obj) G.obj = escena.aArena(e.clientX, e.clientY) ?? G.obj;
  });
  for (const ev of ['pointerup', 'pointercancel']) lienzo.addEventListener(ev, () => (G.obj = null));

  const tactil = () => document.documentElement.classList.add('tactil');
  if (matchMedia('(pointer:coarse)').matches) tactil();
  addEventListener('pointerdown', e => e.pointerType === 'touch' && tactil(), true);
  $('accion').addEventListener('pointerdown', e => {
    e.preventDefault();
    SND.init();
    if (ACCION[G.fase]) pulsar(ACCION[G.fase][0]);
  });
  joystick();
}

function joystick() {
  const joy = $('joy'),
    pomo = $('pomo');
  let id = null;
  const mover = e => {
    const r = joy.getBoundingClientRect(),
      dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2,
      [px, py] = pomoJoystick(dx, dy, r.width * 0.29);
    pomo.style.transform = `translate(${px}px, ${py}px)`;
    G.stick = vectorJoystick(dx, dy, r.width / 2);
    // Para apuntar el lanzamiento cuenta como las flechas
    G.held.DERECHA = G.stick[0] > 0.4;
    G.held.IZQUIERDA = G.stick[0] < -0.4;
  };
  const soltar = e => {
    if (e.pointerId !== id) return;
    id = G.stick = null;
    G.held.DERECHA = G.held.IZQUIERDA = false;
    pomo.style.transform = '';
  };
  joy.addEventListener('pointerdown', e => {
    e.preventDefault();
    SND.init();
    if (id !== null) return;
    id = e.pointerId;
    joy.setPointerCapture(id);
    mover(e);
  });
  joy.addEventListener('pointermove', e => e.pointerId === id && mover(e));
  for (const ev of ['pointerup', 'pointercancel']) joy.addEventListener(ev, soltar);
}

function cartel() {
  switch (G.fase) {
    case 'LANZAMIENTO':
      return [String(Math.max(1, Math.ceil(DUR_LANZ - G.tf))), G.fijada ? 'Potencia fijada' : 'Apunta y fija la potencia'];
    case 'COMBATE':
      return G.banner > 0 ? ['¡A girar!', ''] : null;
    case 'FIN_RONDA': {
      if (G.ganoJ == null) return ['Empate', 'Las dos caen a la vez'];
      const [n, pts] = FIN[G.fin];
      return [n, `${G.ganoJ ? 'Punto para ti' : 'Punto para la IA'}: +${pts}`];
    }
    case 'REPETICION':
      return ['', 'Repetición'];
    case 'FIN_PARTIDA':
      return [G.pj >= PTS_VICT && G.pj > G.pr ? 'Victoria' : 'Derrota', `${G.pj} a ${G.pr}`];
    default:
      return null;
  }
}
const antes = new Map();
/** Escribe en el DOM solo lo que ha cambiado: se llama en cada fotograma. */
function poner(clave, valor, escribir) {
  if (antes.get(clave) === valor) return;
  antes.set(clave, valor);
  escribir(valor);
}
const lados = { j: $('lado-j'), r: $('lado-r') };
function lado(k, b, puntos, nombre) {
  poner('n' + k, nombre, v => ($('nom-' + k).textContent = v));
  poner('p' + k, puntos, v => ($('pts-' + k).textContent = v));
  const el = lados[k];
  for (const [c, v] of [['giro', ratio(b)], ['integridad', b.integridad / 100], ['espiritu', b.espiritu / 100]])
    poner(c + k, v.toFixed(2), x => el.querySelector('.' + c).style.setProperty('--v', x));
  poner('l' + k, habDisponible(b), v => el.querySelector('.espiritu').classList.toggle('lista', v));
}

export function actualizarInterfaz() {
  const garaje = G.fase === 'GARAJE';
  poner('fase', G.fase, () => {
    $('panel').hidden = !garaje;
    $('marcador').hidden = $('salir').hidden = garaje;
    $('volver').hidden = !garaje;
    $('potencia').hidden = G.fase !== 'LANZAMIENTO';
    $('mandos').hidden = garaje || !document.documentElement.classList.contains('tactil');
    document.documentElement.classList.toggle('jugando', !garaje);
    $('accion').textContent = ACCION[G.fase]?.[1] ?? '';
  });
  if (G.fase === 'LANZAMIENTO') poner('pot', G.pot.toFixed(2), v => $('potencia').style.setProperty('--v', v));
  const c = cartel();
  poner('cartel', c?.join('|') ?? '', () => {
    $('cartel').hidden = !c;
    if (c) [$('cartel').children[0].textContent, $('cartel').children[1].textContent] = c;
  });
  poner('sonido', SND.mudo, v => ($('sonido').textContent = v ? 'Sonido: no' : 'Sonido: sí'));
  if (garaje || !G.j) return;
  lado('j', G.j, G.pj, 'Tú · ' + G.j.nombre);
  lado('r', G.r, G.pr, G.nombreRival.split(' · ')[0] + ' · ' + G.r.nombre);
}
