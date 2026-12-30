// =============================================================================
// vistas/copia/VistaCopia.tsx — Ajustes → Cuenta → Copia de seguridad
//
// Descarga el estado del panel como .json y lo restaura (ver estado/copia.ts). Restaurar reemplaza
// todo: primero se muestra qué trae el archivo y se pide confirmar; después se puede deshacer.
// =============================================================================

import { useRef, useState } from 'react';
import { Aviso, Nota, Tarjeta, useAviso } from '../../componentes/ui';
import { obtener } from '../../estado/almacen';
import {
  crearCopia, deshacerRestauracion, leerCopia, nombreCopia, restaurarCopia, sePuedeDeshacer, type Copia,
} from '../../estado/copia';
import { descargar } from '../../utiles/xlsx';

const cuantos = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

function resumen({ creada, panel }: Copia): string {
  const fecha = new Date(creada);
  const cuando = Number.isNaN(fecha.getTime()) ? 'sin fecha' : fecha.toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' });
  return [
    `Copia del ${cuando}`,
    panel.conexion.usuario ? `cuenta @${panel.conexion.usuario}` : 'sin cuenta',
    cuantos(Object.keys(panel.nube.ids).length, 'widget conectado a OBS', 'widgets conectados a OBS'),
    cuantos(Object.keys(panel.regalos).length, 'regalo en el catálogo', 'regalos en el catálogo'),
  ].join(' · ');
}

export function VistaCopia() {
  const archivo = useRef<HTMLInputElement>(null);
  const [elegida, setElegida] = useState<Copia | null>(null);
  const [avisoExportar, avisarExportar] = useAviso(9000);
  const [avisoImportar, avisarImportar] = useAviso(9000);
  const [deshacible] = useState(sePuedeDeshacer);

  function exportar(): void {
    descargar(new TextEncoder().encode(crearCopia(obtener())), nombreCopia(), 'application/json');
    avisarExportar('Copia descargada. Guárdala en un lugar privado.');
  }

  async function elegir(f: File | undefined): Promise<void> {
    if (!f) return;
    setElegida(null);
    try {
      setElegida(leerCopia(await f.text()));
    } catch (error) {
      avisarImportar((error as Error).message, { error: true });
    }
  }

  function hacer(cambio: () => void): void {
    try {
      cambio();
      location.reload(); // el panel vuelve a cargar todo y lo sube a OBS
    } catch (error) {
      avisarImportar((error as Error).message, { error: true });
    }
  }

  return (
    <>
      <Tarjeta titulo="Guardar una copia" ancha>
        <Nota className="error">
          <b>El archivo contiene claves:</b> tu API key de Euler Stream y el secreto que permite controlar tus widgets.
          Quien lo tenga puede usarlas. No lo compartas, no lo subas a internet y no lo abras en el LIVE.
        </Nota>
        <div className="fila-acciones separado-arriba">
          <button className="principal" onClick={exportar}>Exportar copia</button>
        </div>
        <Aviso aviso={avisoExportar} />
        <Nota>
          Incluye la conexión, los ajustes y el estilo de cada widget, las bailarinas con sus fotos y el catálogo de
          regalos. No incluye el progreso de metas y juegos, que se guarda en OBS.
        </Nota>
      </Tarjeta>

      <Tarjeta titulo="Restaurar una copia" ancha>
        <input
          ref={archivo}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Archivo de la copia"
          onChange={(e) => { void elegir(e.target.files?.[0]); e.target.value = ''; }}
        />
        {elegida ? (
          <>
            <Nota>{resumen(elegida)}</Nota>
            <Nota>
              <b>Esto reemplaza todo lo que hay en este panel</b> y llega a OBS en unos segundos. No lo hagas en medio
              de un LIVE: con una copia antigua, los juegos y metas que reiniciaste después vuelven a 0.
            </Nota>
            <div className="fila-acciones separado-arriba">
              <button className="principal" onClick={() => hacer(() => restaurarCopia(elegida.panel, obtener()))}>Reemplazar y restaurar</button>
              <button onClick={() => setElegida(null)}>Cancelar</button>
            </div>
          </>
        ) : (
          <div className="fila-acciones">
            <button onClick={() => archivo.current?.click()}>Elegir archivo…</button>
            {deshacible && <button onClick={() => hacer(deshacerRestauracion)}>Deshacer la última restauración</button>}
          </div>
        )}
        <Aviso aviso={avisoImportar} />
        <Nota>
          En otro navegador, las fuentes que ya tienes en OBS siguen funcionando y obedecen al panel restaurado. Usa un
          solo panel a la vez: si vuelves a abrir el anterior, mandará a OBS sus ajustes viejos.
        </Nota>
      </Tarjeta>
    </>
  );
}
