// =============================================================================
// widgets/show/Show.tsx — Widget «Show por rondas» (show.html, pantalla completa 1080 × 1920)
//
// Port de aurea-tools (apps/web/src/show/Show.tsx, 2026-12-18). Un show de varias rondas entre
// varias bailarinas: el público se une escribiendo el número de su bailarina; la barra se reparte
// según los puntos (1 moneda = 1 punto; los taps, 1 punto cada `lx`), con burbujas de apoyo, MVP
// de cada bailarina, multiplicadores (ventana x3 y asientos), comodines, pronóstico, ronda de taps,
// formato eliminación con remontada y repechaje, y podio con la campeona y los wins de la semana.
// Las reglas están en motor.ts; el motor corre aquí dentro (controlador.ts) y el panel lo maneja
// con órdenes (config.ts).
//   show.html                  el show (OBS)
//   show.html?vista=retorno    pantalla de retorno para la TV del estudio (mira el show de OBS)
//   show.html?vista=serie      tabla de la serie de la noche (mira el show de OBS)
//   show.html?vista=galeria    todas las animaciones del MVP, para verlas sin jugar una ronda
// Secciones: 1. Widget · 2. Barra · 3. Batalla · 4. Ronda de taps · 5. Remontada y repechaje
// =============================================================================

import { type CSSProperties, lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { PildoraEstado } from '../../componentes/PildoraEstado';
import { useMotor } from '../../hooks/useMotor';
import { useTablaLiga } from '../../hooks/useLiga';
import { useWidget } from '../../hooks/useWidget';
import type { FilaLiga } from '../../nucleo/nube';
import { Avatar } from './piezas/Avatar';
import type { ConfigShow } from './motor/config';
import { crearControlShow } from './motor/controlador';
import { EnVivo } from './vistas/EnVivo';
import { aclarar, corto, fmt, hash, relajar, reloj } from './motor/formato';
import type { BailarinaVista, ShowVista } from './motor/motor';
import {
  ANCHO,
  Avisos,
  BURBUJAS_Y,
  Confeti,
  FOTO_Y,
  Foto,
  InsigniaX,
  PanelPronostico,
  Placa,
  PlacaCampeona,
  PlacaGanadora,
  TablaPausa,
  TablaWins,
  TarjetaAsientos,
  TopCombos,
  ZONA_W,
  ZonaBurbujas,
} from './piezas/piezas';
import { prepararMvp, RevelacionMvp } from './mvp/RevelacionMvp';
import { animacionFija, animacionMvp, segunDuracion } from './mvp/repertorio';
import type { Config } from './motor/tipos';
import './show.css';

/** Cada cuánto se vuelve a leer la tabla de la semana (para el podio). */
const LEER_LIGA_MS = 15000;

// Medidas del lienzo de OBS (1080 × 1920). Salen de las maquetas del documento × 2,49.
const ALTO = 1920;
const BARRA = { x: 90, y: 612, w: 900, h: 80 };
const NOMBRES_Y = 702;
const AVISOS_Y = 905;

// Línea de tiempo de la fase MVP (ms desde que empieza): 0-0,6 s giran las fotos (CSS), luego el MVP
// de cada una, desde `inicio` la animación del MVP de la ganadora y en los últimos 0,6 s vuelven.
// Con menos de 9 s de fase, la animación empieza antes para que alcance a verse entera.
function tiemposMvp(tf: number, restante: number): { inicio: number; vuelta: number; saliendo: boolean } {
  const total = tf + restante;
  const vuelta = Math.max(0, total - 600);
  return { inicio: Math.min(2400, Math.max(600, total - 6600)), vuelta, saliendo: tf >= vuelta - 500 };
}
/** La animación del MVP de esta ronda y los MVP que pasan en la ruleta. */
const repertorio = (show: ShowVista, config: Config) => ({
  anim: segunDuracion(animacionFija(location.search) ?? animacionMvp(show.id, show.fase.ronda), config.dur.mvp),
  candidatos: Object.values(show.ultimo?.mvps ?? {}).filter((m) => m !== null),
});



// -----------------------------------------------------------------------------
// 1. Widget
// -----------------------------------------------------------------------------

const Galeria = lazy(() => import('./mvp/galeria/Galeria').then((m) => ({ default: m.Galeria })));

/** show.html: con ?vista=galeria, las animaciones del MVP; con ?vista=retorno o ?vista=serie solo mira el show de OBS; si no, ES el show. */
export function Show() {
  const vista = useMemo(() => new URLSearchParams(location.search).get('vista'), []);
  if (vista === 'retorno' || vista === 'serie') return <EnVivo vista={vista} />;
  if (vista === 'galeria') return <Suspense><Galeria /></Suspense>;
  return <ShowEnObs />;
}

function ShowEnObs() {
  const [estado, control] = useMotor(crearControlShow);
  const widget = useWidget<ConfigShow>({ alConfig: control.aplicarConfig, alEvento: control.alEvento });
  useEffect(() => control.arrancar(), [control]);
  const e = useEscala();
  const { tabla } = useTablaLiga(estado.liga, LEER_LIGA_MS);
  const { publico } = estado;
  const t = Math.max(Date.now(), publico.ahora);
  const show = publico.show && !publico.show.fase.terminado ? publico.show : null;

  return (
    <>
      <div className="marco">
        <div className="escenario" style={{ transform: `translate(${e.x}px, ${e.y}px) scale(${e.s})` }}>
          {show && <Batalla show={show} tabla={tabla} config={publico.config} t={t} />}
        </div>
      </div>
      <PildoraEstado widget={widget} />
    </>
  );
}

/** El lienzo de 1080 × 1920 escalado y centrado en la ventana. */
export function useEscala() {
  const medir = () => {
    const s = Math.min(window.innerWidth / ANCHO, window.innerHeight / ALTO);
    return { s, x: (window.innerWidth - ANCHO * s) / 2, y: (window.innerHeight - ALTO * s) / 2 };
  };
  const [e, setE] = useState(medir);
  useEffect(() => {
    const alCambiar = () => setE(medir());
    window.addEventListener('resize', alCambiar);
    return () => window.removeEventListener('resize', alCambiar);
  }, []);
  return e;
}


// -----------------------------------------------------------------------------
// 2. Reparto de la barra
// -----------------------------------------------------------------------------


/**
 * Orden de la barra sin vaivenes: un orden nuevo se aplica cuando lleva `estable` ms sin cambiar
 * (o, si el público no para, a los `maximo` ms). Si cambia la fase, vale de una vez.
 */
function useOrdenEstable(deseado: string[], modo: string, estable: number, maximo: number): string[] {
  const ref = useRef({ orden: deseado, modo, candidato: deseado.join(), desde: 0, aplicado: 0 });
  const ahora = Date.now();
  const r = ref.current;
  const clave = deseado.join();
  const mismas = r.orden.length === deseado.length && deseado.every((id) => r.orden.includes(id));
  if (!mismas || r.modo !== modo) {
    ref.current = { orden: deseado, modo, candidato: clave, desde: ahora, aplicado: ahora };
    return deseado;
  }
  if (clave === r.orden.join()) {
    r.candidato = clave;
    r.desde = ahora;
    return r.orden;
  }
  if (clave !== r.candidato) {
    r.candidato = clave;
    r.desde = ahora;
  }
  if (ahora - r.desde >= estable || ahora - r.aplicado >= maximo) {
    r.orden = deseado;
    r.aplicado = ahora;
    r.candidato = clave;
    r.desde = ahora;
  }
  return r.orden;
}

/** Ancho de cada tramo: proporcional a los puntos, con un mínimo para que nadie desaparezca. */
function anchos(valores: number[]): number[] {
  const n = valores.length;
  const total = valores.reduce((a, v) => a + Math.max(0, v), 0);
  if (total <= 0) return valores.map(() => BARRA.w / n);
  const minimo = Math.min(42, BARRA.w / n / 2);
  const libre = BARRA.w - minimo * n;
  return valores.map((v) => minimo + (libre * Math.max(0, v)) / total);
}

function nombreDeJuego(f: ShowVista['fase']): string {
  if (f.juego === 'taps') return 'RONDA DE TAPS';
  if (f.juego === 'remontada') return 'REMONTADA';
  if (f.juego === 'repechaje') return 'REPECHAJE';
  return f.final ? 'FINAL' : `RONDA ${f.n}`;
}

function etiqueta(show: ShowVista, config: Config): string {
  const f = show.fase;
  const enRonda =
    show.formato === 'elim'
      ? f.n >= 2
        ? `RONDA ${f.n} · SALE LA ÚLTIMA`
        : 'RONDA 1'
      : f.final
        ? config.fd
          ? 'FINAL · PUNTOS DOBLES'
          : 'FINAL'
        : `RONDA ${f.n} DE ${f.rondas}`;
  switch (f.tipo) {
    case 'pausa':
      return f.juego === 'remontada' ? 'PAUSA · SIGUE LA REMONTADA' : `PAUSA · SIGUE ${f.final ? 'LA FINAL' : `LA RONDA ${f.n}`}`;
    case 'prep':
      return f.juego === 'ronda' ? enRonda : nombreDeJuego(f);
    case 'ronda':
      return enRonda;
    case 'taps':
      return '¡RONDA DE TAPS!';
    case 'remontada':
      return 'FINAL · REMONTADA';
    case 'repechaje':
      return 'REPECHAJE';
    case 'valida':
      return `${nombreDeJuego(f)} · VALIDANDO`;
    case 'confirma':
      return `${nombreDeJuego(f)} · CONFIRMANDO`;
    case 'resultado':
      return `${nombreDeJuego(f)} · RESULTADO`;
    case 'mvp':
      return `${nombreDeJuego(f)} · MVP`;
    case 'podio':
      return 'SHOW TERMINADO · PODIO';
  }
}


// -----------------------------------------------------------------------------
// 3. Batalla (rondas, validación, MVP y podio)
// -----------------------------------------------------------------------------

interface VistaProps {
  show: ShowVista;
  tabla: readonly FilaLiga[];
  config: Config;
  t: number;
  tf: number;
  restante: number;
}

function Batalla({ show, tabla, config, t }: { show: ShowVista; tabla: readonly FilaLiga[]; config: Config; t: number }) {
  const f = show.fase;
  const tf = f.pausado ? f.transcurrido : Math.max(0, t - f.inicio);
  const restante = f.pausado ? f.restante : Math.max(0, f.fin - t);
  const props: VistaProps = { show, tabla, config, t, tf, restante };
  const reto = f.juego === 'remontada' || f.juego === 'repechaje';
  const m = show.multiplicador;
  // El MVP en 3D se prepara mientras se cierra la ronda, para que salga sin tirones.
  const cerrando = config.mvp && ['valida', 'confirma', 'resultado'].includes(f.tipo);
  const anim = repertorio(show, config).anim;
  useEffect(() => {
    if (cerrando) void prepararMvp(anim);
  }, [cerrando, anim]);
  return (
    <div className={`batalla fase-${f.tipo} juego-${f.juego}`}>
      <Tira show={show} config={config} />
      <Cabeza show={show} restante={restante} />
      <>
        {m && (
          <InsigniaX
            key={`${m.fuente}-${m.hasta}`}
            x={m.x}
            hasta={m.hasta}
            total={(m.fuente === 'ventana' ? config.vx.s : config.asientos.d) * 1000}
            fuente={m.fuente}
            t={t}
          />
        )}
      </>
      {reto ? <VistaReto {...props} /> : f.juego === 'taps' ? <VistaTaps {...props} /> : <VistaBarra {...props} />}
      <Avisos avisos={show.avisos} />
    </div>
  );
}

function Tira({ show, config }: { show: ShowVista; config: Config }) {
  const f = show.fase;
  const marcas = show.bloques.filter((b) => b.juego === 'ronda' || b.juego === 'remontada');
  const cerradas = new Set<number>();
  if (show.ultimo) for (const b of marcas) if (b.ronda <= show.ultimo.ronda) cerradas.add(b.ronda);
  return (
    <div className="tira">
      <div className="tira-texto">{etiqueta(show, config)}</div>
      <div className="tira-segmentos">
        {marcas.map((b) => {
          const actual = b.ronda === f.ronda && f.tipo !== 'podio' && f.tipo !== 'pausa';
          const cls = [cerradas.has(b.ronda) || f.tipo === 'podio' ? 'hecha' : '', actual ? 'actual' : '', b.final ? 'final' : '']
            .filter(Boolean)
            .join(' ');
          return <i key={b.ronda} className={cls} />;
        })}
      </div>
    </div>
  );
}

function Cabeza({ show, restante }: { show: ShowVista; restante: number }) {
  const f = show.fase;
  const cuenta = ['pausa', 'ronda', 'taps', 'remontada', 'repechaje'].includes(f.tipo);
  const alerta = (f.tipo === 'ronda' || f.tipo === 'remontada' || f.tipo === 'repechaje' || f.tipo === 'taps') && restante <= 10_000 && !f.pausado;
  return (
    <div className="cabeza">
      {cuenta && <div className={`reloj ${alerta ? 'alerta' : ''}`}>{reloj(restante)}</div>}
      {f.tipo === 'prep' && (
        <div className="prepara">
          <div className="oro">{f.juego === 'taps' ? '¡A TOCAR!' : '¡PREPÁRATE!'}</div>
          <div className="prepara-n">{Math.max(1, Math.ceil(restante / 1000))}</div>
        </div>
      )}
      {(f.tipo === 'valida' || f.tipo === 'confirma') && (
        <div className="valida">
          {f.tipo === 'valida' ? 'VALIDANDO' : 'CONFIRMANDO'}
          <span className="suspensivos">
            <i>.</i>
            <i>.</i>
            <i>.</i>
          </span>
        </div>
      )}
      {f.pausado && <div className="pausado">EN PAUSA</div>}
    </div>
  );
}

// ---------------------------------------------------------------- vista de la barra (rondas y podio)

interface Lugar {
  b: BailarinaVista;
  valor: number;
  izq: number;
  ancho: number;
  foto: number;
}

function VistaBarra({ show, tabla, config, t, tf, restante }: VistaProps) {
  const f = show.fase;
  const ultimo = show.ultimo;
  const ultimaRonda = ultimo && ultimo.juego === 'ronda' ? ultimo : null;
  const enPausa = f.tipo === 'pausa' && ultimaRonda !== null;
  const enMvp = f.tipo === 'mvp' && ultimaRonda !== null;
  const porIdB = new Map(show.bailarinas.map((b) => [b.id, b]));

  // Quiénes se ven: en la pausa y el MVP, las que jugaron la última ronda; en el podio, todas.
  let visibles: BailarinaVista[];
  if (f.tipo === 'podio') visibles = show.bailarinas;
  else if (enPausa || enMvp) visibles = ultimaRonda!.enJuego.map((id) => porIdB.get(id)!).filter(Boolean);
  else visibles = show.bailarinas.filter((b) => b.activa);
  const n = Math.max(1, visibles.length);

  const valorDe = (b: BailarinaVista) =>
    f.tipo === 'podio' ? (show.formato === 'elim' ? b.acumulado : b.puntosShow) : enPausa ? (ultimaRonda!.puntos[b.id] ?? 0) : b.puntos;

  const deseado = [...visibles].sort((a, b) => {
    if (f.tipo === 'podio') {
      if (show.clasificacion) return show.clasificacion.indexOf(a.id) - show.clasificacion.indexOf(b.id);
      return b.serie - a.serie || b.trofeos - a.trofeos || b.puntosShow - a.puntosShow || a.numero - b.numero;
    }
    if (!config.ordenarBarra) return a.numero - b.numero;
    return valorDe(b) - valorDe(a) || a.numero - b.numero;
  });
  const modo = f.tipo === 'podio' ? 'podio' : enPausa ? `pausa-${ultimaRonda?.ronda}` : `bloque-${f.ronda}`;
  const ordenIds = useOrdenEstable(
    deseado.map((b) => b.id),
    modo,
    1200,
    4000,
  );
  const orden = ordenIds.map((id) => porIdB.get(id)!).filter(Boolean);
  const valores = orden.map(valorDe);
  const w = anchos(valores);
  const diam = Math.min(110, Math.floor(BARRA.w / n) - 14);
  const escalaZona = Math.min(1, (diam + 14) / ZONA_W);
  let acumulado = 0;
  const centros = w.map((ancho) => {
    const c = BARRA.x + acumulado + ancho / 2;
    acumulado += ancho;
    return c;
  });
  const fotos = relajar(centros, diam + 14, BARRA.x + diam / 2, BARRA.x + BARRA.w - diam / 2);
  let izq = 0;
  const lugares: Lugar[] = orden.map((b, i) => {
    const l = { b, valor: valores[i]!, izq, ancho: w[i]!, foto: fotos[i]! };
    izq += w[i]!;
    return l;
  });
  const porId = new Map(lugares.map((l) => [l.b.id, l]));
  // Se dibujan siempre en el mismo orden (el de las bailarinas) y solo cambia su posición:
  // si React reordenara los nodos, las transiciones se cortarían y quedarían huecos en la barra.
  const estables = show.bailarinas.map((b) => porId.get(b.id)).filter((l): l is Lugar => !!l);
  const primera = lugares[0]?.b.id;

  // Quién lleva o ganó la corona en cada momento.
  const puntuando = f.tipo === 'ronda' || f.tipo === 'valida';
  const maximo = Math.max(0, ...visibles.map((b) => b.puntos));
  const punteras = visibles.filter((b) => b.puntos === maximo && maximo > 0);
  const lider = puntuando && punteras.length === 1 ? punteras[0]!.id : null;
  const ganadora = enPausa || enMvp ? (ultimaRonda?.ganadora ?? null) : null;
  const campeona = f.tipo === 'podio' ? (show.campeona?.id ?? null) : null;

  const tiempos = tiemposMvp(tf, restante);
  const mvpGirado = enMvp && tf >= 0 && tf < tiempos.vuelta;
  const mvpGanadora = ganadora && ultimaRonda ? (ultimaRonda.mvps[ganadora] ?? null) : null;
  const revelando = enMvp && mvpGanadora !== null && tf >= tiempos.inicio && tf < tiempos.vuelta;
  const alerta = f.tipo === 'ronda' && restante <= 10_000 && !f.pausado;

  return (
    <>
      {/* Fotos (en la fase MVP giran y muestran al MVP de cada una) */}
      {estables.map((l) => {
        const esGanadora = ganadora === l.b.id || campeona === l.b.id;
        const winsChip = enMvp && ganadora === l.b.id && ultimaRonda ? ultimaRonda.wins[l.b.id] : undefined;
        return (
          <Foto
            key={l.b.id}
            b={l.b}
            x={l.foto}
            d={diam}
            girada={mvpGirado}
            mvp={ultimaRonda?.mvps[l.b.id] ?? null}
            grande={esGanadora && (enMvp || f.tipo === 'podio' || enPausa)}
            coronaArriba={esGanadora && !enMvp}
            liderChica={lider === l.b.id}
            chip={winsChip ? `+${winsChip} ${winsChip === 1 ? 'WIN' : 'WINS'}` : null}
            atenuada={revelando}
            fuera={!l.b.activa && f.tipo !== 'podio'}
          />
        );
      })}

      {/* Barra de puntos */}
      <div className={`barra ${revelando ? 'atenuada' : ''}`} style={{ left: BARRA.x - 5, top: BARRA.y - 5, width: BARRA.w, height: BARRA.h }}>
        {estables.map((l) => (
          <div
            key={l.b.id}
            className={[
              'seg',
              l.b.id !== primera ? 'sep' : '',
              ganadora === l.b.id || campeona === l.b.id ? 'gana' : '',
              puntuando && l.b.turbo ? 'turbo' : '',
              puntuando && l.b.congelada ? 'hielo' : '',
            ].join(' ')}
            style={{ transform: `translateX(${l.izq}px)`, width: l.ancho, '--c': l.b.color, '--c2': aclarar(l.b.color) } as CSSProperties}
          >
            <span>{l.ancho >= 96 ? fmt(l.valor) : ''}</span>
            {puntuando && l.b.turbo && l.ancho >= 70 && <em className="seg-turbo">🔥x2 · {reloj(l.b.turbo - t)}</em>}
            {puntuando && l.b.congelada && <em className="seg-hielo">❄ {reloj(l.b.congelada - t)}</em>}
            {puntuando && l.b.tapTap && !l.b.congelada && l.ancho >= 110 && <em className="seg-taptap">TAP TAP</em>}
          </div>
        ))}
      </div>

      {/* Nombres; debajo, los taps de la ronda, el desglose de la pausa o el MVP de cada una */}
      {estables.map((l) => {
        const m = enMvp ? (ultimaRonda?.mvps[l.b.id] ?? null) : null;
        const r = ultimaRonda;
        return (
          <div key={l.b.id} className={`nombre ${revelando ? 'atenuada' : ''}`} style={{ transform: `translateX(${l.foto}px) translateX(-50%)`, top: NOMBRES_Y }}>
            <b>{l.b.nombre}</b>
            {puntuando && l.b.taps > 0 && <small className="nombre-taps">♥ {corto(l.b.taps)} taps</small>}
            {enPausa && r && (
              <small className="nombre-desglose">
                🎁 {corto(r.regalos[l.b.id] ?? 0)} · ♥ {r.factor > 1 ? '≈' : ''}
                {corto(r.tapsPts[l.b.id] ?? 0)}
              </small>
            )}
            {enMvp && (
              <div className="nombre-mvp">
                <span>{m ? m.persona.apodo : 'sin MVP'}</span>
                {m && <em>{fmt(m.puntos)}</em>}
              </div>
            )}
          </div>
        );
      })}

      {/* Burbujas de apoyo */}
      {puntuando && config.burbujas.activas && estables.map((l) => <ZonaBurbujas key={l.b.id} b={l.b} x={l.foto} escala={escalaZona} />)}

      {/* Números que suben con cada regalo */}
      {puntuando &&
        show.flotantes.slice(-12).map((fl) => {
          const l = porId.get(fl.bailarina);
          if (!l) return null;
          return (
            <div
              key={fl.id}
              className="flota"
              style={{ left: l.foto + diam / 2 - 30 + ((fl.id * 37) % 50), top: FOTO_Y + ((fl.id * 53) % 36) }}
            >
              {fl.texto}
            </div>
          );
        })}

      {/* Avisos */}
      <div className="avisos" style={{ top: AVISOS_Y }}>
        {show.x3Pronto && (
          <div className="aviso dorado">
            x{show.x3Pronto.x} PRÓXIMAMENTE · {reloj(show.x3Pronto.en - t)}
          </div>
        )}
        {alerta && <div className="aviso rojo">TikTok puede tardar 5 s en reflejar tus regalos</div>}
        {(f.tipo === 'pausa' ? !ultimo : f.tipo === 'prep' || f.tipo === 'ronda') && !enPausa && !show.asientos && (
          <div className="aviso">Escribe el número de tu bailarina para unirte</div>
        )}
        {f.tipo === 'valida' && <div className="aviso">Contando los últimos combos…</div>}
      </div>

      {/* Placas por fase */}
      <>
        {show.asientos && (f.tipo === 'ronda' || f.tipo === 'valida') && (show.asientos.lleno === null || t - show.asientos.lleno < 3000) && (
          <TarjetaAsientos key={`as-${show.asientos.inicio}-${show.asientos.lleno}-${show.asientos.fallo}`} a={show.asientos} t={t} d={config.asientos.d} />
        )}
      </>
      {f.tipo === 'pausa' && !ultimo && (
        <Placa
          titulo="¡EMPIEZA EL SHOW!"
          sub={
            show.formato === 'elim'
              ? 'Formato eliminación: desde la ronda 2 sale la última'
              : `${f.rondas} ${f.rondas === 1 ? 'ronda' : 'rondas'} · empieza en un momento`
          }
          top={960}
        />
      )}
      {f.tipo === 'pausa' && ultimo && <PlacaGanadora show={show} />}
      {f.tipo === 'pausa' && ultimo && <TablaPausa show={show} />}
      <>{show.pronostico?.abierto && <PanelPronostico key="pron" show={show} />}</>
      <>
        {enMvp && !revelando && (
          <Placa key="mvp" titulo="MVP DE CADA BAILARINA" sub={`Quien más puntos le dio en ${f.final ? 'la FINAL' : `la ronda ${f.n}`}`} top={980} />
        )}
      </>
      <>
        {revelando && mvpGanadora && ganadora && (
          <RevelacionMvp
            key={`rev-${f.ronda}`}
            {...repertorio(show, config)}
            mvp={mvpGanadora}
            b={porId.get(ganadora)!.b}
            titulo={`MVP DE ${f.final ? 'LA FINAL' : `LA RONDA ${f.n}`}`}
            origen={{ x: porId.get(ganadora)!.foto, y: FOTO_Y + diam / 2, d: diam }}
            saliendo={tiempos.saliendo}
          />
        )}
      </>
      {f.tipo === 'podio' && <PlacaCampeona show={show} />}
      {f.tipo === 'podio' && <TablaWins tabla={tabla} show={show} />}
      {f.tipo === 'podio' && show.campeona && <Confeti semilla={hash(show.id)} cantidad={70} arriba={300} abajo={1300} />}
    </>
  );
}


// -----------------------------------------------------------------------------
// 4. Ronda relámpago de taps
// -----------------------------------------------------------------------------

const COLUMNAS = { abajo: 900, alto: 225 };

function VistaTaps({ show, config, tf, restante }: VistaProps) {
  const f = show.fase;
  const ultimo = show.ultimo && show.ultimo.juego === 'taps' && show.ultimo.ronda === f.ronda ? show.ultimo : null;
  const enMvp = f.tipo === 'mvp' && ultimo !== null;
  const tiempos = tiemposMvp(tf, restante);
  const visibles = (ultimo ? ultimo.enJuego.map((id) => show.bailarinas.find((b) => b.id === id)!) : show.bailarinas.filter((b) => b.activa)).filter(
    Boolean,
  );
  const n = Math.max(1, visibles.length);
  const paso = BARRA.w / n;
  const diam = Math.min(110, Math.floor(paso) - 14);
  const ancho = Math.min(110, paso - 34);
  const max = Math.max(1, ...visibles.map((b) => b.puntos));
  const maximo = Math.max(0, ...visibles.map((b) => b.puntos));
  const punteras = visibles.filter((b) => b.puntos === maximo && maximo > 0);
  const lider = f.tipo === 'taps' && punteras.length === 1 ? punteras[0]!.id : null;
  const ganadora = ultimo?.ganadora ?? null;
  const mvpGanadora = ganadora && ultimo ? (ultimo.mvps[ganadora] ?? null) : null;
  const revelando = enMvp && mvpGanadora !== null && tf >= tiempos.inicio && tf < tiempos.vuelta;
  const g = show.bailarinas.find((b) => b.id === ganadora);
  return (
    <>
      {visibles.map((b, i) => {
        const x = BARRA.x + paso * (i + 0.5);
        const alto = Math.max(10, (b.puntos / max) * COLUMNAS.alto);
        return (
          <div key={b.id}>
            <Foto
              b={b}
              x={x}
              d={diam}
              girada={enMvp && tf < tiempos.vuelta}
              mvp={ultimo?.mvps[b.id] ?? null}
              grande={ganadora === b.id}
              coronaArriba={false}
              liderChica={lider === b.id}
              chip={enMvp && ganadora === b.id ? `+${ultimo?.wins[b.id] ?? 0} WIN` : null}
              atenuada={revelando}
            />
            <div className={`columna ${ganadora === b.id ? 'gana' : ''}`} style={{ left: x - ancho / 2, width: ancho, top: COLUMNAS.abajo - alto, height: alto, '--c': b.color, '--c2': aclarar(b.color) } as CSSProperties}>
              <span>{fmt(b.puntos)}</span>
            </div>
            <div className="nombre" style={{ transform: `translateX(${x}px) translateX(-50%)`, top: COLUMNAS.abajo + 10 }}>
              <b>{b.nombre}</b>
            </div>
            {f.tipo === 'taps' && config.burbujas.activas && <ZonaBurbujas b={b} x={x} top={COLUMNAS.abajo + 52} escala={Math.min(1, paso / ZONA_W)} />}
          </div>
        );
      })}
      <div className="avisos" style={{ top: 1100 }}>
        {(f.tipo === 'prep' || f.tipo === 'taps') && <div className="aviso rosa">Solo cuentan los taps: ¡toca la pantalla! · 1 tap = 1 punto</div>}
      </div>
      <>
        {enMvp && !revelando && (
          <Placa
            key="taps-res"
            titulo={g ? `¡${g.nombre.toUpperCase()} GANA LOS TAPS!` : 'SIN GANADORA'}
            sub={g ? `+${fmt(ultimo?.serie[g.id] ?? 0)} puntos de serie · ${fmt(g.puntos)} taps` : 'Empate arriba: nadie suma el premio'}
            top={1180}
          />
        )}
      </>
      <>
        {revelando && mvpGanadora && g && (
          <RevelacionMvp
            key="rev-taps"
            {...repertorio(show, config)}
            mvp={mvpGanadora}
            b={g}
            titulo="MVP DE LA RONDA DE TAPS"
            origen={{ x: BARRA.x + paso * (visibles.indexOf(g) + 0.5), y: FOTO_Y + diam / 2, d: diam }}
            saliendo={tiempos.saliendo}
          />
        )}
      </>
    </>
  );
}


// -----------------------------------------------------------------------------
// 5. Remontada y repechaje
// -----------------------------------------------------------------------------

function VistaReto({ show, config, tf, restante }: VistaProps) {
  const f = show.fase;
  const reto = show.reto;
  const resultado = show.ultimo && show.ultimo.ronda === f.ronda ? show.ultimo : null;
  const bId = reto?.b ?? resultado?.b ?? f.b;
  const b = show.bailarinas.find((x) => x.id === bId);
  if (!b) return null;
  const rival = show.bailarinas.find((x) => x.id === (reto?.rival ?? resultado?.rival));
  const meta = reto?.meta ?? resultado?.meta ?? 0;
  const puntos = reto?.puntos ?? resultado?.puntos[b.id] ?? 0;
  const remontada = f.juego === 'remontada';
  const puntuando = f.tipo === 'remontada' || f.tipo === 'repechaje' || f.tipo === 'valida';
  const pct = meta > 0 ? Math.min(1, puntos / meta) : 0;
  const mvp = resultado?.mvps[b.id] ?? null;
  const enMvp = f.tipo === 'mvp';
  const tiempos = tiemposMvp(tf, restante);
  const revelando = enMvp && !!resultado?.alcanzo && mvp !== null && tf >= 600 && tf < tiempos.vuelta;
  const desglose = f.tipo === 'resultado' && tf < 3500;

  return (
    <>
      <div className={`reto ${f.juego} ${revelando ? 'atenuada' : ''}`}>
        <div className="reto-foto">
          <Avatar nombre={b.nombre} fotoId={b.fotoId} color={b.color} tam={210} borde={b.color} grosor={8} />
          <div className="num">{b.numero}</div>
          {!remontada && <div className="sello-out">OUT</div>}
        </div>
        <div className="reto-info">
          <div className="reto-titulo oro">{remontada ? `#${b.numero} ${b.nombre.toUpperCase()} · SOLA EN ESCENA` : `REPECHAJE · #${b.numero} ${b.nombre.toUpperCase()}`}</div>
          <div className="reto-sub">
            {remontada
              ? rival
                ? `Debe sumar la brecha con #${rival.numero} ${rival.nombre} más 1`
                : 'Debe descontar la brecha con la primera'
              : 'Si su equipo llega a la meta, vuelve al show'}
          </div>
          <div className="reto-cifras">
            <span className="reto-puntos">{fmt(puntos)}</span>
            <span className="reto-meta">/ META {fmt(meta)}</span>
          </div>
          <div className="reto-barra">
            <i style={{ width: `${pct * 100}%` }} />
          </div>
          <div className="reto-falta">{puntos >= meta && meta > 0 ? '¡META CUMPLIDA!' : `Faltan ${fmt(Math.max(0, meta - puntos))}`}</div>
        </div>
      </div>

      {puntuando && config.burbujas.activas && <ZonaBurbujas b={b} x={540} top={BURBUJAS_Y + 20} escala={1.15} />}
      {puntuando &&
        show.flotantes.slice(-8).map((fl) => (
          <div key={fl.id} className="flota" style={{ left: 790 + ((fl.id * 41) % 90), top: 690 + ((fl.id * 53) % 30) }}>
            {fl.texto}
          </div>
        ))}

      <div className="avisos" style={{ top: 960 }}>
        {show.x3Pronto && <div className="aviso dorado">x{show.x3Pronto.x} PRÓXIMAMENTE</div>}
        {(f.tipo === 'remontada' || f.tipo === 'repechaje') && (
          <div className="aviso">Todos los regalos y taps suman para #{b.numero} {b.nombre}</div>
        )}
      </div>

      {f.tipo === 'pausa' && show.ultimo && <PlacaGanadora show={show} />}
      {(f.tipo === 'pausa' || f.tipo === 'prep') && <TablaPausa show={show} />}
      {remontada && (f.tipo === 'remontada' || f.tipo === 'valida' || f.tipo === 'confirma') && <TopCombos show={show} />}

      <>
        {desglose && resultado && (
          <Placa
            key="desglose"
            titulo={`${fmt(resultado.regalos[b.id] ?? 0)} + ${resultado.factor > 1 ? '≈' : ''}${fmt(resultado.tapsPts[b.id] ?? 0)} = ${fmt(puntos)}`}
            sub={`regalos + taps · la meta era ${fmt(meta)}`}
            top={1060}
          />
        )}
        {f.tipo === 'resultado' && !desglose && resultado && (
          <Placa
            key="final"
            titulo={resultado.alcanzo ? (remontada ? '¡ALCANZÓ!' : '¡REGRESA!') : remontada ? 'NO ALCANZÓ' : 'SALE DEL SHOW'}
            sub={
              remontada
                ? `¡${(resultado.alcanzo ? b.nombre : (rival?.nombre ?? '')).toUpperCase()} ES LA CAMPEONA!`
                : resultado.alcanzo
                  ? 'Vuelve a la barra con su número'
                  : 'No llegó a la meta del repechaje'
            }
            top={1060}
            roja={!resultado.alcanzo}
          />
        )}
        {enMvp && !revelando && resultado && (
          <Placa
            key="mvp"
            titulo={resultado.alcanzo ? `MVP DE #${b.numero} ${b.nombre.toUpperCase()}` : `¡${(rival?.nombre ?? '').toUpperCase()} SE QUEDA CON LA CORONA!`}
            sub={resultado.alcanzo ? (mvp ? mvp.persona.apodo : '') : 'Su MVP del show sale en el podio'}
            top={1060}
          />
        )}
      </>
      <>{revelando && mvp && (
          <RevelacionMvp key="rev-reto" {...repertorio(show, config)} mvp={mvp} b={b} titulo="MVP DE LA REMONTADA" origen={{ x: 230, y: 615, d: 210 }} saliendo={tiempos.saliendo} />
        )}</>
      {f.tipo === 'resultado' && !desglose && resultado?.alcanzo && <Confeti semilla={hash(show.id) + f.ronda} cantidad={70} arriba={300} abajo={1300} />}
    </>
  );
}
