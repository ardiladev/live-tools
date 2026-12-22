// =============================================================================
// widgets/activador/FilaDonantes.tsx — Las fotos pequeñas de quienes encendieron a la bailarina
//
// Solo la foto, sin nombre (si TikTok no la mandó o ya no carga, su inicial). Cada una se quita sola
// al acabarse el tiempo que aportó (ver donantes.ts). Si son muchas se montan un poco unas sobre
// otras y, si ni así caben, la última burbuja dice cuántas faltan (+3).
// =============================================================================

import { useState } from 'react';
import type { Donante } from './donantes';

/** Burbujas que caben debajo de una bailarina, y desde cuántas se montan. */
const CABEN = 8;
const SUELTAS = 5;

export function FilaDonantes({ donantes }: { donantes: readonly Donante[] }) {
  const sobran = donantes.length > CABEN ? donantes.length - (CABEN - 1) : 0;
  const visibles = sobran ? donantes.slice(0, CABEN - 1) : donantes;
  return (
    <div className={donantes.length > SUELTAS ? 'donantes juntas' : 'donantes'}>
      {visibles.map((d) => <FotoDonante key={d.clave} donante={d} />)}
      {sobran ? <span className="donante mas">+{sobran}</span> : null}
    </div>
  );
}

function FotoDonante({ donante: { nombre, foto } }: { donante: Donante }) {
  const [fallo, setFallo] = useState('');
  return (
    <span className="donante">
      {foto && foto !== fallo
        ? <img src={foto} alt="" referrerPolicy="no-referrer" onError={() => setFallo(foto)} />
        : (Array.from(nombre.trim())[0] ?? '?').toUpperCase()}
    </span>
  );
}
