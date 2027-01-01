/**
 * Versión 3D: el mismo juego (partida, física, IA y sonido de ../js) con otro dibujo. No modifica
 * ningún módulo del juego 2D; solo sustituye js/render/ y js/input.js.
 */
import { PasoFijo, DT } from '../js/pasoFijo.js';
import { FIN, G, PTS_VICT, peonzasVisibles, update } from '../js/partida.js';
import { anunciar } from '../js/accesibilidad.js';
import { t } from '../js/i18n.js';
import { instalarOnline } from '../js/online.js';
import { capturar, fijarAlpha } from '../js/render/interpolacion.js';
import { Escena } from './escena.js';
import { actualizarInterfaz, instalarInterfaz } from './interfaz.js';
import { pausado } from './mandos.js';

const $ = id => document.getElementById(id),
  lienzo = $('lienzo'),
  NIVELES = ['alta', 'media', 'baja', 'mínima'];

/** Calidad: en automático empieza según el aparato y baja de nivel si no llega a 45 FPS. */
const calidad = { auto: true, nivel: matchMedia('(pointer:coarse)').matches ? 'media' : 'alta' };

function arrancar() {
  const escena = new Escena(lienzo);
  const aplicar = () => escena.fijarCalidad(calidad.nivel);
  const gpu = escena.grafica();
  if (gpu.software) calidad.nivel = 'mínima';
  $('sin-gpu').hidden = !gpu.software;
  // Pasando el ratón por los FPS se ve con qué dibuja el navegador, para saber por qué va lento
  const detalleFps = () => ($('fps').title = `${lienzo.width}×${lienzo.height} · ${gpu.nombre}`);
  aplicar();
  $('calidad').addEventListener('click', () => {
    if (calidad.auto) [calidad.auto, calidad.nivel] = [false, 'alta'];
    else if (calidad.nivel === 'mínima') [calidad.auto, calidad.nivel] = [true, 'alta'];
    else calidad.nivel = NIVELES[NIVELES.indexOf(calidad.nivel) + 1];
    aplicar();
    reiniciarMedida();
  });

  instalarInterfaz(escena, lienzo);
  instalarOnline();

  const paso = new PasoFijo();
  let prev = performance.now(),
    desde = prev,
    frames = 0,
    lentos = 0,
    errores = 0;
  const reiniciarMedida = () => {
    desde = performance.now();
    frames = lentos = 0;
  };
  // Al volver a la pestaña el primer segundo no cuenta: el navegador la tenía parada
  document.addEventListener('visibilitychange', reiniciarMedida);

  function medir(now) {
    frames++;
    if (now - desde < 1000) return;
    const fps = Math.round((frames * 1000) / (now - desde));
    $('fps').textContent = fps + ' FPS';
    detalleFps();
    desde = now;
    frames = 0;
    // Seguidos por debajo: un segundo suelto puede ser la compilación de los shaders. Si va muy mal, antes
    lentos = fps < 30 ? lentos + 2 : fps < 45 ? lentos + 1 : 0;
    if (calidad.auto && lentos >= 3 && calidad.nivel !== 'mínima') {
      calidad.nivel = NIVELES[NIVELES.indexOf(calidad.nivel) + 1];
      lentos = 0;
      aplicar();
    }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (now - prev) / 1000));
    try {
      const pasos = pausado() ? 0 : paso.avanzar((now - prev) / 1000);
      prev = now;
      for (let i = 0; i < pasos; i++) {
        capturar(peonzasVisibles());
        update(DT);
      }
      fijarAlpha(paso.alpha);
      escena.pintar(dt, now / 1000);
      actualizarInterfaz(escena);
      const etiqueta = t('Calidad: ' + (calidad.auto ? 'auto, ' : '') + calidad.nivel);
      if ($('calidad').textContent !== etiqueta) $('calidad').textContent = etiqueta;
      anunciar(G, PTS_VICT, f => FIN[f]?.[1] ?? 0);
      medir(now);
    } catch (e) {
      prev = now;
      if (errores++ < 5) console.error('[vortex 3D] error en el bucle:', e);
    }
  }
  requestAnimationFrame(t => {
    prev = desde = t;
    frame(t);
  });
}

try {
  arrancar();
} catch (e) {
  console.error('[vortex 3D] no arranca:', e);
  $('error').hidden = false;
}
