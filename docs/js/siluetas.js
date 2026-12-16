/**
 * Siluetas de los 12 animales de las peonzas (modelo.js, ANIMALES), dibujadas a mano para este
 * juego: trazos SVG en una caja de 100 × 100 que el render pinta como neón con Path2D. Sin imágenes
 * ni recursos de terceros.
 *
 * Cada animal es una lista de trazos; los que acaban en Z se rellenan un poco además de trazarse.
 * Datos puros (texto), así que se pueden comprobar en Node.
 */

/** Círculo como trazo SVG. */
const o = (x, y, r) => `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
/** Elipse como trazo SVG. */
const el = (x, y, rx, ry) => `M${x - rx} ${y} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0 Z`;
/** Corona de púas (melena, espinas): alterna radio exterior e interior entre dos ángulos. */
function puas(cx, cy, rExt, rInt, n, a0 = 0, a1 = 2 * Math.PI, cerrar = true) {
  const pts = [];
  for (let i = 0; i <= 2 * n; i++) {
    if (cerrar && i === 2 * n) break;
    const a = a0 + ((a1 - a0) * i) / (2 * n),
      r = i % 2 ? rExt : rInt;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return 'M' + pts.join(' L') + (cerrar ? ' Z' : '');
}

export const SILUETAS = {
  // ---- Ataque: depredadores, de frente y con el ceño fruncido
  León: [
    puas(50, 54, 47, 37, 14),
    'M50 28 C68 28 74 42 74 56 C74 71 63 82 50 82 C37 82 26 71 26 56 C26 42 32 28 50 28 Z',
    'M36 48 L46 52 M64 48 L54 52',
    'M44 62 L56 62 L50 69 Z',
    'M50 69 L50 73 M42 74 Q50 80 58 74',
  ],
  Tigre: [
    'M50 22 C72 22 84 38 84 55 C84 74 68 86 50 86 C32 86 16 74 16 55 C16 38 28 22 50 22 Z',
    'M25 33 L20 14 L39 25 M75 33 L80 14 L61 25',
    'M50 25 L50 37 M41 27 L44 37 M59 27 L56 37',
    'M17 52 L30 55 M18 63 L30 62 M83 52 L70 55 M82 63 L70 62',
    'M33 47 L44 52 M67 47 L56 52',
    'M45 62 L55 62 L50 68 Z',
    'M50 68 L50 72 M41 74 Q50 80 59 74',
  ],
  Pantera: [
    'M50 26 C68 26 78 40 78 56 C78 72 66 84 50 84 C34 84 22 72 22 56 C22 40 32 26 50 26 Z',
    'M27 39 L22 14 L43 29 M73 39 L78 14 L57 29',
    'M32 50 Q40 44 47 52 Q39 55 32 50 Z',
    'M68 50 Q60 44 53 52 Q61 55 68 50 Z',
    'M46 63 L54 63 L50 67 Z',
    'M38 71 Q50 81 62 71 M43 73 L45 82 L48 75 M57 73 L55 82 L52 75',
  ],
  // ---- Defensa: coraza o púas, de perfil
  Erizo: [
    puas(48, 64, 44, 30, 11, Math.PI * 1.02, Math.PI * 1.88, false),
    'M10 66 Q12 50 22 40 M78 46 Q90 56 96 62 Q88 70 72 72 Q42 82 10 66',
    o(77, 57, 2.5),
    o(96, 62, 2),
    'M30 77 L28 86 M58 77 L60 86',
  ],
  Armadillo: [
    'M12 70 Q14 30 54 30 Q82 32 84 62 Z',
    'M30 36 Q26 54 28 70 M44 31 Q40 50 42 70 M58 31 Q55 50 57 70 M72 38 Q69 54 71 66',
    'M84 60 L97 70 L82 74',
    'M80 52 L84 42 L87 54',
    o(89, 65, 1.8),
    'M12 70 L3 79 M26 70 L24 82 M66 70 L66 82',
  ],
  Pangolín: [
    'M8 78 Q4 40 44 30 Q76 26 88 54 L97 64 L84 66 Q74 76 56 78 Z',
    'M18 62 l7 -7 l7 7 l7 -7 l7 7 l7 -7 l7 7 l7 -7 l7 7',
    'M22 49 l7 -7 l7 7 l7 -7 l7 7 l7 -7 l7 7',
    'M34 38 l7 -6 l7 6 l7 -6 l7 6',
    o(88, 58, 1.8),
    'M30 78 L28 88 M62 78 L64 88',
  ],
  // ---- Resistencia: aguantan esfuerzos largos
  Tortuga: [
    'M14 66 Q16 28 50 26 Q84 28 86 66 Z',
    'M42 40 L58 40 L64 52 L58 64 L42 64 L36 52 Z',
    'M42 40 L35 29 M58 40 L65 29 M36 52 L15 54 M64 52 L85 54 M42 64 L40 66 M58 64 L60 66',
    'M86 58 Q98 50 98 61 Q98 70 86 68',
    o(92, 59, 1.8),
    'M24 66 L22 78 L32 78 L32 66 M66 66 L66 78 L76 78 L76 66 M14 63 L5 69',
  ],
  Lobo: [
    'M50 88 L36 72 L22 58 L19 32 L22 10 L38 28 L50 26 L62 28 L78 10 L81 32 L78 58 L64 72 Z',
    'M26 19 L28 33 M74 19 L72 33',
    'M33 46 L44 51 M67 46 L56 51',
    'M42 58 L50 78 L58 58',
    'M46 74 L54 74 L50 80 Z',
    'M22 58 L12 62 L24 64 M78 58 L88 62 L76 64',
  ],
  Camello: [
    'M8 52 Q12 44 21 44 Q29 20 38 42 Q46 20 56 42 Q64 46 70 40 L74 22 Q78 13 88 17 L95 22 L90 26 L82 26 L80 48 Q78 61 66 62 L24 62 Q12 62 8 52 Z',
    'M26 62 L24 90 M34 62 L36 90 M60 62 L58 90 M68 61 L70 90',
    o(84, 20, 1.6),
  ],
  // ---- Equilibrio: tranquilos hasta que los molestas
  Rinoceronte: [
    'M8 42 Q30 28 56 34 L72 30 L90 6 L85 34 L97 47 Q97 61 80 63 L56 67 Q30 73 10 63 Z',
    'M64 32 L70 18 L75 31',
    'M24 35 L19 20 L32 31',
    o(55, 46, 2.2),
    'M84 58 L95 54 M40 36 Q35 51 40 67',
  ],
  Hipopótamo: [
    'M30 46 Q28 21 50 21 Q72 21 70 46',
    o(29, 22, 5),
    o(71, 22, 5),
    o(41, 33, 3.5),
    o(59, 33, 3.5),
    'M30 44 Q12 50 13 66 Q14 87 50 87 Q86 87 87 66 Q88 50 70 44 Z',
    el(37, 58, 3, 4),
    el(63, 58, 3, 4),
    'M24 71 Q50 81 76 71 M33 75 L35 83 M67 75 L65 83',
  ],
  Abeja: [
    'M44 44 Q30 12 52 16 Q62 26 54 44 M58 44 Q66 10 81 21 Q82 34 64 45',
    el(56, 61, 26, 18),
    'M47 44 Q42 61 47 78 M61 43 Q56 61 61 79 M73 47 Q69 61 73 75',
    'M82 56 L96 61 L82 66',
    o(24, 58, 10),
    o(21, 56, 1.6),
    'M20 49 Q14 35 7 34 M27 48 Q29 34 36 31',
  ],
};
/**
 * Trazos de la silueta de un animal, o [] si no hay. hasOwn: "constructor" o "toString" no son
 * animales (SILUETAS hereda de Object y devolvería una función).
 */
export const siluetaDe = nombre => (typeof nombre === 'string' && Object.hasOwn(SILUETAS, nombre) ? SILUETAS[nombre] : []);
