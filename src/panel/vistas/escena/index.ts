// Superposiciones → Escena → Escena única (#/escena). Ver config.ts, Lienzo.tsx y VistaEscena.tsx.
import type { DefinicionVista } from '../tipos';
import './config';
import { VistaEscena } from './VistaEscena';

export const escena: DefinicionVista = {
  id: 'escena',
  titulo: 'Escena única',
  descripcion: 'Varias dinámicas a la vez con UNA sola URL: eliges cuáles se ven y las acomodas arrastrando. Una sola conexión con el LIVE para todas.',
  Componente: VistaEscena,
};
