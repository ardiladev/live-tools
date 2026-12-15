// Juegos → Competencias → Activador (#/marcador; antes "Marcador"). Ver config.ts y VistaMarcador.tsx.
import type { DefinicionVista } from '../tipos';
import './config';
import { VistaMarcador } from './VistaMarcador';

export const marcador: DefinicionVista = {
  id: 'marcador',
  titulo: 'Activador',
  descripcion: 'Cada bailarina tiene su número: quien lo escribe en el chat queda con ella, y cada regalo suyo la enciende los segundos que elijas; luego se apaga sola. Su puntaje se puede mostrar u ocultar; con un reloj arriba.',
  Componente: VistaMarcador,
};
