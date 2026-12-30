// =============================================================================
// vistas/alertas/VistaAlertas.tsx — Superposiciones → Alertas → Alertas de eventos
//
// Configura el widget alertas.html: qué eventos se alertan, monedas mínimas, duración y sonido.
// En Personalizar, la «Lluvia de regalos» (fase 5): confeti y monedas a pantalla completa cuando
// llega un regalo grande, del color de la bailarina a la que va; y los sonidos propios y la voz del
// chat (OpcionesSonido.tsx).
// (Port de legado/js/panel/vistas/alertas.js.)
// =============================================================================

import { EditorEstilo } from '../../componentes/EditorEstilo';
import { TarjetaWidget, type PruebaWidget } from '../../componentes/TarjetaWidget';
import { Campo, Casilla, Nota } from '../../componentes/ui';
import { useAjustesWidget } from '../../estado/almacen';
import { ID, lluviaDe, POR_DEFECTO, POR_DEFECTO_LLUVIA, vozDe, type AjustesAlertas, type AjustesLluvia } from './config';
import { SonidosPropios, VozDelChat } from './OpcionesSonido';

const PRUEBAS: PruebaWidget[] = [
  { texto: 'Regalo', evento: (n) => ({ tipo: 'regalo', usuario: n, giftId: '5655', nombre: 'Rose', cantidad: 5, diamantes: 1, imagen: '' }) },
  { texto: 'Seguidor', evento: (n) => ({ tipo: 'follow', usuario: n }) },
  { texto: 'Compartido', evento: (n) => ({ tipo: 'share', usuario: n }) },
];

export function VistaAlertas() {
  const [cfg, cambiarCfg] = useAjustesWidget(ID, POR_DEFECTO);
  const activar = (tipo: keyof AjustesAlertas['eventos']) => (marcada: boolean): void =>
    cambiarCfg((a) => { a.eventos[tipo] = marcada; });
  const lluvia = lluviaDe(cfg);
  const cambiarLluvia = (cambios: Partial<AjustesLluvia>): void => cambiarCfg((a) => { a.lluvia = { ...POR_DEFECTO_LLUVIA, ...(a.lluvia || {}), ...cambios }; });
  // Con la lluvia encendida, una prueba más: un regalo que la alcanza.
  const conLluvia: PruebaWidget[] = lluvia.activa
    ? [...PRUEBAS, { texto: 'Escribir el número 1', evento: (n) => ({ tipo: 'chat', usuario: n, texto: '1' }) }, { texto: `Regalo de ${lluvia.minimo} (lluvia)`, evento: (n) => ({ tipo: 'regalo', usuario: n, giftId: '0', nombre: 'Regalo grande', cantidad: 1, diamantes: lluvia.minimo, imagen: '' }) }]
    : PRUEBAS;
  const voz = vozDe(cfg);
  const pruebas: PruebaWidget[] = voz.activa
    ? [...conLluvia, { texto: 'Mensaje del chat (voz)', evento: (n) => ({ tipo: 'chat', usuario: n, texto: `${voz.prefijo.trim()} ¡Hola! Me encanta este LIVE`.trim() }) }]
    : conLluvia;

  return (
    <>
      <TarjetaWidget
        id={ID}
        titulo="Alertas de eventos"
        archivo="alertas.html"
        forma="cuadrado"
        campos={(
          <>
            <Casilla texto="Regalos" marcada={cfg.eventos.regalo} alCambiar={activar('regalo')} />
            <Casilla texto="Nuevos seguidores" marcada={cfg.eventos.follow} alCambiar={activar('follow')} />
            <Casilla texto="Compartidos" marcada={cfg.eventos.share} alCambiar={activar('share')} />
          </>
        )}
        personalizar={(
          <>
            <Campo etiqueta="Monedas mínimas para alertar un regalo:" tipo="number" valor={cfg.minimo} min={0} alCambiar={(v) => cambiarCfg((a) => { a.minimo = v; })} />
            <Campo etiqueta="Segundos en pantalla:" tipo="number" valor={cfg.duracion} min={2} max={15} alCambiar={(v) => cambiarCfg((a) => { a.duracion = v; })} />
            <Casilla texto="Sonido" marcada={cfg.sonido} alCambiar={(v) => cambiarCfg((a) => { a.sonido = v; })} />
            <SonidosPropios cfg={cfg} cambiarCfg={cambiarCfg} />
            <VozDelChat cfg={cfg} cambiarCfg={cambiarCfg} />
            <div className="opciones-conteo">
              <h3 className="subtitulo">Lluvia de regalos</h3>
              <Casilla texto="Con un regalo grande, llueven confeti y monedas a pantalla completa" marcada={lluvia.activa} alCambiar={(v) => cambiarLluvia({ activa: v })} />
              {lluvia.activa ? (
                <div className="campos">
                  <Campo etiqueta="Desde cuántas monedas:" tipo="number" min={1} step={100} valor={lluvia.minimo} alCambiar={(v) => cambiarLluvia({ minimo: v })} />
                  <Campo etiqueta="Segundos que dura:" tipo="number" min={3} max={15} valor={lluvia.segundos} alCambiar={(v) => cambiarLluvia({ segundos: v })} />
                </div>
              ) : null}
              <Nota className="sin-margen">
                El confeti sale del color de la bailarina a la que va el regalo (la última cuyo número escribió en el chat quien lo
                envía, el mismo número de las competencias), con el nombre de quien lo envió. Cae aunque las alertas de regalos estén apagadas. Para que cubra la pantalla,
                la fuente de las alertas debe ocupar toda la escena.
              </Nota>
            </div>
            <EditorEstilo id={ID} />
          </>
        )}
        pruebas={pruebas}
      />
      <Nota>
        Tamaño recomendado de la fuente en OBS: 1280 × 720. Las alertas hacen fila: se muestran una tras otra.{' '}
        TikTok no siempre manda el precio de los regalos: los que lleguen sin precio se alertan sin importar el mínimo.
      </Nota>
    </>
  );
}
