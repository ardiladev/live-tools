// =============================================================================
// vistas/show/VistaShow.tsx — Juegos → Competencias → Show por rondas
//
// Configura el widget show.html (port de aurea-tools, 2026-12-18): un show de varias rondas entre
// varias bailarinas, con barra de puntos, burbujas de apoyo, MVP, multiplicadores, comodines,
// pronóstico, ronda de taps, eliminación con remontada y repechaje, y wins para la Liga de la semana.
// El motor corre DENTRO del widget; el panel lo maneja con órdenes («Iniciar show», «Pausar»,
// «Eliminar»…) que se suben a Supabase al instante (config.ts, sección 3), y mira lo que pasa con
// lo que el widget de OBS manda cada segundo por Realtime (o, sin OBS, la vista previa).
// Secciones: 1. Lo que pasa en vivo · 2. Pruebas · 3. Vista · 4. Show en vivo · 5. Reglas
// =============================================================================

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { EventoChat, EventoLike, EventoRegalo } from '../../../tipos/eventos';
import { escucharShow, nubeActiva } from '../../../nucleo/nube';
import { useIntervalo } from '../../../hooks/useIntervalo';
import type { ShowEnVivo } from '../../../widgets/show/motor/controlador';
import { fmt, reloj } from '../../../widgets/show/motor/formato';
import type { ShowVista } from '../../../widgets/show/motor/motor';
import type { TipoComodin } from '../../../widgets/show/motor/tipos';
import { SelectorBailarinas } from '../../componentes/Bailarinas';
import { EditorEstilo } from '../../componentes/EditorEstilo';
import { NumerosCompetencia } from '../../componentes/NumerosBailarinas';
import { TarjetaWidget, urlObs, type PruebaWidget } from '../../componentes/TarjetaWidget';
import { Campo, Casilla, Nota, Segmentado, Tarjeta } from '../../componentes/ui';
import { idNubeDe, useAjustesWidget, usarAlmacen } from '../../estado/almacen';
import { configDe } from '../../estado/sincronizar';
import { numerosVigentes } from '../../datos/numeros';
import { regaloSuelto } from '../../datos/pruebasNumero';
import {
  bailarinasDelShow, configShow, ID, iniciarShow, ordenar, POR_DEFECTO, problemas, reglasDeFabrica, terminarShow,
  type AjustesShow,
} from './config';


// -----------------------------------------------------------------------------
// 1. Lo que pasa en vivo: lo que manda OBS (Realtime) o, si no, la vista previa
// -----------------------------------------------------------------------------

/** Pasado este tiempo sin noticias de OBS, se usa lo de la vista previa. */
const VIGENCIA_MS = 8000;

interface Recibido { datos: ShowEnVivo; hora: number }

const esShowEnVivo = (x: unknown): x is ShowEnVivo =>
  Boolean(x) && typeof x === 'object' && typeof (x as ShowEnVivo).ahora === 'number';

function useShowEnVivo(widget: string): { datos: ShowEnVivo | null; deObs: boolean } {
  const [obs, setObs] = useState<Recibido | null>(null);
  const [previa, setPrevia] = useState<Recibido | null>(null);
  const [, repintar] = useState(0);
  useIntervalo(() => repintar((n) => n + 1), 500);

  useEffect(() => {
    if (!widget || !nubeActiva()) return undefined;
    let vigente = true;
    let dejar: (() => void) | undefined;
    void escucharShow(widget, (d) => { if (vigente && esShowEnVivo(d)) setObs({ datos: d, hora: Date.now() }); }).then((f) => {
      if (vigente) dejar = f;
      else f();
    });
    return () => {
      vigente = false;
      dejar?.();
    };
  }, [widget]);

  useEffect(() => {
    const alMensaje = (ev: MessageEvent): void => {
      const m = ev.data as { tipo?: string; datos?: unknown } | null;
      if (ev.origin !== location.origin || m?.tipo !== 'show' || !esShowEnVivo(m.datos)) return;
      setPrevia({ datos: m.datos, hora: Date.now() });
    };
    window.addEventListener('message', alMensaje);
    return () => window.removeEventListener('message', alMensaje);
  }, []);

  const ahora = Date.now();
  if (obs && ahora - obs.hora < VIGENCIA_MS) return { datos: obs.datos, deObs: true };
  if (previa && ahora - previa.hora < VIGENCIA_MS) return { datos: previa.datos, deObs: false };
  return { datos: null, deObs: false };
}

/** Botón que pide un segundo clic para confirmar («¿Seguro? Pulsa otra vez»). */
function useConfirmar(): [string, (clave: string, accion: () => void) => void] {
  const [pendiente, setPendiente] = useState('');
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(temporizador.current), []);
  const pedir = (clave: string, accion: () => void): void => {
    clearTimeout(temporizador.current);
    if (pendiente === clave) {
      setPendiente('');
      accion();
      return;
    }
    setPendiente(clave);
    temporizador.current = setTimeout(() => setPendiente(''), 4000);
  };
  return [pendiente, pedir];
}


// -----------------------------------------------------------------------------
// 2. Pruebas (en la vista previa)
// -----------------------------------------------------------------------------

const NOMBRES = ['Camila', 'Mateo', 'Sofía', 'Samuel', 'Isabella', 'Tomás', 'Mariana', 'Emiliano'];
const alAzar = <T,>(lista: readonly T[]): T | undefined => lista[Math.floor(Math.random() * lista.length)];

const COMODINES: ReadonlyArray<{ k: TipoComodin; icono: string; nombre: string; ayuda: string; segundos: boolean }> = [
  { k: 'turbo', icono: '⚡', nombre: 'Turbo', ayuda: 'sus puntos valen doble durante unos segundos', segundos: true },
  { k: 'escudo', icono: '🛡', nombre: 'Escudo', ayuda: 'la salva de la próxima eliminación (solo en eliminación)', segundos: false },
  { k: 'congelar', icono: '❄', nombre: 'Congelar', ayuda: 'congela a la que va primera: no suma durante unos segundos', segundos: true },
];

function pruebasDe(a: AjustesShow, numeros: number[]): PruebaWidget[] {
  let siguiente = 0;
  const numero = (): number => {
    const n = numeros[siguiente % Math.max(1, numeros.length)] ?? 1;
    siguiente += 1;
    return n;
  };
  const lista: PruebaWidget[] = [
    { texto: 'Escribir un número (unirse)', evento: (nombre): EventoChat => ({ tipo: 'chat', usuario: nombre, texto: String(numero()) }) },
    { texto: 'Otra persona escribe un número', evento: (): EventoChat => ({ tipo: 'chat', usuario: alAzar(NOMBRES) ?? 'Camila', texto: String(alAzar(numeros) ?? 1) }) },
    { texto: 'Mi regalo de 25', evento: regaloSuelto(1, 25) },
    { texto: 'Mi combo ×10 rosas', evento: regaloSuelto(10, 1) },
    { texto: 'Tap tap ×50', evento: (nombre): EventoLike => ({ tipo: 'like', usuario: nombre, cantidad: 50, total: 0, propios: 50 }) },
  ];
  if (a.pronostico.activo) {
    lista.push({ texto: `Pronóstico (${a.pronostico.pf}…)`, evento: (nombre): EventoChat => ({ tipo: 'chat', usuario: nombre, texto: `${a.pronostico.pf}${alAzar(numeros) ?? 1}` }) });
  }
  for (const c of COMODINES) {
    const ajuste = a.comodines[c.k];
    if (!ajuste.activo || !ajuste.giftId) continue;
    lista.push({
      texto: `Comodín ${c.icono} ${c.nombre}`,
      evento: (nombre): EventoRegalo => ({ tipo: 'regalo', usuario: nombre, giftId: ajuste.giftId, nombre: c.nombre, cantidad: 1, diamantes: 1, imagen: '' }),
    });
  }
  return lista;
}


// -----------------------------------------------------------------------------
// 3. Vista
// -----------------------------------------------------------------------------

const SIMULADOR: ReadonlyArray<readonly [number, string]> = [[0, 'Apagado'], [1, 'Calmado'], [2, 'Normal'], [3, 'Movido'], [4, 'Locura']];
/** Todo llega a la vista previa sin recargarla (no se pierde el show de prueba). */
const SIN_RECARGAR = ['b', 'cf', 'sh', 'o', 'si', 'pr', 'lg', 'sm'];

export function VistaShow() {
  const [a, cambiar] = useAjustesWidget(ID, POR_DEFECTO);
  const panel = usarAlmacen((e) => e);
  const enJuego = bailarinasDelShow(panel, a);
  const vigentes = numerosVigentes(panel);
  const numeros = enJuego.map((b) => vigentes[b.id] ?? 0).filter((n) => n > 0);
  const avisos = problemas(panel, a);

  return (
    <>
      <TarjetaWidget
        id={ID}
        titulo="Show por rondas"
        archivo="show.html"
        forma="vertical"
        sinRecargar={SIN_RECARGAR}
        personalizar={(
          <>
            <Segmentado
              etiqueta="Público simulado en la vista previa (para ensayar; OBS nunca lo usa):"
              opciones={SIMULADOR}
              valor={a.simulador}
              alCambiar={(v) => cambiar((x) => { x.simulador = v; })}
            />
            <EditorEstilo id={ID} />
          </>
        )}
        pruebas={pruebasDe(a, numeros)}
      />

      <TarjetaEnVivo a={a} />

      <SelectorBailarinas
        titulo="Bailarinas del show"
        columnas={['En el show']}
        columnaDe={(id) => (a.bailarinas.includes(id) ? 0 : -1)}
        alElegir={(id, columna) => cambiar((x) => {
          x.bailarinas = x.bailarinas.filter((b) => b !== id);
          if (columna === 0) x.bailarinas.push(id);
        })}
        numeros={vigentes}
        aviso={avisos.join(' ') || undefined}
        nota="Marca quiénes bailan en el show (de 2 a 8). Sin marcar a ninguna, juegan todas las activas (hasta 8). El público se une a su bailarina escribiendo su número en el chat: el mismo toda la semana, según su puesto en la Liga de la semana pasada. Cambiar las bailarinas en medio de un show no cambia el show en curso: vale para el próximo."
      />

      <TarjetaReglas a={a} cambiar={cambiar} />
    </>
  );
}


// -----------------------------------------------------------------------------
// 4. Show en vivo: estado, botones y tabla
// -----------------------------------------------------------------------------

const NOMBRES_FASE: Record<string, string> = {
  pausa: 'Pausa', prep: 'Prepárate', ronda: 'Ronda', taps: 'Ronda de taps', remontada: 'Remontada', repechaje: 'Repechaje',
  valida: 'Validación', confirma: 'Confirmación', resultado: 'Resultado', mvp: 'MVP', podio: 'Podio',
};

function resumenFase(show: ShowVista, t: number): string {
  const f = show.fase;
  if (f.terminado) return 'El show terminó';
  const restante = f.pausado ? f.restante : Math.max(0, f.fin - t);
  const nombre = f.tipo === 'podio' ? 'Show'
    : f.juego === 'taps' ? 'Ronda de taps'
      : f.juego === 'remontada' ? 'FINAL (remontada)'
        : f.juego === 'repechaje' ? 'Repechaje'
          : f.final ? 'FINAL' : `Ronda ${f.n} de ${f.rondas}`;
  return `${nombre} · ${NOMBRES_FASE[f.tipo] ?? f.tipo} · ${reloj(restante)}`;
}

/** La URL de OBS con ?vista=… (retorno o serie). */
function urlVista(url: string, vista: string): string {
  try {
    const u = new URL(url);
    u.searchParams.set('vista', vista);
    return u.href;
  } catch {
    return url;
  }
}

function TarjetaEnVivo({ a }: { a: AjustesShow }) {
  const panel = usarAlmacen((e) => e);
  const widget = idNubeDe(panel, ID);
  const { datos, deObs } = useShowEnVivo(widget);
  const [pendiente, confirmar] = useConfirmar();
  const enJuego = bailarinasDelShow(panel, a);
  const iniciado = a.inicio > 0;
  const desfase = datos ? datos.ahora - Date.now() : 0;
  const t = Date.now() + desfase;
  const show = iniciado && datos?.show && datos.show.id === String(a.inicio) ? datos.show : null;
  const f = show?.fase;
  const activo = Boolean(show && !f?.terminado);
  const elim = show?.formato === 'elim';
  const progreso = f && !f.terminado ? Math.min(1, (f.pausado ? f.transcurrido : t - f.inicio) / Math.max(1, f.duracion)) : 0;
  const ordenadas = show ? [...show.bailarinas].sort((x, y) => Number(y.activa) - Number(x.activa) || y.puntos - x.puntos || x.numero - y.numero) : [];
  const puedeAsientos = activo && (f?.tipo === 'ronda' || f?.tipo === 'remontada') && !show?.asientos;
  const url = urlObs('show.html', ID, panel, configDe(ID, panel) ?? configShow(panel));

  let estado: ReactNode;
  if (!iniciado) estado = <b>Sin show en curso</b>;
  else if (!show) estado = <b>Show iniciado · esperando noticias del widget…</b>;
  else estado = <b>{resumenFase(show, t)}</b>;

  return (
    <Tarjeta titulo="Show en vivo" ancha>
      <div className="show-estado" role="status">
        {estado}
        {datos ? <span>{datos.unidos} {datos.unidos === 1 ? 'persona unida' : 'personas unidas'}</span> : null}
        {show ? <span className="etiqueta">{elim ? 'eliminación' : 'por rondas'}</span> : null}
        {f?.pausado ? <span className="etiqueta roja">EN PAUSA</span> : null}
        {show?.multiplicador ? <span className="etiqueta oro">x{show.multiplicador.x} {show.multiplicador.fuente} · {reloj(show.multiplicador.hasta - t)}</span> : null}
        {show?.asientos && show.asientos.lleno === null && show.asientos.fallo === null
          ? <span className="etiqueta oro">asientos {show.asientos.ocupados.length}/{show.asientos.n} · {reloj(show.asientos.fin - t)}</span>
          : null}
        {datos ? <span className="etiqueta">{deObs ? 'visto en OBS' : 'visto en la vista previa'}</span> : null}
      </div>
      {activo ? <div className="show-progreso"><i style={{ width: `${progreso * 100}%` }} /></div> : null}

      <div className="fila-acciones separado-arriba">
        <button
          className="principal"
          disabled={enJuego.length < 2}
          onClick={() => (iniciado ? confirmar('iniciar', iniciarShow) : iniciarShow())}
          title="Empieza un show nuevo desde cero (las rondas ya cerradas siguen contando en la semana)"
        >
          {pendiente === 'iniciar' ? '¿Seguro? Pulsa otra vez' : iniciado ? 'Reiniciar show' : 'Iniciar show'}
        </button>
        {f?.pausado
          ? <button disabled={!activo} onClick={() => ordenar('reanudar')}>Reanudar</button>
          : <button disabled={!activo} onClick={() => ordenar('pausar')}>Pausar</button>}
        <button disabled={!activo} onClick={() => ordenar('saltar')} title="Pasa a la siguiente fase">Saltar fase</button>
        <button
          disabled={!activo || !['pausa', 'prep', 'ronda', 'taps', 'remontada', 'repechaje'].includes(f?.tipo ?? '')}
          onClick={() => ordenar('terminarRonda')}
          title="Termina la ronda ya (como si el reloj llegara a 0)"
        >
          Terminar ronda
        </button>
        <button disabled={!puedeAsientos} onClick={() => ordenar('asientos')} title="Abre los asientos del multiplicador en esta ronda">Abrir asientos</button>
        <button disabled={!iniciado} onClick={() => confirmar('terminar', terminarShow)} title="Quita el show de la pantalla">
          {pendiente === 'terminar' ? '¿Seguro? Pulsa otra vez' : 'Terminar show'}
        </button>
        <button
          onClick={() => confirmar('uniones', () => ordenar('borrarUniones'))}
          title="Cada persona vuelve a elegir su bailarina escribiendo el número"
        >
          {pendiente === 'uniones' ? '¿Seguro? Pulsa otra vez' : 'Borrar uniones'}
        </button>
      </div>

      {show ? (
        <div className="contenedor-tabla separado-arriba">
          <table className="tabla tabla-show">
            <thead>
              <tr>
                <th>#</th>
                <th>Bailarina</th>
                <th className="num">Fase</th>
                <th className="num">{elim ? 'Acumulado' : 'Serie'}</th>
                <th>MVP en curso</th>
                {elim && activo ? <th /> : null}
              </tr>
            </thead>
            <tbody>
              {ordenadas.map((b) => (
                <tr key={b.id} className={b.activa ? '' : 'fuera'}>
                  <td>{b.numero}</td>
                  <td>
                    <span className="punto-color" style={{ background: b.color }} /> {b.nombre}
                    {b.activa ? null : <span className="etiqueta roja">OUT</span>}
                    {b.escudo ? ' 🛡' : ''}{b.turbo ? ' ⚡' : ''}{b.congelada ? ' ❄' : ''}
                  </td>
                  <td className="num">{fmt(b.puntos)}{b.taps > 0 ? <small> · ♥{fmt(b.taps)}</small> : null}</td>
                  <td className="num">{elim ? fmt(b.acumulado) : fmt(b.serie)}{!elim && b.trofeos > 0 ? ` · 🏆${b.trofeos}` : ''}</td>
                  <td>{b.lider ? `${b.lider.persona.apodo} · ${fmt(b.lider.puntos)}` : '—'}</td>
                  {elim && activo ? (
                    <td className="acciones">
                      {f?.juego === 'remontada' ? null : b.activa ? (
                        <button className="mini" onClick={() => confirmar(`fuera-${b.id}`, () => ordenar('eliminar', b.id))}>
                          {pendiente === `fuera-${b.id}` ? '¿Seguro?' : 'Eliminar'}
                        </button>
                      ) : (
                        <>
                          <button className="mini" onClick={() => ordenar('deshacer', b.id)}>Deshacer</button>
                          <button className="mini" onClick={() => ordenar('repechaje', b.id)}>Repechaje</button>
                        </>
                      )}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {show && show.top.length ? <Nota>Top combos: {show.top.map((x) => `${x.persona.apodo} (${fmt(x.regalos)})`).join(' · ')}</Nota> : null}

      <NumerosCompetencia ids={enJuego.map((b) => b.id)} />

      <Nota>
        {'Cómo va: «Iniciar show» arranca el programa (pausa → prepárate → ronda → validación → MVP… y al final el podio). '
          + 'El público escribe el número de su bailarina para unirse; desde ahí sus regalos (1 moneda = 1 punto) y sus taps le suman. '
          + 'Las órdenes (pausar, saltar, eliminar…) llegan al widget de OBS en un segundo. Si recargas OBS, el show sigue donde iba. '
          + 'Lo que se ve aquí es lo que manda el widget de OBS (con cambios en vivo); sin OBS abierto, lo de la vista previa.'}
      </Nota>
      {nubeActiva() && widget ? (
        <div className="campos separado-arriba">
          <label>
            Pantalla de retorno (TV del estudio, letra grande):
            <input readOnly value={urlVista(url, 'retorno')} onFocus={(e) => e.target.select()} />
          </label>
          <label>
            Tabla de la serie (fuente de 600 × 1000):
            <input readOnly value={urlVista(url, 'serie')} onFocus={(e) => e.target.select()} />
          </label>
        </div>
      ) : (
        <Nota>Con los cambios en vivo (Supabase) activos aparecen aquí también la pantalla de retorno y la tabla de la serie.</Nota>
      )}
    </Tarjeta>
  );
}


// -----------------------------------------------------------------------------
// 5. Reglas del show
// -----------------------------------------------------------------------------

type Cambiar = (receta: (a: import('immer').Draft<AjustesShow>) => void) => void;

const entero = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, Math.round(Number(v) || 0)));

function TarjetaReglas({ a, cambiar }: { a: AjustesShow; cambiar: Cambiar }) {
  const panel = usarAlmacen((e) => e);
  const elim = a.formato === 'elim';
  const n = bailarinasDelShow(panel, a).length;
  const d = a.dur;
  const dur = (clave: keyof AjustesShow['dur'], etiqueta: string, min: number) => (
    <Campo tipo="number" etiqueta={etiqueta} valor={d[clave]} min={min} alCambiar={(v) => cambiar((x) => { x.dur[clave] = entero(v, min, 3600); })} />
  );
  const win = (clave: keyof AjustesShow['wv'], etiqueta: string) => (
    <Campo tipo="number" etiqueta={etiqueta} valor={a.wv[clave]} min={0} max={10} alCambiar={(v) => cambiar((x) => { x.wv[clave] = entero(v, 0, 10); })} />
  );

  return (
    <Tarjeta titulo="Reglas del show" ancha>
      <Nota>Los cambios valen para el próximo show (el que está en curso sigue con las reglas con que empezó), salvo las burbujas, las personas ocultas y los comodines.</Nota>

      <h3 className="subtitulo">Formato</h3>
      <Segmentado
        etiqueta="Cómo se gana:"
        opciones={[['rondas', 'Por rondas (serie)'], ['elim', 'Eliminación y remontada']] as const}
        valor={a.formato}
        alCambiar={(v) => cambiar((x) => { x.formato = v; })}
      />
      <Nota>
        {elim
          ? `Desde la ronda 2 sale la última del acumulado; con ${n} bailarinas son ${Math.max(1, n - 1)} rondas y la final es una remontada: la segunda baila sola por la brecha más 1.`
          : 'Cada ronda reparte puntos de serie por puesto; la campeona es la primera de la serie.'}
      </Nota>

      <h3 className="subtitulo">Rondas y tiempos (segundos)</h3>
      <div className="campos">
        {elim ? null : <Campo tipo="number" etiqueta="Rondas" valor={a.rondas} min={1} max={10} alCambiar={(v) => cambiar((x) => { x.rondas = entero(v, 1, 10); })} />}
        {dur('pausa', 'Pausa', 2)}
        {dur('prep', 'Prepárate', 1)}
        {dur('ronda', 'Ronda', 5)}
        {dur('valida', 'Validación', 1)}
        {dur('mvp', 'MVP', 4)}
        {dur('podio', 'Podio', 5)}
        {elim ? dur('remontada', 'Remontada', 10) : null}
      </div>
      <Nota>
        Con el MVP en 8 s o más salen también las animaciones largas (recomendado: 10 s).{' '}
        <a href="show.html?vista=galeria" target="_blank" rel="noreferrer">Ver todas las animaciones del MVP</a>
      </Nota>

      <h3 className="subtitulo">Puntos y wins de la Liga de la semana</h3>
      <div className="campos">
        <Campo tipo="number" etiqueta="Taps por punto" valor={a.lx} min={1} alCambiar={(v) => cambiar((x) => { x.lx = entero(v, 1, 100000); })} />
        <Campo etiqueta="Puntos de serie por puesto" valor={a.pp} alCambiar={(v) => cambiar((x) => { x.pp = v; })} placeholder="5, 3, 2, 1, 0" />
        {win('r', 'Wins por ronda')}
        {win('f', 'Wins por la FINAL')}
        {win('s', 'Wins de la campeona')}
        {win('t', 'Wins ronda de taps')}
        {win('m', 'Wins remontada')}
        {win('p', 'Wins repechaje')}
      </div>
      <Casilla texto="La FINAL da puntos de serie dobles" marcada={a.fd} alCambiar={(v) => cambiar((x) => { x.fd = v; })} />
      <Casilla texto="Fase MVP después de cada ronda" marcada={a.mvp} alCambiar={(v) => cambiar((x) => { x.mvp = v; })} />
      <Casilla texto="Ordenar la barra por puntos" marcada={a.ordenarBarra} alCambiar={(v) => cambiar((x) => { x.ordenarBarra = v; })} />
      <Casilla texto="Corregir los taps con el total de likes del LIVE" marcada={a.factorEntrega} alCambiar={(v) => cambiar((x) => { x.factorEntrega = v; })} />
      <Nota>Los wins van a la <a href="#/liga">Liga de la semana</a> (si está activa): cada ronda que gana suma esos wins a la bailarina, y la campeona del show suma además los suyos.</Nota>

      <h3 className="subtitulo">Multiplicador</h3>
      <Casilla texto="Ventana ×3 al final de la FINAL" marcada={a.vx.activa} alCambiar={(v) => cambiar((x) => { x.vx.activa = v; })} />
      <div className="campos">
        <Campo tipo="number" etiqueta="Ventana: multiplica ×" valor={a.vx.x} min={2} alCambiar={(v) => cambiar((x) => { x.vx.x = entero(v, 2, 10); })} />
        <Campo tipo="number" etiqueta="Ventana: últimos segundos" valor={a.vx.s} min={5} alCambiar={(v) => cambiar((x) => { x.vx.s = entero(v, 5, 600); })} />
        <Campo tipo="number" etiqueta="Ventana: aviso (s antes)" valor={a.vx.av} min={0} alCambiar={(v) => cambiar((x) => { x.vx.av = entero(v, 0, 600); })} />
      </div>
      <Casilla texto="Abrir asientos solos en cada ronda" marcada={a.asientos.activa} alCambiar={(v) => cambiar((x) => { x.asientos.activa = v; })} />
      <div className="campos">
        <Campo tipo="number" etiqueta="Asientos: personas" valor={a.asientos.n} min={2} alCambiar={(v) => cambiar((x) => { x.asientos.n = entero(v, 2, 20); })} />
        <Campo tipo="number" etiqueta="Asientos: segundos para llenarlos" valor={a.asientos.s} min={5} alCambiar={(v) => cambiar((x) => { x.asientos.s = entero(v, 5, 600); })} />
        <Campo tipo="number" etiqueta="Asientos: monedas mínimas" valor={a.asientos.min} min={1} alCambiar={(v) => cambiar((x) => { x.asientos.min = entero(v, 1, 100000); })} />
        <Campo tipo="number" etiqueta="Asientos: multiplica ×" valor={a.asientos.x} min={2} alCambiar={(v) => cambiar((x) => { x.asientos.x = entero(v, 2, 10); })} />
        <Campo tipo="number" etiqueta="Asientos: × durante (s)" valor={a.asientos.d} min={5} alCambiar={(v) => cambiar((x) => { x.asientos.d = entero(v, 5, 600); })} />
        <Campo tipo="number" etiqueta="Asientos: abren en el segundo" valor={a.asientos.en} min={0} alCambiar={(v) => cambiar((x) => { x.asientos.en = entero(v, 0, 3600); })} />
      </div>

      <h3 className="subtitulo">Ronda relámpago de taps</h3>
      <Casilla texto="Antes de la FINAL (formato por rondas)" marcada={a.tapsRonda.activa} alCambiar={(v) => cambiar((x) => { x.tapsRonda.activa = v; })} />
      <div className="campos">
        <Campo tipo="number" etiqueta="Segundos" valor={a.tapsRonda.s} min={5} alCambiar={(v) => cambiar((x) => { x.tapsRonda.s = entero(v, 5, 600); })} />
        <Campo tipo="number" etiqueta="Premio (puntos de serie)" valor={a.tapsRonda.pr} min={0} alCambiar={(v) => cambiar((x) => { x.tapsRonda.pr = entero(v, 0, 100); })} />
      </div>

      <h3 className="subtitulo">Comodines por regalo</h3>
      <Nota>Un regalo elegido activa un efecto para la bailarina de quien lo manda (sus monedas suman igual). Recarga de 60 s y nada en los últimos 10 s de la ronda. El código del regalo (giftId) se ve en el <a href="#/regalos">Buscador de regalos</a>.</Nota>
      {COMODINES.map((c) => {
        const x = a.comodines[c.k];
        return (
          <div key={c.k} className="campos fila-comodin">
            <Casilla texto={`${c.icono} ${c.nombre}: ${c.ayuda}`} marcada={x.activo} alCambiar={(v) => cambiar((y) => { y.comodines[c.k].activo = v; })} />
            <Campo etiqueta="Código del regalo (giftId)" valor={x.giftId} inputMode="numeric" alCambiar={(v) => cambiar((y) => { y.comodines[c.k].giftId = v.replace(/\D/g, '').slice(0, 20); })} />
            {c.segundos ? <Campo tipo="number" etiqueta="Segundos" valor={x.d} min={1} alCambiar={(v) => cambiar((y) => { y.comodines[c.k].d = entero(v, 1, 120); })} /> : null}
          </div>
        );
      })}

      <h3 className="subtitulo">Pronóstico y repechaje</h3>
      <Casilla texto="Pronóstico del público en las pausas (escriben el prefijo y el número: P3)" marcada={a.pronostico.activo} alCambiar={(v) => cambiar((x) => { x.pronostico.activo = v; })} />
      <Casilla texto="Repechaje automático (eliminación)" marcada={a.repechaje.activo} alCambiar={(v) => cambiar((x) => { x.repechaje.activo = v; })} />
      <div className="campos">
        <Campo etiqueta="Prefijo del pronóstico" valor={a.pronostico.pf} maxLength={3} alCambiar={(v) => cambiar((x) => { x.pronostico.pf = v.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'P'; })} />
        <Campo tipo="number" etiqueta="Repechaje: segundos" valor={a.repechaje.s} min={5} alCambiar={(v) => cambiar((x) => { x.repechaje.s = entero(v, 5, 600); })} />
        <Campo tipo="number" etiqueta="Repechaje: meta mínima" valor={a.repechaje.mm} min={0} alCambiar={(v) => cambiar((x) => { x.repechaje.mm = entero(v, 0, 1_000_000); })} />
        <Campo tipo="number" etiqueta="Repechaje: × la brecha" valor={a.repechaje.m} min={0} step={0.1} alCambiar={(v) => cambiar((x) => { x.repechaje.m = Math.min(10, Math.max(0, Number(v) || 0)); })} />
        <Campo tipo="number" etiqueta="Repechajes por show" valor={a.repechaje.n} min={0} alCambiar={(v) => cambiar((x) => { x.repechaje.n = entero(v, 0, 10); })} />
      </div>

      <h3 className="subtitulo">Burbujas de apoyo</h3>
      <Casilla texto="Mostrar las burbujas de quienes apoyan a cada bailarina" marcada={a.burbujas.activas} alCambiar={(v) => cambiar((x) => { x.burbujas.activas = v; })} />
      <div className="campos">
        <Campo tipo="number" etiqueta="Burbujas por bailarina" valor={a.burbujas.lugares} min={1} max={5} alCambiar={(v) => cambiar((x) => { x.burbujas.lugares = entero(v, 1, 5); })} />
        <Campo tipo="number" etiqueta="Segundos de una burbuja" valor={a.burbujas.vida} min={1} alCambiar={(v) => cambiar((x) => { x.burbujas.vida = entero(v, 1, 60); })} />
      </div>

      <h3 className="subtitulo">Personas ocultas</h3>
      <label className="reglas-ocultos">
        Una por línea (@usuario o apodo): salen como «Anónimo» en burbujas y MVP.
        <textarea rows={3} value={a.ocultos} onChange={(e) => cambiar((x) => { x.ocultos = e.target.value; })} />
      </label>

      <div className="fila-acciones separado-arriba">
        <button onClick={reglasDeFabrica} title="Vuelve a las reglas de fábrica (no cambia las bailarinas ni el show en curso)">Reglas de fábrica</button>
      </div>
    </Tarjeta>
  );
}
