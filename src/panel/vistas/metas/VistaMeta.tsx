// =============================================================================
// vistas/metas/VistaMeta.tsx — Una meta (likes, seguidores, compartidos o monedas)
//
// Configura el widget meta.html: objetivo, título, qué hacer al alcanzarla y color propio
// opcional. (Port de la sección 2 de legado/js/panel/vistas/metas.js.)
// =============================================================================

import type { EventoLive } from '../../../tipos/eventos';
import type { TipoMeta } from '../../../widgets/meta/config';
import { EditorEstilo } from '../../componentes/EditorEstilo';
import { TarjetaWidget, type PruebaWidget } from '../../componentes/TarjetaWidget';
import { Aviso, Campo, Casilla, Nota, Tarjeta, useAviso } from '../../componentes/ui';
import { useAjustesWidget } from '../../estado/almacen';
import { subir } from '../../estado/sincronizar';
import { ACCIONES_AL_ALCANZAR, DURACIONES_CONFETI, idMeta, POR_DEFECTO, TIPOS } from './config';

const like = (cantidad: number) => (usuario: string): EventoLive => ({ tipo: 'like', usuario, cantidad, total: 0, propios: cantidad });

const PRUEBAS: Record<TipoMeta, PruebaWidget[]> = {
  likes: [
    { texto: '+50 likes', evento: like(50) },
    { texto: '+500 likes', evento: like(500) },
  ],
  follows: [{ texto: '+1 seguidor', evento: (usuario) => ({ tipo: 'follow', usuario }) }],
  shares: [{ texto: '+1 compartido', evento: (usuario) => ({ tipo: 'share', usuario }) }],
  monedas: [
    { texto: 'Rosa (1)', evento: (usuario) => ({ tipo: 'regalo', usuario, giftId: '5655', nombre: 'Rose', cantidad: 1, diamantes: 1, imagen: '' }) },
    { texto: 'Regalo de 100', evento: (usuario) => ({ tipo: 'regalo', usuario, giftId: '0', nombre: 'Regalo', cantidad: 1, diamantes: 100, imagen: '' }) },
  ],
};

export function VistaMeta({ tipo }: { tipo: TipoMeta }) {
  const t = TIPOS[tipo];
  const id = idMeta(tipo);
  const [cfg, cambiarCfg] = useAjustesWidget(id, POR_DEFECTO[tipo]);
  const [aviso, avisar] = useAviso();

  function reiniciar(): void {
    cambiarCfg((a) => { a.ronda = Date.now(); });
    void subir(id); // sin la espera habitual
    avisar('La meta vuelve a 0 en OBS.');
  }

  return (
    <>
      <TarjetaWidget
        id={id}
        titulo={`Meta de ${t.titulo.toLowerCase()}`}
        archivo="meta.html"
        forma="horizontal"
        // El reinicio llega a la vista previa sin recargarla.
        sinRecargar={['ro']}
        campos={(
          <>
            <Campo etiqueta="Meta:" tipo="number" valor={cfg.objetivo} min={1} alCambiar={(v) => cambiarCfg((a) => { a.objetivo = v; })} />
            <Campo etiqueta="Título:" valor={cfg.titulo} maxLength={40} alCambiar={(v) => cambiarCfg((a) => { a.titulo = v; })} />
            <Campo etiqueta="Cuando se alcance:" tipo="select" valor={cfg.alAlcanzar} opciones={ACCIONES_AL_ALCANZAR} alCambiar={(v) => cambiarCfg((a) => { a.alAlcanzar = v; })} />
            <Campo etiqueta="Color propio:" tipo="color" valor={cfg.color} disabled={!cfg.colorPropio} alCambiar={(v) => cambiarCfg((a) => { a.color = v; })} />
            <Casilla texto="Color propio (si no, el acento del estilo visual)" marcada={cfg.colorPropio} alCambiar={(v) => cambiarCfg((a) => { a.colorPropio = v; })} />
          </>
        )}
        personalizar={(
          <>
            <Casilla texto="Sonido al alcanzar la meta" marcada={cfg.sonido} alCambiar={(v) => cambiarCfg((a) => { a.sonido = v; })} />
            <Casilla texto="Confeti al alcanzar la meta (sale del centro, sobre la barra)" marcada={cfg.confeti} alCambiar={(v) => cambiarCfg((a) => { a.confeti = v; })} />
            {cfg.confeti && (
              <Campo etiqueta="El confeti sigue saliendo:" tipo="select" valor={cfg.segundosConfeti} opciones={DURACIONES_CONFETI} alCambiar={(v) => cambiarCfg((a) => { a.segundosConfeti = v; })} />
            )}
            <EditorEstilo id={id} />
          </>
        )}
        pruebas={PRUEBAS[tipo]}
      />
      <Tarjeta titulo="Progreso" ancha>
        <div className="fila-acciones">
          <button className="principal" onClick={reiniciar} title="Pone el conteo en 0 y la meta en la que escribiste arriba">Empezar de cero</button>
        </div>
        <Aviso aviso={aviso} />
        <Nota>
          El conteo se guarda en OBS: si la fuente se recarga o cierras OBS, sigue donde iba, también en el LIVE siguiente.{' '}
          Pulsa «Empezar de cero» al comenzar cada LIVE si quieres contar desde 0.
        </Nota>
      </Tarjeta>
      <Nota>
        Tamaño recomendado de la fuente en OBS: 1200 × 400. Lo que pase mientras la fuente está cerrada no se cuenta.
        {t.aviso ? ` ${t.aviso}` : ''}
      </Nota>
    </>
  );
}
