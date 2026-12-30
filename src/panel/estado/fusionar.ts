// =============================================================================
// panel/estado/fusionar.ts — Unir los cambios de dos ordenadores con la misma cuenta (puro)
//
// Se comparan las dos versiones con la última que ambos tenían (`base`): lo que cambió uno solo se
// toma de quien lo cambió; si los dos cambiaron lo mismo, gana este ordenador. Se compara clave por
// clave dentro de los objetos (cada widget, cada regalo…); las listas van enteras.
// =============================================================================

type Objeto = Record<string, unknown>;
const esObjeto = (v: unknown): v is Objeto => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Igualdad profunda sin mirar el orden de las claves (Postgres las reordena). `undefined` = no está. */
export function iguales(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => iguales(v, b[i]));
  if (!esObjeto(a) || !esObjeto(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => iguales(a[k], b[k]));
}

export function fusionar(base: unknown, local: unknown, remoto: unknown): unknown {
  if (iguales(local, remoto) || iguales(remoto, base)) return local;
  if (iguales(local, base)) return remoto;
  if (!esObjeto(local) || !esObjeto(remoto)) return local;
  const antes = esObjeto(base) ? base : {};
  const unido: Objeto = {};
  for (const k of new Set([...Object.keys(remoto), ...Object.keys(local)])) {
    const v = fusionar(antes[k], local[k], remoto[k]);
    if (v !== undefined) unido[k] = v; // undefined = alguien lo borró
  }
  return unido;
}
