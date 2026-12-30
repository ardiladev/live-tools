// =============================================================================
// vistas/acciones/VistaAcciones.tsx — Superposiciones → Alertas → Acciones por regalo o comando
//
// La lista de reglas (crear, editar, encender o apagar y borrar) y la tarjeta del widget, con un
// botón de prueba por regla que manda a la vista previa el evento que la dispara.
// Secciones: 1. Vista · 2. Una regla · 3. Sus campos
// =============================================================================

import type { Draft } from 'immer';
import { useEffect, useRef, useState } from 'react';
import { nubeActiva } from '../../../nucleo/nube';
import { DESCANSO_MAX_S, DURACION_MAX_S, DURACION_MIN_S, SONIDOS } from '../../../widgets/acciones/reglas';
import { EditorEstilo } from '../../componentes/EditorEstilo';
import { ListaRegalos } from '../../componentes/piezasJuego';
import { TarjetaWidget, type PruebaWidget } from '../../componentes/TarjetaWidget';
import { Campo, Casilla, Nota, Tarjeta } from '../../componentes/ui';
import { nombreRegalo, useAjustesWidget, usarAlmacen } from '../../estado/almacen';
import { textoLimpio } from '../../utiles/piezas';
import { asegurarCola } from '../cola/compartido';
import {
  eventoDePrueba, ID, MAX_REGLAS, POR_DEFECTO, problemaDe, regaloDe, reglaNueva, reglasListas, type ReglaAjustes,
} from './config';

const LISTA = 'regalos-acciones';
const SIN_RECARGAR = ['rg', 'rc'] as const;
const OPCIONES_SONIDO = [['', 'Sin sonido'], ...Object.entries(SONIDOS)] as [string, string][];


// -----------------------------------------------------------------------------
// 1. Vista
// -----------------------------------------------------------------------------

export function VistaAcciones() {
  const [cfg, cambiarCfg] = useAjustesWidget(ID, POR_DEFECTO);
  const regalos = usarAlmacen((e) => e.regalos);
  const [abierta, setAbierta] = useState('');

  const crear = (tipo: ReglaAjustes['tipo']): void => {
    const nueva = reglaNueva(tipo);
    cambiarCfg((a) => { if (a.reglas.length < MAX_REGLAS) a.reglas.push(nueva); });
    setAbierta(nueva.id);
  };
  const cambiarRegla = (id: string, receta: (r: Draft<ReglaAjustes>) => void): void =>
    cambiarCfg((a) => { const r = a.reglas.find((x) => x.id === id); if (r) receta(r); });
  const borrar = (id: string): void => cambiarCfg((a) => { a.reglas = a.reglas.filter((r) => r.id !== id); });

  const pruebas: PruebaWidget[] = reglasListas(cfg).map((r) => ({
    texto: disparadorDe(r, nombreRegalo(regaloDe(regalos, r.giftId))),
    evento: (nombre) => eventoDePrueba(r, regalos, nombre),
  }));
  const lleno = cfg.reglas.length >= MAX_REGLAS;

  return (
    <>
      <Tarjeta titulo={`Reglas (${cfg.reglas.length} de ${MAX_REGLAS})`} ancha>
        <ListaRegalos id={LISTA} />
        {cfg.reglas.length ? null : <Nota className="sin-margen">Todavía no hay reglas. Crea la primera: elige qué la dispara y qué pasa en pantalla.</Nota>}
        <div className="reglas">
          {cfg.reglas.map((r) => (
            <FilaRegla
              key={r.id}
              regla={r}
              abierta={abierta === r.id}
              alAbrir={() => setAbierta((id) => (id === r.id ? '' : r.id))}
              cambiar={(receta) => cambiarRegla(r.id, receta)}
              borrar={() => borrar(r.id)}
            />
          ))}
        </div>
        <div className="fila-acciones separado-arriba">
          <button className="principal" disabled={lleno} onClick={() => crear('regalo')}>+ Regla por regalo</button>
          <button className="principal" disabled={lleno} onClick={() => crear('comando')}>+ Regla por comando</button>
        </div>
      </Tarjeta>
      <TarjetaWidget
        id={ID}
        titulo="Acciones en pantalla"
        archivo="acciones.html"
        forma="vertical"
        sinRecargar={SIN_RECARGAR}
        personalizar={<EditorEstilo id={ID} />}
        pruebas={pruebas}
      />
      <Nota>
        Tamaño recomendado de la fuente en OBS: 1080 × 1920. Un combo dispara la regla una sola vez, con su cantidad total. Si
        coinciden varias, salen una tras otra. Pon esta fuente una sola vez: si la abres en dos escenas, los retos entrarían dos veces.
      </Nota>
    </>
  );
}

/** «Rosa ×5» o «!baile». */
function disparadorDe(r: ReglaAjustes, nombre: string): string {
  if (r.tipo === 'comando') return textoLimpio(r.comando) || 'Comando';
  const minimo = Number(r.minimo) > 1 ? ` ×${r.minimo}` : '';
  return `${nombre || (textoLimpio(r.giftId) ? `Regalo ${textoLimpio(r.giftId)}` : 'Regalo')}${minimo}`;
}

function accionesDe(r: ReglaAjustes): string {
  return [
    textoLimpio(r.texto) && 'mensaje', textoLimpio(r.imagen) && 'imagen', r.confeti && 'confeti',
    r.sonido && 'sonido', textoLimpio(r.reto) && 'reto',
  ].filter(Boolean).join(' + ');
}


// -----------------------------------------------------------------------------
// 2. Una regla
// -----------------------------------------------------------------------------

interface PropsRegla {
  regla: ReglaAjustes;
  cambiar: (receta: (r: Draft<ReglaAjustes>) => void) => void;
}

function FilaRegla({ regla, abierta, alAbrir, cambiar, borrar }: PropsRegla & { abierta: boolean; alAbrir: () => void; borrar: () => void }) {
  const regalo = usarAlmacen((e) => regaloDe(e.regalos, regla.giftId));
  const nombre = disparadorDe(regla, nombreRegalo(regalo));
  const problema = problemaDe(regla);
  // Borrar se confirma con un segundo clic (sin ventanas emergentes del navegador).
  const [confirmar, setConfirmar] = useState(false);
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(espera.current), []);
  const alBorrar = (): void => {
    if (confirmar) {
      borrar();
      return;
    }
    setConfirmar(true);
    espera.current = setTimeout(() => setConfirmar(false), 4000);
  };

  return (
    <div className={regla.activa ? 'regla' : 'regla apagada'}>
      <div className="regla-cabecera">
        <Casilla texto="" title={regla.activa ? 'Encendida' : 'Apagada'} marcada={regla.activa} alCambiar={(v) => cambiar((r) => { r.activa = v; })} />
        <div className="regla-resumen">
          <b>{nombre}</b>
          <span className={problema ? 'nota sin-margen regla-problema' : 'nota sin-margen'}>{problema || accionesDe(regla)}</span>
        </div>
        <button aria-expanded={abierta} aria-label={`Editar la regla ${nombre}`} onClick={alAbrir}>{abierta ? 'Cerrar' : 'Editar'}</button>
        <button aria-label={`Borrar la regla ${nombre}`} onClick={alBorrar}>{confirmar ? '¿Seguro?' : 'Borrar'}</button>
      </div>
      {abierta ? <CamposRegla regla={regla} cambiar={cambiar} /> : null}
    </div>
  );
}


// -----------------------------------------------------------------------------
// 3. Sus campos (cada cambio se guarda al instante, como en el resto del panel)
// -----------------------------------------------------------------------------

function CamposRegla({ regla: r, cambiar }: PropsRegla) {
  return (
    <div className="regla-campos">
      <h3 className="subtitulo">Cuándo</h3>
      <div className="campos">
        {r.tipo === 'regalo' ? (
          <>
            <Campo etiqueta="ID del regalo:" valor={r.giftId} list={LISTA} inputMode="numeric" placeholder="Elige uno o escribe su ID" alCambiar={(v) => cambiar((x) => { x.giftId = v.trim(); })} />
            <Campo etiqueta="Cantidad mínima:" tipo="number" min={1} valor={r.minimo} alCambiar={(v) => cambiar((x) => { x.minimo = v; })} />
          </>
        ) : (
          <Campo etiqueta="Comando en el chat:" valor={r.comando} maxLength={40} placeholder="!baile" alCambiar={(v) => cambiar((x) => { x.comando = v; })} />
        )}
        <Campo etiqueta="Descanso entre disparos (segundos):" tipo="number" min={0} max={DESCANSO_MAX_S} valor={r.descanso} alCambiar={(v) => cambiar((x) => { x.descanso = v; })} />
      </div>
      <h3 className="subtitulo">Qué pasa</h3>
      <div className="campos">
        <Campo etiqueta="Mensaje:" valor={r.texto} maxLength={140} placeholder="Vacío = sin mensaje" alCambiar={(v) => cambiar((x) => { x.texto = v; })} />
        <Campo etiqueta="Imagen o GIF (URL):" valor={r.imagen} placeholder="https://…" alCambiar={(v) => cambiar((x) => { x.imagen = v; })} />
        <Campo etiqueta="Sonido:" tipo="select" valor={r.sonido} opciones={OPCIONES_SONIDO} alCambiar={(v) => cambiar((x) => { x.sonido = v as ReglaAjustes['sonido']; })} />
        <Campo etiqueta="Segundos en pantalla:" tipo="number" min={DURACION_MIN_S} max={DURACION_MAX_S} valor={r.duracion} alCambiar={(v) => cambiar((x) => { x.duracion = v; })} />
        {nubeActiva() ? (
          <Campo
            etiqueta="Reto para la Cola de retos:"
            valor={r.reto}
            maxLength={120}
            placeholder="Vacío = sin reto"
            alCambiar={(v) => cambiar((x) => { x.reto = v; })}
            // Supabase solo acepta retos en una cola guardada.
            onBlur={() => { if (textoLimpio(r.reto)) void asegurarCola(); }}
          />
        ) : null}
        <Casilla texto="Confeti" marcada={r.confeti} alCambiar={(v) => cambiar((x) => { x.confeti = v; })} />
      </div>
      <Nota className="sin-margen">
        En el mensaje y en el reto puedes usar {'{usuario}'}{r.tipo === 'regalo' ? ', {regalo} y {cantidad}' : ''}.
        {r.tipo === 'regalo' ? <> Los regalos que ya llegaron a tu LIVE salen en la lista; el resto, en el <a href="#/regalos">Buscador de regalos</a>.</> : ' Vale en mayúsculas o minúsculas, al comienzo del mensaje.'}
      </Nota>
    </div>
  );
}
