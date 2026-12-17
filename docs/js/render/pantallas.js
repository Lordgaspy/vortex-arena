/**
 * Pantallas completas: menú, garaje, torneo, lanzamiento, fin de ronda/partida y repetición.
 */
import { CAT, CATALOGO, CAT_ETQ, EST, EST_ETQ, HAB, TIPOS, TIPO_IDS, TIPOS_PEONZA, TIPO_PEONZA_IDS, habilidad, piezaWeb, stats } from '../modelo.js';
import { colorTipo } from '../accesibilidad.js';
import { GIRO_SALIDA } from '../lanzamiento.js';
import { DIFICULTADES, DIF_IDS, ESTRAT, IA } from '../ia.js';
import { DUR_LANZ, FIN, G, PTS_VICT, terminada } from '../partida.js';
import { CONSEJO, REC, RIVALES, VIDAS, rivalActual } from '../torneo.js';
import { C, CX, CY, H, W, barra, circ, ctx, hex2, mezcla, neon, rrect, tarjeta, txt } from './lienzo.js';
import { dibujarBey } from './peonza.js';
import { arenaTransform } from './arena.js';
import { fmt } from './hud.js';

export function pantallaLanz() {
  const rest = Math.max(0, DUR_LANZ - G.tf),
    n = Math.ceil(rest),
    fr = rest - Math.floor(rest);
  txt('PREPARA EL LANZAMIENTO', CX, CY - 70, 20, C.txt);
  neon(n > 0 ? String(n) : '¡YA!', CX, CY + 30, 90 + 40 * fr, C.ama);
  ctx.save();
  arenaTransform();
  // El invitado online sale desde la derecha: su flecha apunta hacia la izquierda, como su lanzamiento
  const lado = G.online === 'INVITADO' ? -1 : 1;
  // Girada como su salida (lanzamiento.js): la del jugador es la izquierda y la del invitado, la derecha
  const a = (G.angL * 70 * Math.PI) / 180 - lado * GIRO_SALIDA,
    px = CX + G.j.x,
    py = CY + G.j.y,
    len = 70 + G.pot * 80,
    ex = px + lado * Math.cos(a) * len,
    ey = py + lado * Math.sin(a) * len;
  ctx.lineCap = 'round';
  ctx.strokeStyle = hex2(C.cian, 0.27);
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = C.cian;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = C.cian;
  ctx.beginPath();
  ctx.moveTo(ex + Math.cos(a) * 14, ey + Math.sin(a) * 14);
  ctx.lineTo(ex + Math.cos(a + 2.4) * 12, ey + Math.sin(a + 2.4) * 12);
  ctx.lineTo(ex + Math.cos(a - 2.4) * 12, ey + Math.sin(a - 2.4) * 12);
  ctx.fill();
  ctx.restore();
  const bx = 120,
    by = 230,
    bw = 46,
    bh = 400;
  tarjeta(bx - 30, by - 60, bw + 60, bh + 130, C.cian, 0.5);
  txt('POTENCIA', bx + bw / 2, by - 30, 16, C.txt);
  const g = ctx.createLinearGradient(0, by + bh, 0, by);
  g.addColorStop(0, C.ver);
  g.addColorStop(1, C.rojo);
  rrect(bx, by, bw, bh, 12);
  ctx.fillStyle = g;
  ctx.fill();
  rrect(bx, by, bw, bh * (1 - G.pot), 12);
  ctx.fillStyle = 'rgba(0,0,0,0.47)';
  ctx.fill();
  const my = by + bh * (1 - G.pot);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(bx - 10, my);
  ctx.lineTo(bx + bw + 10, my);
  ctx.stroke();
  const cr = G.fijada ? C.ver : C.txt;
  txt(fmt(3000 + G.pot * 3000), bx + bw / 2, by + bh + 30, 22, cr);
  txt(G.fijada ? 'FIJADO' : 'rpm', bx + bw / 2, by + bh + 50, 13, cr);
  const ix = W - 370,
    iy = 560,
    tipo =
      Math.abs(G.angL) < 0.15
        ? 'Recto al centro'
        : G.angL < 0
          ? 'Inclinado · a favor del giro'
          : 'Inclinado · contra el giro';
  tarjeta(ix, iy, 340, 150, C.ama, 0.45);
  txt('LANZAMIENTO', ix + 20, iy + 30, 15, C.ama, -1);
  txt(`Ángulo: ${Math.round(G.angL * 70)}º`, ix + 20, iy + 58, 22, C.txt, -1);
  txt(tipo, ix + 20, iy + 80, 15, C.suave, -1, 500);
  txt('ESPACIO / toque  fijar potencia', ix + 20, iy + 110, 16, C.txt, -1);
  txt('← / →    ajustar ángulo', ix + 20, iy + 132, 16, C.txt, -1);
}
export function pantallaFinRonda() {
  const f = G.fin;
  if (!f) return;
  const t = G.tf;
  ctx.save();
  ctx.globalAlpha = Math.min(1, t / 0.35);
  const g = ctx.createLinearGradient(0, CY - 110, 0, CY + 110);
  g.addColorStop(0, 'rgba(5,5,15,0)');
  g.addColorStop(0.5, 'rgba(5,5,15,0.85)');
  g.addColorStop(1, 'rgba(5,5,15,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, CY - 110, W, 220);
  const col = { ESTALLIDO: C.mag, EXPULSION: C.nar, DESGASTE: C.cian, EMPATE: C.suave }[f],
    esc = 1 + Math.max(0, 0.3 - t) * 1.5;
  ctx.save();
  ctx.translate(CX, CY - 10);
  ctx.scale(esc, esc);
  neon('¡' + FIN[f][0] + '!', 0, 0, 76, col);
  ctx.restore();
  const p = FIN[f][1],
    s = p === 1 ? ' PUNTO' : ' PUNTOS',
    sub =
      G.ganoJ === null
        ? 'Ambas peonzas caen a la vez · sin puntos'
        : `+${p}${s} PARA ${G.ganoJ ? 'TI' : G.online ? 'TU RIVAL' : 'LA IA'}`;
  txt(sub, CX, CY + 42, 28, G.ganoJ === null ? C.txt : G.ganoJ ? C.ver : C.rojo);
  if (t > 0.6)
    txt(terminada() ? 'R / ENTER: ver resultado' : 'R / ENTER: siguiente ronda', CX, CY + 80, 16, C.suave);
  ctx.restore();
}
export function pantallaFinPartida() {
  const t = G.tf;
  ctx.save();
  ctx.globalAlpha = Math.min(1, t / 0.5);
  ctx.fillStyle = 'rgba(4,4,12,0.82)';
  ctx.fillRect(0, 0, W, H);
  const gano = G.pj >= PTS_VICT && G.pj > G.pr;
  neon(gano ? 'VICTORIA' : 'DERROTA', CX, CY - 60, 120, gano ? C.ver : C.rojo);
  txt(`${G.pj}  —  ${G.pr}`, CX, CY + 30, 58, C.txt);
  let linea, sig;
  const T = G.torneo;
  if (!T) {
    linea = gano
      ? `Tu ${G.j.nombre} domina la arena.`
      : `La IA (${ESTRAT[IA.estr]}) se lleva la partida. Ajusta tu combo en el garaje.`;
    sig = 'R / ENTER: volver al garaje';
  } else {
    const r = rivalActual(T);
    linea =
      T.estado === 'CAMPEON'
        ? '¡Has ganado el torneo! Eres el nuevo campeón.'
        : T.estado === 'ELIMINADO'
          ? `Sin vidas: quedas eliminado tras vencer a ${T.i} rivales.`
          : gano
            ? `Siguiente rival: ${r.nombre} · ${r.titulo}`
            : `Pierdes una vida. Te quedan ${T.vidas}. Prueba otro combo.`;
    sig = 'R / ENTER: volver al torneo';
  }
  txt(linea, CX, CY + 80, 20, C.suave, 0, 500);
  if (t > 0.6) {
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(G.tg * 4);
    txt(sig, CX, CY + 150, 28, C.cian);
  }
  ctx.restore();
}
export const barrasG = [0, 0, 0, 0, 0];
export function pantallaGaraje() {
  neon('VORTEX ARENA', CX, 92, 76, C.cian);
  if (G.torneo) {
    const r = rivalActual(G.torneo);
    txt(
      `GARAJE  ·  Contra ${r.nombre} (${ESTRAT[r.estr]})  ·  Estadio ${TIPOS[r.est].nombre}`,
      CX,
      124,
      20,
      C.ama,
    );
  } else txt(`GARAJE  ·  Combate rápido  ·  Estadio ${TIPOS[EST.tipo].nombre}`, CX, 124, 20, C.suave);
  CAT.forEach((c, i) => {
    const sel = G.cat === i,
      x = 60,
      y = 160 + i * 140,
      w = 600,
      h = 118,
      p = piezaWeb(CATALOGO[c][G.sel[i]]); // los valores que usa de verdad la física web
    tarjeta(x, y, w, h, sel ? C.cian : '#2a2f55', sel ? 1 : 0.35);
    txt(CAT_ETQ[c].toUpperCase(), x + 22, y + 28, 15, sel ? C.cian : C.suave, -1);
    txt(`${G.sel[i] + 1} / 3`, x + w - 22, y + 28, 12, C.suave, 1);
    ctx.fillStyle = p.color;
    circ(x + 34, y + 62, 10);
    ctx.fill();
    ctx.strokeStyle = hex2(p.color, 0.27);
    ctx.lineWidth = 6;
    circ(x + 34, y + 62, 12);
    ctx.stroke();
    txt((sel ? '◀  ' : '') + p.nombre + (sel ? '  ▶' : ''), x + 58, y + 72, 30, C.txt, -1);
    const ce = { ATAQUE: C.rojo, DEFENSA: C.ver, RESISTENCIA: C.ama }[p.estilo],
      cw = 110;
    rrect(x + w - 22 - cw, y + 52, cw, 24, 12);
    ctx.fillStyle = hex2(ce, 0.16);
    ctx.fill();
    ctx.strokeStyle = ce;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    txt(EST_ETQ[p.estilo].toUpperCase(), x + w - 22 - cw / 2, y + 69, 13, ce);
    txt(
      `Peso ${p.peso.toFixed(1)} g   ·   Fricción ${p.fric.toFixed(2)}   ·   Agresividad ${p.agr.toFixed(2)}   ·   Impacto ${p.imp.toFixed(2)}`,
      x + 22,
      y + 101,
      15,
      C.suave,
      -1,
      500,
    );
  });
  const pv = G.preview,
    px = 960,
    py = 330,
    selT = G.cat === 4;
  // Tipo de peonza: lo deciden las piezas (3 del mismo estilo); los botones ponen las de referencia
  TIPO_PEONZA_IDS.forEach((k, i) => {
    const T = TIPOS_PEONZA[k],
      col = colorTipo(k),
      act = pv.tipo === k,
      bx = 712 + i * 128;
    rrect(bx, 140, 120, 34, 10);
    ctx.fillStyle = hex2(col, act ? 0.22 : 0.05);
    ctx.fill();
    ctx.strokeStyle = hex2(col, act ? 1 : selT ? 0.5 : 0.22);
    ctx.lineWidth = act ? 2 : 1;
    ctx.stroke();
    txt(T.nombre, bx + 60, 163, 16, act ? col : C.suave);
  });
  txt((selT ? '◀ ▶  ' : '') + 'Tipo: ' + TIPOS_PEONZA[pv.tipo].desc, 712, 198, 14, colorTipo(pv.tipo), -1, 500);
  const g = ctx.createRadialGradient(px, py, 0, px, py, 170);
  g.addColorStop(0, 'rgba(0,240,255,0.16)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  circ(px, py, 170);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,240,255,0.24)';
  ctx.lineWidth = 1.5;
  circ(px, py, 125);
  ctx.stroke();
  dibujarBey(pv, px, py, 3.3, 1, G.tg);
  txt(pv.nombre.toUpperCase(), px, 494, 30, C.txt);
  const hb = HAB[habilidad(pv)];
  txt('Habilidad: ' + hb.nombre + '  ·  ' + hb.desc, px, 522, 15, hb.col);
  const obj = stats(pv),
    nom = ['ATAQUE', 'DEFENSA', 'RESISTENCIA', 'AGILIDAD', 'PESO'],
    col = [C.rojo, C.ver, C.ama, C.cian, C.vio];
  for (let i = 0; i < 5; i++) {
    barrasG[i] += (obj[i] - barrasG[i]) * 0.18;
    barra(
      740,
      556 + i * 36,
      440,
      16,
      barrasG[i],
      col[i],
      nom[i],
      i === 4 ? pv.masa.toFixed(1) + ' g' : String(Math.round(barrasG[i] * 100)),
    );
  }
  txt(
    '↑ ↓  Categoría o tipo     ← →  Cambiar     ENTER  ¡Al combate!     ESC  Volver     (o toca tarjetas y peonza)',
    CX,
    H - 36,
    19,
    C.txt,
  );
  txt(
    'Plana = órbita agresiva y gasta RPM  ·  Aguja = centro y aguanta  ·  Bola = equilibrio',
    CX,
    H - 12,
    15,
    C.suave,
    0,
    500,
  );
}
export function miniEstadio(cx, cy, r, col) {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, '#232c5e');
  g.addColorStop(1, '#05060f');
  ctx.fillStyle = g;
  circ(cx, cy, r);
  ctx.fill();
  ctx.strokeStyle = hex2(col, 0.24);
  ctx.lineWidth = 8;
  circ(cx, cy, r + 3);
  ctx.stroke();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  circ(cx, cy, r + 1);
  ctx.stroke();
  ctx.strokeStyle = C.rojo;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const d of [90, 210, 330]) {
    const a = (d * Math.PI) / 180;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1, a - 0.26, a + 0.26);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}
export function pantallaMenu() {
  neon('VORTEX ARENA', CX, 120, 76, C.cian);
  txt('Elige cómo quieres jugar', CX, 156, 20, C.suave);
  const rap = G.menuOp !== 2,
    fEst = G.menuOp === 0,
    fDif = G.menuOp === 1,
    x = 290,
    w = 700,
    t = TIPOS[TIPO_IDS[G.menuEst]],
    d = DIFICULTADES[G.dificultad];
  tarjeta(x, 190, w, 280, rap ? C.cian : '#2a2f55', rap ? 1 : 0.4);
  txt('COMBATE RÁPIDO', x + 32, 236, 28, rap ? C.cian : C.txt, -1);
  txt('Una partida a 3 puntos contra una IA al azar', x + 32, 266, 15, C.suave, -1, 500);
  miniEstadio(x + 100, 336, 46, t.col);
  txt((fEst ? '◀  ' : '') + 'Estadio ' + t.nombre + (fEst ? '  ▶' : ''), x + 180, 332, 26, fEst ? C.txt : C.suave, -1);
  txt(t.desc, x + 180, 360, 15, t.col, -1, 500);
  txt('Dificultad', x + 32, 414, 15, C.suave, -1, 500);
  DIF_IDS.forEach((k, i) => {
    const D = DIFICULTADES[k],
      sel = k === G.dificultad,
      bx = x + 140 + i * 118;
    ctx.save();
    rrect(bx, 392, 108, 32, 8);
    ctx.fillStyle = hex2(D.col, sel ? 0.22 : 0.05);
    ctx.fill();
    ctx.strokeStyle = hex2(D.col, sel ? 1 : fDif ? 0.45 : 0.2);
    ctx.lineWidth = sel ? 2 : 1;
    ctx.stroke();
    ctx.restore();
    txt(D.nombre, bx + 54, 414, 16, sel ? D.col : C.suave);
  });
  if (fDif) txt('◀ ▶', x + 520, 414, 18, C.txt, -1);
  txt(d.desc, x + 32, 446, 15, d.col, -1, 500);
  tarjeta(x, 490, w, 190, !rap ? C.ama : '#2a2f55', !rap ? 1 : 0.4);
  txt('TORNEO', x + 32, 536, 28, !rap ? C.ama : C.txt, -1);
  txt(
    '4 rivales cada vez más duros, cada uno en su estadio. Tienes 3 vidas.',
    x + 32,
    566,
    15,
    C.suave,
    -1,
    500,
  );
  txt(
    'Antes de cada combate ves su peonza: elige tus piezas para contrarrestarla.',
    x + 32,
    588,
    15,
    C.suave,
    -1,
    500,
  );
  const rec = REC.get();
  txt(
    rec.mejor === 0 && rec.ganados === 0
      ? 'Aún no has jugado ningún torneo'
      : `Récord: ${rec.mejor} / 4 rivales   ·   Torneos ganados: ${rec.ganados}`,
    x + 32,
    640,
    15,
    rec.ganados > 0 ? C.ver : C.txt,
    -1,
  );
  txt('↑ ↓  Elegir fila      ← →  Cambiar      ENTER  Jugar      (o toca las tarjetas)', CX, H - 40, 20, C.txt);
}
export function corazon(cx, cy, sz) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + sz);
  ctx.bezierCurveTo(cx - sz * 1.6, cy - sz * 0.1, cx - sz * 0.7, cy - sz * 1.3, cx, cy - sz * 0.45);
  ctx.bezierCurveTo(cx + sz * 0.7, cy - sz * 1.3, cx + sz * 1.6, cy - sz * 0.1, cx, cy + sz);
  ctx.closePath();
}
export function pantallaTorneo() {
  const T = G.torneo;
  neon('TORNEO', CX, 84, 76, C.ama);
  for (let i = 0; i < VIDAS; i++) {
    corazon(CX - 34 + i * 34, 112, 11);
    if (i < T.vidas) {
      ctx.fillStyle = C.rojo;
      ctx.fill();
    } else {
      ctx.strokeStyle = hex2(C.rojo, 0.35);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  RIVALES.forEach((r, i) => {
    const x = 60,
      w = 520,
      h = 104,
      y = 140 + i * 120,
      venc = i < T.i,
      act = i === T.i && T.estado === 'EN_CURSO',
      bd = act ? C.ama : venc ? C.ver : '#2a2f55';
    tarjeta(x, y, w, h, bd, act ? 1 : 0.45);
    txt(String(i + 1), x + 30, y + 66, 54, hex2(bd, 0.8));
    txt(r.nombre, x + 70, y + 42, 26, venc || act ? C.txt : C.suave, -1);
    txt(r.titulo + '  ·  ' + ESTRAT[r.estr], x + 70, y + 68, 15, C.suave, -1, 500);
    txt('Estadio ' + TIPOS[r.est].nombre, x + 70, y + 90, 14, TIPOS[r.est].col, -1);
    barra(x + w - 170, y + 40, 140, 14, r.nivel, mezcla(C.ver, C.rojo, r.nivel), 'DIFICULTAD', '');
    txt('IA ' + DIFICULTADES[r.dificultad].nombre, x + w - 30, y + 68, 12, DIFICULTADES[r.dificultad].col, 1);
    if (venc) txt('VENCIDO', x + w - 30, y + 88, 12, C.ver, 1);
  });
  const fx = 620,
    fy = 140,
    fw = 600,
    fh = 464;
  if (T.estado !== 'EN_CURSO') {
    const camp = T.estado === 'CAMPEON',
      rec = REC.get();
    tarjeta(fx, fy, fw, fh, camp ? C.ver : C.rojo, 1);
    neon(camp ? '¡CAMPEÓN!' : 'ELIMINADO', fx + fw / 2, fy + 190, 58, camp ? C.ver : C.rojo);
    txt(`Rivales vencidos: ${T.i} / ${RIVALES.length}`, fx + fw / 2, fy + 250, 28, C.txt);
    txt(`Récord: ${rec.mejor}   ·   Torneos ganados: ${rec.ganados}`, fx + fw / 2, fy + 290, 20, C.suave);
    txt('ENTER: volver al menú', CX, H - 40, 20, C.txt);
    return;
  }
  const r = rivalActual(T),
    tp = TIPOS[r.est];
  tarjeta(fx, fy, fw, fh, C.ama, 0.6);
  txt('PRÓXIMO RIVAL', fx + 28, fy + 38, 15, C.ama, -1);
  txt(r.nombre + '  ·  ' + r.titulo, fx + 28, fy + 74, 28, C.txt, -1);
  const px = fx + 160,
    py = fy + 230,
    g = ctx.createRadialGradient(px, py, 0, px, py, 130);
  g.addColorStop(0, hex2(tp.col, 0.2));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  circ(px, py, 130);
  ctx.fill();
  dibujarBey(G.prevRival, px, py, 2.6, 1, G.tg);
  let ly = fy + 130;
  const lx = fx + 320;
  CAT.forEach((c, k) => {
    const pz = CATALOGO[c][r.p[k]];
    txt(CAT_ETQ[c].toUpperCase(), lx, ly, 12, C.suave, -1);
    ctx.fillStyle = pz.color;
    circ(lx + 7, ly + 17, 6);
    ctx.fill();
    txt(pz.nombre, lx + 20, ly + 23, 20, C.txt, -1);
    ly += 52;
  });
  const hb = HAB[habilidad(G.prevRival)];
  txt('Habilidad: ' + hb.nombre, lx, ly + 6, 15, hb.col, -1);
  txt(`Estadio ${tp.nombre}: ${tp.desc}`, fx + 28, fy + fh - 52, 15, tp.col, -1, 500);
  txt(CONSEJO[r.estr], fx + 28, fy + fh - 26, 15, C.txt, -1);
  txt('ENTER  Preparar tu peonza      ESC  Abandonar torneo', CX, H - 40, 20, C.txt);
}
export function pantallaRep() {
  ctx.fillStyle = 'rgba(0,0,0,0.67)';
  ctx.fillRect(0, 0, W, 54);
  ctx.fillRect(0, H - 54, W, 54);
  if (Math.sin(G.tg * 6) > 0) {
    ctx.fillStyle = C.rojo;
    circ(44, 28, 8);
    ctx.fill();
  }
  txt('REPETICIÓN  ·  ' + FIN[G.fin][0], 62, 35, 20, C.txt, -1);
  txt('x0,35', W - 30, 35, 15, C.suave, 1);
  const R = G.rep,
    pr = R && R.total > 0 ? Math.min(1, R.t / R.total) : 1;
  ctx.fillStyle = 'rgba(230,233,245,0.16)';
  ctx.fillRect(60, H - 30, W - 120, 4);
  ctx.fillStyle = C.rojo;
  ctx.fillRect(60, H - 30, (W - 120) * pr, 4);
  txt('ENTER o toque: saltar', CX, H - 38, 15, C.suave);
}
export function fondo() {
  const g = ctx.createRadialGradient(CX, CY, 0, CX, CY, 820);
  g.addColorStop(0, '#12142a');
  g.addColorStop(1, '#07070d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < W; x += 40) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
  }
  for (let y = 0; y < H; y += 40) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
  }
  ctx.stroke();
}
