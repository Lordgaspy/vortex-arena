/**
 * Partida: máquina de estados de fases (menú, garaje, lanzamiento, combate, fin de ronda/partida,
 * repetición y torneo), puntuación y bucle de actualización `update(dt)`.
 *
 * Los datos del torneo y los récords están en torneo.js; los efectos y el sonido de cada evento,
 * en reacciones.js.
 */
import {
  CAT,
  CATALOGO,
  EST,
  LEN_ESTELA,
  TIPO_IDS,
  TIPOS_PEONZA,
  TIPO_PEONZA_IDS,
  ampT,
  clamp,
  crearBey,
  nombreAnimal,
  enJuego,
  lanzarB,
  ratio,
  usarEstadio,
} from './modelo.js';
import { activarEspecial, pasoFisica, reiniciarFisica } from './fisica.js';
import { DIF_IDS, DIFICULTADES, ESTRAT, IA } from './ia.js';
import { SND } from './audio.js';
import { FX, crearFX, efEsp, reaccionar, usarFX } from './reacciones.js';
import { PREF_DIF, REC, VIDAS, registrarTorneo, rivalActual } from './torneo.js';
import { lanzarBey, potenciaEn } from './lanzamiento.js';

/** Se re-exportan para quien los importaba de aquí (antes vivían en este archivo). */
export { lanzarBey, FX, efEsp };
export { CONSEJO, PREF_DIF, REC, RIVALES, VIDAS, registrarTorneo, rivalActual } from './torneo.js';
export const FIN = {
  DESGASTE: ['DESGASTE', 1],
  EXPULSION: ['EXPULSIÓN', 1],
  ESTALLIDO: ['ESTALLIDO', 2],
  EMPATE: ['EMPATE', 0],
};
export const PTS_VICT = 3,
  DUR_LANZ = 3;
export const G = {
  fase: 'MENU',
  menuOp: 0,
  menuEst: 0,
  /** Dificultad elegida para el combate rápido: 'FACIL' | 'NORMAL' | 'DIFICIL'. */
  dificultad: PREF_DIF.get(),
  modo: 'RAPIDO',
  torneo: null,
  prevRival: null,
  nombreRival: '',
  grab: [],
  grabT: 0,
  repVista: false,
  rep: null,
  tf: 0,
  tg: 0,
  sel: [0, 0, 0, 0],
  cat: 0,
  preview: null,
  j: null,
  r: null,
  pj: 0,
  pr: 0,
  ronda: 0,
  pot: 0,
  fijada: false,
  angL: 0,
  lanzIA: [0.7, 0],
  hit: 0,
  banner: 0,
  fin: null,
  ganoJ: null,
  held: {},
  obj: null,
  /** Joystick táctil: vector analógico [x, y] con módulo 0..1, o null si no se está tocando. */
  stick: null,
  ctl: [0, 0],
  /** Modo online: null, 'HOST' o 'INVITADO' (lo pone online.js). */
  online: null,
  /** Eventos de física del último paso (el host los reenvía al invitado). */
  evs: [],
};
/**
 * Puntos de enganche para el modo online (online.js). Vacíos fuera de él, así que el juego local no
 * cambia. `pulsar(a)` y `update(dt)` devuelven true si se encargan ellos; `rival` sustituye a la IA
 * con { inclinacion(), especial() }.
 */
export const ganchos = { pulsar: null, update: null, rival: null };
export const construir = () => {
  const p = CAT.map((c, i) => CATALOGO[c][G.sel[i]]);
  return crearBey(nombreAnimal(p), p);
};
export const rebuild = () => {
  G.preview = construir();
  lanzarB(G.preview, 0, 0, 0, 0, 5200);
};
rebuild();
/** Pone las piezas de referencia de un tipo de peonza (paso 3). */
export function elegirTipo(t) {
  G.sel = TIPOS_PEONZA[t].preset.slice();
  rebuild();
}
export const cambiar = f => {
  G.fase = f;
  G.tf = 0;
  G.ctl = [0, 0];
};
export const terminada = () => G.pj >= PTS_VICT || G.pr >= PTS_VICT;
/** Segundos del combate en los que R aún repite el lanzamiento (para un lanzamiento fallido). */
export const VENTANA_REPETIR = 1.5;
/**
 * ¿Se puede repetir el lanzamiento ahora? Solo al principio del combate y nunca en el torneo ni
 * online: antes R reiniciaba la ronda en cualquier momento sin coste, y quien iba perdiendo podía
 * repetirla hasta ganar (también contra los rivales del torneo, sin perder vidas).
 */
export const sePuedeRepetir = () =>
  G.fase === 'COMBATE' && G.modo !== 'TORNEO' && !G.online && G.tf < VENTANA_REPETIR;
export function garaje() {
  G.obj = null;
  FX.limpiar();
  rebuild();
  cambiar('GARAJE');
}
export function irMenu() {
  G.obj = null;
  FX.limpiar();
  G.torneo = null;
  cambiar('MENU');
}
export function configurarEstadio(t) {
  if (EST.tipo !== t) {
    usarEstadio(t);
  }
}
export function empezarRapido(t) {
  G.modo = 'RAPIDO';
  G.torneo = null;
  configurarEstadio(t);
  garaje();
}
export function empezarTorneo() {
  G.modo = 'TORNEO';
  G.torneo = { i: 0, vidas: VIDAS, estado: 'EN_CURSO' };
  irTorneo();
}
export function irTorneo() {
  FX.limpiar();
  const r = rivalActual(G.torneo);
  const piezas = CAT.map((c, k) => CATALOGO[c][r.p[k]]);
  G.prevRival = crearBey(nombreAnimal(piezas), piezas);
  lanzarB(G.prevRival, 0, 0, 0, 0, 5200);
  cambiar('TORNEO');
}
export function volverDesdeGaraje() {
  if (G.modo === 'TORNEO' && G.torneo) irTorneo();
  else irMenu();
}
export function guardarSiTermina() {
  const t = G.torneo;
  if (t.estado !== 'EN_CURSO') REC.guardar(t.i, t.estado === 'CAMPEON');
}
export function abandonar() {
  if (G.modo === 'TORNEO' && G.torneo && G.torneo.estado === 'EN_CURSO') {
    registrarTorneo(G.torneo, false);
    guardarSiTermina();
    irTorneo();
  } else garaje();
}
export function empezarPartida(j, rival = null) {
  G.j = j;
  if (rival) {
    G.r = rival.bey;
    G.nombreRival = rival.nombre;
  } else if (G.modo === 'TORNEO') {
    const r = rivalActual(G.torneo);
    configurarEstadio(r.est);
    G.r = IA.generarRival(r);
    G.nombreRival = r.nombre + ' · ' + r.titulo;
  } else {
    IA.dificultad = G.dificultad;
    G.r = IA.generar();
    G.nombreRival = 'IA ' + DIFICULTADES[G.dificultad].nombre + ' · ' + ESTRAT[IA.estr];
  }
  G.pj = G.pr = G.ronda = 0;
  prepLanz(true);
}
export function salirFin() {
  if (G.modo === 'TORNEO' && G.torneo) irTorneo();
  else garaje();
}
export function prepLanz(nueva) {
  if (nueva) G.ronda++;
  // El enfriamiento entre choques es de la física: que una ronda no herede el de la anterior
  reiniciarFisica();
  FX.limpiar();
  G.grab = [];
  G.grabT = 0;
  G.fijada = false;
  G.pot = 0;
  G.angL = 0;
  G.hit = 0;
  G.cuenta = 0;
  G.lanzIA = IA.lanzamiento();
  const d = EST.radio * 0.62;
  lanzarB(G.j, -d, 0, 0, 0, 0);
  lanzarB(G.r, d, 0, 0, 0, 0);
  cambiar('LANZAMIENTO');
}
export function pulsar(a) {
  if (ganchos.pulsar?.(a)) return;
  switch (G.fase) {
    case 'MENU':
      // menuOp: 0 = estadio y 1 = dificultad (combate rápido), 2 = torneo
      if (a === 'ARRIBA' || a === 'ABAJO') {
        G.menuOp = (G.menuOp + (a === 'ABAJO' ? 1 : 2)) % 3;
        SND.play('UI');
      } else if ((a === 'IZQUIERDA' || a === 'DERECHA') && G.menuOp === 0) {
        G.menuEst = (G.menuEst + (a === 'DERECHA' ? 1 : 2)) % 3;
        SND.play('UI');
      } else if ((a === 'IZQUIERDA' || a === 'DERECHA') && G.menuOp === 1) {
        G.dificultad = DIF_IDS[(DIF_IDS.indexOf(G.dificultad) + (a === 'DERECHA' ? 1 : 2)) % 3];
        PREF_DIF.guardar(G.dificultad);
        SND.play('UI');
      } else if (a === 'CONFIRMAR' || a === 'ACCION') {
        SND.play('UI');
        if (G.menuOp !== 2) empezarRapido(TIPO_IDS[G.menuEst]);
        else empezarTorneo();
      }
      break;
    case 'TORNEO':
      if (a === 'CONFIRMAR' || a === 'ACCION') {
        SND.play('UI');
        if (G.torneo.estado !== 'EN_CURSO') irMenu();
        else garaje();
      } else if (a === 'SALIR') irMenu();
      break;
    case 'REPETICION':
      if (a === 'CONFIRMAR' || a === 'ACCION' || a === 'REINICIAR') finRep();
      break;
    case 'GARAJE':
      if (a !== 'REINICIAR') SND.play('UI');
      if (a === 'SALIR') {
        volverDesdeGaraje();
        break;
      }
      // G.cat: 0-3 = piezas, 4 = fila de tipo (arriba a la derecha; se llega subiendo desde el núcleo)
      if (a === 'ARRIBA') G.cat = (G.cat + 4) % 5;
      else if (a === 'ABAJO') G.cat = (G.cat + 1) % 5;
      else if ((a === 'IZQUIERDA' || a === 'DERECHA') && G.cat === 4) {
        const i = TIPO_PEONZA_IDS.indexOf(G.preview.tipo);
        elegirTipo(TIPO_PEONZA_IDS[(i + (a === 'DERECHA' ? 1 : 3)) % 4]);
      } else if (a === 'IZQUIERDA' || a === 'DERECHA') {
        G.sel[G.cat] = (G.sel[G.cat] + (a === 'DERECHA' ? 1 : 2)) % 3;
        rebuild();
      } else if (a === 'CONFIRMAR' || a === 'ACCION') empezarPartida(construir());
      break;
    case 'LANZAMIENTO':
      if (a === 'ACCION' && !G.fijada) {
        G.fijada = true;
        SND.play('UI');
      }
      if (a === 'SALIR') garaje();
      break;
    case 'COMBATE':
      if (a === 'ACCION' && activarEspecial(G.j, G.r)) efEsp(G.j);
      else if (a === 'REINICIAR' && sePuedeRepetir()) prepLanz(false);
      else if (a === 'SALIR') abandonar();
      break;
    case 'FIN_RONDA':
      if (G.tf < 0.6) return;
      if (a === 'SALIR') abandonar();
      else if (a === 'REINICIAR' || a === 'CONFIRMAR') {
        if (terminada()) finPartida();
        else prepLanz(true);
      }
      break;
    case 'FIN_PARTIDA':
      if (G.tf > 0.6 && ['REINICIAR', 'CONFIRMAR', 'SALIR', 'ACCION'].includes(a)) salirFin();
      break;
  }
}
export function controlJugador() {
  if (G.stick && enJuego(G.j)) return [G.stick[0], G.stick[1]];
  if (G.obj && enJuego(G.j)) {
    const dx = G.obj[0] - G.j.x,
      dy = G.obj[1] - G.j.y,
      d = Math.hypot(dx, dy);
    if (d < 8) return [0, 0];
    const m = Math.min(1, d / 90);
    return [(dx / d) * m, (dy / d) * m];
  }
  const x = (G.held.DERECHA ? 1 : 0) - (G.held.IZQUIERDA ? 1 : 0),
    y = (G.held.ABAJO ? 1 : 0) - (G.held.ARRIBA ? 1 : 0),
    n = Math.hypot(x, y);
  return n ? [x / n, y / n] : [0, 0];
}
export function finPartida() {
  cambiar('FIN_PARTIDA');
  const gano = G.pj >= PTS_VICT && G.pj > G.pr;
  SND.play(gano ? 'VICTORIA' : 'DERROTA');
  if (G.modo === 'TORNEO' && G.torneo && G.torneo.estado === 'EN_CURSO') {
    registrarTorneo(G.torneo, gano);
    guardarSiTermina();
  }
}
// ---- Repetición (Memento): fotos del estado + eventos de los últimos 3 s
export const snap = b => ({
  x: b.x,
  y: b.y,
  ang: b.ang,
  rpm: b.rpm,
  rpmMax: b.rpmMax,
  integridad: b.integridad,
  espiritu: b.espiritu,
  esp: b.esp,
  prec: b.prec,
  tFuera: b.tFuera,
  estado: b.estado,
  renacerUsado: b.renacerUsado,
});
export const lerpSnap = (a, b, t) => {
  const o = { ...(t < 0.5 ? a : b) };
  for (const k of ['x', 'y', 'ang', 'rpm', 'integridad', 'espiritu', 'esp', 'prec', 'tFuera'])
    o[k] = a[k] + (b[k] - a[k]) * t;
  o.rpmMax = b.rpmMax;
  return o;
};
export function grabar(dt, ev) {
  G.grab.push({ dt, j: snap(G.j), r: snap(G.r), ev });
  G.grabT += dt;
  while (G.grabT - G.grab[0].dt > 3) G.grabT -= G.grab.shift().dt;
}
export const tocaRep = () => !G.online && !G.repVista && (G.fin === 'ESTALLIDO' || G.fin === 'EXPULSION');
export function iniciarRep() {
  G.repVista = true;
  const R = { fotos: G.grab.slice(), t: 0, sig: 0, realJ: G.j, realR: G.r, realFX: FX };
  R.total = R.fotos.reduce((s, f) => s + f.dt, 0);
  const copia = b =>
    crearBey(
      b.nombre,
      CAT.map(k => b.piezas[k]),
    );
  G.j = copia(R.realJ);
  G.r = copia(R.realR);
  usarFX(crearFX());
  if (R.fotos.length) {
    Object.assign(G.j, R.fotos[0].j);
    Object.assign(G.r, R.fotos[0].r);
  }
  G.rep = R;
  cambiar('REPETICION');
}
export function finRep() {
  const R = G.rep;
  if (!R) return;
  G.j = R.realJ;
  G.r = R.realR;
  usarFX(R.realFX);
  G.rep = null;
  cambiar('FIN_RONDA');
  G.tf = 1.0;
}
export function actualizarRep(dt) {
  const R = G.rep,
    dl = dt * 0.35;
  R.t += dl;
  FX.update(dl);
  if (!R.fotos.length || R.t >= R.total) {
    finRep();
    return;
  }
  let acc = 0,
    i = 0;
  while (i < R.fotos.length - 1 && acc + R.fotos[i].dt < R.t) {
    acc += R.fotos[i].dt;
    i++;
  }
  const a = R.fotos[i],
    b = R.fotos[Math.min(i + 1, R.fotos.length - 1)],
    f = a.dt > 0 ? Math.min(1, (R.t - acc) / a.dt) : 0;
  for (const [bey, ka] of [
    [G.j, 'j'],
    [G.r, 'r'],
  ]) {
    Object.assign(bey, lerpSnap(a[ka], b[ka], f));
    bey.estela.push(bey.x, bey.y);
    if (bey.estela.length > LEN_ESTELA * 2) bey.estela.splice(0, 2);
  }
  for (; R.sig <= i; R.sig++) for (const e of R.fotos[R.sig].ev) procesarEvento(e, false);
}
/**
 * Efectos y sonido de un evento de la física. `conHit`: si el golpe congela la partida un instante
 * (hit-stop); la repetición y el invitado online lo reproducen sin congelar.
 */
export function procesarEvento(e, conHit) {
  const hit = reaccionar(e);
  if (conHit && hit !== null) G.hit = hit;
}
/** Peonzas que el render puede dibujar ahora mismo (para interpolar su movimiento entre pasos). */
export const peonzasVisibles = () => [G.j, G.r, G.preview, G.prevRival].filter(Boolean);

export function update(dt) {
  // El hook va antes de limpiar G.evs: el host reenvía los eventos del paso anterior
  if (ganchos.update?.(dt)) return;
  G.evs = [];
  G.tg += dt;
  G.tf += dt;
  G.banner = Math.max(0, G.banner - dt);
  if (G.fase !== 'REPETICION') FX.update(dt);
  const comb = G.fase === 'COMBATE' || G.fase === 'FIN_RONDA' || G.fase === 'REPETICION';
  SND.giro(
    comb && enJuego(G.j) ? ratio(G.j) : 0,
    comb && enJuego(G.r) ? ratio(G.r) : 0,
    comb ? ampT(G.j) : 0,
    G.tg,
  );
  if (G.fase === 'MENU') return;
  if (G.fase === 'TORNEO') {
    if (G.prevRival) G.prevRival.ang += dt * 30;
    return;
  }
  if (G.fase === 'REPETICION') {
    actualizarRep(dt);
    return;
  }
  if (G.fase === 'FIN_RONDA' && tocaRep() && G.tf > 1.3) {
    iniciarRep();
    return;
  }
  if (G.fase === 'GARAJE') {
    G.preview.ang += dt * 30;
    return;
  }
  if (G.fase === 'LANZAMIENTO') {
    if (!G.fijada) G.pot = potenciaEn(G.tf);
    const dir = (G.held.DERECHA ? 1 : 0) - (G.held.IZQUIERDA ? 1 : 0);
    G.angL = clamp(G.angL + dir * 1.4 * dt, -1, 1);
    const cta = Math.ceil(DUR_LANZ - G.tf);
    if (cta !== G.cuenta && cta > 0) {
      G.cuenta = cta;
      SND.play('CUENTA');
    }
    if (G.tf >= DUR_LANZ) {
      lanzarBey(G.j, -1, G.angL, G.pot);
      lanzarBey(G.r, 1, G.lanzIA[1], G.lanzIA[0]);
      G.banner = 1.3;
      SND.play('LANZAR');
      cambiar('COMBATE');
    }
    return;
  }
  if (G.hit > 0) {
    G.hit -= dt;
    return;
  }
  const sdt = G.fase === 'FIN_RONDA' && G.tf < 0.9 ? dt * 0.35 : dt;
  let ij = [0, 0],
    ir = [0, 0];
  if (G.fase === 'COMBATE') {
    ij = controlJugador();
    G.ctl = ij;
    if (ganchos.rival) {
      ir = ganchos.rival.inclinacion();
      if (ganchos.rival.especial() && activarEspecial(G.r, G.j)) efEsp(G.r);
    } else {
      ir = IA.inclinacion(G.r, G.j, sdt);
      if (IA.quiereEspecial(G.r, G.j, sdt) && activarEspecial(G.r, G.j)) efEsp(G.r);
    }
  }
  const evs = pasoFisica(sdt, G.j, ij, G.r, ir);
  G.evs = evs;
  for (const e of evs) procesarEvento(e, true);
  grabar(sdt, evs);
  if (G.fase === 'COMBATE') {
    const cj = !enJuego(G.j),
      cr = !enJuego(G.r);
    if (cj || cr) {
      const fd = b =>
        b.estado === 'ESTALLADA' ? 'ESTALLIDO' : b.estado === 'FUERA' ? 'EXPULSION' : 'DESGASTE';
      if (cj && cr) {
        G.fin = 'EMPATE';
        G.ganoJ = null;
      } else if (cr) {
        G.fin = fd(G.r);
        G.ganoJ = true;
        G.pj += FIN[G.fin][1];
        SND.play('PUNTO');
      } else {
        G.fin = fd(G.j);
        G.ganoJ = false;
        G.pr += FIN[G.fin][1];
        SND.play('FALLO');
      }
      G.repVista = false;
      cambiar('FIN_RONDA');
    }
  }
  if (G.fase === 'FIN_RONDA' && !tocaRep() && terminada() && G.tf > 2.6) finPartida();
}
