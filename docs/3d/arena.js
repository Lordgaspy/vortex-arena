/** Estadio 3D: cuenco metálico, muro con troneras, líneas de neón y suelo del pabellón. */
import * as THREE from 'three';
import { EST } from '../js/modelo.js';
import { E, MURO, SUELO, altura } from './medidas.js';

const TAU = Math.PI * 2;
/** Color por encima de 1: es lo que recoge el brillo (bloom). */
export const neon = (color, k = 2.5) => new THREE.Color(color).multiplyScalar(k);

function lienzo(lado, pintar) {
  const c = document.createElement('canvas');
  c.width = c.height = lado;
  pintar(c.getContext('2d'), lado);
  return c;
}
function textura(canvas, color = true) {
  const t = new THREE.CanvasTexture(canvas);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Arañazos circulares: varían la rugosidad para que el metal no parezca plástico. */
export function rayado(lado = 512, trazos = 900) {
  return textura(
    lienzo(lado, (g, n) => {
      g.fillStyle = 'rgb(255,150,255)'; // el canal verde es la rugosidad
      g.fillRect(0, 0, n, n);
      for (let i = 0; i < trazos; i++) {
        const v = 95 + Math.random() * 130,
          a = Math.random() * TAU;
        g.strokeStyle = `rgba(255,${v | 0},255,.35)`;
        g.lineWidth = 0.5 + Math.random() * 1.6;
        g.beginPath();
        g.arc(n / 2, n / 2, Math.random() * n * 0.72, a, a + 0.15 + Math.random() * 1.3);
        g.stroke();
      }
    }),
    false,
  );
}

/** Cuenco: rejilla polar con la altura de `medidas.js`, así que coincide con donde se apoyan las peonzas. */
function cuenco() {
  const nr = 56,
    na = 240,
    pos = [0, altura(0, 0), 0],
    uv = [0.5, 0.5],
    ind = [];
  for (let i = 1; i <= nr; i++)
    for (let k = 0; k < na; k++) {
      const a = (k / na) * TAU,
        u = i / nr,
        x = Math.cos(a) * EST.radio * u,
        y = Math.sin(a) * EST.radio * u;
      pos.push(x * E, altura(x * 0.9999, y * 0.9999), y * E);
      uv.push(0.5 + (Math.cos(a) * u) / 2, 0.5 - (Math.sin(a) * u) / 2);
    }
  const v = (i, k) => (i === 0 ? 0 : 1 + (i - 1) * na + (k % na));
  for (let k = 0; k < na; k++) {
    ind.push(0, v(1, k + 1), v(1, k));
    for (let i = 1; i < nr; i++) ind.push(v(i, k), v(i, k + 1), v(i + 1, k), v(i, k + 1), v(i + 1, k + 1), v(i + 1, k));
  }
  return geometria(pos, ind, uv);
}
function geometria(pos, ind, uv) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ind);
  g.computeVertexNormals();
  return g;
}
/**
 * Barre un perfil [[r, y], ...] entre dos ángulos. Cada tramo del perfil lleva sus propios vértices
 * para que las aristas queden vivas; con `tapas` se cierran los extremos.
 */
function barrido(perfil, a0, a1, tapas = true) {
  const n = Math.max(2, Math.ceil((a1 - a0) / 0.035)),
    pos = [],
    ind = [];
  for (let s = 0; s < perfil.length - 1; s++) {
    const base = pos.length / 3;
    for (let k = 0; k <= n; k++) {
      const a = a0 + ((a1 - a0) * k) / n;
      for (const [r, y] of [perfil[s], perfil[s + 1]]) pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
    }
    for (let k = 0; k < n; k++) {
      const b = base + k * 2;
      ind.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  if (tapas)
    for (const a of [a0, a1]) {
      const base = pos.length / 3;
      for (const [r, y] of perfil) pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      for (let i = 1; i < perfil.length - 1; i++) ind.push(base, base + i, base + i + 1);
    }
  return geometria(pos, ind);
}

/** Dibujo del suelo del cuenco: chapa oscura con paneles (color) y anillos encendidos (emisión). */
function mapasCuenco(col) {
  const N = 2048,
    m = N / 2;
  const color = lienzo(N, g => {
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, '#4d5677');
    gr.addColorStop(0.55, '#333b58');
    gr.addColorStop(1, '#242b45');
    g.fillStyle = gr;
    g.fillRect(0, 0, N, N);
    g.strokeStyle = 'rgba(5,7,16,.75)';
    g.lineWidth = 5;
    for (const u of [0.2, 0.46, 0.78]) {
      g.beginPath();
      g.arc(m, m, m * u, 0, TAU);
      g.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24,
        r0 = i % 2 ? 0.46 : 0.2;
      g.beginPath();
      g.moveTo(m + Math.cos(a) * m * r0, m + Math.sin(a) * m * r0);
      g.lineTo(m + Math.cos(a) * m * 0.78, m + Math.sin(a) * m * 0.78);
      g.stroke();
    }
  });
  const luz = lienzo(N, g => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, N, N);
    g.strokeStyle = col;
    for (const [u, w, a] of [
      [0.055, 7, 0.9],
      [0.2, 4, 0.5],
      [0.775, 7, 0.8],
    ]) {
      g.globalAlpha = a;
      g.lineWidth = w;
      g.beginPath();
      g.arc(m, m, m * u, 0, TAU);
      g.stroke();
    }
    g.globalAlpha = 0.45;
    g.lineWidth = 15;
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12 + 0.06;
      g.beginPath();
      g.arc(m, m, m * 0.46, a, a + TAU / 12 - 0.12);
      g.stroke();
    }
  });
  return { map: textura(color), emissiveMap: textura(luz) };
}

/** Suelo del pabellón: se funde con el fondo hacia fuera. */
function pabellon(fondo) {
  const g = new THREE.CircleGeometry(26, 64);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#1a1f38', metalness: 0.3, roughness: 0.75 }));
  m.position.y = SUELO;
  m.receiveShadow = true;
  const aro = new THREE.Mesh(
    new THREE.RingGeometry(5.2, 5.26, 128).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: neon(fondo, 0.7) }),
  );
  aro.position.y = SUELO + 0.01;
  return [m, aro];
}

/** Construye el estadio activo (EST). Se llama otra vez al cambiar de estadio. */
export function crearArena() {
  const grupo = new THREE.Group(),
    R = EST.radio * E,
    rug = rayado();
  const chapa = new THREE.MeshStandardMaterial({
    ...mapasCuenco(EST.col),
    metalness: 0.4, // con más metal el suelo apenas recibe luz difusa y no se ven las sombras
    roughness: 0.62,
    roughnessMap: rug,
    emissive: '#ffffff',
    emissiveIntensity: 0.9,
  });
  const suelo = new THREE.Mesh(cuenco(), chapa);
  suelo.receiveShadow = true;
  grupo.add(suelo);

  const acero = new THREE.MeshStandardMaterial({ color: '#59628a', metalness: 0.65, roughness: 0.38, side: THREE.DoubleSide }),
    oscuro = new THREE.MeshStandardMaterial({ color: '#20253f', metalness: 0.7, roughness: 0.5, side: THREE.DoubleSide }),
    luzMuro = new THREE.MeshBasicMaterial({ color: neon(EST.col, 1.5), side: THREE.DoubleSide }),
    luzSalida = new THREE.MeshBasicMaterial({ color: neon('#ff2244', 1.5), side: THREE.DoubleSide });
  const poner = (geo, mat, sombra = false) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = sombra;
    grupo.add(m);
  };
  const s = [...EST.salidas].sort((a, b) => a - b);
  s.forEach((ang, i) => {
    const sig = i + 1 < s.length ? s[i + 1] : s[0] + TAU,
      a0 = ang + EST.semi,
      a1 = sig - EST.semi;
    // Tramo de muro entre dos troneras
    poner(
      barrido([[R, 0.18], [R + 0.03, 0.34], [R + 0.1, 0.4], [R + 0.4, 0.4], [R + MURO, 0.2], [R + MURO, SUELO], [R, SUELO]], a0, a1),
      acero,
      true,
    );
    poner(barrido([[R + 0.14, 0.41], [R + 0.17, 0.425], [R + 0.2, 0.41]], a0 + 0.02, a1 - 0.02), luzMuro);
    poner(barrido([[R + MURO + 0.005, 0.06], [R + MURO + 0.005, 0.02]], a0 + 0.02, a1 - 0.02, false), luzMuro);
    // Tronera: rampa de salida con el borde rojo y los marcos de los muros encendidos
    const b0 = ang - EST.semi,
      b1 = ang + EST.semi;
    poner(barrido([[R, 0], [R + MURO, -0.16], [R + MURO, SUELO], [R, SUELO]], b0, b1), oscuro, true);
    poner(barrido([[R + 0.02, 0.006], [R + 0.07, -0.006]], b0, b1, false), luzSalida);
    for (const [u, v] of [[0.24, 0.29], [0.42, 0.47]])
      poner(barrido([[R + u, 0.006 - u * 0.267], [R + v, 0.006 - v * 0.267]], ang - EST.semi * 0.6, ang + EST.semi * 0.6, false), luzSalida);
  });
  grupo.add(...pabellon(EST.col));
  return grupo;
}
/** Libera la memoria de vídeo de un estadio que ya no se usa. */
export function soltar(grupo) {
  grupo.traverse(o => {
    o.geometry?.dispose();
    if (o.material) {
      for (const k of ['map', 'emissiveMap', 'roughnessMap']) o.material[k]?.dispose();
      o.material.dispose();
    }
  });
}
