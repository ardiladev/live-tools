// =============================================================================
// vistas/pantalla/VistaPausa.tsx — Superposiciones → Escena → Pantalla de pausa
//
// Para los descansos: «Empezar pausa» guarda la hora de término y llega a OBS al instante; «+1
// min» la alarga y «Terminar ahora» la deja en «¡Ya volvemos!». Textos (título, próxima
// dinámica y mensaje) y, en Personalizar, cuántos mejores apoyos del LIVE se ven. Es el widget
// pantalla.html en el modo pausa (configuración en pausa.ts).
// =============================================================================

import { useState } from 'react';
import { useIntervalo } from '../../../hooks/useIntervalo';
import { formatoReloj } from '../../../nucleo/reloj';
import { MAX_FANS } from '../../../widgets/pantalla/config';
import { EditorEstilo } from '../../componentes/EditorEstilo';
import { TarjetaWidget } from '../../componentes/TarjetaWidget';
import { Aviso, Campo, Casilla, Nota, Segmentado, Tarjeta, useAviso } from '../../componentes/ui';
import { useAjustesWidget } from '../../estado/almacen';
import { subir } from '../../estado/sincronizar';
import { ID_PAUSA, minutosPausa, POR_DEFECTO_PAUSA, type AjustesPausa } from './pausa';

const OPCIONES_APOYOS = Array.from({ length: MAX_FANS + 1 }, (_, n) => [n, n ? String(n) : 'No'] as const);

export function VistaPausa() {
  const [cfg, cambiarCfg] = useAjustesWidget(ID_PAUSA, POR_DEFECTO_PAUSA);
  const [aviso, avisar] = useAviso();
  const [ahora, setAhora] = useState(Date.now());
  useIntervalo(() => setAhora(Date.now()), 500);
  const queda = Math.max(0, Number(cfg.hasta) - ahora);
  const empezada = Number(cfg.hasta) > 0;

  function ordenar(cambios: Partial<AjustesPausa>, mensaje: string): void {
    cambiarCfg((a) => { Object.assign(a, cambios); });
    void subir(ID_PAUSA);
    avisar(mensaje);
  }

  return (
    <>
      <Tarjeta titulo="Pausa" ancha>
        <div className="reloj-panel">
          <span className="reloj-tiempo">{empezada ? formatoReloj(queda) : '--:--'}</span>
          <span className="reloj-estado">{!empezada ? 'Sin pausa: en OBS dice «Volvemos pronto»' : queda ? 'En pausa' : 'Terminó: en OBS dice «¡Ya volvemos!»'}</span>
        </div>
        <div className="campos separado-arriba">
          <Campo etiqueta="Minutos:" tipo="number" min={1} max={240} valor={cfg.minutos} alCambiar={(v) => cambiarCfg((a) => { a.minutos = v; })} />
        </div>
        <div className="fila-acciones separado-arriba">
          <button className="principal" onClick={() => { const t = Date.now(); ordenar({ inicio: t, hasta: t + minutosPausa(cfg) * 60000 }, `Pausa de ${minutosPausa(cfg)} min en OBS.`); }}>
            {queda ? 'Empezar de nuevo' : 'Empezar pausa'}
          </button>
          <button disabled={!queda} onClick={() => ordenar({ hasta: Number(cfg.hasta) + 60000 }, '+1 minuto.')}>+1 min</button>
          <button disabled={!queda} onClick={() => ordenar({ hasta: Date.now() }, '¡Ya volvemos!')}>Terminar ahora</button>
          <button disabled={!empezada} onClick={() => ordenar({ hasta: 0, inicio: 0 }, 'Pausa quitada.')}>Quitar</button>
        </div>
        <Aviso aviso={aviso} />
        <Nota>Pon la fuente en una escena de descanso. La cuenta regresiva llega a OBS en uno o dos segundos y no se pierde si OBS recarga la fuente.</Nota>
      </Tarjeta>

      <TarjetaWidget
        id={ID_PAUSA}
        titulo="Pantalla de pausa"
        archivo="pantalla.html"
        forma="vertical"
        sinRecargar={['hp', 'pi', 'tx', 'pd', 'mx', 'tf', 'mf', 'rg', 'dsd']}
        campos={(
          <>
            <Campo etiqueta="Título:" valor={cfg.titulo} maxLength={40} alCambiar={(v) => cambiarCfg((a) => { a.titulo = v; })} />
            <Campo etiqueta="Lo que viene (próxima dinámica):" valor={cfg.proxima} maxLength={80} placeholder="Duelo VS: Ana contra Bea" alCambiar={(v) => cambiarCfg((a) => { a.proxima = v; })} />
            <Campo etiqueta="Mensaje:" valor={cfg.mensaje} maxLength={120} alCambiar={(v) => cambiarCfg((a) => { a.mensaje = v; })} />
          </>
        )}
        personalizar={(
          <>
            <Segmentado etiqueta="Mejores apoyos del LIVE:" opciones={OPCIONES_APOYOS} valor={Number(cfg.apoyos) || 0} alCambiar={(v) => cambiarCfg((a) => { a.apoyos = v; })} />
            {cfg.apoyos > 0 ? <Casilla texto="Con sus monedas" marcada={cfg.monedas} alCambiar={(v) => cambiarCfg((a) => { a.monedas = v; })} /> : null}
            <Nota className="sin-margen">Los mejores apoyos salen del Registro de bailarinas (lo que regaló cada persona a todas las bailarinas en este LIVE). Sin el registro, no se muestran.</Nota>
            <EditorEstilo id={ID_PAUSA} />
          </>
        )}
      />
      <Nota>Tamaño recomendado de la fuente en OBS: 1080 × 1920 (o 1920 × 1080), a pantalla completa.</Nota>
    </>
  );
}
