// =============================================================================
// vistas/escena/catalogo.ts — Las dinámicas que se pueden poner en la escena única
//
// Cada una es un widget que ya existe, con el MISMO id de sus ajustes en el panel (así la
// escena usa su configuración, su estilo y su identificador de Supabase de siempre) y su página.
// `forma` es la proporción de su vista previa en el panel: da el tamaño con que aparece la
// primera vez que se enciende (después se recuerda donde la dejaste).
// Para sumar un widget nuevo a la escena: agrégalo aquí, en su grupo.
// =============================================================================

import type { FormaVistaPrevia } from '../../../tipos/widgets';

export interface DinamicaEscena {
  id: string;
  titulo: string;
  archivo: string;
  forma: FormaVistaPrevia;
  /** Widget sin nada que ver (el Registro): se pone pequeño en una esquina. */
  invisible?: boolean;
}

export interface GrupoEscena {
  titulo: string;
  dinamicas: DinamicaEscena[];
}

const d = (id: string, titulo: string, archivo: string, forma: FormaVistaPrevia, extra: Partial<DinamicaEscena> = {}): DinamicaEscena =>
  ({ id, titulo, archivo, forma, ...extra });

export const GRUPOS_ESCENA: GrupoEscena[] = [
  {
    titulo: 'Competencias',
    dinamicas: [
      d('batalla', 'Batalla de regalos', 'batalla.html', 'horizontal'),
      d('duelo', 'Duelo VS', 'duelo.html', 'vertical'),
      d('zukaa', 'Zukaa', 'zukaa.html', 'vertical'),
      d('show', 'Show por rondas', 'show.html', 'vertical'),
      d('carrera', 'Carrera de regalos', 'carrera.html', 'horizontal'),
      d('marcador', 'Activador', 'marcador.html', 'horizontal'),
      d('activacion', 'Barra de activación', 'activacion.html', 'horizontal'),
      d('subasta', 'Subasta de canciones', 'activacion.html', 'cuadrado'),
      d('torneo', 'Torneo por llaves', 'torneo.html', 'cuadrado'),
    ],
  },
  {
    titulo: 'Sorteos',
    dinamicas: [
      d('ruleta', 'Ruleta de regalos', 'ruleta.html', 'vertical'),
      d('ruleta-premium', 'Ruleta premium', 'ruleta.html', 'vertical'),
      d('tragamonedas', 'Tragamonedas', 'tragamonedas.html', 'horizontal'),
      d('dado', 'Dado del reto', 'tragamonedas.html', 'horizontal'),
    ],
  },
  {
    titulo: 'Retos del público',
    dinamicas: [
      d('cola-retos', 'Cola de retos', 'cola.html', 'vertical'),
      d('jefe', 'Jefe del LIVE', 'jefe.html', 'horizontal'),
      d('mascota', 'Mascota del LIVE', 'jefe.html', 'vertical'),
      d('boveda', 'Bóveda dorada', 'boveda.html', 'horizontal'),
      d('mapa', 'Mapa de aventura', 'boveda.html', 'horizontal'),
      d('bingo', 'Bingo de regalos', 'boveda.html', 'cuadrado'),
      d('subathon', 'Subathon', 'subathon.html', 'horizontal'),
      d('extensible', 'Subathon extensible', 'extensible.html', 'cuadrado'),
      d('bomba', 'Bomba de tiempo', 'subathon.html', 'cuadrado'),
      d('repertorio', 'Repertorio', 'repertorio.html', 'vertical'),
    ],
  },
  {
    titulo: 'Con el chat y potenciadores',
    dinamicas: [
      d('encuesta', 'Encuesta', 'encuesta.html', 'cuadrado'),
      d('trivia', 'Trivia', 'encuesta.html', 'cuadrado'),
      d('sorteo', 'Sorteo', 'encuesta.html', 'cuadrado'),
      d('hora-feliz', 'Hora feliz y racha', 'hora-feliz.html', 'cuadrado'),
    ],
  },
  {
    titulo: 'Superposiciones',
    dinamicas: [
      d('meta-likes', 'Meta de likes', 'meta.html', 'horizontal'),
      d('meta-follows', 'Meta de seguidores', 'meta.html', 'horizontal'),
      d('meta-shares', 'Meta de compartidos', 'meta.html', 'horizontal'),
      d('meta-monedas', 'Meta de monedas', 'meta.html', 'horizontal'),
      d('alertas', 'Alertas de eventos', 'alertas.html', 'cuadrado'),
      d('acciones', 'Acciones', 'acciones.html', 'vertical'),
      d('destacado', 'Mensaje VIP destacado', 'destacado.html', 'horizontal'),
      d('trono', 'Trono', 'trono.html', 'horizontal'),
      d('pausa', 'Pantalla de pausa', 'pantalla.html', 'vertical'),
    ],
  },
  {
    titulo: 'Bailarinas',
    dinamicas: [
      d('registro', 'Registro de bailarinas (invisible)', 'registro.html', 'cuadrado', { invisible: true }),
      d('pantalla', 'Bailarinas en pantalla', 'pantalla.html', 'vertical'),
      d('mascotas', 'Mascotas de bailarinas', 'mascotas.html', 'cuadrado'),
      d('creditos', 'Créditos finales', 'pantalla.html', 'vertical'),
      d('liga', 'Liga de la semana', 'liga.html', 'vertical'),
    ],
  },
];

/** Todas las dinámicas por id. */
export const DINAMICAS: ReadonlyMap<string, DinamicaEscena> = new Map(
  GRUPOS_ESCENA.flatMap((g) => g.dinamicas.map((x) => [x.id, x] as const)),
);
