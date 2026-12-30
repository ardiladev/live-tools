// =============================================================================
// vistas/liga/VistaLiga.tsx — Bailarinas → Equipo → Liga de la semana (2026-12-14)
//
// Las competencias ya no son enfrentamientos sueltos: cada ronda de la Carrera, el Activador, la
// Batalla, la Barra de activación y el Duelo VS que termina le da 1 victoria a la bailarina que
// más monedas juntó (la anota su widget en OBS, ver src/nucleo/liga.ts) y la tabla las suma toda
// la semana (desempate: monedas). Aquí: el widget liga.html, la tabla, las rondas de la semana
// (con «Anular» para una prueba o un error), «Nueva semana» (guarda la tabla en el historial,
// corona a la campeona, reparte los números según los puestos y empieza de cero), las semanas anteriores y el Excel.
// Ajustes y reglas del panel: src/panel/datos/liga.ts. Supabase: supabase/liga.sql.
// Secciones: 1. Vista · 2. Leer la semana · 3. Excel
// =============================================================================

import { useEffect, useState } from 'react';
import { useIntervalo } from '../../../hooks/useIntervalo';
import { normalizarTabla } from '../../../nucleo/liga';
import { borrarRondaLiga, leerLiga, leerTablaLiga, nubeActiva, type FilaLiga, type RondaLiga } from '../../../nucleo/nube';
import { ID_REGISTRO, POR_DEFECTO_REGISTRO, type Bailarina } from '../../datos/bailarinas';
import { FotoBailarina } from '../../componentes/Bailarinas';
import { EditorEstilo } from '../../componentes/EditorEstilo';
import { TarjetaWidget, type PruebaWidget } from '../../componentes/TarjetaWidget';
import { Aviso, Campo, Casilla, Nota, numero, Tarjeta, useAviso } from '../../componentes/ui';
import {
  asegurarIdNube, asegurarSecreto, idNubeDe, obtener, tieneIdNube, useAjustesWidget, usarAlmacen,
} from '../../estado/almacen';
import { subir } from '../../estado/sincronizar';
import {
  cerrarSemana, MAX_HISTORIAL, puestosDe, segundosCartelDe, type SemanaCerrada,
} from '../../datos/liga';
import { COMPETENCIAS_CON_NUMERO, fijarAlCerrarSemana, subirNumeros } from '../../datos/numeros';
import { crearXlsx, descargar, type Hoja } from '../../utiles/xlsx';
import { ID, POR_DEFECTO } from './config';

const LEER_CADA_MS = 10000;
const CONFIRMAR_MS = 4000;

const NOMBRE: Record<string, string> = {
  carrera: 'Carrera', marcador: 'Activador', batalla: 'Batalla', activacion: 'Barra de activación', duelo: 'Duelo VS',
  show: 'Show por rondas', zukaa: 'Zukaa',
};

/** «Show por rondas · Ronda 2 (+2)»: el nombre de la competencia, con lo que anotó el show. */
function competenciaDe(d: { c: string; n?: string; p?: number; x?: 1 }): string {
  const nombre = NOMBRE[d.c] ?? d.c;
  const detalle = d.n ? ` · ${d.n}` : '';
  const peso = d.p !== undefined && d.p !== 1 ? ` (+${d.p})` : '';
  return `${nombre}${detalle}${peso}`;
}

const formatoFecha = new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });
const formatoHora = new Intl.DateTimeFormat('es-CO', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
const monedas = (m: number): string => numero(Math.round(m));

const PRUEBAS: PruebaWidget[] = [
  { texto: 'Sumar una victoria (prueba)', evento: (n) => ({ tipo: 'chat', usuario: n, texto: '!victoria' }) },
  { texto: 'Ver el cartel de la campeona', evento: (n) => ({ tipo: 'chat', usuario: n, texto: '!campeona' }) },
];


// -----------------------------------------------------------------------------
// 1. Vista
// -----------------------------------------------------------------------------

export function VistaLiga() {
  const [cfg, cambiarCfg] = useAjustesWidget(ID, POR_DEFECTO);
  const idLiga = usarAlmacen((e) => idNubeDe(e, ID));
  const todas = usarAlmacen((e) => (e.widgets[ID_REGISTRO] as { bailarinas?: Bailarina[] } | undefined)?.bailarinas ?? POR_DEFECTO_REGISTRO.bailarinas);
  const porId = new Map(todas.map((b) => [b.id, b]));
  const nombreDe = (id: string): string => porId.get(id)?.nombre || 'Bailarina borrada';
  const [aviso, avisar] = useAviso(7000);
  const [confirmar, setConfirmar] = useState('');
  const [verSemana, setVerSemana] = useState(-1);
  const [ahora, setAhora] = useState(Date.now);
  useIntervalo(() => setAhora(Date.now()), 1000);

  // La liga necesita su id en Supabase (lo mandan las competencias) y una semana en marcha:
  // la primera empieza sola al abrir esta vista.
  useEffect(() => {
    if (!nubeActiva()) return;
    if (!tieneIdNube(obtener(), ID)) asegurarIdNube(ID);
    // (Dentro de la receta: si el efecto corre dos veces, la segunda ya ve la semana empezada.)
    if (!cfg.semana) cambiarCfg((a) => { if (!a.semana) { a.semana = Date.now(); a.numero = Math.max(1, a.numero + 1); } });
  }, [cfg.semana]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (!confirmar) return undefined; const t = setTimeout(() => setConfirmar(''), CONFIRMAR_MS); return () => clearTimeout(t); }, [confirmar]);

  const { tabla, rondas, error, cargando, cargar } = useSemana(idLiga, cfg.semana);
  const puestos = puestosDe(tabla);
  const cartelVisible = cfg.campeona !== null && cfg.cartelHasta > ahora;

  /** Las competencias que ya están en OBS reciben la semana nueva de inmediato. */
  function subirTodo(): void {
    void subir(ID);
    const estado = obtener();
    for (const id of COMPETENCIAS_CON_NUMERO) if (tieneIdNube(estado, id)) void subir(id);
  }

  async function nuevaSemana(): Promise<void> {
    if (confirmar !== 'semana') {
      setConfirmar('semana');
      avisar('Pulsa otra vez para cerrar la semana: la tabla se guarda en el historial y empieza otra desde cero.', { error: true });
      return;
    }
    setConfirmar('');
    let final: FilaLiga[];
    try {
      final = idLiga && nubeActiva() ? normalizarTabla(await leerTablaLiga(idLiga, cfg.semana)) : [];
    } catch (e) {
      avisar(`No se pudo leer la tabla para cerrar la semana: ${(e as Error).message}`, { error: true });
      return;
    }
    const { semana, campeona } = cerrarSemana(cfg, final, nombreDe);
    const segundos = segundosCartelDe(cfg);
    cambiarCfg((a) => {
      a.historial = [semana, ...a.historial].slice(0, MAX_HISTORIAL);
      a.campeona = campeona;
      a.cartelHasta = campeona ? Date.now() + segundos * 1000 : 0;
      a.semana = Date.now();
      a.numero = Math.max(1, a.numero + 1);
    });
    const conNumeros = fijarAlCerrarSemana();
    subirTodo();
    if (conNumeros) subirNumeros();
    const numeros = conNumeros
      ? ' Los números de las bailarinas ya son los de esta semana.'
      : ' Hay una competencia en curso: los números nuevos salen al iniciar la siguiente.';
    avisar((campeona
      ? `¡${campeona.nombre} es la campeona de la semana ${semana.numero}! Su cartel sale ${segundos} s en el widget. Ya empezó la semana ${cfg.numero + 1}.`
      : `Semana ${semana.numero} cerrada sin campeona (nadie ganó una ronda o quedaron empatadas). Ya empezó la semana ${cfg.numero + 1}.`) + numeros);
  }

  function mostrarCartel(si: boolean): void {
    cambiarCfg((a) => { a.cartelHasta = si ? Date.now() + segundosCartelDe(a) * 1000 : 0; });
    void subir(ID);
  }

  async function anular(r: RondaLiga): Promise<void> {
    const clave = `${r.w}:${r.r}`;
    if (confirmar !== clave) {
      setConfirmar(clave);
      return;
    }
    setConfirmar('');
    try {
      await borrarRondaLiga(idLiga, asegurarSecreto(), r.w, r.r);
      avisar('Ronda anulada: ya no cuenta en la tabla.');
      cargar();
    } catch (e) {
      avisar(`No se pudo anular: ${(e as Error).message}`, { error: true });
    }
  }

  const semanaVista = verSemana >= 0 ? cfg.historial[verSemana] : undefined;

  return (
    <>
      <TarjetaWidget
        id={ID}
        titulo="Liga de la semana"
        archivo="liga.html"
        forma="vertical"
        pruebas={PRUEBAS}
        campos={(
          <>
            <Campo etiqueta="Título:" valor={cfg.titulo} maxLength={40} alCambiar={(v) => cambiarCfg((a) => { a.titulo = v; })} />
            <Campo etiqueta="Cuántas bailarinas muestra (3 a 12):" tipo="number" min={3} max={12} valor={cfg.maximo} alCambiar={(v) => cambiarCfg((a) => { a.maximo = Math.min(12, Math.max(3, Math.round(v) || 8)); })} />
            <Campo etiqueta="Segundos del cartel de la campeona:" tipo="number" min={5} max={120} valor={cfg.segundosCartel} alCambiar={(v) => cambiarCfg((a) => { a.segundosCartel = v; })} />
            <Casilla texto="Mostrar las monedas (el desempate)" marcada={cfg.monedas} alCambiar={(v) => cambiarCfg((a) => { a.monedas = v; })} />
          </>
        )}
        personalizar={<EditorEstilo id={ID} />}
      />

      {!nubeActiva() ? (
        <Tarjeta titulo="Supabase" ancha>
          <div className="aviso error">La liga necesita los cambios en vivo (Supabase): las competencias anotan ahí cada ronda.</div>
        </Tarjeta>
      ) : null}

      <Tarjeta titulo={`Semana ${cfg.numero || 1}${cfg.semana ? ` · desde el ${formatoFecha.format(new Date(cfg.semana))}` : ''}`} ancha>
        <div className="fila-acciones">
          <button onClick={cargar} disabled={cargando}>↻ Actualizar</button>
          <button className={confirmar === 'semana' ? 'peligro' : 'principal'} onClick={() => { void nuevaSemana(); }}>
            {confirmar === 'semana' ? '¿Seguro? Pulsa otra vez' : 'Nueva semana'}
          </button>
          {cfg.campeona ? (
            <button onClick={() => mostrarCartel(!cartelVisible)}>{cartelVisible ? 'Ocultar el cartel de la campeona' : 'Mostrar la campeona otra vez'}</button>
          ) : null}
          <button onClick={() => exportar(cfg.numero, cfg.semana, tabla, rondas, cfg.historial, nombreDe)} disabled={!tabla.length && !cfg.historial.length}>Exportar a Excel</button>
        </div>
        <Aviso aviso={aviso} />
        {error ? <div className="aviso error">{error}</div> : null}
        {cfg.campeona ? (
          <p className="campeona-panel">{`♛ Campeona de la semana ${cfg.campeona.semana}: ${nombreDe(cfg.campeona.id) === 'Bailarina borrada' ? cfg.campeona.nombre : nombreDe(cfg.campeona.id)} (${numero(cfg.campeona.victorias)} victorias)`}</p>
        ) : null}
        {tabla.length ? (
          <div className="contenedor-tabla">
            <table className="tabla tabla-bailarinas">
              <thead><tr><th>#</th><th>Bailarina</th><th>Victorias</th><th>Monedas</th><th>Rondas</th></tr></thead>
              <tbody>
                {tabla.map((f, i) => {
                  const b = porId.get(f.b);
                  return (
                    <tr key={f.b}>
                      <td>{puestos[i] === 1 && f.v > 0 ? '♛' : puestos[i]}</td>
                      <td>
                        <span className="bailarina-celda">
                          <FotoBailarina b={b ?? { nombre: nombreDe(f.b), color: '#7E7C87', foto: '' }} />
                          <strong>{nombreDe(f.b)}</strong>
                        </span>
                      </td>
                      <td><strong>{numero(f.v)}</strong></td>
                      <td>{monedas(f.m)}</td>
                      <td>{numero(f.j)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Nota>{cargando ? 'Leyendo la tabla…' : 'Todavía no termina ninguna ronda esta semana.'}</Nota>
        )}
        <Nota>
          Cada ronda que termina con el reloj (también con «Terminar ahora») en la Carrera, el Activador, la Batalla, la Barra de
          activación o el Duelo VS le da <strong>1 victoria</strong> a la bailarina que más monedas juntó; con un empate arriba, o
          sin regalos, nadie gana. En un equipo, todas suman la victoria y las monedas se reparten. La tabla se ordena por
          victorias y, en empate, por monedas. La anota el widget de cada competencia en OBS (la vista previa del panel no
          cuenta). La Subasta de canciones no suma. El <a href="#/show">Show por rondas</a> anota cada ronda con los wins que
          tenga configurados (por ejemplo, la FINAL vale 2) y, al final, un premio para la campeona del show (no cuenta como
          ronda jugada). Al pulsar <strong>Nueva semana</strong>, el puesto de cada una en esta tabla pasa a ser su{' '}
          <a href="#/bailarinas">número</a> en las competencias durante la semana siguiente.
        </Nota>
      </Tarjeta>

      <Tarjeta titulo={`Rondas de esta semana (${numero(rondas.length)})`} ancha>
        {rondas.length ? (
          <div className="contenedor-tabla tabla-alta">
            <table className="tabla">
              <thead><tr><th>Cuándo</th><th>Competencia</th><th>Quién jugó (monedas)</th><th>Ganó</th><th /></tr></thead>
              <tbody>
                {[...rondas].reverse().map((r) => {
                  const clave = `${r.w}:${r.r}`;
                  const ganadora = r.d.e[r.d.g];
                  return (
                    <tr key={clave}>
                      <td className="primera-mayuscula">{formatoHora.format(new Date(r.t))}</td>
                      <td>{competenciaDe(r.d)}</td>
                      <td>{r.d.e.map(([ids, m]) => `${ids.map(nombreDe).join(' + ')} (${monedas(m)})`).join(' · ')}</td>
                      <td>{ganadora ? <strong>{ganadora[0].map(nombreDe).join(' + ')}</strong> : 'Nadie'}</td>
                      <td>
                        <button className={confirmar === clave ? 'peligro' : ''} title="Quita esta ronda de la tabla (por ejemplo, una prueba)" onClick={() => { void anular(r); }}>
                          {confirmar === clave ? '¿Seguro?' : 'Anular'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <Nota>Aquí aparece cada ronda que termina (la más nueva arriba).</Nota>}
      </Tarjeta>

      <Tarjeta titulo="Semanas anteriores" ancha>
        {cfg.historial.length ? (
          <ul className="lista-semanas">
            {cfg.historial.map((s, i) => (
              <li key={`${s.numero}-${s.desde}`}>
                <button type="button" className="enlace" onClick={() => setVerSemana(verSemana === i ? -1 : i)}>
                  {`Semana ${s.numero} (${formatoFecha.format(new Date(s.desde))} – ${formatoFecha.format(new Date(s.hasta))})`}
                </button>
                {' · '}
                {s.campeona ? `♛ ${s.tabla.find((f) => f.b === s.campeona)?.n ?? nombreDe(s.campeona)}` : 'Sin campeona'}
              </li>
            ))}
          </ul>
        ) : <Nota>Al pulsar «Nueva semana», la tabla final queda aquí.</Nota>}
        {semanaVista ? <TablaSemana semana={semanaVista} /> : null}
      </Tarjeta>
    </>
  );
}

function TablaSemana({ semana }: { semana: SemanaCerrada }) {
  const puestos = puestosDe(semana.tabla);
  if (!semana.tabla.length) return <Nota>Esa semana no tuvo rondas.</Nota>;
  return (
    <div className="contenedor-tabla">
      <table className="tabla">
        <thead><tr><th>#</th><th>Bailarina</th><th>Victorias</th><th>Monedas</th><th>Rondas</th></tr></thead>
        <tbody>
          {semana.tabla.map((f, i) => (
            <tr key={f.b}><td>{puestos[i]}</td><td>{f.n}</td><td><strong>{numero(f.v)}</strong></td><td>{monedas(f.m)}</td><td>{numero(f.j)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


// -----------------------------------------------------------------------------
// 2. Leer la semana (la tabla y sus rondas, cada pocos segundos con la vista abierta)
// -----------------------------------------------------------------------------

function useSemana(idLiga: string, semana: number) {
  const [tabla, setTabla] = useState<FilaLiga[]>([]);
  const [rondas, setRondas] = useState<RondaLiga[]>([]);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const activa = Boolean(idLiga && semana && nubeActiva());

  function cargar(): void {
    if (!activa) return;
    setCargando(true);
    Promise.all([leerTablaLiga(idLiga, semana), leerLiga(idLiga, semana)])
      .then(([t, r]) => { setTabla(normalizarTabla(t)); setRondas(r); setError(''); })
      .catch((e: Error) => setError(/leer_tabla_liga|leer_liga/.test(e.message)
        ? 'Falta ejecutar supabase/liga.sql en Supabase (SQL Editor): sin eso, las rondas no se anotan.'
        : `No se pudo leer la liga: ${e.message}`))
      .finally(() => setCargando(false));
  }

  useEffect(() => { setTabla([]); setRondas([]); cargar(); }, [idLiga, semana]); // eslint-disable-line react-hooks/exhaustive-deps
  useIntervalo(cargar, activa ? LEER_CADA_MS : null);
  return { tabla, rondas, error, cargando, cargar };
}


// -----------------------------------------------------------------------------
// 3. Excel: la semana en curso, sus rondas y las semanas anteriores
// -----------------------------------------------------------------------------

function exportar(
  numeroSemana: number, desde: number, tabla: readonly FilaLiga[], rondas: readonly RondaLiga[],
  historial: readonly SemanaCerrada[], nombreDe: (id: string) => string,
): void {
  const puestos = puestosDe(tabla);
  const hojas: Hoja[] = [
    {
      nombre: `Semana ${numeroSemana}`,
      columnas: [{ titulo: 'Puesto', formato: 'entero', ancho: 8 }, { titulo: 'Bailarina', ancho: 24 }, { titulo: 'Victorias', formato: 'entero', ancho: 10 }, { titulo: 'Monedas', formato: 'entero', ancho: 12 }, { titulo: 'Rondas', formato: 'entero', ancho: 9 }],
      filas: tabla.map((f, i) => [puestos[i], nombreDe(f.b), f.v, Math.round(f.m), f.j]),
    },
    {
      nombre: 'Rondas',
      columnas: [{ titulo: 'Fecha', formato: 'fecha', ancho: 18 }, { titulo: 'Competencia', ancho: 20 }, { titulo: 'Ganó', ancho: 24 }, { titulo: 'Quién jugó (monedas)', ancho: 60 }],
      filas: rondas.map((r) => [
        new Date(r.t), competenciaDe(r.d), r.d.e[r.d.g]?.[0].map(nombreDe).join(' + ') ?? 'Nadie',
        r.d.e.map(([ids, m]) => `${ids.map(nombreDe).join(' + ')} (${Math.round(m)})`).join(' · '),
      ]),
    },
    {
      nombre: 'Campeonas',
      columnas: [{ titulo: 'Semana', formato: 'entero', ancho: 8 }, { titulo: 'Desde', formato: 'fecha', ancho: 18 }, { titulo: 'Hasta', formato: 'fecha', ancho: 18 }, { titulo: 'Campeona', ancho: 24 }, { titulo: 'Victorias', formato: 'entero', ancho: 10 }, { titulo: 'Monedas', formato: 'entero', ancho: 12 }],
      filas: historial.map((s) => {
        const c = s.tabla.find((f) => f.b === s.campeona);
        return [s.numero, new Date(s.desde), new Date(s.hasta), c?.n ?? 'Sin campeona', c?.v ?? 0, Math.round(c?.m ?? 0)];
      }),
    },
    {
      nombre: 'Semanas anteriores',
      columnas: [{ titulo: 'Semana', formato: 'entero', ancho: 8 }, { titulo: 'Puesto', formato: 'entero', ancho: 8 }, { titulo: 'Bailarina', ancho: 24 }, { titulo: 'Victorias', formato: 'entero', ancho: 10 }, { titulo: 'Monedas', formato: 'entero', ancho: 12 }, { titulo: 'Rondas', formato: 'entero', ancho: 9 }],
      filas: historial.flatMap((s) => {
        const p = puestosDe(s.tabla);
        return s.tabla.map((f, i) => [s.numero, p[i], f.n, f.v, Math.round(f.m), f.j]);
      }),
    },
  ];
  const fecha = new Date(desde || Date.now()).toLocaleDateString('sv-SE');
  descargar(crearXlsx(hojas), `liga_semana_${numeroSemana}_${fecha}.xlsx`);
}
