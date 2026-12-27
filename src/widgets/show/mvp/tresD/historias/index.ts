// =============================================================================
// widgets/show/mvp/tresD/historias/index.ts — La lista de las quince historias del MVP en 3D, una por archivo
//
// Cada una cuenta algo corto (unos 2 s) y termina con la medalla en el centro, en CHOQUE_S. Lo que
// comparten está en comun.ts; las herramientas, en ../taller.ts. Para añadir otra: su archivo aquí, su
// nombre en la lista y su choque en ../../repertorio.ts.
// =============================================================================

import type { AnimacionHistoria } from '../../repertorio';
import type { Escenario, Taller } from '../base';
import { agujero } from './agujero';
import { bombardeo } from './bombardeo';
import { boveda } from './boveda';
import { cofre } from './cofre';
import { cohete } from './cohete';
import { demolicion } from './demolicion';
import { dragon } from './dragon';
import { forja } from './forja';
import { geoda } from './geoda';
import { hielo } from './hielo';
import { kraken } from './kraken';
import { ovni } from './ovni';
import { rayo } from './rayo';
import { templo } from './templo';
import { volcan } from './volcan';

export const HISTORIAS: Record<AnimacionHistoria, (t: Taller) => Escenario> = {
  volcan, bombardeo, cofre, boveda, dragon, cohete, rayo, hielo, forja, ovni, templo, kraken, agujero, geoda, demolicion,
};
