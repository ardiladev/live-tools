// Juegos → Competencias → Show por rondas (#/show). Ver config.ts y VistaShow.tsx.
import type { DefinicionVista } from '../tipos';
import './config';
import { VistaShow } from './VistaShow';

export const show: DefinicionVista = {
  id: 'show',
  titulo: 'Show por rondas',
  descripcion: 'Un show de varias rondas entre varias bailarinas: el público se une escribiendo su número, la barra se reparte según los puntos (monedas y taps), con burbujas de apoyo, MVP de cada bailarina, multiplicador ×3, comodines, pronóstico, ronda de taps y formato eliminación con remontada y repechaje. Al final, podio con la campeona y wins para la Liga de la semana.',
  Componente: VistaShow,
};
