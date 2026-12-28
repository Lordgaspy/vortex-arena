/** Escena 3D: luces, cámara, calidad gráfica y composición final (brillo y tono). */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { EST } from '../js/modelo.js';
import { OPC } from '../js/efectos.js';
import { FX } from '../js/reacciones.js';
import { G } from '../js/partida.js';
import { ix, iy } from '../js/render/interpolacion.js';
import { crearArena, neon, soltar } from './arena.js';
import { VistaPeonza } from './peonza.js';
import { Efectos } from './efectos.js';
import { E, altura } from './medidas.js';

const FONDO = '#060812',
  sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;
/**
 * Niveles de calidad. `dpr` es el tope de píxeles por punto y `pix` el de píxeles en total: lo que más
 * pesa es cuántos se pintan. Sin `pix`, un monitor de 3440×1440 pintaba 5 millones hasta en baja y no
 * había nivel que lo salvara. Los menús y el marcador son HTML y se ven nítidos en todos.
 */
export const CALIDADES = {
  alta: { dpr: 2, pix: 2.4e6, sombra: 2048, brillo: true, muestras: 4 },
  media: { dpr: 1.35, pix: 1.3e6, sombra: 1024, brillo: true, muestras: 2 },
  baja: { dpr: 1, pix: 0.7e6, sombra: 0, brillo: false, muestras: 0 },
  mínima: { dpr: 1, pix: 0.35e6, sombra: 0, brillo: false, muestras: 0 },
};

/** Entorno que se refleja en el metal: un pabellón oscuro con focos blancos y paneles de color. */
function entorno(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20), new THREE.MeshBasicMaterial({ color: '#141a30', side: THREE.BackSide })));
  const panel = (color, k, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: neon(color, k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    panel('#fff4e0', 9, 2.4, 1, Math.cos(a) * 6, 4.4, Math.sin(a) * 6);
  }
  panel('#dfe8ff', 5, 4, 4, 0, 4.9, 0);
  panel('#00c8ff', 3, 7, 1.6, -9, 1.2, 0);
  panel('#ff2e88', 3, 7, 1.6, 9, 1.2, 0);
  const pm = new THREE.PMREMGenerator(renderer),
    t = pm.fromScene(s, 0.02).texture;
  soltar(s);
  pm.dispose();
  return t;
}

export class Escena {
  #obj = new THREE.Vector3();
  #foco = new THREE.Vector3();
  #der = new THREE.Vector3();
  #vista = { az: Math.PI / 2, el: 0.5, d: 3 };
  #rayo = new THREE.Raycaster();
  #plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.3);
  #ancho = 0;
  #alto = 0;
  #estadio = null;
  #fase = '';
  camara = 'TV';

  constructor(lienzo) {
    this.lienzo = lienzo;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.cam = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
    const s = (this.scene = new THREE.Scene());
    s.background = new THREE.Color(FONDO);
    s.fog = new THREE.Fog(FONDO, 9, 24);
    s.environment = entorno(r);
    s.environmentIntensity = 0.45;

    const sol = (this.foco = new THREE.DirectionalLight('#fff3df', 3.6));
    sol.position.set(-3.4, 7, 2.2);
    Object.assign(sol.shadow.camera, { left: -4.6, right: 4.6, top: 4.6, bottom: -4.6, near: 2, far: 14 });
    sol.shadow.bias = -0.0004;
    sol.shadow.normalBias = 0.012;
    s.add(sol, new THREE.HemisphereLight('#7f9cff', '#1a1030', 0.25));
    const contra = new THREE.DirectionalLight('#5c7dff', 0.5);
    contra.position.set(4, 3, -6);
    s.add(contra);

    this.vj = new VistaPeonza('#00d8ff');
    this.vr = new VistaPeonza('#ff2e88');
    this.fx = new Efectos();
    this.marca = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.13, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: neon('#00d8ff', 1.2) }));
    this.flecha = new THREE.Group();
    const mf = new THREE.MeshBasicMaterial({ color: neon('#00d8ff', 1.2) }),
      palo = new THREE.Mesh(new THREE.BoxGeometry(1, 0.02, 0.05).translate(0.5, 0, 0), mf),
      punta = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 4).rotateZ(-Math.PI / 2), mf);
    this.flecha.add(palo, punta);
    for (const v of [this.vj, this.vr]) s.add(v.grupo, v.estela);
    s.add(this.fx.grupo, this.marca, this.flecha);
  }

  /** Cambia el nivel de calidad y reconstruye la composición. */
  fijarCalidad(n) {
    const c = (this.calidad = CALIDADES[n]);
    this.foco.castShadow = c.sombra > 0;
    if (c.sombra) {
      this.foco.shadow.mapSize.set(c.sombra, c.sombra);
      this.foco.shadow.map?.dispose();
      this.foco.shadow.map = null;
    }
    this.composer?.dispose();
    this.composer = null;
    if (c.brillo) {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: c.muestras });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.cam));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.35, 1));
      this.composer.addPass(new OutputPass());
    }
    this.#ancho = 0; // obliga a recalcular tamaños
  }
  #medir() {
    const w = this.lienzo.clientWidth,
      h = this.lienzo.clientHeight;
    if (!w || !h || (w === this.#ancho && h === this.#alto)) return;
    this.#ancho = w;
    this.#alto = h;
    const dpr = Math.min(devicePixelRatio || 1, this.calidad.dpr, Math.sqrt(this.calidad.pix / (w * h)));
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(dpr);
    this.composer?.setSize(w, h);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  /** Tarjeta gráfica que usa el navegador y si es de mentira (la CPU dibujando, que va a tirones). */
  grafica() {
    const g = this.renderer.getContext(),
      ext = g.getExtension('WEBGL_debug_renderer_info'),
      nombre = String(g.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : g.RENDERER));
    return { nombre, software: /llvmpipe|softpipe|swiftshader|software|basic render/i.test(nombre) };
  }

  /** Punto de la arena (px de la física) bajo unas coordenadas de pantalla, o null si apunta al cielo. */
  aArena(cx, cy) {
    const p = new THREE.Vector2((cx / this.#ancho) * 2 - 1, 1 - (cy / this.#alto) * 2);
    this.#rayo.setFromCamera(p, this.cam);
    const q = this.#rayo.ray.intersectPlane(this.#plano, new THREE.Vector3());
    return q && [q.x / E, q.z / E];
  }

  #camara(dt, t) {
    const v = this.#vista,
      o = this.#obj,
      { j, r, fase } = G,
      asp = this.cam.aspect,
      lejos = Math.max(1, 1.3 / asp); // en vertical hay que alejarse para que quepa el estadio
    let az = Math.PI / 2,
      el,
      d,
      lado = 0,
      sube = 0,
      rapidez = 3.5;
    if (fase === 'GARAJE' || fase === 'MENU' || fase === 'TORNEO' || !j || !r) {
      az = Math.PI / 2 + (sinMovimiento ? 0.4 : t * 0.25);
      const lejano = fase === 'MENU'; // el menú enseña el estadio elegido; el garaje, la peonza
      // En vertical la cámara se aleja hasta quedar tras el muro: sube para verlo por encima
      el = lejano ? 0.5 : asp > 1 ? 0.42 : 0.8;
      d = (lejano ? 8 : 1.9) * Math.max(1, 1 / asp);
      o.set(0, altura(0, 0) + 0.16, 0);
      // La peonza queda en el hueco que deja el panel: a la izquierda, o arriba en vertical
      if (asp > 1) lado = (lejano ? 0.8 : 0.2) * asp;
      else sube = lejano ? -2.4 : -0.95;
    } else {
      const jx = ix(j) * E,
        jy = iy(j) * E,
        rx = ix(r) * E,
        ry = iy(r) * E,
        sep = Math.hypot(jx - rx, jy - ry);
      const cae = fase === 'FIN_RONDA' && G.ganoJ != null && OPC.v.zoom && G.tf < 1.4 ? (G.ganoJ ? r : j) : null;
      if (fase === 'REPETICION') {
        o.set((jx + rx) / 2, -0.3, (jy + ry) / 2);
        az = Math.PI / 2 + 0.7 + (sinMovimiento ? 0 : G.tf * 0.22);
        el = 0.62;
        d = Math.min(6, 2.6 + sep) * lejos;
        rapidez = 6;
      } else if (this.camara === 'CENITAL') {
        o.set(0, 0, 0);
        el = 1.5;
        d = 12.5 * Math.max(1, 1.15 / asp);
      } else {
        const m = fase === 'LANZAMIENTO' ? 0.4 : 0.62;
        o.set(((jx + rx) / 2) * m, -0.35, ((jy + ry) / 2) * m);
        el = 0.72;
        d = Math.min(8.6, 5 + sep * 0.62) * lejos;
      }
      if (cae) {
        const m = Math.min(1, (EST.radio * 1.2) / Math.max(1, Math.hypot(cae.x, cae.y)));
        o.set(cae.x * m * E, altura(cae.x * m, cae.y * m) + 0.1, cae.y * m * E);
        el = 0.5;
        d = 3.1 * Math.min(1.6, lejos);
        rapidez = 7;
      }
    }
    // Repetición, ronda nueva y garaje son cortes de plano: la cámara no viaja, aparece allí
    const corte = fase !== this.#fase && fase !== 'COMBATE' && !fase.startsWith('FIN');
    this.#fase = fase;
    const s = corte ? 1 : 1 - Math.exp(-rapidez * dt);
    v.az += Math.atan2(Math.sin(az - v.az), Math.cos(az - v.az)) * s;
    v.el += (el - v.el) * s;
    v.d += (d - v.d) * s;
    this.#der.set(Math.sin(v.az), 0, -Math.cos(v.az));
    this.#foco.lerp(o.addScaledVector(this.#der, lado).setY(o.y + sube), s);
    const f = this.#foco,
      c = Math.cos(v.el) * v.d;
    this.cam.position.set(f.x + Math.cos(v.az) * c, f.y + Math.sin(v.el) * v.d, f.z + Math.sin(v.az) * c);
    this.cam.lookAt(f);
    // La niebla empieza siempre detrás del estadio, aunque la cámara se aleje en vertical
    this.scene.fog.near = v.d + 3;
    this.scene.fog.far = v.d + 17;
    this.cam.translateX(FX.sx * 0.0035);
    this.cam.translateY(FX.sy * 0.0035);
  }

  pintar(dt, t) {
    this.#medir();
    if (this.#estadio !== EST) {
      this.#estadio = EST;
      if (this.arena) {
        this.scene.remove(this.arena);
        soltar(this.arena);
      }
      this.scene.add((this.arena = crearArena()));
    }
    const garaje = G.fase === 'GARAJE' || G.fase === 'MENU' || G.fase === 'TORNEO',
      j = G.fase === 'TORNEO' ? G.prevRival : garaje ? G.preview : G.j;
    this.vj.separar(G.fase === 'GARAJE' && G.cat < 4 ? G.cat : -1, dt);
    this.vj.mostrar(j, dt, t);
    this.vr.mostrar(garaje ? null : G.r, dt, t);
    this.fx.actualizar();

    const viva = !garaje && j?.estado === 'GIRANDO';
    this.marca.visible = viva;
    if (viva) this.marca.position.set(ix(j) * E, altura(ix(j), iy(j)) + 0.62 + 0.03 * Math.sin(t * 5), iy(j) * E);
    this.flecha.visible = G.fase === 'LANZAMIENTO';
    if (this.flecha.visible) {
      // Misma dirección que lanzarBey() para el lado izquierdo: ángulo elegido girado -30°
      const a = (G.angL * 70 * Math.PI) / 180 - Math.PI / 6,
        l = 0.45 + 0.75 * G.pot;
      this.flecha.position.set(j.x * E, altura(j.x, j.y) + 0.3, j.y * E);
      this.flecha.rotation.y = -a;
      this.flecha.children[0].scale.x = l;
      this.flecha.children[1].position.x = l + 0.08;
    }
    this.#camara(dt, t);
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.cam);
  }
}
