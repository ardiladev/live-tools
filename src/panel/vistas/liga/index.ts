// Bailarinas → Equipo → Liga de la semana (#/liga; hasta el 2026-12-14 estaba en Juegos → Competencias). Ver config.ts, VistaLiga.tsx y src/panel/datos/liga.ts.
import type { DefinicionVista } from '../tipos';
import './config';
import { VistaLiga } from './VistaLiga';

export const liga: DefinicionVista = {
  id: 'liga',
  titulo: 'Liga de la semana',
  descripcion: 'Cada ronda de la Carrera, el Activador, la Batalla, la Barra de activación, el Duelo VS y la batalla PK de Zukaa le da 1 victoria a la bailarina que más monedas juntó; las victorias se suman toda la semana (desempate: monedas). Su widget muestra la tabla y, al cerrar la semana, el cartel de la campeona.',
  Componente: VistaLiga,
};
