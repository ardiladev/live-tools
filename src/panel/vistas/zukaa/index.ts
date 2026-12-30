// Juegos → Competencias → Zukaa (#/zukaa). Ver config.ts y VistaZukaa.tsx.
import type { DefinicionVista } from '../tipos';
import './config';
import { VistaZukaa } from './VistaZukaa';

export const zukaa: DefinicionVista = {
  id: 'zukaa',
  titulo: 'Zukaa',
  descripcion: 'Tres momentos en un solo widget: la batalla PK entre 2 y 8 bailarinas, la rotación en solitario (cada una pasa al frente por turnos mientras el público vota y la apoya con regalos) y la clasificación de la noche con todo lo que suman.',
  Componente: VistaZukaa,
};
