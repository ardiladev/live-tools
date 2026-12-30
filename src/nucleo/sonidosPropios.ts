// =============================================================================
// nucleo/sonidosPropios.ts — Sonidos que sube la persona (los usan el panel y las Alertas)
//
// Como las fotos (nucleo/fotos.ts), un sonido NO viaja en la configuración del widget (máximo
// 20.000 bytes): va solo su id, y el widget lo busca:
//   1. en la copia de este navegador (localStorage "live-tools:sonido:<id>"), que deja el panel
//      al elegirlo: así la vista previa lo tiene al instante;
//   2. si no está, en Supabase (leer_sonido, ver supabase/sonidos.sql). Queda en memoria.
// El id cambia con cada sonido nuevo: una copia nunca queda vieja.
// =============================================================================

import { leerSonido, nubeActiva } from './nube';

export const CLAVE_SONIDO = 'live-tools:sonido:';
/** Lo que puede pesar el archivo (en base64 crece un tercio: cabe en el tope de sonidos.sql). */
export const MAX_BYTES_SONIDO = 300 * 1024;
/** Si no se encontró (el panel lo está subiendo, o no hay red), cuándo se vuelve a buscar. */
export const REINTENTO_SONIDO_MS = 30000;

/** ¿Tiene forma de id de sonido? */
export const esIdSonido = (id: unknown): id is string => typeof id === 'string' && /^[\w-]{8,64}$/.test(id);

export function sonidoLocal(id: string): string {
  try {
    return localStorage.getItem(CLAVE_SONIDO + id) || '';
  } catch {
    return '';
  }
}

/** Deja una copia en este navegador. Devuelve si se pudo (el almacenamiento puede estar lleno). */
export function guardarSonidoLocal(id: string, datos: string): boolean {
  try {
    localStorage.setItem(CLAVE_SONIDO + id, datos);
    return true;
  } catch {
    return false;
  }
}

export function olvidarSonidoLocal(id: string): void {
  try {
    localStorage.removeItem(CLAVE_SONIDO + id);
  } catch {
    // nada que hacer
  }
}

/** Los sonidos propios de un widget: los carga por adelantado y los reproduce. */
export function crearReproductor() {
  const datos = new Map<string, string>();
  let pedidos: string[] = [];
  let buscando = false;
  let reintento: ReturnType<typeof setTimeout> | undefined;
  let actual: HTMLAudioElement | undefined;

  async function buscar(): Promise<void> {
    if (buscando) return;
    buscando = true;
    clearTimeout(reintento);
    const estos = pedidos;
    for (const id of estos.filter((x) => !datos.has(x))) {
      const encontrado = sonidoLocal(id) || (nubeActiva() ? await leerSonido(id).catch(() => null) : null);
      if (encontrado?.startsWith('data:audio/')) datos.set(id, encontrado);
    }
    buscando = false;
    if (pedidos !== estos) { // cambió la configuración mientras buscaba
      void buscar();
      return;
    }
    if (pedidos.some((id) => !datos.has(id))) reintento = setTimeout(() => { void buscar(); }, REINTENTO_SONIDO_MS);
  }

  return {
    /** Los ids que usa la configuración: carga los que falten y suelta los demás. */
    preparar(ids: readonly string[]): void {
      pedidos = [...new Set(ids)];
      for (const id of datos.keys()) if (!pedidos.includes(id)) datos.delete(id);
      clearTimeout(reintento);
      if (pedidos.some((id) => !datos.has(id))) void buscar();
    },
    /** Reproduce el sonido (corta el anterior). Si todavía no está o el navegador no puede, llama `siFalla`. */
    tocar(id: string, volumen: number, siFalla: () => void): void {
      const fuente = datos.get(id);
      actual?.pause();
      actual = undefined;
      if (!fuente) {
        siFalla();
        return;
      }
      const audio = new Audio(fuente);
      actual = audio;
      audio.volume = Math.min(1, Math.max(0, volumen));
      audio.play().catch(() => { if (actual === audio) siFalla(); });
    },
  };
}
