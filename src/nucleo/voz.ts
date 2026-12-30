// =============================================================================
// nucleo/voz.ts — Leer textos en voz alta con la voz del navegador (speechSynthesis)
//
// Usa las voces instaladas en el PC: gratis y sin claves. Los textos hacen fila; si el chat va más
// rápido que la voz, se descartan los más viejos (así nunca lee algo de hace minutos).
// Ojo con OBS: esta voz sale por el audio del escritorio, y con «Controlar audio a través de OBS»
// marcado ni siquiera empieza (https://github.com/obsproject/obs-studio/issues/8424). Por eso
// el vigilante: si un texto no empieza o no termina, se pasa al siguiente.
// =============================================================================

export const MAX_FILA_VOZ = 5;
const ESPERA_INICIO_MS = 5000;

export interface AjustesHabla {
  /** Nombre de la voz; '' o una que no exista en este PC = la primera en español. */
  voz: string;
  /** 0.5 a 2 (1 = normal). */
  velocidad: number;
  /** 0 a 1. */
  volumen: number;
}

export type VozDisponible = Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>;

/** La voz pedida; si no está, una en español (de América primero); si no, la del sistema. */
export function elegirVoz<V extends VozDisponible>(voces: readonly V[], nombre: string): V | undefined {
  const espanol = voces.filter((v) => /^es\b/i.test(v.lang));
  return voces.find((v) => v.name === nombre)
    ?? espanol.find((v) => /^es[-_](CO|MX|US|419)/i.test(v.lang))
    ?? espanol[0];
}

export const hayVoz = (): boolean => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';

export function crearLector() {
  let fila: string[] = [];
  let ajustes: AjustesHabla = { voz: '', velocidad: 1, volumen: 1 };
  let leyendo: SpeechSynthesisUtterance | null = null; // la referencia evita que el navegador lo pierda a medias
  let vigilante: ReturnType<typeof setTimeout> | undefined;

  function siguiente(): void {
    const texto = leyendo ? undefined : fila.shift();
    if (texto === undefined) return;
    const u = new SpeechSynthesisUtterance(texto);
    const voz = elegirVoz(speechSynthesis.getVoices(), ajustes.voz);
    if (voz) u.voice = voz;
    u.lang = voz?.lang || 'es-MX';
    u.rate = ajustes.velocidad;
    u.volume = ajustes.volumen;
    const terminar = (): void => {
      if (leyendo !== u) return;
      clearTimeout(vigilante);
      leyendo = null;
      siguiente();
    };
    const vigilar = (ms: number): void => {
      clearTimeout(vigilante);
      vigilante = setTimeout(() => { speechSynthesis.cancel(); terminar(); }, ms);
    };
    u.onend = terminar;
    u.onerror = terminar;
    u.onstart = () => { if (leyendo === u) vigilar(5000 + (texto.length * 200) / ajustes.velocidad); };
    leyendo = u;
    vigilar(ESPERA_INICIO_MS);
    speechSynthesis.speak(u);
  }

  return {
    ajustar(nuevos: AjustesHabla): void { ajustes = nuevos; },
    decir(texto: string): void {
      if (!hayVoz()) return;
      fila.push(texto);
      fila = fila.slice(-MAX_FILA_VOZ);
      siguiente();
    },
    /** Se calla y olvida la fila. */
    callar(): void {
      fila = [];
      if (!leyendo) return;
      clearTimeout(vigilante);
      leyendo = null;
      speechSynthesis.cancel();
    },
  };
}
