// =============================================================================
// hooks/useVersionNueva.ts — ¿Hay una versión nueva publicada de esta página?
//
// Una pestaña del panel abierta desde antes de publicar (o una fuente de LIVE Studio / OBS, que
// no se recargan solas) sigue con el código viejo en memoria: el panel viejo sube configuraciones
// sin las claves nuevas y el widget viejo no las entiende. Este hook vuelve a pedir la página
// cada cierto tiempo (sin caché) y compara el script principal (`assets/<nombre>-<huella>.js`,
// que cambia con cada build) con el que está corriendo. En desarrollo (sin `assets/`) nunca avisa.
// =============================================================================

import { useEffect, useState } from 'react';

/** El script principal de un documento (URL absoluta), o '' si no es un build. */
function scriptPrincipal(doc: Document, base: string): string {
  const src = doc.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute('src') || '';
  return /assets\//.test(src) ? new URL(src, base).href : '';
}

/** true si la página publicada ya trae otro script principal que el que está corriendo. */
export async function hayVersionNueva(): Promise<boolean> {
  const actual = scriptPrincipal(document, location.href);
  if (!actual) return false;
  try {
    const respuesta = await fetch(location.pathname, { cache: 'no-store' });
    if (!respuesta.ok) return false;
    const publicado = new DOMParser().parseFromString(await respuesta.text(), 'text/html');
    const nuevo = scriptPrincipal(publicado, location.href);
    return Boolean(nuevo) && nuevo !== actual;
  } catch {
    return false; // sin red: ya se verá en la próxima vuelta
  }
}

/** Revisa cada `cadaMs` (y al volver a la pestaña). Una vez que hay versión nueva, deja de revisar. */
export function useVersionNueva(cadaMs: number): boolean {
  const [nueva, setNueva] = useState(false);
  useEffect(() => {
    if (nueva) return undefined;
    let vivo = true;
    const revisar = (): void => { void hayVersionNueva().then((si) => { if (si && vivo) setNueva(true); }); };
    const alVolver = (): void => { if (document.visibilityState === 'visible') revisar(); };
    const id = setInterval(revisar, cadaMs);
    document.addEventListener('visibilitychange', alVolver);
    return () => { vivo = false; clearInterval(id); document.removeEventListener('visibilitychange', alVolver); };
  }, [cadaMs, nueva]);
  return nueva;
}
