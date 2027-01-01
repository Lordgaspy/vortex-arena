/**
 * Interfaz de la versión 3D (HTML encima del 3D): menú, garaje por piezas, torneo, marcador y
 * carteles. No guarda estado: enseña el de `G` (partida.js) y manda las mismas acciones que el 2D.
 */
import { SND } from '../js/audio.js';
import { ACC, coloresIntegridad } from '../js/accesibilidad.js';
import { OPC } from '../js/efectos.js';
import { alCambiarIdioma, fijarIdioma, idiomaActual, t, traducirDOM } from '../js/i18n.js';
import { DIFICULTADES, DIF_IDS, ESTRAT } from '../js/ia.js';
import {
  CAT, CATALOGO, CAT_ETQ, EST, EST_ETQ, HAB, TIPOS, TIPOS_PEONZA, TIPO_IDS, TIPO_PEONZA_IDS,
  habDisponible, habilidad, piezaWeb, ratio, stats,
} from '../js/modelo.js';
import {
  CONSEJO, DUR_LANZ, FIN, G, PREF_DIF, PTS_VICT, REC, RIVALES, VIDAS,
  configurarEstadio, elegirTipo, pulsar, rivalActual,
} from '../js/partida.js';
import { FX } from '../js/reacciones.js';
import { esperandoRival } from '../js/online.js';
import { ACCION, instalarMandos, pausable, pausado } from './mandos.js';

const $ = id => document.getElementById(id);
const FASES_MENU = ['MENU', 'GARAJE', 'TORNEO'];

let antes = new Map();
/** Escribe en el DOM solo lo que ha cambiado: se llama en cada fotograma. */
function poner(clave, valor, escribir) {
  if (antes.get(clave) === valor) return;
  antes.set(clave, valor);
  escribir(valor);
}
const texto = (id, s) => poner('t:' + id, t(s), v => ($(id).textContent = v));
function crear(etiqueta, clase = '', contenido = '') {
  const e = document.createElement(etiqueta);
  e.className = clase;
  e.textContent = contenido;
  return e;
}
function boton(padre, alPulsar, clase = '') {
  const b = /** @type {HTMLButtonElement} */ (crear('button', clase));
  b.type = 'button';
  b.addEventListener('click', () => {
    SND.init();
    alPulsar();
  });
  padre.append(b);
  return b;
}

/** Grupo de botones con uno elegido. Devuelve la función que lo pone al día. */
function opciones(id, ids, nombre, elegida, elegir) {
  const botones = ids.map(k =>
    boton($(id), () => {
      SND.play('UI');
      elegir(k);
    }),
  );
  return () =>
    botones.forEach((b, i) => {
      poner(id + i, t(nombre(ids[i])), v => (b.textContent = v));
      poner(id + i + 'p', ids[i] === elegida(), v => b.setAttribute('aria-pressed', String(v)));
    });
}

let refrescarOpciones = [],
  filas = [],
  barras = [],
  rivales = [];

export function instalarInterfaz(escena, lienzo) {
  const cambiarCamara = () => (escena.camara = escena.camara === 'TV' ? 'CENITAL' : 'TV');
  instalarMandos(escena, lienzo, { cambiarCamara });

  refrescarOpciones = [
    opciones('op-estadio', TIPO_IDS, k => TIPOS[k].nombre, () => TIPO_IDS[G.menuEst], k => {
      G.menuEst = TIPO_IDS.indexOf(k);
      G.menuOp = 0;
    }),
    opciones('op-dificultad', DIF_IDS, k => DIFICULTADES[k].nombre, () => G.dificultad, k => {
      G.dificultad = k;
      G.menuOp = 1;
      PREF_DIF.guardar(k);
    }),
    // Con la peonza ya enviada al rival (online) no se cambia
    opciones('op-tipo', TIPO_PEONZA_IDS, k => TIPOS_PEONZA[k].nombre, () => G.preview.tipo, k => {
      if (esperandoRival()) return;
      elegirTipo(k);
    }),
  ];
  filas = CAT.map((c, i) => {
    const fila = crear('div', 'pieza');
    $('g-piezas').append(fila);
    const cambiar = a => () => {
      G.cat = i;
      pulsar(a);
    };
    const menos = boton(fila, cambiar('IZQUIERDA')),
      centro = boton(fila, () => (G.cat = i), 'nombre'),
      mas = boton(fila, cambiar('DERECHA'));
    menos.textContent = '◀';
    mas.textContent = '▶';
    const [punto, nombre, detalle] = [crear('i'), crear('b'), crear('small')];
    centro.append(punto, nombre, detalle);
    return { fila, menos, mas, punto, nombre, detalle };
  });
  barras = ['Ataque', 'Defensa', 'Resistencia', 'Agilidad', 'Peso'].map((n, i) => {
    const b = crear('div', 'barra'),
      relleno = crear('i'),
      et = crear('span');
    b.style.setProperty('--c', ['#c22f4a', '#1c9e64', '#a87a10', '#1296c9', '#6d4bd0'][i]);
    b.append(relleno, et);
    $('g-stats').append(b);
    return { b, et, n };
  });
  rivales = RIVALES.map(r => {
    const li = crear('li'),
      nombre = crear('b', '', r.nombre),
      detalle = crear('span');
    li.append(nombre, detalle);
    $('t-rivales').append(li);
    return { li, detalle, r };
  });

  const alPulsar = (id, f) =>
    $(id).addEventListener('click', () => {
      SND.init();
      f();
    });
  alPulsar('m-jugar', () => {
    if (G.menuOp === 2) G.menuOp = 0;
    pulsar('CONFIRMAR');
  });
  alPulsar('m-empezar', () => {
    G.menuOp = 2;
    pulsar('CONFIRMAR');
  });
  alPulsar('combate', () => {
    pulsar('CONFIRMAR');
    lienzo.focus();
  });
  for (const id of ['g-volver', 't-salir']) alPulsar(id, () => pulsar('SALIR'));
  alPulsar('t-seguir', () => pulsar('CONFIRMAR'));
  alPulsar('camara', cambiarCamara);
  alPulsar('abrir-ajustes', () => {
    const abierto = $('opciones').classList.toggle('abierto');
    $('abrir-ajustes').setAttribute('aria-expanded', String(abierto));
  });
  alPulsar('sonido', () => SND.alternar());
  alPulsar('efectos', () => {
    OPC.siguiente();
    if (OPC.v.particulas === 0) FX.limpiar();
  });
  alPulsar('colores', () => ACC.alternar());
  alPulsar('idioma', () => fijarIdioma(idiomaActual() === 'es' ? 'en' : 'es'));
  alPulsar('volver', () => location.assign('./'));
  traducirDOM();
  // Al cambiar de idioma se reescribe todo en el siguiente fotograma
  alCambiarIdioma(() => (antes = new Map()));
}

function menu() {
  const est = TIPOS[TIPO_IDS[G.menuEst]];
  configurarEstadio(TIPO_IDS[G.menuEst]); // el estadio elegido se ve detrás del menú
  texto('m-estadio-desc', est.desc);
  texto('m-dif-desc', DIFICULTADES[G.dificultad].desc);
  poner('m-op', G.menuOp === 2, v => {
    $('m-torneo').classList.toggle('elegida', v);
    $('m-rapido').classList.toggle('elegida', !v);
  });
}
function garaje() {
  const pv = G.preview,
    r = G.torneo && rivalActual(G.torneo);
  texto(
    'g-titulo',
    r
      ? `Contra ${r.nombre} (${ESTRAT[r.estr]})  ·  Estadio ${TIPOS[r.est].nombre}`
      : G.online
        ? 'Elige tu peonza'
        : `Combate rápido  ·  Estadio ${TIPOS[EST.tipo].nombre}`,
  );
  filas.forEach((f, i) => {
    const p = piezaWeb(CATALOGO[CAT[i]][G.sel[i]]);
    poner('fila' + i, t(p.nombre) + t(p.estilo), () => {
      f.punto.style.setProperty('--c', p.color);
      f.nombre.textContent = t(p.nombre);
      f.detalle.textContent = `${t(CAT_ETQ[CAT[i]])} · ${t(EST_ETQ[p.estilo])}`;
      f.menos.setAttribute('aria-label', `${t(CAT_ETQ[CAT[i]])}: ${t('anterior')}`);
      f.mas.setAttribute('aria-label', `${t(CAT_ETQ[CAT[i]])}: ${t('siguiente')}`);
    });
    poner('filaSel' + i, G.cat === i, v => f.fila.classList.toggle('elegida', v));
  });
  const p = G.cat < 4 ? piezaWeb(CATALOGO[CAT[G.cat]][G.sel[G.cat]]) : null;
  texto(
    'g-pieza',
    p
      ? `Peso ${p.peso.toFixed(1)} g   ·   Fricción ${p.fric.toFixed(2)}   ·   Agresividad ${p.agr.toFixed(2)}   ·   Impacto ${p.imp.toFixed(2)}`
      : TIPOS_PEONZA[pv.tipo].desc,
  );
  stats(pv).forEach((v, i) => {
    poner('stat' + i, v.toFixed(2), x => barras[i].b.style.setProperty('--v', x));
    const n = i === 4 ? pv.masa.toFixed(1) + ' g' : Math.round(v * 100);
    poner('statT' + i, `${t(barras[i].n)} ${n}`, x => (barras[i].et.textContent = x));
  });
  const h = HAB[habilidad(pv)];
  poner('g-hab', pv.nombre + h.nombre, () => {
    $('g-habilidad').textContent = `${t(pv.nombre)}. ${t('Habilidad: ' + h.nombre)}: ${t(h.desc)}`;
  });
}
function torneo() {
  const T = G.torneo,
    sigue = T.estado === 'EN_CURSO',
    r = rivalActual(T),
    rec = REC.get();
  if (sigue) configurarEstadio(r.est); // el de fondo es ya el estadio del próximo combate
  poner('vidas', T.vidas, v => {
    $('t-vidas').textContent = '♥'.repeat(v) + '♡'.repeat(VIDAS - v);
    $('t-vidas').setAttribute('aria-label', `${v} / ${VIDAS}`);
  });
  rivales.forEach(({ li, detalle, r }, i) => {
    poner('rival' + i, i < T.i ? 'vencido' : i === T.i && sigue ? 'actual' : 'pendiente', v => (li.className = v));
    poner('rivalT' + i, true, () => {
      detalle.textContent = [r.titulo, ESTRAT[r.estr], 'Estadio ' + TIPOS[r.est].nombre, 'IA ' + DIFICULTADES[r.dificultad].nombre].map(t).join(' · ');
    });
  });
  poner('t-detalle', T.estado + T.i, () => {
    const [tit, p] = $('t-detalle').children;
    tit.textContent = t(sigue ? 'Próximo rival' : T.estado === 'CAMPEON' ? '¡Campeón!' : 'Eliminado') + (sigue ? `: ${r.nombre} · ${t(G.prevRival.nombre)}` : '');
    p.textContent = t(sigue ? CONSEJO[r.estr] : `Récord: ${rec.mejor}   ·   Torneos ganados: ${rec.ganados}`);
  });
  texto('t-seguir', sigue ? 'Preparar tu peonza' : 'Volver al menú');
  poner('t-salir', sigue, v => ($('t-salir').hidden = !v));
}

function cartel() {
  switch (G.fase) {
    case 'LANZAMIENTO':
      return [String(Math.max(1, Math.ceil(DUR_LANZ - G.tf))), t(G.fijada ? 'Potencia fijada' : 'Apunta y fija la potencia')];
    case 'COMBATE':
      return G.banner > 0 ? [t('¡A GIRAR!'), ''] : null;
    case 'FIN_RONDA': {
      if (G.ganoJ == null) return [t('EMPATE'), t('Ambas peonzas caen a la vez · sin puntos')];
      const [n, pts] = FIN[G.fin];
      return [t(n), t(`+${pts} PUNTO${pts === 1 ? '' : 'S'} PARA ${G.ganoJ ? 'TI' : G.online ? 'TU RIVAL' : 'LA IA'}`)];
    }
    case 'REPETICION':
      return ['', t('REPETICIÓN')];
    case 'FIN_PARTIDA': {
      const gano = G.pj >= PTS_VICT && G.pj > G.pr,
        T = G.torneo;
      let linea = `${G.pj} - ${G.pr}`;
      if (T)
        linea +=
          '. ' +
          t(
            T.estado === 'CAMPEON'
              ? '¡Has ganado el torneo! Eres el nuevo campeón.'
              : T.estado === 'ELIMINADO'
                ? `Sin vidas: quedas eliminado tras vencer a ${T.i} rivales.`
                : gano
                  ? `Siguiente rival: ${rivalActual(T).nombre}`
                  : `Pierdes una vida. Te quedan ${T.vidas}. Prueba otro combo.`,
          );
      return [t(gano ? 'VICTORIA' : 'DERROTA'), linea];
    }
    default:
      return null;
  }
}

function lado(k, b, puntos, nombre) {
  poner('n' + k, nombre, v => ($('nom-' + k).textContent = v));
  poner('p' + k, puntos, v => ($('pts-' + k).textContent = v));
  const el = $('lado-' + k);
  for (const [c, v] of [['giro', ratio(b)], ['integridad', b.integridad / 100], ['espiritu', b.espiritu / 100]])
    poner(c + k, v.toFixed(2), x => el.querySelector('.' + c).style.setProperty('--v', x));
  // Verde (o azul con la paleta para daltonismo) y, por debajo del 35 %, el color de aviso
  const [rota, entera] = coloresIntegridad();
  poner('ic' + k, b.integridad < 35 ? rota : entera, v => el.querySelector('.integridad').style.setProperty('--c', `color-mix(in srgb, ${v} 62%, #000)`));
  poner('l' + k, habDisponible(b), v => el.querySelector('.espiritu').classList.toggle('lista', v));
}

export function actualizarInterfaz(escena) {
  const enMenu = FASES_MENU.includes(G.fase),
    raiz = document.documentElement;
  poner('fase', G.fase + raiz.classList.contains('tactil'), () => {
    $('panel-menu').hidden = G.fase !== 'MENU';
    $('panel-garaje').hidden = G.fase !== 'GARAJE';
    $('panel-torneo').hidden = G.fase !== 'TORNEO';
    $('marcador').hidden = $('salir').hidden = enMenu;
    $('potencia').hidden = G.fase !== 'LANZAMIENTO';
    $('mandos').hidden = enMenu || !raiz.classList.contains('tactil');
    raiz.classList.toggle('jugando', !enMenu);
    $('accion').textContent = t(ACCION[G.fase]?.[1] ?? '');
    if (G.fase === 'MENU') {
      const rec = REC.get();
      $('m-record').textContent = t(
        rec.mejor || rec.ganados ? `Récord: ${rec.mejor} / 4 rivales   ·   Torneos ganados: ${rec.ganados}` : 'Aún no has jugado ningún torneo',
      );
    }
  });
  poner('pausa', pausado(), v => {
    $('pausa').hidden = !v;
    raiz.classList.toggle('pausada', v);
    $('pausa-aviso').textContent = v && G.torneo && G.fase !== 'LANZAMIENTO' ? t('Rendirse cuesta una vida del torneo.') : '';
    $('rendirse').textContent = t(G.fase === 'LANZAMIENTO' ? 'Volver al garaje' : 'Rendirse');
  });
  texto('salir', pausable() ? 'Pausa' : 'Salir');
  texto('camara', escena.camara === 'TV' ? 'Cámara: TV' : 'Cámara: desde arriba');
  texto('sonido', SND.mudo ? 'Sonido: no' : 'Sonido: sí');
  texto('efectos', OPC.etiqueta);
  texto('colores', ACC.etiqueta);
  poner('idioma', idiomaActual(), v => ($('idioma').textContent = v === 'es' ? 'English' : 'Español'));

  if (G.fase === 'MENU') menu();
  else if (G.fase === 'GARAJE') garaje();
  else if (G.fase === 'TORNEO') torneo();
  if (enMenu) for (const f of refrescarOpciones) f();
  if (G.fase === 'LANZAMIENTO') poner('pot', G.pot.toFixed(2), v => $('potencia').style.setProperty('--v', v));
  const c = cartel();
  poner('cartel', c?.join('|') ?? '', () => {
    $('cartel').hidden = !c;
    if (c) [$('cartel').children[0].textContent, $('cartel').children[1].textContent] = c;
  });
  if (enMenu || !G.j) return;
  lado('j', G.j, G.pj, `${t('Tú')} · ${t(G.j.nombre)}`);
  const rival = G.nombreRival.split(' · ')[0];
  lado('r', G.r, G.pr, `${G.online ? rival : t(rival)} · ${t(G.r.nombre)}`);
}
