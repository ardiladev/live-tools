// =============================================================================
// widgets/ruleta/ruedaPremium.ts — Cómo se dibuja la rueda de la RULETA PREMIUM (canvas)
//
// La ruleta normal es un disco de cristal con filo fino (motor.ts). La premium es una rueda de
// casino: sectores macizos que alternan amatista y metal, un aro grueso con bombillas que corren
// mientras gira y parpadean con el premio, y una corona en el centro. El resto (avisos, puntero,
// rayos) está en ruleta-premium.css. Los metales salen del estilo de «Personalizar» (color del
// borde y del acento); la amatista es fija: es lo que la distingue de la normal.
// Unidades: un lienzo de 1000 × 1000 con el origen en el centro.
// Secciones: 1. Colores · 2. Sectores · 3. Aro y bombillas · 4. Centro
// =============================================================================

import { mezclar, rgba, type PaletaRuleta } from '../../nucleo/tema';
import type { Tema } from '../../tipos/tema';

const VUELTA = Math.PI * 2;
const RADIO_ARO = 458;     // centro del aro (va de 430 a 486)
const ANCHO_ARO = 56;
const RADIO_SECTORES = 432;
const RADIO_CENTRO = 82;
const ANCHO_TEXTO = 295;   // del centro al borde, con aire a los lados
const BOMBILLAS = 24;

/** Las luces: quietas (reposo), corriendo (giro) o parpadeando todas (premio). */
export type LucesPremium = 'quietas' | 'corren' | 'premio';

export interface CuadroPremium {
  ctx: CanvasRenderingContext2D;
  paleta: PaletaRuleta;
  tema: Tema;
  /** Unidades → píxeles (las sombras del canvas no siguen la escala). */
  escala: number;
  textos: readonly string[];
  rotacion: number;
  luces: LucesPremium;
  /** Avanza con cada cambio de luces. */
  fase: number;
  partirTexto: (texto: string, maxAncho: number) => string[];
}


// -----------------------------------------------------------------------------
// 1. Colores
// -----------------------------------------------------------------------------

const AMATISTA = ['#6A2596', '#2A0B45'] as const;
const AMATISTA_OSCURA = ['#43146A', '#17052A'] as const;
const CREMA = '#FFF3D0';
const TINTA = '#23083A';

/** ¿Es un color claro? (para elegir el texto que se lee encima). */
export function esClaro(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.45;
}

/** Tipo de cada sector: nunca quedan dos iguales juntos (tampoco el último con el primero). */
export function tipoSector(i: number, n: number): 'amatista' | 'metal' | 'oscura' {
  if (i % 2 === 1) return 'metal';
  return i % 4 === 2 || (i === n - 1 && n > 1) ? 'oscura' : 'amatista';
}

function metal(ctx: CanvasRenderingContext2D, color: string, r: number): CanvasGradient {
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, mezclar(color, '#FFFFFF', 0.55));
  g.addColorStop(0.25, color);
  g.addColorStop(0.5, mezclar(color, '#000000', 0.45));
  g.addColorStop(0.72, mezclar(color, '#FFFFFF', 0.4));
  g.addColorStop(1, mezclar(color, '#000000', 0.3));
  return g;
}

function circulo(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, VUELTA);
}


// -----------------------------------------------------------------------------
// 2. Sectores (giran)
// -----------------------------------------------------------------------------

function dibujarSectores({ ctx, paleta, tema: t, escala, textos, partirTexto }: CuadroPremium): void {
  const n = textos.length;
  const sector = VUELTA / n;
  const radial = (dentro: string, fuera: string): CanvasGradient => {
    const g = ctx.createRadialGradient(0, 0, RADIO_CENTRO, 0, 0, RADIO_SECTORES);
    g.addColorStop(0, fuera);
    g.addColorStop(0.75, dentro);
    g.addColorStop(1, fuera);
    return g;
  };
  const acento2 = t.ag ? t.ac2 : mezclar(t.ac, '#000000', 0.25);
  const rellenos = {
    amatista: radial(...AMATISTA),
    oscura: radial(...AMATISTA_OSCURA),
    metal: radial(mezclar(t.ac, '#FFFFFF', 0.25), acento2),
  };
  const textoMetal = esClaro(mezclar(t.ac, acento2, 0.35)) ? TINTA : CREMA;

  textos.forEach((texto, i) => {
    const inicio = -Math.PI / 2 + i * sector;
    const tipo = tipoSector(i, n);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, RADIO_SECTORES, inicio, inicio + sector);
    ctx.closePath();
    ctx.fillStyle = rellenos[tipo];
    ctx.fill();

    ctx.save();
    ctx.rotate(inicio + sector / 2);
    ctx.fillStyle = tipo === 'metal' ? textoMetal : CREMA;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    if (ctx.fillStyle !== TINTA.toLowerCase()) {
      ctx.shadowColor = 'rgba(0, 0, 0, .75)';
      ctx.shadowBlur = 8 * escala;
    }
    // Si el premio no cabe entero en dos líneas, la letra se achica hasta que quepa.
    const completo = paleta.transformar(texto).split(' ').filter(Boolean).join(' ');
    let tamano = n > 10 ? 26 : 32;
    let lineas: string[] = [];
    for (; ; tamano -= 2) {
      ctx.font = `700 ${tamano}px "${paleta.fuente}", "Montserrat", "Segoe UI", sans-serif`;
      ctx.letterSpacing = `${Math.round(tamano * paleta.espaciado)}px`;
      lineas = partirTexto(completo, ANCHO_TEXTO);
      const cabe = lineas.join(' ') === completo && lineas.every((l) => ctx.measureText(l).width <= ANCHO_TEXTO);
      if (cabe || tamano <= 16) break;
    }
    lineas.forEach((l, k) => ctx.fillText(l, RADIO_SECTORES - 34, (k - (lineas.length - 1) / 2) * tamano * 1.15));
    ctx.restore();
  });

  // Divisiones metálicas gruesas.
  ctx.strokeStyle = metal(ctx, t.cb, RADIO_SECTORES);
  ctx.lineWidth = 5;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + i * sector;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * RADIO_SECTORES, Math.sin(a) * RADIO_SECTORES);
    ctx.stroke();
  }
}


// -----------------------------------------------------------------------------
// 3. Aro y bombillas (no giran)
// -----------------------------------------------------------------------------

/** ¿Está encendida la bombilla `k`? */
export function encendida(k: number, luces: LucesPremium, fase: number): boolean {
  if (luces === 'corren') return (((k - fase) % 3) + 3) % 3 === 0;
  return (k + (luces === 'premio' ? fase : 0)) % 2 === 0;
}

function dibujarAro({ ctx, tema: t, luces, fase }: CuadroPremium): void {
  // Sombra del aro sobre los sectores: les da profundidad.
  const sombra = ctx.createRadialGradient(0, 0, RADIO_SECTORES - 46, 0, 0, RADIO_SECTORES);
  sombra.addColorStop(0, 'rgba(0, 0, 0, 0)');
  sombra.addColorStop(1, 'rgba(0, 0, 0, .5)');
  ctx.fillStyle = sombra;
  circulo(ctx, RADIO_SECTORES);
  ctx.fill();

  ctx.strokeStyle = metal(ctx, t.cb, RADIO_ARO);
  ctx.lineWidth = ANCHO_ARO;
  circulo(ctx, RADIO_ARO);
  ctx.stroke();
  // Canal oscuro donde van las bombillas.
  ctx.strokeStyle = AMATISTA_OSCURA[1];
  ctx.lineWidth = ANCHO_ARO - 20;
  ctx.stroke();

  for (let k = 0; k < BOMBILLAS; k++) {
    const a = -Math.PI / 2 + ((k + 0.5) * VUELTA) / BOMBILLAS;
    const x = Math.cos(a) * RADIO_ARO;
    const y = Math.sin(a) * RADIO_ARO;
    const si = encendida(k, luces, fase);
    if (si) {
      const halo = ctx.createRadialGradient(x, y, 4, x, y, 27);
      halo.addColorStop(0, rgba(mezclar(t.cb, '#FFFFFF', 0.5), 0.75));
      halo.addColorStop(1, rgba(t.cb, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, 27, 0, VUELTA);
      ctx.fill();
    }
    const vidrio = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, 10);
    vidrio.addColorStop(0, si ? '#FFFFFF' : mezclar(t.cb, '#000000', 0.2));
    vidrio.addColorStop(1, si ? mezclar(t.cb, '#FFFFFF', 0.45) : mezclar(t.cb, '#000000', 0.65));
    ctx.fillStyle = vidrio;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, VUELTA);
    ctx.fill();
  }
}


// -----------------------------------------------------------------------------
// 4. Centro: medallón con corona (no gira)
// -----------------------------------------------------------------------------

function dibujarCentro({ ctx, tema: t, escala }: CuadroPremium): void {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, .7)';
  ctx.shadowBlur = 22 * escala;
  ctx.fillStyle = metal(ctx, t.cb, RADIO_CENTRO);
  circulo(ctx, RADIO_CENTRO);
  ctx.fill();
  ctx.restore();

  const fondo = ctx.createRadialGradient(0, -20, 6, 0, 0, RADIO_CENTRO - 12);
  fondo.addColorStop(0, AMATISTA[0]);
  fondo.addColorStop(1, AMATISTA_OSCURA[1]);
  ctx.fillStyle = fondo;
  circulo(ctx, RADIO_CENTRO - 12);
  ctx.fill();

  // Corona de cinco puntas con su base.
  ctx.fillStyle = metal(ctx, t.cb, 40);
  ctx.beginPath();
  ctx.moveTo(-34, 16);
  for (const [x, y] of [[-42, -18], [-20, -2], [0, -34], [20, -2], [42, -18], [34, 16]] as const) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-34, 21, 68, 9);
  ctx.fillStyle = mezclar(t.cb, '#FFFFFF', 0.7);
  for (const [x, y] of [[-42, -21], [0, -38], [42, -21]] as const) {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, VUELTA);
    ctx.fill();
  }
}

/** La rueda completa (el lienzo ya está limpio y con su escala y origen puestos). */
export function dibujarRuedaPremium(c: CuadroPremium): void {
  c.ctx.save();
  c.ctx.rotate(c.rotacion);
  dibujarSectores(c);
  c.ctx.restore();
  dibujarAro(c);
  dibujarCentro(c);
}
