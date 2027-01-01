/**
 * Peonza 3D montada con las cuatro piezas reales del juego (núcleo, anillo, disco y punta). La forma
 * del anillo es la misma que en 2D (render/peonza.js) para que el choque se vea donde lo calcula la
 * física. Las medidas van en radios de la peonza y el grupo se escala.
 */
import * as THREE from 'three';
import { ampT, habActiva, ratio } from '../js/modelo.js';
import { colorTipo } from '../js/accesibilidad.js';
import { G } from '../js/partida.js';
import { siluetaDe } from '../js/siluetas.js';
import { iang, ix, iy } from '../js/render/interpolacion.js';
import { neon, rayado } from './arena.js';
import { E, altura, sueloEn } from './medidas.js';

const TAU = Math.PI * 2,
  GRAVEDAD = 7.5,
  ARRIBA = new THREE.Vector3(0, 1, 0);
let rug = null;

/** Silueta del animal como textura; la usan el núcleo y la aparición de la habilidad. */
const animales = new Map();
export function texturaAnimal(nombre, color, fondo) {
  const clave = nombre + color + fondo;
  if (animales.has(clave)) return animales.get(clave);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (fondo) {
    g.fillStyle = fondo;
    g.fillRect(0, 0, 256, 256);
  }
  g.translate(128, 128);
  g.scale(1.75, 1.75);
  g.translate(-50, -50);
  g.strokeStyle = color;
  g.lineWidth = 5;
  g.lineJoin = g.lineCap = 'round';
  for (const d of siluetaDe(nombre)) g.stroke(new Path2D(d));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  animales.set(clave, t);
  return t;
}

function formaCuchilla(est) {
  const s = new THREE.Shape(),
    p = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
  if (est === 'ATAQUE') {
    s.moveTo(...p(0.48, -0.55));
    s.lineTo(...p(1.06, -0.18));
    s.quadraticCurveTo(1.14, 0.22, ...p(0.86, 0.6));
    s.quadraticCurveTo(0.552, 0.36, ...p(0.48, 0.75));
  } else if (est === 'DEFENSA') {
    s.moveTo(...p(0.5, -0.46));
    for (let i = 0; i <= 6; i++) s.lineTo(...p(0.97, -0.44 + (0.88 * i) / 6));
    s.lineTo(...p(0.5, 0.46));
  } else s.absellipse(0.64, 0, 0.34, 0.33, 0, TAU);
  s.closePath();
  return s;
}
const torno = pts => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 48);

const PUNTAS = {
  ATAQUE: [[0, 0], [0.13, 0], [0.16, 0.04], [0.17, 0.2], [0.34, 0.4], [0, 0.4]],
  DEFENSA: [[0, 0], [0.07, 0.015], [0.13, 0.06], [0.15, 0.13], [0.12, 0.22], [0.34, 0.4], [0, 0.4]],
  RESISTENCIA: [[0, 0], [0.02, 0.01], [0.09, 0.2], [0.3, 0.4], [0, 0.4]],
};

/** Monta las piezas. Cada hijo de `giro` es una pieza suelta: en el estallido sale volando por su lado. */
function montar(b, giro) {
  rug ??= rayado(256, 420);
  const { NUCLEO: n, ANILLO: a, DISCO: d, PUNTA: p } = b.piezas,
    metal = (color, roughness, metalness = 0.95) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness, roughnessMap: rug });
  const pieza = (...mallas) => {
    const g = new THREE.Group();
    for (const m of mallas) {
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
    giro.add(g);
    return g;
  };
  pieza(new THREE.Mesh(torno(PUNTAS[p.estilo]), metal(p.color, 0.75, 0.35)));

  // Disco de peso: acero torneado con un punto del color de la pieza, y muescas para que se vea girar
  const acero = metal(new THREE.Color('#c3cadb').lerp(new THREE.Color(d.color), 0.35), 0.42);
  const disco = new THREE.Mesh(torno([[0.2, 0.34], [0.76, 0.34], [0.85, 0.4], [0.85, 0.5], [0.78, 0.56], [0.3, 0.58]]), acero);
  const muescas = Array.from({ length: 6 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.17), metal('#1c2136', 0.8, 0.5));
    m.position.set(Math.cos((i * TAU) / 6) * 0.82, 0.45, Math.sin((i * TAU) / 6) * 0.82);
    m.rotation.y = (-i * TAU) / 6;
    return m;
  });
  pieza(disco, ...muescas);

  // Anillo: pintura metalizada, una pieza por cuchilla
  const geo = new THREE.ExtrudeGeometry(formaCuchilla(a.estilo), {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0.77, 0);
  const pintura = metal(a.color, 0.4, 0.75),
    cuantas = { ATAQUE: 3, DEFENSA: 6, RESISTENCIA: 4 }[a.estilo];
  for (let i = 0; i < cuantas; i++) pieza(new THREE.Mesh(geo, pintura)).rotation.y = (i * TAU) / cuantas;

  // Núcleo: cúpula con el animal encendido
  const col = colorTipo(b.tipo) ?? n.color;
  const cupula = new THREE.Mesh(torno([[0, 0.55], [0.5, 0.55], [0.5, 0.82], [0.44, 0.92], [0.36, 0.93], [0.36, 0.9], [0, 0.9]]), metal(n.color, 0.36, 0.85));
  const tapa = new THREE.Mesh(
    new THREE.CircleGeometry(0.36, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: texturaAnimal(b.nombre, col, '#0a0c1a'), color: neon('#ffffff', 1.2) }),
  );
  tapa.position.y = 0.905;
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.022, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: neon(col, 1.6) }));
  aro.position.y = 0.935;
  pieza(cupula, tapa, aro);
}

const aditivo = (color, opacity) =>
  new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

/** Dibuja una peonza de la partida. `mostrar(b, dt)` la coloca según su estado en la física. */
export class VistaPeonza {
  grupo = new THREE.Group();
  #inclina = new THREE.Group();
  #giro = new THREE.Group();
  #clave = '';
  #b = null;
  #estado = '';
  #caida = 0;
  #dirCaida = 0;
  #trozos = [];
  #abierta = [0, 0, 0, 0];
  #prec = 0;
  #tFuera = 0;
  #estela;
  #n = new THREE.Vector3();
  #q = new THREE.Quaternion();
  #p = new THREE.Vector3();

  /** `color` del aro del suelo: cian el jugador y magenta el rival, que pueden llevar la misma peonza. */
  constructor(color) {
    this.grupo.add(this.#inclina);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.03, 6, 56).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: neon(color, 1.3) }));
    aro.position.y = 0.2;
    this.aro = aro;
    this.grupo.add(aro);
    this.#inclina.add(this.#giro);
    this.difumina = new THREE.Mesh(new THREE.RingGeometry(0.5, 1.08, 48).rotateX(-Math.PI / 2), aditivo('#fff', 0));
    this.difumina.position.y = 0.72;
    this.#inclina.add(this.difumina);
    this.escudo = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), aditivo('#2ee6a8', 0.16));
    this.escudo.add(new THREE.LineSegments(new THREE.EdgesGeometry(this.escudo.geometry), new THREE.LineBasicMaterial({ color: neon('#2ee6a8', 2) })));
    this.escudo.position.y = 0.5;
    this.embestida = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.05, 8, 48).rotateX(Math.PI / 2), aditivo(neon('#ff3b5c', 3), 1));
    this.embestida.position.y = 0.6;
    this.renacer = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 3, 40, 1, true), aditivo(neon('#ffb627', 1.2), 0.4));
    this.renacer.position.y = 1.5;
    this.grupo.add(this.escudo, this.embestida, this.renacer);
    this.luz = new THREE.PointLight('#fff', 0, 2, 1.5);
    this.luz.position.y = 2.6;
    this.grupo.add(this.luz);
    this.#estela = crearEstela();
    this.estela = this.#estela.malla;
  }

  #cambiar(b) {
    // El color del tipo entra en la clave: cambia con la paleta para daltonismo
    const clave = Object.values(b.piezas).map(p => p.nombre).join() + colorTipo(b.tipo);
    if (clave !== this.#clave) {
      this.#clave = clave;
      this.#giro.traverse(o => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      this.#giro.clear();
      montar(b, this.#giro);
      this.grupo.scale.setScalar(b.radio * E);
      this.difumina.material.color.set(b.piezas.ANILLO.color);
      this.luz.color.set(colorTipo(b.tipo) ?? b.piezas.NUCLEO.color);
    }
    this.#b = b;
    this.#recomponer();
    // Al volver de la repetición la peonza llega ya rota o caída: no se repite el estallido ni la caída
    this.#estado = b.estado;
    this.#giro.visible = b.estado !== 'ESTALLADA';
    if (b.estado === 'PARADA') this.#caida = 1;
  }
  #recomponer() {
    this.#giro.visible = true;
    this.#trozos = [];
    this.#caida = 0;
    for (const p of this.#giro.children) {
      p.position.set(0, 0, 0);
      p.rotation.x = p.rotation.z = 0;
      p.visible = true;
    }
    // Las cuchillas (hijos 2 a penúltimo) recuperan su sitio alrededor del eje
    const cuch = this.#giro.children.slice(2, -1);
    cuch.forEach((c, i) => c.rotation.set(0, (i * TAU) / cuch.length, 0));
  }
  #estallar(b) {
    const r = b.radio * E;
    this.#trozos = this.#giro.children.map((pieza, i) => {
      const a = (i / this.#giro.children.length) * TAU + Math.random(),
        v = 1 + Math.random() * 2.2;
      return {
        pieza,
        v: new THREE.Vector3((Math.cos(a) * v + b.vx * E * 0.3) / r, (2 + Math.random() * 2) / r, (Math.sin(a) * v + b.vy * E * 0.3) / r),
        w: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(22),
      };
    });
    this.#inclina.quaternion.identity();
    this.#giro.rotation.y = 0;
  }
  #moverTrozos(b, dt) {
    const r = b.radio * E,
      y0 = this.grupo.position.y;
    for (const { pieza, v, w } of this.#trozos) {
      v.y -= (GRAVEDAD / r) * dt;
      pieza.position.addScaledVector(v, dt);
      pieza.rotation.x += w.x * dt;
      pieza.rotation.y += w.y * dt;
      pieza.rotation.z += w.z * dt;
      const piso = (sueloEn(b.x + (pieza.position.x * r) / E, b.y + (pieza.position.z * r) / E) - y0) / r - 0.3;
      if (pieza.position.y < piso) {
        pieza.position.y = piso;
        v.y = Math.abs(v.y) * 0.35;
        v.x *= 0.7;
        v.z *= 0.7;
        w.multiplyScalar(0.55);
      }
    }
  }

  /** Garaje: abre la peonza por la pieza elegida (índice de CAT, -1 = cerrada) para que se vea cuál es. */
  separar(cat, dt) {
    const hijos = this.#giro.children;
    if (this.#trozos.length || !hijos.length) return;
    // De abajo arriba: punta (3), disco (2), anillo (1) y núcleo (0)
    for (let c = 0; c < 4; c++) {
      const meta = cat < 0 || c > cat ? 0 : c === cat ? 0.16 : 0.34;
      this.#abierta[c] += (meta - this.#abierta[c]) * (1 - Math.exp(-9 * dt));
    }
    hijos.forEach((h, i) => (h.position.y = this.#abierta[i === 0 ? 3 : i === 1 ? 2 : i === hijos.length - 1 ? 0 : 1]));
  }

  mostrar(b, dt, t) {
    this.grupo.visible = this.estela.visible = !!b;
    if (!b) return;
    if (b !== this.#b) this.#cambiar(b);
    if (b.estado !== this.#estado) {
      if (b.estado === 'GIRANDO') this.#recomponer();
      if (b.estado === 'PARADA') this.#dirCaida = this.#prec;
      if (b.estado === 'ESTALLADA') this.#estallar(b);
      this.#estado = b.estado;
      this.#tFuera = 0;
    }
    // El invitado online no recibe ni la precesión ni el tiempo fuera: la vista lleva los suyos
    this.#prec += dt * (5 + 9 * ampT(b));
    this.#tFuera = Math.max(b.tFuera, G.online ? this.#tFuera + dt : 0);
    const x = ix(b),
      y = iy(b),
      rt = ratio(b),
      fuera = b.estado === 'FUERA',
      rota = b.estado === 'ESTALLADA';
    let h = altura(x, y);
    if (fuera) h = Math.max(sueloEn(x, y), h + 1.9 * this.#tFuera - (GRAVEDAD / 2) * this.#tFuera ** 2);
    this.grupo.position.set(x * E, h, y * E);

    if (rota) this.#moverTrozos(b, dt);
    else {
      this.#giro.rotation.y = -iang(b);
      this.#inclinar(b, x, y, dt);
    }
    this.difumina.material.opacity = rota ? 0 : 0.2 * rt;
    this.luz.intensity = rota ? 0 : 0.1 + 0.3 * rt;
    this.aro.visible = !rota && !fuera;
    this.escudo.visible = habActiva(b, 'ESCUDO');
    this.escudo.rotation.y = t * 1.5;
    this.embestida.visible = habActiva(b, 'EMBESTIDA');
    this.embestida.scale.setScalar(1 + 0.14 * Math.sin(t * 30));
    this.renacer.visible = habActiva(b, 'RENACER');
    this.renacer.material.opacity = 0.4 * Math.min(1, b.esp / 0.8);
    this.#estela.pintar(b, x, y, rt);
  }
  /** Pendiente del cuenco + inercia al correr + tambaleo al perder giro + caída sobre el canto. */
  #inclinar(b, x, y, dt) {
    const d = 6,
      amp = ampT(b),
      dentro = b.estado !== 'FUERA',
      n = this.#n.set(0, 1, 0);
    if (dentro) {
      n.x = (-(altura(x + d, y) - altura(x - d, y)) / (2 * d * E)) * 0.85;
      n.z = (-(altura(x, y + d) - altura(x, y - d)) / (2 * d * E)) * 0.85;
    }
    this.aro.quaternion.setFromUnitVectors(ARRIBA, this.#p.copy(n).normalize()); // sigue la pendiente, no el tambaleo
    n.x += b.vx * 0.00035;
    n.z += b.vy * 0.00035;
    let ang = 0.025 + 0.32 * amp,
      dir = this.#prec;
    if (b.estado === 'PARADA') {
      this.#caida = Math.min(1, this.#caida + dt * 2.2);
      const c = this.#caida;
      ang = 0.34 + 0.16 * c + 0.05 * Math.sin(c * 16) * (1 - c); // el canto toca el suelo a ~0,5 rad
      dir = this.#dirCaida;
    } else if (!dentro) {
      ang = Math.min(1.4, this.#tFuera * 2.2);
      dir = Math.atan2(b.vy, b.vx);
    }
    n.x += Math.cos(dir) * Math.tan(ang);
    n.z += Math.sin(dir) * Math.tan(ang);
    this.#inclina.quaternion.copy(this.#q.setFromUnitVectors(ARRIBA, n.normalize()));
  }
}

/** Cinta de luz detrás de la peonza, pegada al cuenco: centro brillante y bordes transparentes. */
function crearEstela() {
  const N = 24,
    pos = new Float32Array(N * 9),
    color = new Float32Array(N * 9),
    ind = [];
  for (let i = 0; i < N - 1; i++)
    for (const k of [0, 1]) {
      const a = i * 3 + k;
      ind.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(ind);
  const mat = aditivo('#fff', 1);
  mat.vertexColors = true;
  const malla = new THREE.Mesh(g, mat);
  malla.frustumCulled = false;
  const c = new THREE.Color();
  return {
    malla,
    pintar(b, x, y, rt) {
      const e = b.estela,
        n = Math.min(N - 1, e.length / 2);
      if (n < 3 || b.estado === 'ESTALLADA' || b.estado === 'FUERA') return void g.setDrawRange(0, 0);
      c.set(colorTipo(b.tipo) ?? '#fff').multiplyScalar(0.25 + 1.9 * rt * rt);
      const px = i => (i === n ? x : e[i * 2]),
        py = i => (i === n ? y : e[i * 2 + 1]);
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          a = Math.max(0, i - 1),
          z = Math.min(n, i + 1);
        let dx = px(z) - px(a),
          dy = py(z) - py(a);
        const l = Math.hypot(dx, dy) || 1,
          w = b.radio * 0.75 * u;
        dx /= l;
        dy /= l;
        for (let k = 0; k < 3; k++) {
          const s = (k - 1) * w,
            X = px(i) - dy * s,
            Y = py(i) + dx * s,
            j = (i * 3 + k) * 3,
            f = k === 1 ? u * u : 0;
          pos[j] = X * E;
          pos[j + 1] = altura(X, Y) + 0.025;
          pos[j + 2] = Y * E;
          color[j] = c.r * f;
          color[j + 1] = c.g * f;
          color[j + 2] = c.b * f;
        }
      }
      g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
      g.setDrawRange(0, n * 12);
    },
  };
}
