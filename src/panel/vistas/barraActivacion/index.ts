// Juegos → Competencias → Barra de activación (#/activacion) y Subasta de canciones (#/subasta):
// el mismo widget activacion.html. Ver config.ts y VistaBarraActivacion.tsx.
import { createElement } from 'react';
import type { DefinicionVista } from '../tipos';
import './config';
import { VistaBarraActivacion } from './VistaBarraActivacion';

export const barraActivacion: DefinicionVista = {
  id: 'activacion',
  titulo: 'Barra de activación',
  descripcion: 'Una sola barra repartida entre 2 a 4 equipos de bailarinas: quien escribe en el chat el número de una se une a su equipo y desde ahí todos sus regalos le suman. Cada cuadrante crece con el porcentaje de monedas de su equipo; gana el que tenga más cuando se acaba el tiempo.',
  Componente: () => createElement(VistaBarraActivacion, { id: 'activacion' }),
};

export const subasta: DefinicionVista = {
  id: 'subasta',
  titulo: 'Subasta de canciones',
  descripcion: 'Cada equipo es una canción: el público puja con regalos (su activador, o escribiendo su nombre) y, al acabarse el tiempo, se baila la que más monedas juntó.',
  Componente: () => createElement(VistaBarraActivacion, { id: 'subasta' }),
};
