/**
 * HUD del combate: paneles de RPM / integridad / espíritu, marcador y ayuda de controles.
 */
import { HAB, habDisponible, habilidad, ratio, tamb } from '../modelo.js';
import { G, PTS_VICT } from '../partida.js';
import { C, CX, H, W, barra, circ, ctx, hex2, mezcla, tarjeta, txt } from './lienzo.js';
import { coloresIntegridad } from '../accesibilidad.js';

export const fmt = n => Math.round(n).toLocaleString('es-ES');
export function panelBey(b, x, y, tit, ac, der) {
  const w = 380;
  tarjeta(x, y, w, 122, ac, 0.55);
  txt(tit, x + 16, y + 24, 15, ac, -1);
  txt(b.nombre, x + w - 16, y + 24, 15, C.txt, 1);
  const est =
    b.estado === 'GIRANDO'
      ? b.rpm <= 0
        ? 'EN POSICIÓN'
        : tamb(b)
          ? '¡TAMBALEO!'
          : fmt(b.rpm) + ' rpm'
      : { PARADA: 'PARADA', FUERA: 'FUERA', ESTALLADA: 'ESTALLADA' }[b.estado];
  barra(x + 16, y + 38, w - 32, 14, ratio(b), tamb(b) ? C.ama : C.cian, 'RPM', est);
  barra(
    x + 16,
    y + 66,
    w - 32,
    14,
    b.integridad / 100,
    mezcla(...coloresIntegridad(), b.integridad / 100),
    'INTEGRIDAD',
    Math.round(b.integridad) + '%',
  );
  const h = habilidad(b),
    ll = habDisponible(b),
    pp = ll ? 0.5 + 0.5 * Math.sin(G.tg * 10) : 0;
  let fr = b.espiritu / 100,
    et,
    col = mezcla(C.vio, C.mag, pp);
  if (b.esp > 0) {
    et = HAB[h].nombre.toUpperCase() + ' ACTIVO';
    fr = b.esp / HAB[h].dur;
    col = HAB[h].col;
  } else if (h === 'RENACER' && b.renacerUsado) {
    et = 'RENACER USADO';
    fr = 0;
  } else et = ll ? (der ? '¡LISTO!' : '¡ESPACIO!') : Math.round(b.espiritu) + '%';
  barra(x + 16, y + 94, w - 32, 14, fr, col, 'ESPÍRITU · ' + HAB[h].nombre, et);
}
export function pip(x, y, ll, c) {
  if (ll) {
    ctx.fillStyle = hex2(c, 0.24);
    circ(x, y, 10);
    ctx.fill();
    ctx.fillStyle = c;
    circ(x, y, 6);
    ctx.fill();
  } else {
    ctx.strokeStyle = hex2(c, 0.35);
    ctx.lineWidth = 1.5;
    circ(x, y, 6);
    ctx.stroke();
  }
}
export function hud() {
  if (!G.j) return;
  panelBey(G.j, 24, 18, 'TÚ', C.cian, false);
  panelBey(G.r, W - 404, 18, G.nombreRival, C.mag, true);
  txt(`RONDA ${G.ronda}  ·  a ${PTS_VICT} pts`, CX, 30, 15, C.suave);
  txt(`${G.pj}  —  ${G.pr}`, CX, 86, 58, C.txt);
  for (let i = 0; i < PTS_VICT; i++) {
    pip(CX - 128 - i * 18, 64, i < G.pj, C.cian);
    pip(CX + 128 + i * 18, 64, i < G.pr, C.mag);
  }
}
export function ayuda() {
  const l = [
    'WASD / Flechas   mover tu peonza',
    'Ratón o dedo: mantén y arrastra',
    'ESPACIO   habilidad (espíritu 100%)',
    G.online
      ? 'ESC  salir de la sala   M  sonido'
      : G.modo === 'TORNEO'
      ? 'ESC  pausa   M  sonido'
      : 'R  repetir salida   ESC  pausa   M  sonido',
  ];
  tarjeta(24, H - 140, 290, 116, '#2a2f55', 0.6);
  l.forEach((s, i) => txt(s, 40, H - 114 + i * 24, 15, C.suave, -1, 500));
}
