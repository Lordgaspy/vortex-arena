/**
 * IA del rival: 4 estrategias (agresiva, defensiva, resistencia y equilibrada), lanzamiento y uso de la habilidad.
 * Espejo de ai/ControladorIA.java.
 */
import {
  CAT,
  CATALOGO,
  EST,
  crearBey,
  enJuego,
  habActiva,
  habDisponible,
  habilidad,
  ratio,
  tamb,
} from './modelo.js';

export const ESTRAT = {
  ATAQUE: 'Agresiva',
  DEFENSA: 'Defensiva',
  RESISTENCIA: 'Resistencia',
  EQUILIBRADA: 'Equilibrada',
};
export const IA = {
  estr: 'EQUILIBRADA',
  t: 0,
  ox: 0,
  oy: 0,
  ret: -1,
  dif: 0.6,
  fr() {
    return 1.6 - this.dif;
  },
  generarRival(r) {
    this.estr = r.estr;
    this.dif = r.dif;
    return crearBey(
      r.nombre,
      CAT.map((c, k) => CATALOGO[c][r.p[k]]),
    );
  },
  generar() {
    this.dif = 0.6;
    const ks = Object.keys(ESTRAT);
    this.estr = ks[Math.floor(Math.random() * 4)];
    const busc = this.estr === 'DEFENSA' ? 'DEFENSA' : this.estr === 'ATAQUE' ? 'ATAQUE' : 'RESISTENCIA';
    const sel = CAT.map(c => {
      const op = CATALOGO[c];
      return this.estr !== 'EQUILIBRADA' && Math.random() < 0.75
        ? op.find(p => p.estilo === busc)
        : op[Math.floor(Math.random() * op.length)];
    });
    return crearBey(sel[0].nombre.split(' ')[0] + ' ' + sel[1].nombre.split(' ')[0], sel);
  },
  lanzamiento() {
    const pot = Math.min(1, (0.55 + Math.random() * 0.4) * (0.85 + 0.25 * this.dif));
    const a =
      this.estr === 'ATAQUE'
        ? -(0.5 + Math.random() * 0.4)
        : this.estr === 'EQUILIBRADA'
          ? (Math.random() * 2 - 1) * 0.7
          : (Math.random() - 0.5) * 0.3;
    this.ret = -1;
    this.t = 0;
    return [pot, a];
  },
  inclinacion(yo, rv, dt) {
    this.t -= dt;
    if (this.t > 0) return [this.ox, this.oy];
    this.t = (0.12 + Math.random() * 0.1) * this.fr();
    const r = Math.hypot(yo.x, yo.y),
      dx = rv.x - yo.x,
      dy = rv.y - yo.y,
      d = Math.max(1e-6, Math.hypot(dx, dy));
    const cx = r > 1e-6 ? -yo.x / r : 0,
      cy = r > 1e-6 ? -yo.y / r : 0;
    let e = this.estr;
    if (e === 'EQUILIBRADA') e = ratio(yo) >= ratio(rv) ? 'ATAQUE' : 'RESISTENCIA';
    let ix = 0,
      iy = 0;
    if (e === 'ATAQUE' && enJuego(rv)) {
      const px = rv.x + rv.vx * 0.25 - yo.x,
        py = rv.y + rv.vy * 0.25 - yo.y,
        pd = Math.max(1e-6, Math.hypot(px, py));
      const gan = (ratio(yo) > 0.45 ? 0.75 : 0.4) * (0.7 + 0.5 * this.dif);
      ix = (px / pd) * gan;
      iy = (py / pd) * gan;
    } else if (e === 'DEFENSA') {
      const f = r > 70 ? Math.min(1, r / 200) * 0.6 : 0;
      ix = cx * f;
      iy = cy * f;
      if (d < 140) {
        ix += (-dy / d) * 0.6;
        iy += (dx / d) * 0.6;
      }
    } else if (e === 'RESISTENCIA') {
      const f = r > 60 ? Math.min(1, r / 200) * 0.7 : 0;
      ix = cx * f;
      iy = cy * f;
      if (d < 120) {
        ix -= (dx / d) * 0.7;
        iy -= (dy / d) * 0.7;
      }
    }
    if (r > EST.radio * 0.78) {
      ix += cx * 0.9;
      iy += cy * 0.9;
    }
    const n = Math.hypot(ix, iy);
    if (n > 1) {
      ix /= n;
      iy /= n;
    }
    this.ox = ix;
    this.oy = iy;
    return [ix, iy];
  },
  quiereEspecial(yo, rv, dt) {
    if (!habDisponible(yo) || !enJuego(rv)) {
      this.ret = -1;
      return false;
    }
    if (this.ret < 0) this.ret = (0.3 + Math.random() * 0.6) * this.fr();
    this.ret -= dt;
    if (this.ret > 0) return false;
    const dx = rv.x - yo.x,
      dy = rv.y - yo.y,
      d = Math.hypot(dx, dy),
      h = habilidad(yo);
    let ok;
    if (h === 'EMBESTIDA')
      ok = d < 260 && (this.estr === 'ATAQUE' || tamb(rv) || rv.integridad < 35 || Math.random() < 0.03);
    else if (h === 'ESCUDO') {
      const ac = -((rv.vx - yo.vx) * dx + (rv.vy - yo.vy) * dy) / Math.max(1e-6, d);
      ok = d < 150 && (ac > 160 || habActiva(rv, 'EMBESTIDA') || yo.integridad < 45);
    } else ok = tamb(yo) || yo.rpm < yo.rpmMax * 0.35;
    if (ok) this.ret = -1;
    return ok;
  },
};
