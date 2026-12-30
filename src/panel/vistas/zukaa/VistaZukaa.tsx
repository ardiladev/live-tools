// =============================================================================
// vistas/zukaa/VistaZukaa.tsx — Juegos → Competencias → Zukaa
//
// Maneja el widget zukaa.html: qué se ve (batalla PK, rotación en solitario o clasificación), el reloj
// de la batalla, los turnos de la rotación, quiénes juegan y en qué orden, y la clasificación de la
// noche. Iniciar una batalla pausa la rotación, y al revés: nunca suman las dos a la vez.
// Los puntos viven en el widget (en OBS): el panel no los recibe.
// Secciones: 1. Vista · 2. Rotación en solitario · 3. Quiénes juegan
// =============================================================================

import type { Draft } from 'immer';
import { useEffect, useState } from 'react';
import { useIntervalo } from '../../../hooks/useIntervalo';
import { formatoReloj } from '../../../nucleo/reloj';
import { alargarTurno, anclarTurno, leerTurno, pausarTurno, reanudarTurno, rotacionEnCurso, type FaseTurno } from '../../../nucleo/turnos';
import type { EventoLike } from '../../../tipos/eventos';
import { MAX_ZUKAA, type VistaZukaa as Momento } from '../../../widgets/zukaa/config';
import { FotoBailarina, SelectorBailarinas, useBailarinas } from '../../componentes/Bailarinas';
import { EditorEstilo } from '../../componentes/EditorEstilo';
import { OpcionesConteo } from '../../componentes/Modulos';
import { NumerosCompetencia } from '../../componentes/NumerosBailarinas';
import { OpcionesFinal } from '../../componentes/OpcionesFinal';
import { BotonesReloj, CampoDuracion, PanelReloj, useRelojDeRonda, type RelojDeRonda } from '../../componentes/piezasJuego';
import { TarjetaWidget, type PruebaWidget } from '../../componentes/TarjetaWidget';
import { Aviso, Campo, Casilla, Nota, Segmentado, Tarjeta, useAviso } from '../../componentes/ui';
import { ID_REGISTRO, type Bailarina } from '../../datos/bailarinas';
import { fuenteDe } from '../../datos/modulos';
import { fijarAlIniciar, numerosVigentes, subirNumeros } from '../../datos/numeros';
import { escribirNumero, regaloSuelto } from '../../datos/pruebasNumero';
import { cambioS, rotacionDe, turnoS } from '../../datos/zukaa';
import { obtener, tieneIdNube, useAjustesWidget, usarAlmacen } from '../../estado/almacen';
import { subir } from '../../estado/sincronizar';
import { TEXTOS_RELOJ, type TextosReloj } from '../../utiles/piezas';
import { mezclar } from '../torneo/cuadro';
import {
  duracionDe, empezarRotacion, ID, moverRotacion, participantesDe, pasarAlFrente, pausarBatalla, POR_DEFECTO, prepararBatalla, puntosVotoDe,
  reiniciarRotacion, terminarRotacion, terminarTurno, type AjustesZukaa,
} from './config';

const TEXTOS: TextosReloj = {
  ...TEXTOS_RELOJ,
  listo: ['Lista para empezar', 'Iniciar batalla'],
  corre: ['En juego: los regalos suman', 'Iniciar batalla'],
  fin: ['Terminó la batalla', 'Nueva batalla'],
};
const MOMENTOS: ReadonlyArray<readonly [Momento, string]> = [['pk', 'Batalla PK'], ['solo', 'Rotación en solitario'], ['tabla', 'Clasificación']];
const NOMBRES = ['Camila', 'Mateo', 'Sofía', 'Samuel', 'Isabella', 'Tomás', 'Mariana', 'Emiliano'];
const alAzar = <T,>(lista: readonly T[]): T | undefined => lista[Math.floor(Math.random() * lista.length)];

/** Todo llega a la vista previa sin recargarla (así no se pierden los puntos de prueba). */
const SIN_RECARGAR = ['ti', 'vi', 'at', 'b', 't', 'ro', 'so', 'pv', 'no', 'tf', 's', 'pr', 'fu', 'lx', 'hf', 'co', 'cs', 'rc', 'lg', 'sm'];

type Cambiar = (receta: (a: Draft<AjustesZukaa>) => void) => void;


// -----------------------------------------------------------------------------
// 1. Vista
// -----------------------------------------------------------------------------

export function VistaZukaa() {
  const [cfg, cambiarCfg] = useAjustesWidget(ID, POR_DEFECTO);
  const panel = usarAlmacen((e) => e);
  const duracionS = duracionDe(cfg);
  const reloj = useRelojDeRonda({ id: ID, ajustes: cfg, cambiarAjustes: cambiarCfg, duracionS, textos: TEXTOS });
  const [aviso, avisar] = useAviso();
  const [confirmarNoche, setConfirmarNoche] = useState(false);
  useEffect(() => {
    if (!confirmarNoche) return undefined;
    const espera = setTimeout(() => setConfirmarNoche(false), 4000);
    return () => clearTimeout(espera);
  }, [confirmarNoche]);
  const lista = participantesDe(panel, cfg);
  const numeros = numerosVigentes(panel);
  const { estado } = reloj.lectura;

  // La batalla sale en pantalla al iniciarla, y la rotación se pausa.
  const relojPk: RelojDeRonda = { ...reloj, iniciar() { cambiarCfg(prepararBatalla); reloj.iniciar(); } };

  const pruebas: PruebaWidget[] = [
    { texto: 'Alguien escribe un número', evento: escribirNumero(() => alAzar(lista)?.id, numeros) },
    { texto: 'Mi regalo de 25', evento: regaloSuelto(1, 25) },
    { texto: 'Mi combo ×10 rosas', evento: regaloSuelto(10, 1) },
    { texto: 'Mi regalo grande (500)', evento: regaloSuelto(1, 500) },
    { texto: 'Alguien más vota', evento: (): ReturnType<PruebaWidget['evento']> => ({ tipo: 'chat', usuario: `${alAzar(NOMBRES)} ${Math.floor(Math.random() * 900)}`, texto: 'voto' }) },
  ];
  if (fuenteDe(cfg) !== 'regalos') {
    pruebas.push({ texto: 'Tap tap ×50', evento: (nombre): EventoLike => ({ tipo: 'like', usuario: nombre, cantidad: 50, total: 0, propios: 50 }) });
  }

  function mostrar(vista: Momento): void {
    cambiarCfg((a) => { a.vista = vista; });
    void subir(ID);
  }

  function nocheNueva(): void {
    if (!confirmarNoche) {
      setConfirmarNoche(true);
      return;
    }
    setConfirmarNoche(false);
    cambiarCfg((a) => { a.noche = Date.now(); });
    void subir(ID);
    avisar('Noche nueva: la clasificación y quienes más apoyan vuelven a 0 en OBS.');
  }

  return (
    <>
      <TarjetaWidget
        id={ID}
        titulo="Zukaa"
        archivo="zukaa.html"
        forma="vertical"
        sinRecargar={SIN_RECARGAR}
        campos={<Campo etiqueta="Título:" valor={cfg.titulo} maxLength={40} alCambiar={(v) => cambiarCfg((a) => { a.titulo = v; })} />}
        personalizar={(
          <>
            <Casilla texto="Sonidos (cambia quién va ganando, votos, turnos y final)" marcada={cfg.sonido} alCambiar={(v) => cambiarCfg((a) => { a.sonido = v; })} />
            <OpcionesConteo ajustes={cfg} cambiar={cambiarCfg} palabras={[]} numero />
            <OpcionesFinal ajustes={cfg} cambiar={cambiarCfg} nota="El castigo es para la última de la batalla PK." />
            <EditorEstilo id={ID} />
          </>
        )}
        pruebas={pruebas}
      />

      <Tarjeta titulo="En pantalla" ancha>
        <Segmentado etiqueta="Qué se ve en OBS ahora:" opciones={MOMENTOS} valor={cfg.vista} alCambiar={mostrar} />
        <Casilla
          texto="Al terminar la batalla o la rotación, pasar sola a la clasificación"
          marcada={cfg.autoTabla}
          alCambiar={(v) => cambiarCfg((a) => { a.autoTabla = v; })}
        />
        <Nota>Al iniciar una batalla o una rotación, se muestra sola. Cambiar lo que se ve no detiene nada: los puntos siguen sumando.</Nota>
      </Tarjeta>

      <Tarjeta titulo="Batalla PK" ancha>
        <PanelReloj reloj={relojPk} />
        <div className="fila-acciones separado-arriba">
          <BotonesReloj reloj={relojPk} />
          <button onClick={() => reloj.aplicar({ e: 'corre', fin: Date.now(), r: 0 })} disabled={estado !== 'corre' && estado !== 'pausa'}>Terminar ahora</button>
          <button onClick={() => { reloj.reiniciar(); avisar('Batalla reiniciada: los puntos de la batalla vuelven a 0. La clasificación se conserva.'); }}>Reiniciar batalla</button>
        </div>
        <CampoDuracion etiqueta="Duración de la batalla (segundos):" valor={cfg.duracion} duracionS={duracionS} alCambiar={(v) => cambiarCfg((a) => { a.duracion = v; })} />
        <NumerosCompetencia ids={lista.map((b) => b.id)} />
        <div className="aviso error" role="status">{lista.length < 2 ? 'Para una batalla hacen falta al menos 2 bailarinas activas.' : ''}</div>
        <Nota>
          El público escribe en el chat el número de su bailarina y, desde ahí, cualquier regalo suyo le suma. La que más lleva al terminar{' '}
          gana la batalla, y también suma 1 victoria en la Liga de la semana.
        </Nota>
      </Tarjeta>

      <TarjetaRotacion cfg={cfg} cambiar={cambiarCfg} lista={lista} />

      <SelectorBailarinas
        columnas={['Participa']}
        columnaDe={(id) => (lista.some((b) => b.id === id) ? 0 : -1)}
        alElegir={(id, columna) => {
          const ids = lista.map((b) => b.id).filter((x) => x !== id);
          if (columna === 0 && ids.length >= MAX_ZUKAA) return avisar(`Caben hasta ${MAX_ZUKAA} bailarinas: quita a una primero.`, { error: true });
          if (columna !== 0 && !ids.length) return avisar('Tiene que quedar al menos una bailarina.', { error: true });
          return cambiarCfg((a) => { a.participantes = columna === 0 ? [...ids, id] : ids; });
        }}
        numeros={numeros}
        nota={`Hasta ${MAX_ZUKAA}. Sin elegir, juegan todas las activas.`}
      />

      <Tarjeta titulo="Clasificación de la noche" ancha>
        <div className="fila-acciones">
          <button onClick={nocheNueva}>{confirmarNoche ? '¿Seguro? Pulsa otra vez' : 'Noche nueva (todo a 0)'}</button>
        </div>
        <Casilla texto="Mostrar también a quienes más apoyan" marcada={cfg.verFans} alCambiar={(v) => cambiarCfg((a) => { a.verFans = v; })} />
        <Aviso aviso={aviso} />
        <Nota>
          Suma lo de todas las batallas y rotaciones de la noche, con las batallas que ganó cada una (🏆). Pulsa «Noche nueva» al empezar cada LIVE.{' '}
          Los puntos se guardan en OBS: si se recarga la fuente, no se pierden.
        </Nota>
      </Tarjeta>

      <Nota>
        En TikTok LIVE Studio (u OBS), pon esta fuente en PANTALLA COMPLETA (1080 × 1920) encima de la cámara. Ocupa la parte de arriba: abajo quedan{' '}
        libres el chat y los botones de TikTok. TikTok no siempre manda el precio de los regalos: entonces valen el del{' '}
        <a href="#/regalos">Buscador de regalos</a> (si no está ahí, 1).
      </Nota>
    </>
  );
}


// -----------------------------------------------------------------------------
// 2. Rotación en solitario
// -----------------------------------------------------------------------------

const TEXTO_FASE: Record<FaseTurno, string> = {
  listo: 'Lista para empezar', corre: 'Al frente', pausa: 'En pausa', cambio: 'Cambio de turno', fin: 'Terminó la rotación',
};
/** Los colores del reloj del panel (data-estado). */
const ESTADO_RELOJ: Record<FaseTurno, string> = { listo: 'listo', corre: 'corre', pausa: 'pausa', cambio: 'pausa', fin: 'fin' };

function TarjetaRotacion({ cfg, cambiar, lista }: { cfg: AjustesZukaa; cambiar: Cambiar; lista: readonly Bailarina[] }) {
  const [, tic] = useState(0);
  useIntervalo(() => tic((n) => n + 1), 250);
  const l = leerTurno(rotacionDe(cfg));
  const enCurso = rotacionEnCurso(l);
  // Empezada, el orden es el de esa rotación; si no, el de la lista de ahora.
  const mostrarOrden = l.fase !== 'listo';
  const porId = new Map(lista.map((b) => [b.id, b]));
  for (const b of useBailarinas({ todas: true })) if (!porId.has(b.id)) porId.set(b.id, b);
  const orden = mostrarOrden ? cfg.orden : lista.map((b) => b.id);
  const nombre = (i: number): string => porId.get(orden[i] ?? '')?.nombre ?? '';
  const ultima = l.turno >= l.total - 1;

  /** Cambia la rotación y la manda ya a OBS y al Registro (que anota los regalos de quien está al frente). */
  function ordenar(receta: (a: Draft<AjustesZukaa>) => void): void {
    cambiar(receta);
    void subir(ID);
    if (tieneIdNube(obtener(), ID_REGISTRO)) void subir(ID_REGISTRO);
  }

  function empezar(ids: readonly string[]): void {
    const fijados = fijarAlIniciar(ID);
    ordenar((a) => empezarRotacion(a, ids));
    if (fijados) subirNumeros(ID);
  }

  /** Cambia la duración o el avance sin mover los turnos que ya pasaron. */
  const ajustar = (receta: (a: Draft<AjustesZukaa>) => void): void => cambiar((a) => { moverRotacion(a, anclarTurno); receta(a); });

  function mover(i: number, paso: -1 | 1): void {
    const ids = [...orden];
    const [id] = ids.splice(i, 1);
    if (!id) return;
    ids.splice(i + paso, 0, id);
    cambiar((a) => { a.participantes = ids; });
  }

  return (
    <Tarjeta titulo="Rotación en solitario" ancha>
      <div className="reloj-panel">
        <div className="reloj-tiempo" role="timer" data-estado={ESTADO_RELOJ[l.fase]}>{formatoReloj(l.fase === 'listo' ? turnoS(cfg) * 1000 : l.restanteMs)}</div>
        <div className="reloj-estado">
          {l.fase === 'corre' || l.fase === 'pausa' ? `${TEXTO_FASE[l.fase]}: ${nombre(l.turno)} (turno ${l.turno + 1} de ${l.total})`
            : l.fase === 'cambio' ? `${TEXTO_FASE.cambio}: sigue ${nombre(l.turno + 1)}` : TEXTO_FASE[l.fase]}
        </div>
      </div>
      <div className="fila-acciones separado-arriba">
        {!enCurso ? (
          <>
            <button className="principal" disabled={!lista.length} onClick={() => empezar(lista.map((b) => b.id))}>{l.fase === 'fin' ? 'Nueva rotación' : 'Empezar rotación'}</button>
            <button disabled={lista.length < 2} onClick={() => empezar(mezclar(lista.map((b) => b.id)))}>Empezar en orden al azar</button>
          </>
        ) : (
          <>
            {l.fase === 'pausa'
              ? <button className="principal" onClick={() => ordenar((a) => { pausarBatalla(a); a.vista = 'solo'; moverRotacion(a, reanudarTurno); })}>Reanudar</button>
              : <button onClick={() => ordenar((a) => moverRotacion(a, pausarTurno))}>Pausar</button>}
            <button
              className={l.fase === 'cambio' ? 'principal' : ''}
              onClick={() => ordenar((a) => (ultima ? terminarRotacion(a) : pasarAlFrente(a, l.turno + 1)))}
            >
              {ultima ? 'Terminar rotación' : `Pasar a ${nombre(l.turno + 1)}`}
            </button>
            <button disabled={l.fase === 'cambio'} onClick={() => ordenar((a) => moverRotacion(a, (r) => alargarTurno(r, 30)))}>+30 s</button>
            <button disabled={l.fase !== 'corre' && l.fase !== 'pausa'} onClick={() => ordenar((a) => terminarTurno(a))}>Terminar su turno</button>
          </>
        )}
        <button disabled={l.fase === 'listo'} onClick={() => ordenar((a) => reiniciarRotacion(a))}>Reiniciar</button>
      </div>

      <div className="contenedor-tabla separado-arriba">
        <table className="tabla tabla-bailarinas">
          <thead><tr><th>Turno</th><th>Bailarina</th><th>Orden</th></tr></thead>
          <tbody>
            {orden.map((id, i) => {
              const b = porId.get(id);
              const ahora = enCurso && i === l.turno;
              return (
                <tr key={id} className={ahora ? 'elegida' : ''}>
                  <td>{i + 1}</td>
                  <td><span className="bailarina-celda">{b ? <FotoBailarina b={b} /> : null}<strong>{b?.nombre ?? 'Bailarina'}</strong></span></td>
                  <td>
                    {enCurso ? (
                      <button onClick={() => ordenar((a) => pasarAlFrente(a, i))}>{ahora ? 'Repetir su turno' : 'Pasar al frente'}</button>
                    ) : mostrarOrden ? null : (
                      <>
                        <button aria-label={`Subir a ${b?.nombre ?? ''}`} disabled={i === 0} onClick={() => mover(i, -1)}>↑</button>
                        {' '}
                        <button aria-label={`Bajar a ${b?.nombre ?? ''}`} disabled={i === orden.length - 1} onClick={() => mover(i, 1)}>↓</button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Casilla texto="Pasar sola a la siguiente cuando termina un turno" marcada={cfg.auto} alCambiar={(v) => ajustar((a) => { a.auto = v; })} />
      <div className="campos separado-arriba">
        <Campo etiqueta="Segundos de cada turno:" tipo="number" min={10} step={10} valor={cfg.duracionTurno} alCambiar={(v) => ajustar((a) => { a.duracionTurno = v; })} />
        <Campo etiqueta="Segundos entre turno y turno:" tipo="number" min={0} max={120} valor={cfg.cambio} alCambiar={(v) => ajustar((a) => { a.cambio = v; })} />
        <Campo etiqueta="Puntos que vale un voto:" tipo="number" min={0} valor={cfg.puntosVoto} alCambiar={(v) => cambiar((a) => { a.puntosVoto = v; })} />
      </div>
      <Nota>
        {`Con ${orden.length} ${orden.length === 1 ? 'turno' : 'turnos'} de ${formatoReloj(turnoS(cfg) * 1000)} dura unos ${formatoReloj((orden.length * turnoS(cfg) + Math.max(0, orden.length - 1) * cambioS(cfg)) * 1000)}. `
          + 'Mientras una está al frente, todos los regalos son para ella, sin que nadie tenga que unirse; los que llegan durante el cambio son de quien acaba de bailar. '
          + `Se vota escribiendo su número o «voto»: un voto por persona en cada turno${puntosVotoDe(cfg) ? `, y cada uno vale ${puntosVotoDe(cfg)} puntos` : ' (ahora mismo no suman puntos, solo se cuentan)'}.`}
      </Nota>
    </Tarjeta>
  );
}
