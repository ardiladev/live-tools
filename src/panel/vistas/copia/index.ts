// Ajustes → Cuenta → Copia de seguridad (#/copia). Ver VistaCopia.tsx.
import type { DefinicionVista } from '../tipos';
import { VistaCopia } from './VistaCopia';

export const copia: DefinicionVista = {
  id: 'copia',
  titulo: 'Copia de seguridad',
  descripcion: 'Guarda todo lo del panel en un archivo y recupéralo aquí o en otro navegador, sin volver a copiar las URLs en OBS.',
  Componente: VistaCopia,
};
