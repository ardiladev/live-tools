// Bailarinas → En pantalla → Mascotas de bailarinas (#/mascotas). Ver config.ts y VistaMascotas.tsx.
import type { DefinicionVista } from '../tipos';
import './config';
import { VistaMascotas } from './VistaMascotas';

export const mascotas: DefinicionVista = {
  id: 'mascotas',
  titulo: 'Mascotas de bailarinas',
  descripcion: 'Cada bailarina tiene su propia criatura fantástica: nace al llegar a 100.000 diamantes entre todos sus LIVE y evoluciona cada 100.000 más. Tú eliges la especie, los colores y los detalles.',
  Componente: VistaMascotas,
};
