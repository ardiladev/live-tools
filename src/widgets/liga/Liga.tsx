// =============================================================================
// widgets/liga/Liga.tsx — Widget "Liga de la semana" (liga.html)
//
// La tabla de la semana: cada bailarina con su foto, sus victorias (lo que ordena la tabla) y sus
// monedas (el desempate). La primera lleva corona; quien acaba de sumar una victoria brilla un
// momento. Al cerrar la semana desde el panel, el cartel de la campeona tapa la tabla unos segundos.
// Lee la tabla de Supabase cada pocos segundos (hooks/useLiga.ts); el resto llega en la config
// (config.ts). En la vista previa, sin rondas todavía, muestra datos de ejemplo; y con las pruebas
// del panel suma una victoria al azar o muestra el cartel. Estilos: liga.css.
// Secciones: 1. Widget · 2. Filas · 3. Cartel de la campeona · 4. Ejemplo
// =============================================================================

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { conFotos, Fotos } from '../../componentes/Fotos';
import { PildoraEstado } from '../../componentes/PildoraEstado';
import { useIntervalo } from '../../hooks/useIntervalo';
import { useTablaLiga } from '../../hooks/useLiga';
import { useWidget } from '../../hooks/useWidget';
import { prueba } from '../../nucleo/juego';
import { compararFilas, liderDe, normalizarLiga, SIN_LIGA, type Liga as DatosLiga } from '../../nucleo/liga';
import type { FilaLiga } from '../../nucleo/nube';
import type { EventoLive } from '../../tipos/eventos';
import { normalizarAjustes, type AjustesLiga, type BailarinaLiga, type Campeona, type ConfigWidgetLiga } from './config';
import './liga.css';

/** Cada cuánto se vuelve a leer la tabla. */
const LEER_CADA_MS = 15000;
/** Cuánto brilla la fila de quien acaba de sumar una victoria. */
const BRILLO_MS = 2600;
/** El cartel de la campeona en la vista previa (con la prueba del panel). */
const CARTEL_PRUEBA_MS = 8000;

const formato = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

const AJUSTES_VACIOS: AjustesLiga = { titulo: '', semana: 0, bailarinas: [], maximo: 8, monedas: true, campeona: null, cartelHasta: 0 };


// -----------------------------------------------------------------------------
// 1. Widget
// -----------------------------------------------------------------------------

export function Liga() {
  const [ajustes, setAjustes] = useState<AjustesLiga>(AJUSTES_VACIOS);
  const [liga, setLiga] = useState<DatosLiga>(SIN_LIGA);
  // Solo en la vista previa: victorias de prueba y el cartel a pedido.
  const [extra, setExtra] = useState<FilaLiga[]>([]);
  const [cartelPrueba, setCartelPrueba] = useState(0);
  const ajustesActuales = useRef(ajustes);
  ajustesActuales.current = ajustes;

  const widget = useWidget<ConfigWidgetLiga>({
    alConfig: (c) => {
      setAjustes(normalizarAjustes(c));
      // La liga es este mismo widget: su `w` (en OBS) o el `lg` de la config (en la vista previa).
      const nueva = normalizarLiga({ lg: c.lg || c.w, sm: c.sm });
      setLiga((antes) => (antes.id === nueva.id && antes.semana === nueva.semana ? antes : nueva));
    },
    alEvento: (evento: EventoLive) => {
      if (!prueba || evento.tipo !== 'chat') return;
      const texto = evento.texto.trim().toLowerCase();
      if (texto === '!campeona') setCartelPrueba(Date.now() + CARTEL_PRUEBA_MS);
      if (texto === '!victoria') setExtra((antes) => sumarVictoria(antes, ajustesActuales.current.bailarinas));
    },
  });

  const lectura = useTablaLiga(liga, LEER_CADA_MS);
  const ejemplo = widget.vistaPrevia && !lectura.tabla.length;
  const base = ejemplo ? tablaDeEjemplo(ajustes.bailarinas) : lectura.tabla;
  const tabla = combinar(base, extra);
  const filas = filasDe(tabla, ajustes.bailarinas, ejemplo ? EJEMPLO : []).slice(0, ajustes.maximo);
  const lider = liderDe(tabla);
  const brillan = useBrillo(tabla);

  // El cartel: hasta la hora que mandó el panel (o la de la prueba). Se repinta para apagarse solo.
  const [ahora, setAhora] = useState(Date.now);
  const hasta = Math.max(ajustes.cartelHasta, cartelPrueba);
  useIntervalo(() => setAhora(Date.now()), hasta > ahora ? 500 : null);
  useEffect(() => { setAhora(Date.now()); }, [hasta]);
  const campeona = ajustes.campeona ?? (cartelPrueba > ahora ? campeonaDeEjemplo(filas[0]) : null);
  const conCartel = Boolean(campeona) && hasta > ahora;

  return (
    <>
      <main className="liga" style={{ '--filas': Math.max(filas.length, 3) } as CSSProperties}>
        <header className="encabezado">
          <h1 className="titulo">{ajustes.titulo || 'Liga de la semana'}</h1>
          {ajustes.semana ? <span className="semana">Semana {ajustes.semana}</span> : null}
        </header>
        <div className={ajustes.monedas ? 'columnas' : 'columnas sin-monedas'} aria-hidden="true">
          <span />
          <span />
          <span />
          <span className="col-victorias">Victorias</span>
          {ajustes.monedas ? <span className="col-monedas">Monedas</span> : null}
        </div>
        <ol className={ajustes.monedas ? 'tabla' : 'tabla sin-monedas'}>
          {filas.map((f) => (
            <Fila key={f.bailarina.id} fila={f} lider={f.bailarina.id === lider} brilla={brillan.includes(f.bailarina.id)} monedas={ajustes.monedas} />
          ))}
        </ol>
        {!filas.length ? <p className="vacio">Registra a las bailarinas en el panel: aquí se suman sus victorias de la semana.</p> : null}
        {lectura.error && widget.vistaPrevia ? <p className="error-liga">{lectura.error}</p> : null}
        {ejemplo && filas.length ? <p className="nota-ejemplo">Datos de ejemplo: todavía no hay rondas esta semana.</p> : null}
      </main>
      {conCartel && campeona ? <CartelCampeona campeona={campeona} /> : null}
      <PildoraEstado widget={widget} />
    </>
  );
}


// -----------------------------------------------------------------------------
// 2. Filas
// -----------------------------------------------------------------------------

interface FilaVista {
  bailarina: BailarinaLiga;
  puesto: number;
  victorias: number;
  monedas: number;
}

/** Las filas: primero las de la tabla (en su orden) y luego las bailarinas que no han jugado. */
function filasDe(tabla: readonly FilaLiga[], bailarinas: readonly BailarinaLiga[], respaldo: readonly BailarinaLiga[]): FilaVista[] {
  const porId = new Map([...respaldo, ...bailarinas].map((b) => [b.id, b]));
  const filas: FilaVista[] = [];
  for (const f of tabla) {
    const b = porId.get(f.b);
    if (!b) continue; // una bailarina que ya no está registrada (o inactiva)
    filas.push({ bailarina: b, puesto: 0, victorias: f.v, monedas: f.m });
    porId.delete(f.b);
  }
  for (const b of bailarinas) if (porId.has(b.id)) filas.push({ bailarina: b, puesto: 0, victorias: 0, monedas: 0 });
  // Puestos: empatadas en victorias Y monedas comparten puesto.
  filas.forEach((f, i) => {
    const antes = filas[i - 1];
    f.puesto = antes && antes.victorias === f.victorias && antes.monedas === f.monedas ? antes.puesto : i + 1;
  });
  return filas;
}

/** Suma las victorias de prueba a la tabla. */
function combinar(tabla: readonly FilaLiga[], extra: readonly FilaLiga[]): FilaLiga[] {
  if (!extra.length) return [...tabla];
  const filas = new Map(tabla.map((f) => [f.b, { ...f }]));
  for (const e of extra) {
    const f = filas.get(e.b) ?? { b: e.b, v: 0, m: 0, j: 0 };
    filas.set(e.b, { ...f, v: f.v + e.v, m: f.m + e.m, j: f.j + e.j });
  }
  return [...filas.values()].sort(compararFilas);
}

function sumarVictoria(antes: readonly FilaLiga[], bailarinas: readonly BailarinaLiga[]): FilaLiga[] {
  const lista = bailarinas.length ? bailarinas : EJEMPLO;
  const elegida = lista[Math.floor(Math.random() * lista.length)];
  if (!elegida) return [...antes];
  return [...antes, { b: elegida.id, v: 1, m: 50 + Math.floor(Math.random() * 400), j: 1 }];
}

/** Las que acaban de sumar una victoria (brillan un momento). */
function useBrillo(tabla: readonly FilaLiga[]): string[] {
  const previas = useRef<Map<string, number> | null>(null);
  const [brillan, setBrillan] = useState<string[]>([]);
  const firma = tabla.map((f) => `${f.b}:${f.v}`).join('|');
  useEffect(() => {
    const ahora = new Map(tabla.map((f) => [f.b, f.v]));
    const antes = previas.current;
    previas.current = ahora;
    if (!antes) return undefined; // la primera lectura no brilla
    const suben = tabla.filter((f) => f.v > (antes.get(f.b) ?? 0)).map((f) => f.b);
    if (!suben.length) return undefined;
    setBrillan(suben);
    const t = setTimeout(() => setBrillan([]), BRILLO_MS);
    return () => clearTimeout(t);
  }, [firma]); // eslint-disable-line react-hooks/exhaustive-deps
  return brillan;
}

function Fila({ fila: f, lider, brilla, monedas }: { fila: FilaVista; lider: boolean; brilla: boolean; monedas: boolean }) {
  const b = f.bailarina;
  const clases = ['fila', 'cristal', lider && 'lider', brilla && 'brilla', f.puesto <= 3 && f.victorias > 0 && `podio-${f.puesto}`].filter(Boolean).join(' ');
  return (
    <li className={clases} style={{ '--color': b.color } as CSSProperties}>
      <span className="puesto">{f.puesto}</span>
      <span className={conFotos(b.fotos) ? 'circulo con-fotos' : 'circulo'}>
        <span className="inicial" aria-hidden="true">{b.nombre.charAt(0).toUpperCase()}</span>
        <Fotos ids={b.fotos} />
        {lider ? <span className="corona-lider" aria-hidden="true">♛</span> : null}
      </span>
      <span className="nombre">{b.nombre}</span>
      <span className="victorias" aria-label={`${f.victorias} victorias`}>{f.victorias}</span>
      {monedas ? <span className="monedas">{formato.format(f.monedas)}</span> : null}
    </li>
  );
}


// -----------------------------------------------------------------------------
// 3. Cartel de la campeona
// -----------------------------------------------------------------------------

function CartelCampeona({ campeona: c }: { campeona: Campeona }) {
  return (
    <div className="cartel-campeona" role="status" aria-live="polite" style={{ '--color': c.color } as CSSProperties}>
      <div className="rayos" aria-hidden="true" />
      <div className="contenido">
        <span className="corona-grande" aria-hidden="true">♛</span>
        <p className="antetitulo">{c.semana ? `Campeona de la semana ${c.semana}` : 'Campeona de la semana'}</p>
        <span className={conFotos(c.fotos) ? 'circulo grande con-fotos' : 'circulo grande'}>
          <span className="inicial" aria-hidden="true">{c.nombre.charAt(0).toUpperCase()}</span>
          <Fotos ids={c.fotos} />
        </span>
        <h2 className="nombre-campeona">{c.nombre}</h2>
        <p className="cifras">
          <span><b>{c.victorias}</b> {c.victorias === 1 ? 'victoria' : 'victorias'}</span>
          <span><b>{formato.format(c.monedas)}</b> monedas</span>
        </p>
      </div>
    </div>
  );
}


// -----------------------------------------------------------------------------
// 4. Ejemplo (solo en la vista previa, mientras la semana no tiene rondas)
// -----------------------------------------------------------------------------

const EJEMPLO: BailarinaLiga[] = [
  ['Valentina', '#E8508A'], ['Camila', '#3FA9E8'], ['Sofía', '#D4AF37'], ['Isabella', '#8FB9A8'],
  ['Mariana', '#B388FF'], ['Luciana', '#FF8A65'], ['Gabriela', '#4FC3F7'], ['Daniela', '#81C784'],
].map(([nombre, color], i) => ({ id: `ejemplo-${i}`, nombre: nombre ?? '', color: color ?? '#D4AF37', fotos: [] }));

const VICTORIAS_EJEMPLO = [6, 4, 4, 3, 2, 1, 1, 0, 0, 0, 0, 0];
const MONEDAS_EJEMPLO = [4820, 3910, 3105, 2240, 1980, 860, 640, 310, 120, 0, 0, 0];

function tablaDeEjemplo(bailarinas: readonly BailarinaLiga[]): FilaLiga[] {
  const lista = bailarinas.length ? bailarinas : EJEMPLO;
  return lista.slice(0, VICTORIAS_EJEMPLO.length).map((b, i) => ({ b: b.id, v: VICTORIAS_EJEMPLO[i] ?? 0, m: MONEDAS_EJEMPLO[i] ?? 0, j: 8 }));
}

function campeonaDeEjemplo(f: FilaVista | undefined): Campeona | null {
  return f ? { nombre: f.bailarina.nombre, color: f.bailarina.color, fotos: f.bailarina.fotos, victorias: f.victorias, monedas: f.monedas, semana: 1 } : null;
}
