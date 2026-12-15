// Juegos → Competencias → Carrera de regalos (#/carrera). Ver config.ts y VistaCarrera.tsx.
import type { DefinicionVista } from '../tipos';
import './config';
import { VistaCarrera } from './VistaCarrera';

export const carrera: DefinicionVista = {
  id: 'carrera',
  titulo: 'Carrera de regalos',
  descripcion: 'Una carrera entre bailarinas: al iniciar, cada una recibe un número; quien lo escribe en el chat se une a ella y cada regalo suyo suma monedas a su barra. Con reloj por rondas que manejas desde aquí.',
  Componente: VistaCarrera,
};
