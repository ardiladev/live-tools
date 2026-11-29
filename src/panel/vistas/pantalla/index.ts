// Bailarinas → En pantalla → Bailarinas en pantalla (#/pantalla) y Créditos finales (#/creditos).
// Las dos salen de la misma fábrica (config.ts y VistaPantalla.tsx) y usan el widget pantalla.html.
import { createElement } from 'react';
import type { DefinicionVista } from '../tipos';
import { VARIANTES, type IdPantalla } from './config';
import './pausa';
import { VistaPantalla } from './VistaPantalla';
import { VistaPausa } from './VistaPausa';

function crearVista(id: IdPantalla): DefinicionVista {
  const { titulo, descripcion } = VARIANTES[id];
  return { id, titulo, descripcion, Componente: () => createElement(VistaPantalla, { id }) };
}

export const pantalla = crearVista('pantalla');
export const creditos = crearVista('creditos');

// Superposiciones → Escena → Pantalla de pausa (#/pausa): el mismo widget pantalla.html en modo pausa.
export const pausa: DefinicionVista = {
  id: 'pausa',
  titulo: 'Pantalla de pausa',
  descripcion: 'Para los descansos: «Volvemos en…» con cuenta regresiva, lo que viene después y los mejores apoyos del LIVE.',
  Componente: VistaPausa,
};
