// Juegos → Retos del público → Bóveda dorada (#/boveda), Mapa de aventura (#/mapa) y Bingo de
// regalos (#/bingo): el mismo widget boveda.html. Ver config.ts y VistaBoveda.tsx.
import { createElement } from 'react';
import type { DefinicionVista } from '../tipos';
import type { IdBoveda } from './config';
import { VistaBoveda } from './VistaBoveda';

const crearVista = (id: IdBoveda, titulo: string, descripcion: string): DefinicionVista =>
  ({ id, titulo, descripcion, Componente: () => createElement(VistaBoveda, { id }) });

export const boveda = crearVista(
  'boveda', 'Bóveda dorada',
  'Una caja sorpresa: los regalos llenan la barra hacia una meta de monedas y, cuando se llega, la bóveda se abre y revela el premio secreto.',
);
export const mapa = crearVista(
  'mapa', 'Mapa de aventura',
  'Los regalos mueven la ficha del público por un camino de casillas (premio, reto o trampa) hasta llegar al tesoro.',
);
export const bingo = crearVista(
  'bingo', 'Bingo de regalos',
  'Un cartón de 3 × 3 con un regalo en cada casilla: cada regalo sella la suya, cada línea tiene premio y el cartón lleno abre el premio mayor.',
);
