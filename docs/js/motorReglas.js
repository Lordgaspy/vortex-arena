/**
 * Motor de inferencia genérico de encadenamiento hacia delante (forward chaining), sin nada del juego.
 *
 * Un sistema basado en conocimiento separa el QUÉ (la base de conocimiento: reglas declarativas)
 * del CÓMO (este motor, que las ejecuta). Las reglas son datos: se pueden listar, validar, explicar
 * y cambiar sin tocar el motor.
 *
 * Memoria de trabajo: un Map hecho → valor. Los hechos iniciales vienen de la percepción y las
 * reglas añaden hechos nuevos. Es MONÓTONA: un hecho, una vez puesto, no cambia. Así el resultado
 * no depende del orden en que se dispararon las reglas, solo de sus prioridades.
 *
 * Regla: { id, prioridad, si: [condición…], entonces: { hecho: valor }, porque }
 *  - Condiciones (todas tienen que cumplirse, es un Y lógico):
 *      'hecho'        el hecho existe y no es false
 *      '!hecho'       el hecho no existe o es false (negación por fallo)
 *      'hecho=valor'  el hecho vale exactamente eso (comparado como texto)
 *  - Conclusiones: un valor literal, o '@otro' para copiar el valor del hecho `otro`.
 *
 * Ciclo reconocer-actuar, hasta que no quede ninguna regla aplicable:
 *  1. Equiparación: el conjunto conflicto son las reglas cuyas condiciones se cumplen y que aún
 *     aportan algo (alguna conclusión sobre un hecho que no está en la memoria).
 *  2. Resolución de conflictos: gana la de mayor prioridad; a igual prioridad, la más específica
 *     (más condiciones); y si siguen empatadas, la primera de la base.
 *  3. Disparo: añade sus conclusiones a la memoria. Una regla dispara como mucho una vez
 *     (refracción).
 */

/** Evalúa una condición contra la memoria de trabajo. */
export function cumple(cond, memoria) {
  if (cond.startsWith('!')) {
    const v = memoria.get(cond.slice(1));
    return v === undefined || v === false;
  }
  const i = cond.indexOf('=');
  if (i > 0) return memoria.has(cond.slice(0, i)) && String(memoria.get(cond.slice(0, i))) === cond.slice(i + 1);
  const v = memoria.get(cond);
  return v !== undefined && v !== false;
}

/** Hecho del que depende una condición ('!a', 'a=b' y 'a' dependen de 'a'). */
export const hechoDe = cond => cond.replace(/^!/, '').split('=')[0];

const valor = (v, memoria) => (typeof v === 'string' && v.startsWith('@') ? memoria.get(v.slice(1)) : v);

/** true si la regla aportaría algo nuevo a la memoria. */
const aporta = (r, memoria) => Object.keys(r.entonces).some(h => !memoria.has(h));

/**
 * Ejecuta la base de reglas sobre los hechos iniciales. Devuelve { memoria, traza }: la memoria
 * final y la lista ordenada de reglas disparadas con las conclusiones que añadió cada una.
 */
export function inferir(reglas, hechos, { maxCiclos = 100 } = {}) {
  const memoria = new Map(Object.entries(hechos)),
    disparadas = new Set(),
    traza = [];
  for (let ciclo = 0; ciclo < maxCiclos; ciclo++) {
    // 1. Equiparación + 2. resolución de conflictos en una pasada
    let mejor = null;
    for (const r of reglas) {
      if (disparadas.has(r) || !aporta(r, memoria) || !r.si.every(c => cumple(c, memoria))) continue;
      if (!mejor || r.prioridad > mejor.prioridad || (r.prioridad === mejor.prioridad && r.si.length > mejor.si.length))
        mejor = r;
    }
    if (!mejor) return { memoria, traza };
    // 3. Disparo
    disparadas.add(mejor);
    const nuevos = {};
    for (const [h, v] of Object.entries(mejor.entonces))
      if (!memoria.has(h)) {
        nuevos[h] = valor(v, memoria);
        memoria.set(h, nuevos[h]);
      }
    traza.push({ regla: mejor, nuevos });
  }
  throw new Error(`inferir: más de ${maxCiclos} ciclos sin llegar a un punto fijo`);
}

/**
 * Comprueba que la base está bien formada antes de usarla (verificación de la base de conocimiento):
 *  - ids únicos, prioridades numéricas y conclusiones no vacías;
 *  - ESTRATIFICACIÓN: si una regla usa un hecho (afirmado, negado o comparado), toda regla que lo
 *    deriva tiene más prioridad. Así, cuando se evalúa una condición, el hecho ya está decidido y
 *    la negación por fallo no se equivoca por llegar antes de tiempo.
 * Devuelve la lista de problemas (vacía si está bien).
 */
export function validarBase(reglas) {
  const errores = [],
    ids = new Set();
  for (const r of reglas) {
    if (!r.id) errores.push('regla sin id');
    else if (ids.has(r.id)) errores.push(`id repetido: ${r.id}`);
    ids.add(r.id);
    if (typeof r.prioridad !== 'number') errores.push(`${r.id}: prioridad no numérica`);
    if (!r.entonces || !Object.keys(r.entonces).length) errores.push(`${r.id}: sin conclusiones`);
    if (!Array.isArray(r.si)) errores.push(`${r.id}: 'si' tiene que ser una lista`);
  }
  for (const r of reglas)
    for (const c of r.si ?? []) {
      const h = hechoDe(c);
      for (const q of reglas)
        if (h in (q.entonces ?? {}) && !(q.prioridad > r.prioridad))
          errores.push(`${r.id} usa '${h}' pero ${q.id}, que lo deriva, no tiene más prioridad`);
    }
  for (const r of reglas)
    for (const v of Object.values(r.entonces ?? {}))
      if (typeof v === 'string' && v.startsWith('@')) {
        const h = v.slice(1);
        if (!r.si.some(c => hechoDe(c) === h && !c.startsWith('!')))
          errores.push(`${r.id} copia '${h}' sin exigirlo en sus condiciones`);
      }
  return errores;
}

/** Texto de una regla para explicarla: "id: a ∧ ¬b ⇒ accion=X". */
export function explicar(r) {
  const si = r.si.length ? r.si.map(c => c.replace(/^!/, '¬')).join(' ∧ ') : 'siempre';
  const ent = Object.entries(r.entonces)
    .map(([h, v]) => (v === true ? h : `${h}=${v}`))
    .join(', ');
  return `${r.id}: ${si} ⇒ ${ent}`;
}
