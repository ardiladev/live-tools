// Juegos → Retos del público → Jefe del LIVE (#/jefe) y Mascota del LIVE (#/mascota): el mismo
// widget jefe.html. Ver config.ts y VistaJefe.tsx.
import type { DefinicionVista } from '../tipos';
import './config';
import { VistaJefe, VistaMascota } from './VistaJefe';

export const jefe: DefinicionVista = {
  id: 'jefe',
  titulo: 'Jefe del LIVE',
  descripcion: 'Un reto cooperativo: el chat le quita vida al jefe con likes y regalos. Si lo dejan en 0 antes de que se acabe el tiempo, se desbloquea el reto.',
  Componente: VistaJefe,
};

export const mascota: DefinicionVista = {
  id: 'mascota',
  titulo: 'Mascota del LIVE',
  descripcion: 'Una criatura fantástica que armas a tu gusto: crece con los regalos (le dan de comer), se alegra con los likes y se duerme si nadie escribe en el chat. Tiene 5 formas, según su especie.',
  Componente: VistaMascota,
};
