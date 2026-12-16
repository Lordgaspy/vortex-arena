/**
 * Repetición a cámara lenta del final (patrón Memento): fotos del estado de las dos peonzas y los
 * eventos de los últimos 3 s, y su reproducción interpolada. Salió de partida.js.
 *
 * No importa partida.js (sin ciclos): `crearRepeticion` recibe el estado G y las dos funciones de
 * la partida que necesita.
 */
import { CAT, LEN_ESTELA, crearBey } from './modelo.js';
import { FX, crearFX, usarFX } from './reacciones.js';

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
/**
 * Repetición atada al estado de una partida.
 * @param {object} G estado de la partida (grab, grabT, rep, repVista, j, r, fin, online, tf)
 * @param {{cambiar: (fase: string) => void, procesarEvento: (e: object, conHit: boolean) => void}} partida
 */
export function crearRepeticion(G, { cambiar, procesarEvento }) {
  function grabar(dt, ev) {
    G.grab.push({ dt, j: snap(G.j), r: snap(G.r), ev });
    G.grabT += dt;
    while (G.grabT - G.grab[0].dt > 3) G.grabT -= G.grab.shift().dt;
  }
  const tocaRep = () => !G.online && !G.repVista && (G.fin === 'ESTALLIDO' || G.fin === 'EXPULSION');
  function iniciarRep() {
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
  function finRep() {
    const R = G.rep;
    if (!R) return;
    G.j = R.realJ;
    G.r = R.realR;
    usarFX(R.realFX);
    G.rep = null;
    cambiar('FIN_RONDA');
    G.tf = 1.0;
  }
  function actualizarRep(dt) {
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
  return { grabar, tocaRep, iniciarRep, finRep, actualizarRep };
}
