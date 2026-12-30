// Ajustes → Cuenta → Mi cuenta (#/cuenta). Ver VistaCuenta.tsx y estado/cuenta.ts.
import type { DefinicionVista } from '../tipos';
import { VistaCuenta } from './VistaCuenta';

export const cuenta: DefinicionVista = {
  id: 'cuenta',
  titulo: 'Mi cuenta',
  descripcion: 'Entra con la misma cuenta en cualquier ordenador y tendrás tu usuario de TikTok, tus bailarinas y tus widgets.',
  Componente: VistaCuenta,
};
