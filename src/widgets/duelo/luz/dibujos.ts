// =============================================================================
// widgets/duelo/luz/dibujos.ts — Lo que se dibuja una sola vez en un canvas 2D y pasa a la gráfica
//
// Helechos de escarcha (Invierno) y telarañas con rocío (Telaraña): son trazos con ramas, mucho más
// fáciles y baratos de dibujar así que con fórmulas en cada cuadro. No son imágenes para mirar, son
// DATOS: R = altura del trazo · G = cuándo aparece (0 → 1) · B = altura de la gota de rocío.
// El azar sale de una semilla fija: se ve igual en cada recarga.
// =============================================================================

import { azar } from '../azar';

type Lienzo = CanvasRenderingContext2D;
const byte = (n: number): number => Math.round(Math.min(1, Math.max(0, n)) * 255);

function lienzo(ancho: number, alto: number, px: number): Lienzo {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(ancho * px));
  c.height = Math.max(1, Math.round(alto * px));
  const x = c.getContext('2d');
  if (!x) throw new Error('Sin canvas 2D');
  x.fillStyle = '#000';
  x.fillRect(0, 0, c.width, c.height);
  x.scale(px, px);
  x.globalCompositeOperation = 'lighten';
  x.lineCap = 'round';
  return x;
}

function trazo(x: Lienzo, x1: number, y1: number, x2: number, y2: number, grueso: number, altura: number, nace: number): void {
  x.strokeStyle = `rgb(${byte(altura)},${byte(nace)},0)`;
  x.lineWidth = grueso;
  x.beginPath();
  x.moveTo(x1, y1);
  x.lineTo(x2, y2);
  x.stroke();
}

/** Helechos de hielo que entran desde los bordes, con ramas y ramitas a 60° (como el hielo de verdad). */
export function dibujarEscarcha(ancho: number, alto: number, px: number): HTMLCanvasElement {
  const x = lienzo(ancho, alto, px);
  const r = azar(12);
  const helecho = (px0: number, py0: number, giro: number, largo: number, nivel: number, nace: number): void => {
    const pasos = Math.max(3, Math.round(largo / (nivel ? 0.62 : 0.85)));
    const curva = (r() - 0.5) * 0.5;
    let [cx, cy, a] = [px0, py0, giro];
    for (let i = 0; i < pasos; i++) {
      const t = i / pasos;
      const paso = largo / pasos;
      const [nx, ny] = [cx + Math.cos(a) * paso, cy + Math.sin(a) * paso];
      trazo(x, cx, cy, nx, ny, (nivel === 0 ? 0.34 : nivel === 1 ? 0.2 : 0.13) * (1 - t * 0.6), 1 - nivel * 0.22 - t * 0.25, nace);
      if (nivel < 2 && i > 0) {
        const l2 = largo * (nivel ? 0.3 : 0.36) * (1 - t) * (0.6 + r() * 0.6);
        if (l2 > 0.5) for (const lado of [-1, 1]) helecho(nx, ny, a + lado * 1.047, l2, nivel + 1, nace);
      }
      [cx, cy, a] = [nx, ny, a + curva / pasos];
    }
  };
  const lados = Math.round(alto / 15);
  for (let i = 0; i < lados; i++) {
    for (const izq of [true, false]) helecho(izq ? 0 : ancho, (i + 0.2 + r() * 0.6) * (alto / lados), (izq ? 0 : Math.PI) + (r() - 0.5) * 1.1, 8 + r() * 12, 0, 0);
  }
  for (let i = 0; i < 6; i++) helecho(((i + 0.5) / 6) * ancho, alto, -Math.PI / 2 + (r() - 0.5) * 0.9, 12 + r() * 16, 0, 0);
  for (let i = 0; i < 5; i++) helecho(((i + 0.5) / 5) * ancho, 0, Math.PI / 2 + (r() - 0.5) * 0.9, 8 + r() * 12, 0, 0);
  return x.canvas;
}

/** Una telaraña: radios desde (cx, cy) y una espiral de hilos que cuelgan, con rocío. */
function tela(x: Lienzo, r: () => number, { cx, cy, radio, desde, hasta, radios, anillos, espera, grueso }: {
  cx: number; cy: number; radio: number; desde: number; hasta: number; radios: number; anillos: number; espera: number; grueso: number;
}): void {
  const completa = hasta - desde >= 6.28;
  const paso = (hasta - desde) / (completa ? radios : radios - 1);
  const angulos = Array.from({ length: radios }, (_, i) => desde + i * paso + (r() - 0.5) * paso * 0.35);
  const largos = angulos.map(() => radio * (0.86 + r() * 0.28));
  const gota = (gx: number, gy: number, rad: number, nace: number): void => {
    // Media esfera: la altura baja como sqrt(1 − d²). G lleva cuándo aparece.
    const g = x.createRadialGradient(gx, gy, 0, gx, gy, rad);
    for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgb(0,${byte(nace)},${byte(Math.sqrt(1 - (i / 8) ** 2))})`);
    x.fillStyle = g;
    x.beginPath();
    x.arc(gx, gy, rad, 0, 7);
    x.fill();
  };
  angulos.forEach((a, i) => {
    const l = largos[i] ?? radio;
    for (let k = 0; k < 12; k++) {
      const [d1, d2] = [(l * k) / 12, (l * (k + 1)) / 12];
      trazo(x, cx + Math.cos(a) * d1, cy + Math.sin(a) * d1, cx + Math.cos(a) * d2, cy + Math.sin(a) * d2, grueso * 1.25, 1, espera + 0.18 * (k / 12));
    }
  });
  for (let k = 1; k <= anillos; k++) {
    const f = (k / (anillos + 0.3)) ** 0.88;
    const vueltas = completa ? radios : radios - 1;
    for (let j = 0; j < vueltas; j++) {
      if (r() < 0.035) continue; // un hilo roto de vez en cuando
      const j2 = (j + 1) % radios;
      const a1 = angulos[j] ?? 0;
      const a2 = (angulos[j2] ?? 0) + (j2 === 0 && completa ? 2 * Math.PI : 0);
      const [d1, d2] = [f * (largos[j] ?? radio) * 0.96, f * (largos[j2] ?? radio) * 0.96];
      const am = (a1 + a2) / 2;
      const dm = ((d1 + d2) / 2) * (0.8 + r() * 0.06);
      const p = (t: number): [number, number] => {
        const [x1, y1, xm, ym, x2, y2] = [Math.cos(a1) * d1, Math.sin(a1) * d1, Math.cos(am) * dm, Math.sin(am) * dm, Math.cos(a2) * d2, Math.sin(a2) * d2];
        return [cx + (1 - t) ** 2 * x1 + 2 * t * (1 - t) * xm + t * t * x2, cy + (1 - t) ** 2 * y1 + 2 * t * (1 - t) * ym + t * t * y2];
      };
      const nace = espera + 0.2 + 0.45 * f + 0.02 * (j / vueltas);
      for (let s = 0; s < 6; s++) {
        const [q1, q2] = [p(s / 6), p((s + 1) / 6)];
        trazo(x, q1[0], q1[1], q2[0], q2[1], grueso, 0.82, nace);
      }
      const cuerda = Math.hypot(p(1)[0] - p(0)[0], p(1)[1] - p(0)[1]);
      const n = Math.floor(cuerda / 1.7);
      for (let s = 1; s < n; s++) {
        if (r() < 0.45) continue;
        const [gx, gy] = p(s / n);
        gota(gx, gy + 0.1, 0.2 + r() ** 3 * 0.55, nace + 0.12);
      }
    }
  }
}

export function dibujarTelarana(ancho: number, alto: number, px: number): HTMLCanvasElement {
  const x = lienzo(ancho, alto, px);
  const r = azar(5);
  const pi = Math.PI;
  const lado = Math.min(ancho * 0.72, alto * 0.45);
  const esquina = { radios: 7, anillos: 11, grueso: 0.2 };
  tela(x, r, { cx: 0, cy: 0, radio: lado, desde: 0, hasta: pi / 2, espera: 0, ...esquina });
  tela(x, r, { cx: ancho, cy: 0, radio: lado * 0.8, desde: pi / 2, hasta: pi, espera: 0.06, ...esquina });
  tela(x, r, { cx: ancho, cy: alto, radio: lado * 1.05, desde: pi, hasta: 1.5 * pi, espera: 0.03, ...esquina });
  tela(x, r, { cx: 0, cy: alto, radio: lado * 0.85, desde: 1.5 * pi, hasta: 2 * pi, espera: 0.09, ...esquina });
  tela(x, r, { cx: ancho * 0.46, cy: alto * 0.53, radio: Math.min(ancho * 0.6, alto * 0.42), desde: 0, hasta: 2 * pi, radios: 17, anillos: 13, espera: 0.12, grueso: 0.15 });
  return x.canvas;
}
