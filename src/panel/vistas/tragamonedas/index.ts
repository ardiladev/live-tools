// Juegos → Sorteos → Tragamonedas (#/tragamonedas) y Dado del reto (#/dado): el mismo widget
// tragamonedas.html. Ver config.ts y VistaTragamonedas.tsx.
import { createElement } from 'react';
import type { DefinicionVista } from '../tipos';
import './config';
import { VistaTragamonedas } from './VistaTragamonedas';

export const tragamonedas: DefinicionVista = {
  id: 'tragamonedas',
  titulo: 'Tragamonedas',
  descripcion: 'Como la ruleta, pero con tres rodillos: cada vez que alguien envía el regalo, giran y se detienen uno tras otro (por ejemplo: quién baila, qué baile y cómo).',
  Componente: () => createElement(VistaTragamonedas, { id: 'tragamonedas' }),
};

export const dado: DefinicionVista = {
  id: 'dado',
  titulo: 'Dado del reto',
  descripcion: 'Un dado grande que rueda con el regalo y elige una de seis opciones: el estilo, la canción o la dificultad del siguiente baile.',
  Componente: () => createElement(VistaTragamonedas, { id: 'dado' }),
};
