// Juegos → Con el chat → Encuesta (#/encuesta), Trivia (#/trivia) y Sorteo (#/sorteo): el mismo
// widget encuesta.html. Ver config.ts y VistaEncuesta.tsx.
import { createElement } from 'react';
import type { DefinicionVista } from '../tipos';
import type { IdEncuesta } from './config';
import { VistaEncuesta } from './VistaEncuesta';

const crearVista = (id: IdEncuesta, titulo: string, descripcion: string): DefinicionVista =>
  ({ id, titulo, descripcion, Componente: () => createElement(VistaEncuesta, { id }) });

export const encuesta = crearVista(
  'encuesta', 'Encuesta',
  'El chat vota escribiendo la letra de una opción (A, B, C…), su número o la opción misma, y las barras crecen en vivo. Sirve para que el público decida algo.',
);
export const trivia = crearVista(
  'trivia', 'Trivia',
  'Una pregunta con respuesta correcta: el chat responde con la letra y, al cerrar la votación, se revela la correcta y quién acertó primero.',
);
export const sorteo = crearVista(
  'sorteo', 'Sorteo',
  'Quien escribe la palabra clave (o envía el regalo elegido) entra al sorteo; «Sortear» elige al ganador con una animación.',
);
