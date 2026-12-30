// =============================================================================
// widgets/acciones/motor.ts — Dispara las acciones de cada regla (sin React)
//
// Un regalo ya llega contado una sola vez (nucleo/rastreadorRegalos.ts): un combo de 10 dispara su
// regla una vez, con cantidad 10. Cada regla puede descansar unos segundos entre disparos.
//   - Lo que se ve (mensaje, imagen, confeti) hace fila y sale de uno en uno, con su sonido.
//   - El reto va a la Cola de retos al instante; un sonido solo, también (no hace fila).
// En la vista previa (?prueba=1) no hay descanso y mandarReto no toca la cola real.
// =============================================================================

import { crearEstadoObservable, type Observable } from '../../hooks/useMotor';
import { mandarReto, prueba } from '../../nucleo/juego';
import { esperar, sonar } from '../../nucleo/sonido';
import type { EventoLive } from '../../tipos/eventos';
import type { ConfigAcciones } from './config';
import { completarTexto, normalizarReglas, reglasPara, type Regla, type Sonido } from './reglas';

export const PAUSA_ENTRE_ACCIONES_MS = 400;
export const MAX_EN_COLA = 30;

/** Lo que está en pantalla. */
export interface AccionEnPantalla {
  /** Cambia con cada acción (reinicia las animaciones). */
  clave: number;
  texto: string;
  imagen: string;
  confeti: boolean;
  duracionMs: number;
}

export interface EstadoAcciones {
  actual: AccionEnPantalla | null;
}

export interface MotorAcciones extends Observable<EstadoAcciones> {
  aplicarConfig(cfg: ConfigAcciones): void;
  alEvento(evento: EventoLive): void;
}

/** Notas de cada sonido: [frecuencia, retraso en ms]. */
const NOTAS: Record<Sonido, { notas: [number, number][]; onda: OscillatorType; duracion: number; subida: number }> = {
  campana: { notas: [[880, 0]], onda: 'sine', duracion: 0.5, subida: 1.5 },
  fanfarria: { notas: [[523, 0], [659, 110], [784, 220], [1047, 330]], onda: 'triangle', duracion: 0.3, subida: 1 },
  moneda: { notas: [[988, 0], [1319, 80]], onda: 'square', duracion: 0.2, subida: 1 },
  tambor: { notas: [[110, 0], [110, 160], [82, 320]], onda: 'sine', duracion: 0.25, subida: 0.6 },
};

function tocar(sonido: Sonido | ''): void {
  if (!sonido) return;
  const { notas, onda, duracion, subida } = NOTAS[sonido];
  for (const [frecuencia, retraso] of notas) {
    setTimeout(() => sonar({ frecuencia, duracion, onda, subida, volumen: onda === 'square' ? 0.05 : 0.14 }), retraso);
  }
}

export function crearMotorAcciones({ sinDescanso = prueba, alReto = mandarReto }: {
  sinDescanso?: boolean;
  alReto?: typeof mandarReto;
} = {}): MotorAcciones {
  const estado = crearEstadoObservable<EstadoAcciones>({ actual: null });
  let reglas: Regla[] = [];
  let colaRetos = '';
  const ultimoDisparo = new Map<string, number>(); // id de la regla → hora
  const fila: { accion: AccionEnPantalla; sonido: Sonido | '' }[] = [];
  let mostrando = false;
  let siguiente = 1;

  async function mostrarFila(): Promise<void> {
    if (mostrando) return;
    mostrando = true;
    for (let turno = fila.shift(); turno; turno = fila.shift()) {
      estado.fijar({ actual: turno.accion });
      tocar(turno.sonido);
      await esperar(turno.accion.duracionMs);
      estado.fijar({ actual: null });
      await esperar(PAUSA_ENTRE_ACCIONES_MS);
    }
    mostrando = false;
  }

  function disparar(regla: Regla, evento: EventoLive): void {
    const ahora = Date.now();
    const antes = ultimoDisparo.get(regla.id);
    if (!sinDescanso && antes !== undefined && ahora - antes < regla.descansoMs) return;
    ultimoDisparo.set(regla.id, ahora);

    if (regla.reto) {
      void alReto(colaRetos, {
        texto: completarTexto(regla.reto, evento),
        usuario: 'usuario' in evento ? evento.usuario : '',
        origen: evento.tipo === 'regalo' ? evento.nombre || 'Regalo' : 'Comando',
        imagen: evento.tipo === 'regalo' ? regla.imagenRegalo || evento.imagen : '',
        cantidad: evento.tipo === 'regalo' ? Math.max(1, Number(evento.cantidad) || 1) : 1,
      });
    }
    if (!regla.texto && !regla.imagen && !regla.confeti) {
      tocar(regla.sonido);
      return;
    }
    if (fila.length >= MAX_EN_COLA) fila.shift();
    fila.push({
      sonido: regla.sonido,
      accion: {
        clave: siguiente++,
        texto: completarTexto(regla.texto, evento),
        imagen: regla.imagen,
        confeti: regla.confeti,
        duracionMs: regla.duracionMs,
      },
    });
    void mostrarFila();
  }

  return {
    obtener: estado.obtener,
    suscribir: estado.suscribir,
    aplicarConfig(cfg) {
      reglas = normalizarReglas(cfg.rg);
      colaRetos = String(cfg.rc || '');
    },
    alEvento(evento) {
      for (const regla of reglasPara(reglas, evento)) disparar(regla, evento);
    },
  };
}
