// =============================================================================
// panel/componentes/BotonAnular.tsx — «Anular URL»: cambia el código de acceso de un widget
//
// Solo sale con permisos temporales (estado/acceso.ts). La URL anterior deja de poder conectarse;
// hay que copiar la nueva en OBS. Una conexión ya abierta sigue hasta que se corte.
// =============================================================================

import { useEffect, useRef, useState } from 'react';
import { renovarCodigo, usaPermisos } from '../estado/acceso';
import { usarAlmacen } from '../estado/almacen';
import { codigoRegistrado, subir } from '../estado/sincronizar';

const ESPERA_CONFIRMAR_MS = 4000;

export function BotonAnular({ id, avisar }: { id: string; avisar: (texto: string, opciones?: { error?: boolean }) => void }) {
  const visible = usarAlmacen((e) => usaPermisos(e.conexion));
  const [seguro, setSeguro] = useState(false);
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(temporizador.current), []);
  if (!visible) return null;

  async function pulsar(): Promise<void> {
    clearTimeout(temporizador.current);
    if (!seguro) {
      setSeguro(true);
      temporizador.current = setTimeout(() => setSeguro(false), ESPERA_CONFIRMAR_MS);
      return;
    }
    setSeguro(false);
    renovarCodigo(id);
    await subir(id);
    if (codigoRegistrado(id)) avisar('URL anterior anulada. Copia la nueva y pégala en OBS.');
    else avisar('No se pudo anular: la URL anterior sigue sirviendo. Revisa tu conexión y vuelve a pulsar.', { error: true });
  }

  return (
    <div className="fila-acciones separado-arriba">
      <button onClick={() => { void pulsar(); }} title="La URL actual deja de servir y se crea otra">
        {seguro ? '¿Seguro? Pulsa otra vez' : 'Anular URL'}
      </button>
    </div>
  );
}
