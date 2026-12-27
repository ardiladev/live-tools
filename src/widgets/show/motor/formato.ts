// =============================================================================
// widgets/show/motor/formato.ts — Números, relojes y colores del «Show por rondas»
// (port 1:1 de aurea-tools, apps/web/src/comun/formato.ts)
// =============================================================================

/** 1050 → «1.050»; 2.5 → «2,5». */
export function fmt(n: number): string {
  const entero = Math.round(n);
  if (Math.abs(n - entero) > 0.001) return n.toFixed(1).replace('.', ',');
  return String(entero).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Para insignias pequeñas: 950 → «950»; 1250 → «1,3K»; 23400 → «23K». */
export function corto(n: number): string {
  const v = Math.round(n);
  if (v < 1000) return String(v);
  if (v < 10_000) return `${(v / 1000).toFixed(1).replace('.', ',').replace(',0', '')}K`;
  return `${Math.round(v / 1000)}K`;
}

/** Milisegundos → «m:ss» (redondea hacia arriba, como un reloj de cuenta atrás). */
export function reloj(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Separa posiciones (ordenadas) para que no se monten, sin salirse de [min, max]. */
export function relajar(xs: number[], separacion: number, min: number, max: number): number[] {
  const pos = [...xs];
  for (let vuelta = 0; vuelta < 80; vuelta++) {
    let movio = false;
    for (let i = 1; i < pos.length; i++) {
      if (pos[i]! - pos[i - 1]! < separacion - 0.01) {
        const medio = (pos[i]! + pos[i - 1]!) / 2;
        pos[i - 1] = medio - separacion / 2;
        pos[i] = medio + separacion / 2;
        movio = true;
      }
    }
    for (let i = 0; i < pos.length; i++) pos[i] = Math.min(Math.max(pos[i]!, min), max);
    if (!movio) break;
  }
  return pos;
}

/** Una versión más clara del color, para los degradados de las barras. */
export function aclarar(hex: string, cuanto = 0.35): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * cuanto));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

export function iniciales(nombre: string): string {
  const limpio = nombre.replace(/[^\p{L}\p{N} ._-]/gu, '').trim();
  const partes = limpio.split(/[\s._-]+/).filter(Boolean);
  if (partes.length >= 2) return (partes[0]![0]! + partes[1]![0]!).toUpperCase();
  return (limpio.slice(0, 2) || '?').toUpperCase();
}

/** Un número estable a partir de un texto (para colores y confeti que no cambian al recargar). */
export function hash(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
