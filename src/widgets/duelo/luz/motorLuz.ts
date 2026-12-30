// =============================================================================
// widgets/duelo/luz/motorLuz.ts — Pinta los efectos del Duelo VS en la gráfica (WebGL2, sin librerías)
//
// Un solo lienzo a pantalla completa con las dos mitades: cada una tiene su efecto, su reloj y su
// salida (al liberarse, el efecto se va mientras el mismo cae en la otra). Los datos fijos (cristales,
// hilos, normales, oclusión) se hornean una vez por tamaño en texturas; por cuadro solo se ilumina.
//
// Si el equipo no puede (sin WebGL2 o sin gráfica, se pierde el contexto, o va muy lento aun con la
// calidad al mínimo), avisa con `alFallar` y el widget vuelve a los efectos de siempre (Efectos.tsx).
// Solo en la vista previa (?prueba=1): &luz=1 lo obliga a usarse sin gráfica, &seg=<n> congela el
// tiempo, &sal=<0 a 1> la salida y &pase=<nombre> enseña un solo pase (pruebas/herramientas/duelo.mjs).
// Secciones: 1. Tipos y calidad · 2. Gráfica · 3. Cuadro a cuadro
// =============================================================================

import { prueba } from '../../../nucleo/juego';
import { azar } from '../azar';
import type { Efecto } from '../config';
import { CELDA } from './celda';
import { CABECERA, VERTICE } from './comun';
import { dibujarEscarcha, dibujarTelarana } from './dibujos';
import { HIELO, HORNO_HIELO } from './hielo';
import { TELARANA } from './telarana';
import { TORMENTA } from './tormenta';
import { VICTORIA } from './victoria';


// -----------------------------------------------------------------------------
// 1. Tipos y calidad
// -----------------------------------------------------------------------------

export type EfectoLuz = Efecto | 'victoria';
export const PASES = ['todo', 'albedo', 'directa', 'indirecta', 'brillo', 'oclusion', 'sombras', 'reflejo', 'refraccion', 'sss', 'profundidad', 'resplandor', 'objetos', 'normales'] as const;

export interface EstadoMitad {
  /** Lo que se ve en esa mitad (null = nada; si había algo, se va). */
  efecto: EfectoLuz | null;
  color: string;
  /** 0 → 1: cuánta ventaja le lleva la otra. */
  fuerza: number;
}

/** Lo mismo que SALIDA_MS en Duelo.tsx. */
const SALIDA_S = 0.7;
/** Lado corto del lienzo (px) en cada calidad: se baja un escalón si no da abasto. */
const CALIDADES = [864, 648, 486, 360] as const;
/** Más de esto por cuadro (ms, media de 1,5 s) es ir lento: OBS suele pintar a 30 o 60 por segundo. */
const LENTO_MS = 45;

/**
 * El siguiente escalón de calidad: el mismo si va bien; null si ya no se puede bajar más. Si bajar no
 * lo hizo más rápido (`anteriorMs`), la gráfica no es la culpable (p. ej. la fuente de OBS está a 15
 * cuadros por segundo): se queda donde está.
 */
export function siguienteCalidad(actual: number, mediaMs: number, anteriorMs = Infinity): number | null {
  if (mediaMs <= LENTO_MS || mediaMs > anteriorMs * 0.92) return actual;
  return actual + 1 < CALIDADES.length ? actual + 1 : null;
}

/** Cuánta ventaja lleva quien va ganando (0 = casi iguales, 1 = le gana por mucho). */
export function ventaja(puntos: readonly number[]): number {
  const [a = 0, b = 0] = puntos;
  return a + b > 0 ? Math.min(1, (Math.abs(a - b) / (a + b)) * 1.25) : 0;
}

const lineal = (hex: string): [number, number, number] => {
  const n = Number.parseInt(hex.slice(1), 16) || 0;
  return [16, 8, 0].map((d) => (((n >> d) & 255) / 255) ** 2.2) as [number, number, number];
};

const FUENTES: Record<EfectoLuz, string> = { hielo: HIELO, tormenta: TORMENTA, celda: CELDA, telarana: TELARANA, victoria: VICTORIA };
const DIBUJOS: Partial<Record<EfectoLuz, typeof dibujarEscarcha>> = { hielo: dibujarEscarcha, telarana: dibujarTelarana };
const HORNOS: Partial<Record<EfectoLuz, string>> = { hielo: HORNO_HIELO };


// -----------------------------------------------------------------------------
// 2. Gráfica
// -----------------------------------------------------------------------------

interface Programa { p: WebGLProgram; listo: boolean; u: Map<string, WebGLUniformLocation | null> }
interface Horneado { texturas: WebGLTexture[]; dibujo: WebGLTexture | null; ga: WebGLTexture | null; gb: WebGLTexture | null }
interface Mitad { efecto: EfectoLuz | null; color: [number, number, number]; fuerza: number; meta: number; t: number; salida: number }

const mitadVacia = (): Mitad => ({ efecto: null, color: [0.5, 0.5, 0.5], fuerza: 0, meta: 0, t: 0, salida: -1 });

export class MotorLuz {
  private readonly gl: WebGL2RenderingContext;
  private readonly paralelo: { COMPLETION_STATUS_KHR: number } | null;
  private readonly flotante: boolean;
  private readonly ruido: WebGLTexture;
  private readonly programas = new Map<string, Programa>();
  private readonly horneados = new Map<EfectoLuz, Horneado>();
  private readonly mitades: [Mitad, Mitad] = [mitadVacia(), mitadVacia()];
  private readonly quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly congelado: number | null;
  private readonly salidaFija: number | null;
  private readonly pase: number;
  private readonly forzado: boolean;
  private calidad = 0;
  private marco = 0;
  private antes = 0;
  private cuadros = 0;
  private suma = 0;
  private mediaAnterior = Infinity;
  /** Lo que conviene tener horneado antes de que caiga el efecto. */
  private previstos: readonly EfectoLuz[] = [];
  private muerto = false;

  /** Lanza un error si el equipo no tiene WebGL2 con gráfica de verdad. */
  constructor(private readonly lienzo: HTMLCanvasElement, private readonly alFallar: () => void) {
    const q = new URLSearchParams(prueba ? location.search : '');
    this.forzado = q.get('luz') === '1';
    this.congelado = q.has('seg') ? Number(q.get('seg')) || 0 : null;
    this.salidaFija = q.has('sal') ? Number(q.get('sal')) || 0 : null;
    this.pase = Math.max(0, (PASES as readonly string[]).indexOf(q.get('pase') ?? ''));
    const gl = lienzo.getContext('webgl2', {
      alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
      powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !this.forzado,
    });
    if (!gl) throw new Error('Sin WebGL2');
    this.gl = gl;
    this.paralelo = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
    this.flotante = Boolean(gl.getExtension('EXT_color_buffer_float'));
    lienzo.addEventListener('webglcontextlost', this.perder);
    addEventListener('resize', this.medir);

    const triangulo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, triangulo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const r = azar(2026);
    const datos = Float32Array.from({ length: 256 * 256 }, () => r());
    this.ruido = this.textura(gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 256, 256, 0, gl.RED, gl.FLOAT, datos);
    this.medir();
  }

  /** Compila de antemano lo que va a hacer falta: así no hay tirón cuando cae el efecto. */
  preparar(efectos: readonly EfectoLuz[]): void {
    for (const e of efectos) {
      this.programa(e);
      if (HORNOS[e]) this.programa(`horno-${e}`);
    }
    this.previstos = efectos;
    this.arrancar();
  }

  poner(i: 0 | 1, { efecto, color, fuerza }: EstadoMitad): void {
    const m = this.mitades[i];
    m.color = lineal(color);
    m.meta = fuerza;
    if (efecto && (efecto !== m.efecto || m.salida >= 0)) {
      Object.assign(m, { efecto, t: 0, salida: -1, fuerza });
    } else if (!efecto && m.efecto && m.salida < 0) {
      m.salida = 0;
    }
    this.arrancar();
  }

  destruir(): void {
    this.muerto = true;
    cancelAnimationFrame(this.marco);
    removeEventListener('resize', this.medir);
    this.lienzo.removeEventListener('webglcontextlost', this.perder);
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private readonly perder = (): void => { this.fallar(); };

  private fallar(): void {
    if (this.muerto) return;
    this.destruir();
    this.alFallar();
  }

  private readonly medir = (): void => {
    const dpr = devicePixelRatio || 1;
    const escala = Math.min(dpr, (CALIDADES[this.calidad] ?? 360) / Math.max(1, Math.min(innerWidth, innerHeight)));
    this.lienzo.width = Math.max(2, Math.round((innerWidth * escala) / 2) * 2);
    this.lienzo.height = Math.max(2, Math.round(innerHeight * escala));
    for (const h of this.horneados.values()) h.texturas.forEach((t) => this.gl.deleteTexture(t));
    this.horneados.clear();
    this.arrancar();
  };

  private textura(borde: number, filtro: number = this.gl.LINEAR): WebGLTexture {
    const { gl } = this;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtro);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtro);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, borde);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, borde);
    return t;
  }

  private programa(nombre: string): Programa {
    const hecho = this.programas.get(nombre);
    if (hecho) return hecho;
    const { gl } = this;
    const horno = nombre.startsWith('horno-') ? HORNOS[nombre.slice(6) as EfectoLuz] : undefined;
    // El horno escribe dos texturas: no lleva la salida normal de la cabecera.
    const cabecera = horno ? CABECERA.slice(0, CABECERA.indexOf('out vec4 sale;')) : CABECERA;
    const p = gl.createProgram();
    for (const [tipo, codigo] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, cabecera + (horno ?? FUENTES[nombre as EfectoLuz])]] as const) {
      const s = gl.createShader(tipo);
      if (!s) throw new Error('Contexto perdido');
      gl.shaderSource(s, codigo);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    const nuevo: Programa = { p, listo: false, u: new Map() };
    this.programas.set(nombre, nuevo);
    return nuevo;
  }

  /** ¿Ya compiló? Pregunta sin trabar la página (si el navegador lo permite). */
  private listo(prog: Programa): boolean {
    if (prog.listo) return true;
    const { gl } = this;
    if (this.paralelo && !gl.getProgramParameter(prog.p, this.paralelo.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(prog.p, gl.LINK_STATUS)) {
      const causa = (gl.getAttachedShaders(prog.p) ?? []).map((s) => gl.getShaderInfoLog(s)).join('\n') || gl.getProgramInfoLog(prog.p);
      throw new Error(`No compiló un efecto del duelo: ${causa}`);
    }
    prog.listo = true;
    return true;
  }

  private u(prog: Programa, nombre: string): WebGLUniformLocation | null {
    if (!prog.u.has(nombre)) prog.u.set(nombre, this.gl.getUniformLocation(prog.p, nombre));
    return prog.u.get(nombre) ?? null;
  }

  private pxPorU(): number { return Math.min(this.lienzo.width, this.lienzo.height) / 100; }

  /** Lo fijo de un efecto (dibujo, normales, oclusión…), una vez por tamaño; las dos mitades lo comparten. */
  private hornear(efecto: EfectoLuz): Horneado {
    const hecho = this.horneados.get(efecto);
    if (hecho) return hecho;
    const { gl } = this;
    const [ancho, alto, px] = [this.lienzo.width / 2, this.lienzo.height, this.pxPorU()];
    const h: Horneado = { texturas: [], dibujo: null, ga: null, gb: null };
    this.horneados.set(efecto, h);
    const dibujar = DIBUJOS[efecto];
    if (dibujar) {
      h.dibujo = this.textura(gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, dibujar(ancho / px, alto / px, px));
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      h.texturas.push(h.dibujo);
    }
    if (HORNOS[efecto]) {
      const prog = this.programa(`horno-${efecto}`);
      const marco = gl.createFramebuffer();
      const crear = (n: number): WebGLTexture => {
        const t = this.textura(gl.CLAMP_TO_EDGE);
        if (this.flotante) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, ancho, alto, 0, gl.RGBA, gl.HALF_FLOAT, null);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ancho, alto, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + n, gl.TEXTURE_2D, t, 0);
        h.texturas.push(t);
        return t;
      };
      gl.bindFramebuffer(gl.FRAMEBUFFER, marco);
      h.ga = crear(0);
      h.gb = crear(1);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      this.usar(prog, h, 0, false);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(marco);
    }
    return h;
  }

  /** Activa un programa con lo común: tamaño, texturas y zona del lienzo. */
  private usar(prog: Programa, h: Horneado, origen: number, espejo: boolean): void {
    const { gl } = this;
    const px = this.pxPorU();
    const [ancho, alto] = [this.lienzo.width / 2, this.lienzo.height];
    gl.useProgram(prog.p);
    gl.viewport(origen, 0, ancho, alto);
    gl.uniform2f(this.u(prog, 'uOrigen'), origen, 0);
    gl.uniform2f(this.u(prog, 'uTam'), ancho / px, alto / px);
    gl.uniform1f(this.u(prog, 'uPx'), px);
    gl.uniform1f(this.u(prog, 'uEspejo'), espejo ? 1 : 0);
    // Una textura que se está escribiendo no puede estar puesta para leer: en el horno, ga y gb van sin poner.
    const horneando = gl.getParameter(gl.FRAMEBUFFER_BINDING) !== null;
    const puestas: [string, WebGLTexture | null][] = [['uRuido', this.ruido], ['uDibujo', h.dibujo], ['uGA', horneando ? null : h.ga], ['uGB', horneando ? null : h.gb]];
    puestas.forEach(([nombre, t], n) => {
      gl.activeTexture(gl.TEXTURE0 + n);
      gl.bindTexture(gl.TEXTURE_2D, t ?? this.ruido);
      gl.uniform1i(this.u(prog, nombre), n);
    });
  }


  // ---------------------------------------------------------------------------
  // 3. Cuadro a cuadro
  // ---------------------------------------------------------------------------

  private arrancar(): void {
    if (this.marco || this.muerto) return;
    this.antes = 0;
    this.cuadros = 0;
    this.suma = 0;
    this.marco = requestAnimationFrame(this.paso);
  }

  private readonly paso = (ahora: number): void => {
    this.marco = 0;
    if (this.muerto) return;
    const ms = this.antes ? ahora - this.antes : 0;
    this.antes = ahora;
    try {
      if (!this.pintar(Math.min(ms / 1000, 0.1))) return;
    } catch (e) {
      console.warn('[duelo] Efectos con luz apagados, quedan los de siempre.', e);
      this.fallar();
      return;
    }
    if (ms > 0) this.vigilar(ms);
    if (!this.muerto) this.marco ||= requestAnimationFrame(this.paso);
  };

  /** Si va lento, baja la resolución; si ni así, vuelve a los efectos de siempre. */
  private vigilar(ms: number): void {
    if (this.forzado || ms > 1000) return; // un parón suelto (cambio de escena en OBS) no cuenta
    this.suma += ms;
    this.cuadros += 1;
    if (this.suma < 1500) return;
    const media = this.suma / this.cuadros;
    this.suma = 0;
    this.cuadros = 0;
    const nueva = siguienteCalidad(this.calidad, media, this.mediaAnterior);
    if (nueva === null) this.fallar();
    else if (nueva !== this.calidad) {
      this.mediaAnterior = media;
      this.calidad = nueva;
      this.medir();
    }
  }

  /** Devuelve false cuando ya no queda nada que animar. */
  private pintar(dt: number): boolean {
    const { gl } = this;
    let sigue = false;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const e of this.previstos) {
      if (this.horneados.has(e) || !(DIBUJOS[e] || HORNOS[e])) continue;
      if (this.listo(this.programa(e)) && (!HORNOS[e] || this.listo(this.programa(`horno-${e}`)))) this.hornear(e);
      else sigue = true;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.mitades.forEach((m, i) => {
      if (!m.efecto) return;
      const prog = this.programa(m.efecto);
      const horno = HORNOS[m.efecto] ? this.programa(`horno-${m.efecto}`) : null;
      if (!this.listo(prog) || (horno && !this.listo(horno))) { sigue = true; return; }
      if (m.salida >= 0) {
        m.salida += dt / SALIDA_S;
        if (m.salida >= 1 || this.quieto) { Object.assign(m, { efecto: null, salida: -1 }); return; }
      }
      m.t += dt;
      m.fuerza += (m.meta - m.fuerza) * Math.min(1, dt * 1.5);
      const h = this.hornear(m.efecto);
      this.usar(prog, h, i * (this.lienzo.width / 2), i === 1);
      gl.uniform1f(this.u(prog, 'uT'), this.congelado ?? (this.quieto ? 12 : m.t));
      gl.uniform1f(this.u(prog, 'uSal'), this.salidaFija ?? Math.max(0, m.salida));
      gl.uniform1f(this.u(prog, 'uFuerza'), m.fuerza);
      gl.uniform3f(this.u(prog, 'uColor'), ...m.color);
      gl.uniform1i(this.u(prog, 'uPase'), this.pase);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // Quieto (movimiento reducido): basta un cuadro.
      sigue ||= !this.quieto || Math.abs(m.meta - m.fuerza) > 0.01;
    });
    return sigue;
  }
}
