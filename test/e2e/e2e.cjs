/**
 * Pruebas de extremo a extremo en Chromium real (auditoría v2): lo que los tests de node no ven,
 * como la CSP, los módulos ES cargando de verdad y el online entre dos pestañas.
 *
 * Levanta en este mismo proceso un servidor estático de docs/ y un servidor de señalización de
 * PeerJS en 127.0.0.1 (sin salir a Internet), y comprueba:
 *  1. Partida contra la IA: menú → garaje → lanzamiento → combate → fin de ronda, sin errores ni
 *     avisos de la CSP, y la región aria-live anunciando.
 *  2. Versión 3D: garaje por piezas, torneo, combate y pausa, sin errores ni avisos de la CSP.
 *  3. Online: crear sala, unirse por enlace, combate, fin de ronda compartido (el host confirma y
 *     espera al invitado) y el invitado recargando la pestaña en pleno combate y volviendo.
 *     Se hace dos veces: en el juego 2D y en la versión 3D.
 *
 * Uso: cd test/e2e && npm ci && npx playwright install chromium && node e2e.cjs
 * Solo algunas: node e2e.cjs online online-3d (ia, 3d, online, online-3d)
 * Sale con código 1 al primer fallo.
 */
'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { PeerServer } = require('peer');

const DOCS = path.resolve(__dirname, '../../docs');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };

/** Servidor estático mínimo de docs/ (como GitHub Pages). */
function servirDocs() {
  const srv = http.createServer((req, res) => {
    const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const f = path.join(DOCS, ruta.endsWith('/') ? ruta + 'index.html' : ruta);
    if (!f.startsWith(DOCS) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] ?? 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok(srv)));
}

const PEER_PORT = 9000 + Math.floor(Math.random() * 500);

async function main() {
  const web = await servirDocs();
  const BASE = `http://127.0.0.1:${web.address().port}/`;
  const peer = PeerServer({ port: PEER_PORT, host: '127.0.0.1', path: '/' });
  const nav = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] }); // WebGL sin tarjeta gráfica, para el 3D
  try {
    const pruebas = {
      ia: () => partidaIA(nav, BASE),
      '3d': () => partida3D(nav, BASE),
      online: () => online(nav, BASE),
      'online-3d': () => online(nav, BASE, '3d.html'),
    };
    const elegidas = process.argv.slice(2);
    for (const e of elegidas) assert.ok(pruebas[e], `no existe la prueba ${e}: ${Object.keys(pruebas).join(', ')}`);
    for (const k of elegidas.length ? elegidas : Object.keys(pruebas)) await pruebas[k]();
    console.log('E2E: todo en verde');
  } finally {
    await nav.close();
    web.close();
    peer.close?.();
  }
}

/** Errores de página y de consola (incluidos los de la CSP) de una pestaña. */
function vigilar(p, nombre, errores) {
  p.on('pageerror', e => errores.push(`${nombre}: ${e.message}`));
  p.on('console', m => {
    if (m.type() === 'error' || /Content Security Policy|Refused to/i.test(m.text())) errores.push(`${nombre} consola: ${m.text()}`);
  });
}
const estado = p =>
  p.evaluate(async () => {
    const { G } = await import('./js/partida.js');
    return { fase: G.fase, pj: G.pj, pr: G.pr, online: G.online, fin: G.fin };
  });
async function esperarFase(p, fases, ms) {
  const lista = [].concat(fases);
  const t0 = Date.now();
  let e;
  while (Date.now() - t0 < ms) {
    e = await estado(p);
    if (lista.includes(e.fase)) return e;
    await p.waitForTimeout(200);
  }
  throw new Error(`timeout esperando ${lista.join('/')} (está en ${e?.fase})`);
}
const sinInicio = () => {
  try {
    localStorage.setItem('vortex-arena-inicio-visto', '1');
  } catch {}
};

async function partidaIA(nav, BASE) {
  const errores = [];
  // Sin bypassCSP: la política de producción tiene que dejar funcionar el juego entero
  const ctx = await nav.newContext({ locale: 'es-ES' });
  await ctx.addInitScript(sinInicio);
  const p = await ctx.newPage();
  vigilar(p, 'IA', errores);
  await p.goto(BASE);
  console.log('E2E IA: página cargada');
  assert.equal((await estado(p)).fase, 'MENU');
  await p.click('canvas');
  await p.keyboard.press('Enter');
  await esperarFase(p, 'GARAJE', 5000);
  await p.keyboard.press('Enter');
  await esperarFase(p, 'LANZAMIENTO', 5000);
  await p.keyboard.down('Space');
  await p.waitForTimeout(800);
  await p.keyboard.up('Space');
  await esperarFase(p, 'COMBATE', 8000);
  console.log('E2E IA: combate');
  assert.equal(await p.textContent('#anuncio'), '¡Combate!');
  const fin = await esperarFase(p, 'FIN_RONDA', 120000);
  assert.ok(fin.fin, 'la ronda acaba con un tipo de final');
  assert.match(await p.textContent('#anuncio'), /Marcador/);
  assert.deepEqual(errores, []);
  console.log('E2E IA: ronda completa,', fin.fin, `${fin.pj}-${fin.pr}`);
  await ctx.close();
}

/** Calidad baja en 3D: sin tarjeta gráfica, el brillo y las sombras tardan demasiado (auto → alta → media → baja). */
async function calidadBaja(p) {
  await p.waitForFunction(() => document.querySelector('#op-tipo button') && document.getElementById('calidad').textContent);
  await p.evaluate(() => {
    for (let i = 0; i < 3; i++) document.getElementById('calidad').click();
  });
  await p.waitForFunction(() => document.getElementById('calidad').textContent === 'Calidad: baja');
}
const pulsarBoton = (p, id) => p.evaluate(i => document.getElementById(i).click(), id);

/**
 * Versión 3D: se llega desde el inicio, se cambia una pieza en el garaje, se empieza un torneo y se
 * juega hasta el combate; pausa y rendirse cuestan una vida. Con su CSP y WebGL por software.
 */
async function partida3D(nav, BASE) {
  const errores = [];
  const ctx = await nav.newContext({ locale: 'es-ES', viewport: { width: 640, height: 400 } });
  const p = await ctx.newPage();
  vigilar(p, '3D', errores);
  await p.goto(BASE);
  await p.click('#in-3d');
  await p.waitForURL('**/3d.html');
  await calidadBaja(p);
  await esperarFase(p, 'MENU', 15000);

  await pulsarBoton(p, 'm-jugar');
  await esperarFase(p, 'GARAJE', 5000);
  const pieza = () => p.textContent('#g-piezas .pieza:nth-child(2) b');
  const antes = await pieza();
  await p.evaluate(() => /** @type {any} */ (document.querySelector('#g-piezas .pieza:nth-child(2) button:last-child')).click());
  await p.waitForFunction(a => document.querySelector('#g-piezas .pieza:nth-child(2) b').textContent !== a, antes);
  await pulsarBoton(p, 'g-volver');
  await esperarFase(p, 'MENU', 5000);
  console.log('E2E 3D: garaje por piezas');

  await pulsarBoton(p, 'm-empezar');
  await esperarFase(p, 'TORNEO', 5000);
  await pulsarBoton(p, 't-seguir');
  await esperarFase(p, 'GARAJE', 5000);
  await pulsarBoton(p, 'combate');
  await esperarFase(p, 'COMBATE', 60000);
  assert.ok(await p.isVisible('#marcador'));
  await pulsarBoton(p, 'salir');
  await p.waitForSelector('#pausa:not([hidden])');
  await pulsarBoton(p, 'rendirse');
  await esperarFase(p, 'TORNEO', 5000);
  await p.waitForFunction(() => document.getElementById('t-vidas').textContent === '♥♥♡');
  assert.ok(await p.isHidden('#error'));
  assert.deepEqual(errores, []);
  console.log('E2E 3D: torneo, combate, pausa y vida perdida');
  await ctx.close();
}

/** Online entre dos pestañas; `pagina` es '' (2D) o '3d.html'. */
async function online(nav, RAIZ, pagina = '') {
  const BASE = RAIZ + pagina;
  const errores = [];
  const contexto = async () => {
    // bypassCSP: la CSP solo deja hablar con 0.peerjs.com y aquí la señalización es local
    const c = await nav.newContext({ bypassCSP: true, locale: 'es-ES', ...(pagina && { viewport: { width: 640, height: 400 } }) });
    await c.addInitScript(port => {
      globalThis.VORTEX_PEERJS = { host: '127.0.0.1', port, path: '/', secure: false, config: { iceServers: [] } };
      try {
        localStorage.setItem('vortex-arena-inicio-visto', '1');
      } catch {}
    }, PEER_PORT);
    return c;
  };
  console.log('E2E online: creando pestañas');
  const H = await (await contexto()).newPage();
  const I = await (await contexto()).newPage();
  vigilar(H, 'host', errores);
  vigilar(I, 'invitado', errores);

  await H.goto(BASE);
  if (pagina) await calidadBaja(H);
  console.log('E2E online: host cargado', pagina);
  await H.click('#btn-online');
  await H.fill('#op-nombre', 'Ana');
  await H.click('#op-ok');
  await H.waitForFunction(() => document.getElementById('op-url').value.includes('sala='), null, { timeout: 15000 });
  const enlace = (await H.inputValue('#op-url')).replace(/^https?:\/\/[^/]+\//, RAIZ);
  console.log('E2E online: sala', enlace);
  await I.goto(enlace);
  if (pagina) await calidadBaja(I);
  await I.fill('#op-nombre', 'Leo');
  await I.click('#op-ok');
  await esperarFase(H, 'GARAJE', 20000);
  await esperarFase(I, 'GARAJE', 20000);
  assert.equal((await estado(H)).online, 'HOST');
  assert.equal((await estado(I)).online, 'INVITADO');
  console.log('E2E online: conectados');

  for (const p of [H, I]) {
    await p.click('canvas', { position: { x: 60, y: 150 } }); // en 3D el garaje tapa el centro
    await p.keyboard.press('Enter');
  }
  // Los dos a la vez y valiendo también el final: sin tarjeta gráfica, una ronda corta puede acabar entre dos lecturas
  await Promise.all([H, I].map(p => esperarFase(p, ['COMBATE', 'FIN_RONDA'], 15000)));
  await esperarFase(H, 'FIN_RONDA', 120000);
  await esperarFase(I, 'FIN_RONDA', 5000);

  // Fin de ronda compartido: el host confirma solo y se queda esperando
  await H.waitForTimeout(800);
  await H.keyboard.press('Enter');
  await H.waitForTimeout(600);
  assert.equal((await estado(H)).fase, 'FIN_RONDA', 'el host espera al invitado');
  await I.keyboard.press('Enter');
  await esperarFase(H, 'LANZAMIENTO', 5000);
  await esperarFase(I, 'LANZAMIENTO', 5000);

  // El invitado recarga en pleno combate y vuelve a la misma partida
  await esperarFase(H, 'COMBATE', 10000);
  await I.reload();
  const tras = await esperarFase(I, ['COMBATE', 'FIN_RONDA'], 20000);
  assert.equal(tras.online, 'INVITADO');
  if (pagina) await calidadBaja(I);
  // Sin tarjeta gráfica el 3D va a tirones y la ronda puede acabar entre las dos lecturas: se da un margen
  let marcador;
  for (let i = 0; i < 40; i++) {
    const [h, inv] = [await estado(H), await estado(I)];
    marcador = [[inv.pj, inv.pr], [h.pr, h.pj]];
    if (String(marcador[0]) === String(marcador[1])) break;
    await I.waitForTimeout(250);
  }
  assert.deepEqual(marcador[0], marcador[1], 'el marcador vuelve igual (visto desde cada lado)');
  assert.deepEqual(errores, []);
  console.log('E2E online: conexión, combate, fin compartido y recarga del invitado');
}

// El servidor de PeerJS no tiene un cierre fiable: se sale a mano para que la CI no se quede colgada
main().then(
  () => process.exit(0),
  e => {
    console.error('E2E FALLO:', e.message);
    process.exit(1);
  },
);
