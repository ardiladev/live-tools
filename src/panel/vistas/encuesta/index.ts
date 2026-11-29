// Juegos → Con el chat → Encuesta, trivia y sorteo (#/encuesta). Ver config.ts y VistaEncuesta.tsx.
import type { DefinicionVista } from '../tipos';
import './config';
import { VistaEncuesta } from './VistaEncuesta';

export const encuesta: DefinicionVista = {
  id: 'encuesta',
  titulo: 'Encuesta, trivia y sorteo',
  descripcion: 'El chat vota escribiendo la letra de una opción (encuesta o trivia con respuesta correcta), o entra a un sorteo con una palabra clave o un regalo. Un solo widget con tres modos.',
  Componente: VistaEncuesta,
};
