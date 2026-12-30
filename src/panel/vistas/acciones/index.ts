// Superposiciones → Alertas → Acciones (#/acciones). Ver config.ts y VistaAcciones.tsx.
import type { DefinicionVista } from '../tipos';
import './config';
import { VistaAcciones } from './VistaAcciones';

export const acciones: DefinicionVista = {
  id: 'acciones',
  titulo: 'Acciones por regalo o comando',
  descripcion: 'Reglas del tipo «si llega este regalo o escriben este comando, haz esto»: un mensaje, una imagen, confeti, un sonido o un reto.',
  Componente: VistaAcciones,
};
