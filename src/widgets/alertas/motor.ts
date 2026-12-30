// =============================================================================
// widgets/alertas/motor.ts — Reglas del widget "Alertas de eventos" (sin React)
//
// Las alertas hacen fila y se muestran una tras otra: cada una `d` segundos y medio segundo
// de pausa entre alertas. La fila guarda hasta 30 (una lluvia de follows no puede dejar alertas
// en cola media hora). Un cambio de configuración no borra la fila: las que ya estaban se
// muestran igual. (Port de legado/js/widgets/alertas.js.)
// Aparte de la fila, la «Lluvia de regalos» (reglasLluvia.ts, clave `ll`): un regalo grande hace llover
// confeti y monedas a pantalla completa, aunque las placas de regalos estén apagadas.
// También aparte de la fila, la voz del chat (reglasVoz.ts, clave `vz`): los mensajes tienen su propia fila
// (nucleo/voz.ts). Con un sonido propio (`sp`), esa alerta suena con él; si no se puede, con el de siempre.
// Secciones: 1. Configuración · 2. Plantillas · 3. Fila
// =============================================================================

import { crearEstadoObservable, type Observable } from '../../hooks/useMotor';
import { esperar, sonar } from '../../nucleo/sonido';
import { crearReproductor, esIdSonido } from '../../nucleo/sonidosPropios';
import { crearLector } from '../../nucleo/voz';
import type { EventoLive } from '../../tipos/eventos';
import type { ConfigAlertas, EventosAlerta } from './config';
import { crearDetectorLluvia, normalizarLluvia, type AjustesLluvia, type Lluvia } from './reglasLluvia';
import { normalizarVoz, textoParaLeer, type AjustesVoz } from './reglasVoz';

export const PAUSA_ENTRE_ALERTAS_MS = 500;
export const MAX_EN_COLA = 30;

/** Lo que se ve en la placa: emoji o imagen del regalo, quién y qué hizo. */
export interface ContenidoAlerta {
  icono: string | { imagen: string };
  quien: string;
  que: string;
}

export interface EstadoAlertas {
  /** La última alerta pintada (queda escrita aunque la placa se esconda). */
  contenido: ContenidoAlerta | null;
  visible: boolean;
  /** La lluvia que está cayendo (o null). */
  lluvia: Lluvia | null;
  /** Cuánto dura la lluvia (ms). */
  duracionLluvia: number;
}

export interface MotorAlertas extends Observable<EstadoAlertas> {
  aplicarConfig(cfg: ConfigAlertas): void;
  alEvento(evento: EventoLive): void;
  /** La lluvia `clave` ya terminó de caer. */
  quitarLluvia(clave: number): void;
}

interface Vista {
  icono: ContenidoAlerta['icono'];
  texto: string;
  pasa: () => boolean;
}

export function crearMotorAlertas(): MotorAlertas {
  const estado = crearEstadoObservable<EstadoAlertas>({ contenido: null, visible: false, lluvia: null, duracionLluvia: 6000 });
  const detector = crearDetectorLluvia();
  let lluvia: AjustesLluvia | null = null;
  let precios: Record<string, number> = {};
  const reproductor = crearReproductor();
  const lector = crearLector();

  // ---------------------------------------------------------------------------
  // 1. Configuración
  // ---------------------------------------------------------------------------
  let activos: Required<EventosAlerta> = { regalo: true, follow: true, share: false };
  let minimoMonedas = 0;
  let duracionMs = 5000;
  let sonido = true;
  let sonidosPropios: NonNullable<ConfigAlertas['sp']> = {};
  let volumenPropios = 1;
  let voz: AjustesVoz | null = null;

  function aplicarConfig(cfg: ConfigAlertas): void {
    activos = { regalo: true, follow: true, share: false, ...(cfg.ev || {}) } as Required<EventosAlerta>;
    minimoMonedas = Math.max(0, Number(cfg.min) || 0);
    duracionMs = Math.min(15, Math.max(2, Number(cfg.d) || 5)) * 1000;
    sonido = cfg.s !== 0;
    lluvia = normalizarLluvia(cfg.ll);
    precios = cfg.pr && typeof cfg.pr === 'object' ? cfg.pr : {};
    sonidosPropios = cfg.sp && typeof cfg.sp === 'object' ? cfg.sp : {};
    volumenPropios = typeof cfg.sv === 'number' ? cfg.sv : 1;
    reproductor.preparar(Object.values(sonidosPropios).filter(esIdSonido));
    voz = normalizarVoz(cfg.vz);
    if (voz) lector.ajustar(voz);
    else lector.callar();
    if (lluvia) estado.fijar((e) => ({ ...e, duracionLluvia: lluvia?.duracionMs ?? 6000 }));
  }

  /** Lluvia de regalos: si el regalo alcanza el mínimo, cae (una nueva reemplaza a la anterior). */
  function revisarLluvia(evento: EventoLive): void {
    if (evento.tipo === 'chat') detector.alChat(evento, lluvia);
    if (evento.tipo !== 'regalo' || !lluvia) return;
    const nueva = detector.alRegalo(evento, lluvia, precios);
    if (!nueva) return;
    estado.fijar((e) => ({ ...e, lluvia: nueva }));
    if (sonido) [988, 1175, 1319, 1568, 1319, 1760].forEach((f, i) => setTimeout(() => sonar({ frecuencia: f, duracion: 0.18, volumen: 0.07, onda: 'triangle', subida: 1 }), i * 90));
  }

  // ---------------------------------------------------------------------------
  // 2. Plantillas: qué muestra cada tipo de evento (para uno nuevo: plantilla + su casilla en la vista)
  // ---------------------------------------------------------------------------
  function plantilla(e: EventoLive): Vista | null {
    switch (e.tipo) {
      case 'regalo':
        return {
          icono: e.imagen ? { imagen: e.imagen } : '🎁',
          texto: `envió ${e.cantidad > 1 ? `${e.cantidad}× ` : ''}${e.nombre || 'un regalo'}`,
          // TikTok no siempre manda el precio: si no se conoce (0), el regalo se alerta igual.
          pasa: () => !e.diamantes || e.diamantes * e.cantidad >= minimoMonedas,
        };
      case 'follow':
        return { icono: '💖', texto: 'te empezó a seguir', pasa: () => true };
      case 'share':
        return { icono: '📣', texto: 'compartió el LIVE', pasa: () => true };
      default:
        return null;
    }
  }

  // ---------------------------------------------------------------------------
  // 3. Fila de alertas
  // ---------------------------------------------------------------------------
  function sonarAlerta(tipo: EventoLive['tipo']): void {
    const propio = sonidosPropios[tipo as keyof typeof sonidosPropios];
    if (esIdSonido(propio)) reproductor.tocar(propio, volumenPropios, () => sonar());
    else sonar();
  }

  const cola: { evento: EventoLive & { usuario: string }; vista: Vista }[] = [];
  let mostrando = false;

  async function mostrarSiguiente(): Promise<void> {
    if (mostrando) return;
    mostrando = true;
    while (cola.length) {
      const { evento, vista } = cola.shift() as (typeof cola)[number];
      estado.fijar((e) => ({ ...e, contenido: { icono: vista.icono, quien: evento.usuario, que: vista.texto }, visible: true }));
      if (sonido) sonarAlerta(evento.tipo);
      await esperar(duracionMs);
      estado.fijar((e) => ({ ...e, visible: false }));
      await esperar(PAUSA_ENTRE_ALERTAS_MS);
    }
    mostrando = false;
  }

  return {
    obtener: estado.obtener,
    suscribir: estado.suscribir,
    aplicarConfig,
    quitarLluvia(clave) {
      estado.fijar((e) => (e.lluvia?.clave === clave ? { ...e, lluvia: null } : e));
    },
    alEvento(evento) {
      revisarLluvia(evento);
      if (evento.tipo === 'chat') {
        const texto = textoParaLeer(evento, voz);
        if (texto) lector.decir(texto);
      }
      if (evento.tipo !== 'regalo' && evento.tipo !== 'follow' && evento.tipo !== 'share') return;
      if (!activos[evento.tipo]) return;
      const vista = plantilla(evento);
      if (!vista || !vista.pasa()) return;
      if (cola.length >= MAX_EN_COLA) cola.shift();
      cola.push({ evento, vista });
      void mostrarSiguiente();
    },
  };
}
