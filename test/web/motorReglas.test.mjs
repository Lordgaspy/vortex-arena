import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cumple, explicar, inferir, validarBase } from '../../docs/js/motorReglas.js';

const R = (id, prioridad, si, entonces) => ({ id, prioridad, si, entonces, porque: id });
const mem = o => new Map(Object.entries(o));

test('condiciones: afirmación, negación por fallo e igualdad', () => {
  const m = mem({ a: true, b: false, c: 'X', n: 0 });
  assert.ok(cumple('a', m));
  assert.ok(!cumple('b', m), 'false no cuenta como cierto');
  assert.ok(cumple('!b', m) && cumple('!z', m), 'falso o ausente niegan');
  assert.ok(cumple('c=X', m) && !cumple('c=Y', m) && !cumple('z=X', m));
  assert.ok(cumple('n=0', m), 'compara como texto');
});

test('encadenamiento hacia delante: deriva en cadena hasta el punto fijo', () => {
  const base = [R('ab', 3, ['a'], { b: true }), R('bc', 2, ['b'], { c: true }), R('cd', 1, ['c'], { d: 'listo' })];
  const { memoria, traza } = inferir(base, { a: true });
  assert.equal(memoria.get('d'), 'listo');
  assert.deepEqual(traza.map(t => t.regla.id), ['ab', 'bc', 'cd']);
});

test('resolución de conflictos: prioridad, luego especificidad, luego orden', () => {
  assert.equal(inferir([R('baja', 1, [], { x: 'baja' }), R('alta', 2, [], { x: 'alta' })], {}).memoria.get('x'), 'alta');
  assert.equal(inferir([R('general', 1, ['a'], { x: 'g' }), R('especifica', 1, ['a', 'b'], { x: 'e' })], { a: 1, b: 1 }).memoria.get('x'), 'e');
  assert.equal(inferir([R('primera', 1, [], { x: 1 }), R('segunda', 1, [], { x: 2 })], {}).memoria.get('x'), 1);
});

test('memoria monótona y refracción: nada se sobrescribe y cada regla dispara una vez', () => {
  const { memoria, traza } = inferir([R('pisa', 9, [], { a: 'nuevo' }), R('otra', 1, [], { b: 1 })], { a: 'viejo' });
  assert.equal(memoria.get('a'), 'viejo');
  assert.deepEqual(traza.map(t => t.regla.id), ['otra']);
});

test('una conclusión @hecho copia el valor de otro hecho', () => {
  assert.equal(inferir([R('copia', 1, ['deseo'], { accion: '@deseo' })], { deseo: 'ATACAR' }).memoria.get('accion'), 'ATACAR');
});

test('validarBase detecta ids repetidos, conclusiones vacías y capas mal ordenadas', () => {
  assert.deepEqual(validarBase([R('ab', 2, ['a'], { b: 1 }), R('bc', 1, ['!b'], { c: 1 })]), []);
  const errores = validarBase([
    R('x', 1, [], { a: 1 }),
    R('x', 1, [], {}),
    R('usaB', 5, ['!b'], { c: 1 }),
    R('derivaB', 3, [], { b: 1 }),
    R('copia', 0, [], { d: '@a' }),
  ]).join('\n');
  assert.match(errores, /id repetido: x/);
  assert.match(errores, /x: sin conclusiones/);
  assert.match(errores, /usaB usa 'b' pero derivaB/);
  assert.match(errores, /copia copia 'a' sin exigirlo/);
});

test('sin estratificación la negación por fallo se equivocaría; con ella, no', () => {
  // `seguro` se deriva de `a`; `alarma` dice "si no es seguro". Mal ordenada dispara antes de tiempo.
  const mal = [R('alarma', 5, ['!seguro'], { alarma: true }), R('seguro', 1, ['a'], { seguro: true })],
    bien = [R('alarma', 1, ['!seguro'], { alarma: true }), R('seguro', 5, ['a'], { seguro: true })];
  assert.equal(inferir(mal, { a: true }).memoria.get('alarma'), true, 'el fallo que evita validarBase');
  assert.ok(validarBase(mal).length > 0);
  assert.equal(inferir(bien, { a: true }).memoria.has('alarma'), false);
  assert.deepEqual(validarBase(bien), []);
});

test('siempre termina: con refracción dispara como mucho una vez cada regla, y maxCiclos lo vigila', () => {
  const cadena = Array.from({ length: 20 }, (_, i) => R('r' + i, 20 - i, i ? ['h' + (i - 1)] : [], { ['h' + i]: true }));
  assert.equal(inferir(cadena, {}).traza.length, 20);
  assert.throws(() => inferir(cadena, {}, { maxCiclos: 10 }), /más de 10 ciclos/);
});

test('explicar escribe la regla en notación lógica', () => {
  assert.equal(explicar(R('r', 1, ['a', '!b', 'c=X'], { d: true, e: 'Y' })), 'r: a ∧ ¬b ∧ c=X ⇒ d, e=Y');
  assert.equal(explicar(R('def', 0, [], { x: 1 })), 'def: siempre ⇒ x=1');
});
