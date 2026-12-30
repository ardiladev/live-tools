// =============================================================================
// panel/rutas.ts — Mapa del panel: categorías (íconos de la izquierda) → grupos → vistas
//
// El riel, el menú y la navegación (#/id-de-la-vista) se arman solos a partir de esta lista.
// Importar una vista también registra la configuración de su widget en sincronizar (ver
// vistas/tipos.ts): por eso se importan TODAS aquí, aunque no estén abiertas.
//
// Organización por propósito (2026-10-13):
//   Juegos           → la persona en vivo y el público juegan: sorteos al azar, competencias
//                      entre integrantes o equipos, y retos que el público desbloquea.
//   Superposiciones  → lo que acompaña el LIVE sin ser un juego: metas, alertas y reconocimiento.
// Los ids de las vistas no cambian (son la dirección #/id y la clave de lo guardado).
//
// Para agregar una función nueva: crea su carpeta en vistas/ (copia una parecida, p. ej.
// vistas/carrera) y, si es un widget, su carpeta en src/widgets/ y su .html en la raíz (más
// su nombre en PAGINAS de vite.config.ts). Luego agrégala aquí, en el grupo que corresponda.
// =============================================================================

import type { NombreIcono } from './componentes/ui';
import { barraActivacion, subasta } from './vistas/barraActivacion';
import { acciones } from './vistas/acciones';
import { actividad } from './vistas/actividad';
import { alertas } from './vistas/alertas';
import { bailarinas } from './vistas/bailarinas';
import { batalla } from './vistas/batalla';
import { bingo, boveda, mapa } from './vistas/boveda';
import { carrera } from './vistas/carrera';
import { cola } from './vistas/cola';
import { conexion } from './vistas/conexion';
import { copia } from './vistas/copia';
import { cuenta } from './vistas/cuenta';
import { destacado } from './vistas/destacado';
import { duelo } from './vistas/duelo';
import { show } from './vistas/show';
import { encuesta, sorteo, trivia } from './vistas/encuesta';
import { escena } from './vistas/escena';
import { jefe, mascota } from './vistas/jefe';
import { activador } from './vistas/activador';
import { mascotas } from './vistas/mascotas';
import { metaCompartidos, metaLikes, metaMonedas, metaSeguidores } from './vistas/metas';
import { creditos, pantalla, pausa } from './vistas/pantalla';
import { regalos } from './vistas/regalos';
import { repertorio } from './vistas/repertorio';
import { resumen } from './vistas/resumen';
import { ruletaNormal, ruletaPremium } from './vistas/ruleta';
import { historial } from './vistas/historial';
import { horaFeliz } from './vistas/horaFeliz';
import { bomba, extensible, subathon } from './vistas/subathon';
import type { DefinicionVista } from './vistas/tipos';
import { dado, tragamonedas } from './vistas/tragamonedas';
import { torneo } from './vistas/torneo';
import { liga } from './vistas/liga';
import { trono } from './vistas/trono';
import { zukaa } from './vistas/zukaa';

export interface Grupo {
  id: string;
  titulo: string;
  vistas: DefinicionVista[];
}

export interface Categoria {
  id: string;
  titulo: string;
  corto: string;
  icono: NombreIcono;
  grupos: Grupo[];
}

export const CATEGORIAS: Categoria[] = [
  {
    id: 'juegos',
    titulo: 'Juegos',
    corto: 'Juegos',
    icono: 'juegos',
    grupos: [
      { id: 'sorteos', titulo: 'Sorteos', vistas: [ruletaNormal, ruletaPremium, tragamonedas, dado] },
      { id: 'competencias', titulo: 'Competencias', vistas: [carrera, activador, batalla, barraActivacion, subasta, duelo, zukaa, show, torneo] },
      // Desde el 2026-11-29 cada modo de juego es su propia vista (antes, «Modo de juego» en Personalizar).
      { id: 'retos', titulo: 'Retos del público', vistas: [cola, jefe, mascota, boveda, mapa, bingo, subathon, extensible, bomba, repertorio] },
      // Lo que se suma a todos los juegos a la vez (2026-11-24).
      { id: 'potenciadores', titulo: 'Potenciadores', vistas: [horaFeliz] },
      // Con el chat: encuesta, trivia y sorteo (fase 5; vistas separadas el 2026-11-29).
      { id: 'chat', titulo: 'Con el chat', vistas: [encuesta, trivia, sorteo] },
    ],
  },
  {
    // Las bailarinas del LIVE: se registran una vez y se eligen con una palomita en los juegos;
    // el widget invisible registro.html anota sus regalos (2026-11-24). En pantalla: sus metas,
    // top fans y créditos finales, con lo que anota el registro; Resumen del LIVE (fase 3);
    // Liga de la semana (victorias de las competencias, 2026-12-14).
    id: 'bailarinas',
    titulo: 'Bailarinas',
    corto: 'Bailarinas',
    icono: 'persona',
    grupos: [
      // La Liga de la semana (2026-12-14) va con lo del equipo: es la cuenta de sus victorias.
      { id: 'equipo', titulo: 'Equipo', vistas: [bailarinas, historial, resumen, liga] },
      { id: 'en-pantalla', titulo: 'En pantalla', vistas: [pantalla, mascotas, creditos] },
    ],
  },
  {
    id: 'superposiciones',
    titulo: 'Superposiciones',
    corto: 'Superpos.',
    icono: 'monitor',
    grupos: [
      { id: 'metas', titulo: 'Metas', vistas: [metaLikes, metaSeguidores, metaCompartidos, metaMonedas] },
      { id: 'alertas', titulo: 'Alertas', vistas: [alertas, acciones] },
      { id: 'reconocimiento', titulo: 'Reconocimiento', vistas: [destacado, trono] },
      // Pantallas completas para el LIVE (fase 5). La escena única (2026-12-17): varias dinámicas
      // a la vez en UNA sola URL, acomodadas arrastrando.
      { id: 'escena', titulo: 'Escena', vistas: [escena, pausa] },
    ],
  },
  {
    id: 'actividad',
    titulo: 'Actividad',
    corto: 'Actividad',
    icono: 'pulso',
    grupos: [
      { id: 'envivo', titulo: 'En vivo', vistas: [actividad] },
      { id: 'regalos', titulo: 'Regalos', vistas: [regalos] },
    ],
  },
  {
    id: 'ajustes',
    titulo: 'Ajustes',
    corto: 'Ajustes',
    icono: 'ajustes',
    grupos: [
      { id: 'cuenta', titulo: 'Cuenta', vistas: [cuenta, conexion, copia] },
    ],
  },
];

export const VISTA_INICIAL = 'ruleta';

export interface Ubicacion {
  categoria: Categoria;
  grupo: Grupo;
  vista: DefinicionVista;
}

/** Busca una vista por id y devuelve también su categoría y grupo. */
export function buscarVista(id: string): Ubicacion | null {
  for (const categoria of CATEGORIAS) {
    for (const grupo of categoria.grupos) {
      const vista = grupo.vistas.find((v) => v.id === id);
      if (vista) return { categoria, grupo, vista };
    }
  }
  return null;
}
