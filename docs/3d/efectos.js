/**
 * Chispas, ondas, destello de los golpes y animal de la habilidad en 3D. Las listas son las del juego
 * (FX, en js/reacciones.js): aquí solo se les da volumen. Funcionan igual en vivo y en la repetición.
 */
import * as THREE from 'three';
import { MAX_PARTICULAS } from '../js/efectos.js';
import { FX } from '../js/reacciones.js';
import { colorTipo } from '../js/accesibilidad.js';
import { texturaAnimal } from './peonza.js';
import { E, altura } from './medidas.js';

const SEG = 72,
  ONDAS = 8;

function halo() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'),
    r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,240,210,.55)');
  r.addColorStop(1, 'rgba(255,200,150,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class Efectos {
  grupo = new THREE.Group();
  #m = new THREE.Matrix4();
  #q = new THREE.Quaternion();
  #p = new THREE.Vector3();
  #v = new THREE.Vector3();
  #s = new THREE.Vector3();
  #c = new THREE.Color();
  #eje = new THREE.Vector3(1, 0, 0);

  constructor() {
    const mat = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.chispas = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(), MAX_PARTICULAS);
    this.chispas.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.chispas.setColorAt(0, this.#c); // crea el búfer de colores
    this.chispas.frustumCulled = false;
    this.chispas.count = 0;

    const g = new THREE.BufferGeometry(),
      ind = [],
      nv = ONDAS * (SEG + 1) * 2;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage));
    for (let o = 0; o < ONDAS; o++)
      for (let i = 0; i < SEG; i++) {
        const b = (o * (SEG + 1) + i) * 2;
        ind.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    g.setIndex(ind);
    this.ondas = new THREE.Mesh(g, Object.assign(mat(), { vertexColors: true }));
    this.ondas.frustumCulled = false;

    this.destello = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.luz = new THREE.PointLight('#ffe2b8', 0, 4, 1.4);
    this.animales = [0, 1].map(() => new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    this.grupo.add(this.chispas, this.ondas, this.destello, this.luz, ...this.animales);
  }

  actualizar() {
    this.#pintarChispas();
    this.#pintarOndas();
    this.animales.forEach((s, i) => {
      const a = FX.animales[i];
      s.visible = !!a;
      if (!a) return;
      const p = 1 - a.vida / a.vm;
      s.material.map = texturaAnimal(a.b.nombre, colorTipo(a.b.tipo) ?? '#ffffff', '');
      s.material.opacity = Math.min(1, p / 0.12, (1 - p) / 0.3);
      s.material.color.setScalar(1.7);
      s.scale.setScalar(0.65 + 0.35 * Math.min(1, p / 0.2));
      s.position.set(a.b.x * E, altura(a.b.x, a.b.y) + 0.75 + p * 0.25, a.b.y * E);
    });
  }
  #pintarChispas() {
    let n = 0,
      golpe = null;
    for (const p of FX.parts) {
      if (p.t === 'B') golpe = p;
      if (p.t !== 'C' || n >= MAX_PARTICULAS) continue;
      const v = p.vida / p.vm,
        alto = 0.25 + (p.tam - 1.5) * 1.3; // cada chispa sube según su tamaño, que ya es aleatorio
      this.#p.set(p.x * E, altura(p.x, p.y) + 0.2 + alto * 4 * v * (1 - v), p.y * E);
      this.#v.set(p.vx * E, (alto * 4 * (2 * v - 1)) / p.vm, p.vy * E);
      const largo = Math.min(0.3, 0.03 + this.#v.length() * 0.035);
      this.#q.setFromUnitVectors(this.#eje, this.#v.normalize());
      this.#s.set(largo, 0.004 * p.tam, 0.004 * p.tam);
      this.chispas.setMatrixAt(n, this.#m.compose(this.#p, this.#q, this.#s));
      this.chispas.setColorAt(n++, this.#c.set(p.c).multiplyScalar(3.2 * v));
    }
    this.chispas.count = n;
    this.chispas.instanceMatrix.needsUpdate = this.chispas.instanceColor.needsUpdate = true;
    this.destello.visible = !!golpe;
    this.luz.intensity = 0;
    if (golpe) {
      const v = golpe.vida / golpe.vm,
        f = Math.min(1, golpe.tam / 45);
      this.destello.position.set(golpe.x * E, altura(golpe.x, golpe.y) + 0.2, golpe.y * E);
      this.luz.position.copy(this.destello.position).y += 0.6;
      this.luz.intensity = 2.6 * f * v;
      this.destello.scale.setScalar(0.25 + 0.6 * f);
      this.destello.material.opacity = v;
      this.destello.material.color.setScalar(0.5 + 0.9 * f);
    }
  }
  #pintarOndas() {
    const pos = this.ondas.geometry.attributes.position,
      col = this.ondas.geometry.attributes.color,
      lista = FX.ondas.slice(-ONDAS);
    lista.forEach((o, k) => {
      const t = 1 - o.vida / o.vm,
        r = o.rm * (0.2 + 0.8 * Math.sqrt(t)),
        w = 7 * (1 - t) + 1;
      this.#c.set(o.c).multiplyScalar(2 * (1 - t));
      for (let i = 0; i <= SEG; i++)
        for (const j of [0, 1]) {
          const a = (i / SEG) * Math.PI * 2,
            x = o.x + Math.cos(a) * (r - w * j),
            y = o.y + Math.sin(a) * (r - w * j),
            v = (k * (SEG + 1) + i) * 2 + j;
          pos.setXYZ(v, x * E, altura(x, y) + 0.05, y * E);
          col.setXYZ(v, this.#c.r, this.#c.g, this.#c.b);
        }
    });
    this.ondas.geometry.setDrawRange(0, lista.length * SEG * 6);
    pos.needsUpdate = col.needsUpdate = true;
  }
}
