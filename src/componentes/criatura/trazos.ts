// =============================================================================
// componentes/criatura/trazos.ts — Las formas (atributo `d` de SVG) con que se arman las criaturas
//
// Todo está en unidades del dibujo: x = 0 es el centro, y = 0 el piso y hacia arriba es negativo.
// =============================================================================

const r = (n: number): number => Math.round(n * 10) / 10;
type P = readonly [number, number];

/** Espejo automático: una silueta cerrada simétrica a partir de su mitad derecha. */
export const CABEZA = 'M0-54C40-54 66-30 66 3C66 35 36 48 0 48C-36 48-66 35-66 3C-66-30-40-54 0-54Z';
export const CABEZA_ANCHA = 'M0-48C44-48 76-28 76 4C76 34 42 48 0 48C-42 48-76 34-76 4C-76-28-44-48 0-48Z';

/** Cuerpo sentado: cuello en `ny` con medio ancho `tw`, base con medio ancho `bw`. */
export const cuerpo = (ny: number, tw: number, bw: number): string =>
  `M${-tw} ${ny}C${r(-tw - 3)} ${r(ny * 0.62)} ${-bw} ${r(ny * 0.55)} ${-bw} ${r(ny * 0.24)}C${-bw} 1 ${r(-bw * 0.6)} 3 0 3`
  + `C${r(bw * 0.6)} 3 ${bw} 1 ${bw} ${r(ny * 0.24)}C${bw} ${r(ny * 0.55)} ${r(tw + 3)} ${r(ny * 0.62)} ${tw} ${ny}Z`;

/** Una cinta que sigue una curva y se va afinando (cuernos, colas, mechones). */
export function cinta(p0: P, p1: P, p2: P, p3: P, ancho: number, punta = 0): string {
  const N = 10;
  const izq: string[] = [];
  const der: string[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const u = 1 - t;
    const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
    const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
    const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
    const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
    const largo = Math.hypot(dx, dy) || 1;
    const w = (ancho + (punta - ancho) * t) / 2;
    izq.push(`${r(x - (dy / largo) * w)} ${r(y + (dx / largo) * w)}`);
    der.unshift(`${r(x + (dy / largo) * w)} ${r(y - (dx / largo) * w)}`);
  }
  return `M${izq.join('L')}L${der.join('L')}Z`;
}

/** Pluma (o pétalo, u hoja) que sale del origen hacia la derecha. */
export const pluma = (l: number, w: number): string =>
  `M0 0C${r(l * 0.25)} ${r(-w)} ${r(l * 0.78)} ${r(-w)} ${l} 0C${r(l * 0.78)} ${r(w * 0.75)} ${r(l * 0.25)} ${r(w)} 0 0Z`;

/** Cola esponjosa de zorro (hacia arriba) y su punta clara. */
export const colaZorro = (l: number, w: number): string =>
  `M0 0C${r(-w * 0.5)} ${r(-l * 0.2)} ${r(-w)} ${r(-l * 0.42)} ${r(-w * 0.86)} ${r(-l * 0.68)}C${r(-w * 0.72)} ${r(-l * 0.9)} ${r(-w * 0.2)} ${r(-l * 0.93)} ${r(w * 0.12)} ${-l}`
  + `C${r(w * 0.72)} ${r(-l * 0.86)} ${r(w)} ${r(-l * 0.62)} ${r(w * 0.8)} ${r(-l * 0.4)}C${r(w * 0.66)} ${r(-l * 0.22)} ${r(w * 0.36)} ${r(-l * 0.12)} 0 0Z`;
export const puntaZorro = (l: number, w: number): string =>
  `M${r(-w * 0.86)} ${r(-l * 0.68)}C${r(-w * 0.72)} ${r(-l * 0.9)} ${r(-w * 0.2)} ${r(-l * 0.93)} ${r(w * 0.12)} ${-l}C${r(w * 0.6)} ${r(-l * 0.88)} ${r(w * 0.9)} ${r(-l * 0.72)} ${r(w * 0.9)} ${r(-l * 0.56)}`
  + `L${r(w * 0.46)} ${r(-l * 0.66)}L${r(w * 0.1)} ${r(-l * 0.56)}L${r(-w * 0.32)} ${r(-l * 0.68)}Z`;

/** Ala de dragón (la derecha): membrana con picos y los huesos. */
export function alaMembrana(l: number): { membrana: string; huesos: string } {
  const p = (x: number, y: number): string => `${r(x * l)} ${r(y * l)}`;
  return {
    membrana: `M0 0Q${p(0.16, -0.5)} ${p(0.46, -0.8)}Q${p(0.8, -0.98)} ${p(1.12, -0.86)}Q${p(0.92, -0.62)} ${p(1.16, -0.38)}Q${p(0.86, -0.3)} ${p(0.94, 0.04)}Q${p(0.62, -0.1)} ${p(0.52, 0.2)}Q${p(0.3, 0.02)} 0 ${r(l * 0.14)}Z`,
    huesos: `M0 0Q${p(0.16, -0.5)} ${p(0.46, -0.8)}Q${p(0.8, -0.98)} ${p(1.12, -0.86)}M${p(0.46, -0.8)}Q${p(0.86, -0.66)} ${p(1.16, -0.38)}M${p(0.46, -0.8)}Q${p(0.72, -0.44)} ${p(0.94, 0.04)}M${p(0.46, -0.8)}Q${p(0.48, -0.3)} ${p(0.52, 0.2)}`,
  };
}

/** Aleta (la derecha), en abanico y con el borde ondulado. */
export function aleta(l: number): { forma: string; radios: string } {
  const puntas = [-78, -52, -26, 0, 26].map((g, i) => {
    const a = (g * Math.PI) / 180;
    const largo = l * [0.86, 1, 1, 0.86, 0.62][i]!;
    return [Math.cos(a) * largo, Math.sin(a) * largo] as const;
  });
  let forma = `M0 0L${r(puntas[0]![0])} ${r(puntas[0]![1])}`;
  for (let i = 1; i < puntas.length; i++) {
    const [ax, ay] = puntas[i - 1]!;
    const [bx, by] = puntas[i]!;
    forma += `Q${r(((ax + bx) / 2) * 0.86)} ${r(((ay + by) / 2) * 0.86)} ${r(bx)} ${r(by)}`;
  }
  return { forma: `${forma}Z`, radios: puntas.map(([x, y]) => `M0 0L${r(x * 0.94)} ${r(y * 0.94)}`).join('') };
}

export const ESTRELLA4 = 'M0-10C1.4-2.6 2.6-1.4 10 0C2.6 1.4 1.4 2.6 0 10C-1.4 2.6-2.6 1.4-10 0C-2.6-1.4-1.4-2.6 0-10Z';
export const ESTRELLA5 = 'M0-10L2.9-3.4 10-2.9 4.6 1.8 6.3 9 0 5.2-6.3 9-4.6 1.8-10-2.9-2.9-3.4Z';
export const CORAZON = 'M0 9C-8 3-10-1-10-4A5 5 0 0 1 0-5A5 5 0 0 1 10-4C10-1 8 3 0 9Z';
export const LLAMA = 'M0 10C-7 10-9 4-7-1C-6-4-3-5-3-11C2-9 3-5 4-3C5-4 5-6 5-7C8-3 9 1 8 4C7 8 4 10 0 10Z';
export const COPO = 'M0-10V10M-8.7-5L8.7 5M-8.7 5L8.7-5M-3-8L0-5 3-8M-3 8L0 5 3 8M-8.6-1.2L-4.6-2.6-5.4-6.8M8.6 1.2L4.6 2.6 5.4 6.8M8.6-1.2L4.6-2.6 5.4-6.8M-8.6 1.2L-4.6 2.6-5.4 6.8';
export const RAYO = 'M2-11L-7 2H-1L-3 11 7-3H1Z';
export const LUNA = 'M4-10A10 10 0 1 0 9 6A8 8 0 0 1 4-10Z';
export const PETALO = 'M0-9C6-5 6 4 0 9C-6 4-6-5 0-9Z';
export const HOJA = 'M0 10C-9 4-8-6 0-11C8-6 9 4 0 10Z';
