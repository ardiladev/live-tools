// Juegos → Competencias → Batalla de regalos (#/batalla). Ver config.ts y VistaBatalla.tsx.
import type { DefinicionVista } from '../tipos';
import './config';
import { VistaBatalla } from './VistaBatalla';

export const batalla: DefinicionVista = {
  id: 'batalla',
  titulo: 'Batalla de regalos',
  descripcion: 'Un tira y afloja entre dos equipos de bailarinas: quien escribe en el chat el número de una se une a su equipo y cada regalo suyo empuja la barra hacia su lado. Ideal para batallas de baile o de equipos.',
  Componente: VistaBatalla,
};
