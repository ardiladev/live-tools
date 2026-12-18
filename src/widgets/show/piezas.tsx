// =============================================================================
// widgets/show/piezas.tsx — Piezas del «Show por rondas»: fotos, burbujas, placas, tablas…
//
// Port de aurea-tools (apps/web/src/show/piezas.tsx). Las entradas que allá animaba la librería
// motion aquí son animaciones de CSS (show.css, sección «Entradas»): no hace falta otra librería.
// La tabla de wins de la semana sale de la Liga de la semana (Supabase, useTablaLiga).
// =============================================================================

import { type CSSProperties, type ReactNode, useMemo } from 'react';
import type { FilaLiga } from '../../nucleo/nube';
import { Avatar, Corona } from './Avatar';
import { aclarar, corto, fmt, hash, reloj } from './formato';
import type { BailarinaVista, MvpVista, ShowVista } from './motor';

export const ANCHO = 1080;
export const FOTO_Y = 488;
export const BURBUJAS_Y = 770;
/** Ancho de la zona de burbujas de una bailarina (líder arriba, recientes debajo). */
export const ZONA_W = 124;

// ---------------------------------------------------------------- foto de cada bailarina

interface FotoProps {
  b: BailarinaVista;
  x: number;
  d: number;
  top?: number;
  girada: boolean;
  mvp: MvpVista | null;
  grande: boolean;
  coronaArriba: boolean;
  liderChica: boolean;
  chip: string | null;
  atenuada: boolean;
  /** Se ve fuera del show (OUT). */
  fuera?: boolean;
}

export function Foto({ b, x, d, top = FOTO_Y, girada, mvp, grande, coronaArriba, liderChica, chip, atenuada, fuera }: FotoProps) {
  return (
    <div
      className={`foto ${grande ? 'grande' : ''} ${atenuada ? 'atenuada' : ''} ${fuera ? 'fuera' : ''}`}
      style={{ transform: `translateX(${x - d / 2}px)`, top, width: d, height: d }}
    >
      <div className="foto-escala">
        <div className={`carta ${girada ? 'girada' : ''}`}>
          <div className="cara">
            <Avatar nombre={b.nombre} fotoId={b.fotoId} color={b.color} tam={d} borde={b.color} grosor={7} />
          </div>
          <div className="cara dorso">
            {mvp ? (
              <Avatar nombre={mvp.persona.apodo} foto={mvp.persona.foto} tam={d} borde="#FFD36E" grosor={7} />
            ) : (
              <div className="sin-mvp" style={{ width: d, height: d }}>
                —
              </div>
            )}
          </div>
        </div>
        <div className="num">{b.numero}</div>
        {liderChica && <Corona ancho={40} className="corona-lider" />}
        {coronaArriba && <Corona ancho={72} className="corona-arriba" />}
        {b.escudo && !girada && <div className="escudo">🛡</div>}
        {fuera && <div className="sello-out">OUT</div>}
      </div>
      <div className="winchip-lugar">
        <>
          {chip && (
            <div className="winchip">
              {chip}
            </div>
          )}
        </>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- burbujas de apoyo

export function ZonaBurbujas({ b, x, top = BURBUJAS_Y, escala }: { b: BailarinaVista; x: number; top?: number; escala: number }) {
  return (
    <div className="zona" style={{ transform: `translateX(${x}px) translateX(-50%) scale(${escala})`, top, width: ZONA_W }}>
      {/* Arriba, quien va de MVP; debajo, quienes acaban de aportar (regalos primero). */}
      <div className="zona-lider">
        <>
          {b.lider && (
            <div key={`lider-${b.lider.persona.uid}`} className="bz lider">
              <Avatar nombre={b.lider.persona.apodo} foto={b.lider.persona.foto} tam={56} borde="#FFD36E" grosor={4} />
              <Corona ancho={30} className="cr" />
            </div>
          )}
        </>
        {b.extra > 0 && <div className="contador">+{b.extra}</div>}
      </div>
      <div className="zona-recientes">
        <>
          {b.burbujas.map((x) => {
            const regalo = x.regalo > 0;
            return (
              <div key={x.persona.uid} className={`bz ${regalo ? 'regalo' : 'tap'}`}>
                <Avatar nombre={x.persona.apodo} foto={x.persona.foto} tam={40} grosor={3} />
                {regalo && <div className="pop" />}
                <span className={`insignia ${regalo ? 'g' : 't'}`}>{regalo ? `+${corto(x.regalo)}` : `♥${corto(x.taps)}`}</span>
              </div>
            );
          })}
        </>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- placas y tablas

export function Placa({ titulo, sub, top, children, roja }: { titulo: string; sub?: string; top: number; children?: ReactNode; roja?: boolean }) {
  return (
    <div className={`placa ${roja ? 'roja' : ''}`} style={{ top }}>
      <div className={`placa-titulo ${roja ? '' : 'oro'}`}>{titulo}</div>
      {sub && <div className="placa-sub">{sub}</div>}
      {children}
    </div>
  );
}

function nombreDe(show: ShowVista, id: string | null | undefined): string {
  return show.bailarinas.find((b) => b.id === id)?.nombre ?? '';
}

/** En la pausa: cómo terminó lo último que se jugó. */
export function PlacaGanadora({ show }: { show: ShowVista }) {
  const r = show.ultimo!;
  const g = show.bailarinas.find((x) => x.id === r.ganadora);
  const acierto =
    r.pronostico && r.pronostico.total > 0 ? ` · acertó el ${Math.round((r.pronostico.aciertos / r.pronostico.total) * 100)} %` : '';
  if (r.juego === 'repechaje') {
    const b = nombreDe(show, r.b).toUpperCase();
    return r.alcanzo ? (
      <Placa titulo={`¡${b} REGRESA!`} sub="Su equipo llegó a la meta: vuelve al show" top={960} />
    ) : (
      <Placa titulo={`${b} SALE DEL SHOW`} sub="Su equipo no llegó a la meta del repechaje" top={960} roja />
    );
  }
  if (r.juego === 'taps') {
    if (!g) return <Placa titulo="RONDA DE TAPS SIN GANADORA" sub="Empate arriba: nadie suma el premio" top={960} />;
    const premio = r.serie[g.id] ?? 0;
    const wins = r.wins[g.id] ?? 0;
    return (
      <Placa
        titulo={`¡${g.nombre.toUpperCase()} GANA LOS TAPS!`}
        sub={[premio ? `+${fmt(premio)} puntos de serie` : '', wins ? `+${wins} ${wins === 1 ? 'win' : 'wins'}` : ''].filter(Boolean).join(' · ')}
        top={960}
      />
    );
  }
  const nombreRonda = r.final ? 'la FINAL' : `la ronda ${r.n}`;
  const salida =
    r.eliminada && show.formato === 'elim'
      ? r.repechaje
        ? ` · ${nombreDe(show, r.eliminada)} va al repechaje`
        : ` · Sale ${nombreDe(show, r.eliminada)}`
      : '';
  if (!g) {
    const hubo = Object.values(r.puntos).some((v) => v > 0);
    return (
      <Placa
        titulo={hubo ? '¡EMPATE!' : 'SIN PUNTOS'}
        sub={`${hubo ? `Nadie se lleva el trofeo de ${nombreRonda}` : `Nadie sumó en ${nombreRonda}`}${salida}${acierto}`}
        top={960}
      />
    );
  }
  const serie = r.serie[g.id] ?? 0;
  const wins = r.wins[g.id] ?? 0;
  const partes = show.formato === 'rondas' ? [`+${fmt(serie)} puntos de serie`, '1 trofeo'] : [];
  if (wins) partes.push(`+${wins} ${wins === 1 ? 'win' : 'wins'}`);
  return <Placa titulo={`¡GANA ${g.nombre.toUpperCase()}!`} sub={`${partes.join(' · ')}${salida}${acierto}`} top={960} />;
}

/** Tabla de la serie (formato por rondas) o del acumulado (eliminación). */
export function TablaPausa({ show, top = 1150 }: { show: ShowVista; top?: number }) {
  const r = show.ultimo;
  if (show.formato === 'elim') {
    const activas = show.bailarinas.filter((b) => b.activa).sort((a, b) => b.acumulado - a.acumulado || a.numero - b.numero);
    const fuera = [...show.fuera].reverse().map((id) => show.bailarinas.find((b) => b.id === id)!).filter(Boolean);
    const rondas = show.bloques.filter((x) => x.juego === 'ronda' && r && x.ronda <= r.ronda).length;
    return (
      <div className="tabla tarde" style={{ top }}>
        <h4>
          ACUMULADO · {rondas} {rondas === 1 ? 'RONDA' : 'RONDAS'}
        </h4>
        {[...activas, ...fuera].map((b, i) => (
          <div key={b.id} className={`fila ${b.activa ? '' : 'out'}`} style={{ '--c': b.color } as CSSProperties}>
            <span className="p">{b.activa ? i + 1 : ''}</span>
            {!b.activa && <span className="o">OUT</span>}
            <span className="punto" />
            <span className="n">{b.nombre}</span>
            <span className="v">{fmt(b.acumulado)}</span>
            <span className="d">{r && r.juego === 'ronda' && b.activa ? `+${corto(r.puntos[b.id] ?? 0)}` : ''}</span>
          </div>
        ))}
      </div>
    );
  }
  const filas = [...show.bailarinas].sort((a, b) => b.serie - a.serie || b.trofeos - a.trofeos || a.numero - b.numero);
  const rondas = show.bloques.filter((x) => x.juego === 'ronda' && r && x.ronda <= r.ronda).length;
  return (
    <div className="tabla tarde" style={{ top }}>
      <h4>
        SERIE · TRAS {rondas} {rondas === 1 ? 'RONDA' : 'RONDAS'}
      </h4>
      {filas.map((b, i) => (
        <div key={b.id} className="fila" style={{ '--c': b.color } as CSSProperties}>
          <span className="p">{i + 1}</span>
          <span className="punto" />
          <span className="n">{b.nombre}</span>
          <span className="v">{fmt(b.serie)}</span>
          <span className="t">{b.trofeos > 0 ? `🏆${b.trofeos}` : ''}</span>
          <span className="d">+{fmt(r?.serie[b.id] ?? 0)}</span>
        </div>
      ))}
    </div>
  );
}

export function PlacaCampeona({ show }: { show: ShowVista }) {
  const c = show.campeona;
  const b = c ? show.bailarinas.find((x) => x.id === c.id) : undefined;
  if (!c || !b) return <Placa titulo="¡EMPATE EN LA SERIE!" sub="Esta vez nadie se lleva la corona" top={900} />;
  return (
    <Placa titulo={`¡${b.nombre.toUpperCase()}, CAMPEONA DEL SHOW!`} top={900}>
      <div className="placa-mvp">
        <span className="winchip">
          +{c.wins} {c.wins === 1 ? 'WIN' : 'WINS'}
        </span>
        {c.mvp && (
          <>
            <Avatar nombre={c.mvp.persona.apodo} foto={c.mvp.persona.foto} tam={50} borde="#FFD36E" grosor={3} />
            <span>
              MVP del show: <b>{c.mvp.persona.apodo}</b>
            </span>
          </>
        )}
      </div>
    </Placa>
  );
}

/** En el podio: los wins de la semana (Liga de la semana) y lo que sumó cada una en este show. */
export function TablaWins({ tabla, show }: { tabla: readonly FilaLiga[]; show: ShowVista }) {
  const porId = new Map(show.bailarinas.map((b) => [b.id, b]));
  // Las del show, con lo que ya tenían en la semana (lo de este show puede tardar en llegar a Supabase).
  const filas = show.bailarinas
    .map((b) => ({ b, wins: tabla.find((f) => f.b === b.id)?.v ?? 0 }))
    .sort((x, y) => y.wins - x.wins || (show.winsShow[y.b.id] ?? 0) - (show.winsShow[x.b.id] ?? 0) || x.b.numero - y.b.numero);
  return (
    <div className="tabla mas-tarde" style={{ top: 1110 }}>
      <h4>WINS DE LA SEMANA</h4>
      {filas.slice(0, 8).map(({ b, wins }, i) => (
        <div key={b.id} className="fila" style={{ '--c': porId.get(b.id)?.color ?? b.color } as CSSProperties}>
          <span className="p">{i + 1}</span>
          <span className="punto" />
          <span className="n">{b.nombre}</span>
          <span className="v">{wins}</span>
          <span className="d">+{show.winsShow[b.id] ?? 0}</span>
        </div>
      ))}
    </div>
  );
}

export function RevelacionMvp({ mvp, b, titulo }: { mvp: MvpVista; b: BailarinaVista; titulo: string }) {
  return (
    <div className="revelacion">
      <div className="velo" />
      <div className="rev-titulo oro">
        {titulo}
      </div>
      <div className="rayos" />
      <div className="rev-foto">
        <Corona ancho={170} className="rev-corona" />
        <Avatar nombre={mvp.persona.apodo} foto={mvp.persona.foto} tam={440} borde="#FFD36E" grosor={12} />
      </div>
      <div className="rev-texto">
        <div className="rev-apodo">{mvp.persona.apodo}</div>
        <div className="rev-apoyo">
          apoyó a{' '}
          <b style={{ color: aclarar(b.color, 0.25) }}>
            #{b.numero} {b.nombre}
          </b>{' '}
          con {fmt(mvp.puntos)} puntos
        </div>
        <div className="rev-detalle">
          {fmt(mvp.reg)} de regalos · {fmt(mvp.taps)} taps
        </div>
      </div>
      <Confeti semilla={hash(mvp.persona.uid) + b.numero} cantidad={80} arriba={420} abajo={1500} />
    </div>
  );
}

const COLORES_CONFETI = ['#FFD36E', '#FF4FA3', '#3EA8FF', '#22C76E', '#9B6BFF', '#FF8A3D', '#ffffff'];

export function Confeti({ semilla, cantidad, arriba, abajo }: { semilla: number; cantidad: number; arriba: number; abajo: number }) {
  const piezas = useMemo(() => {
    let s = semilla >>> 0 || 1;
    const azar = () => {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return (s >>> 0) / 4294967296;
    };
    return Array.from({ length: cantidad }, () => ({
      x: 20 + azar() * (ANCHO - 40),
      y: arriba + azar() * (abajo - arriba),
      r: azar() * 360,
      c: COLORES_CONFETI[Math.floor(azar() * COLORES_CONFETI.length)],
      retraso: azar() * 0.8,
      caida: 260 + azar() * 380,
      giro: (azar() - 0.5) * 720,
    }));
  }, [semilla, cantidad, arriba, abajo]);
  return (
    <div className="confeti">
      {piezas.map((p, i) => (
        <i
          key={i}
          style={
            {
              left: p.x,
              top: p.y - 300,
              background: p.c,
              '--r': `${p.r}deg`,
              '--caida': `${p.caida}px`,
              '--giro': `${p.giro}deg`,
              animationDelay: `${p.retraso}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- aceleradores y avisos

/** Insignia del multiplicador con un anillo que se vacía. */
export function InsigniaX({ x, hasta, total, fuente, t }: { x: number; hasta: number; total: number; fuente: string; t: number }) {
  const resto = Math.max(0, Math.min(1, (hasta - t) / Math.max(1, total)));
  const r = 66;
  const largo = 2 * Math.PI * r;
  return (
    <div className="insignia-x">
      <svg viewBox="0 0 150 150" width={150} height={150} aria-hidden>
        <circle cx="75" cy="75" r={r} className="anillo-fondo" />
        <circle cx="75" cy="75" r={r} className="anillo" strokeDasharray={largo} strokeDashoffset={largo * (1 - resto)} transform="rotate(-90 75 75)" />
      </svg>
      <div className="insignia-x-valor oro">x{x}</div>
      <div className="insignia-x-texto">
        {fuente === 'asientos' ? '¡Asientos llenos!' : 'Regalos y taps'}
        <br />
        valen {x === 3 ? 'triple' : x === 2 ? 'doble' : `x${x}`} · {reloj(hasta - t)}
      </div>
    </div>
  );
}

export function TarjetaAsientos({ a, t, d }: { a: NonNullable<ShowVista['asientos']>; t: number; d: number }) {
  const llenos = a.ocupados.length;
  if (a.fallo !== null) {
    return <Placa titulo="ASIENTOS SIN LLENAR" sub={`Faltaron ${a.n - llenos} personas`} top={960} roja />;
  }
  if (a.lleno !== null) {
    return <Placa titulo="¡ASIENTOS LLENOS!" sub={`Regalos y taps valen x${a.x} por ${d} s`} top={960} />;
  }
  return (
    <div className="asientos">
      <div className="asientos-titulo oro">
        LLENA LOS ASIENTOS {llenos}/{a.n} · {reloj(a.fin - t)}
      </div>
      <div className="asientos-sub">
        {a.n} personas distintas con un regalo = x{a.x} por {d} s
      </div>
      <div className="asientos-fila">
        {Array.from({ length: a.n }, (_, i) => {
          const p = a.ocupados[i];
          return p ? (
            <div key={p.uid}>
              <Avatar nombre={p.apodo} foto={p.foto} tam={54} borde="#FFD36E" grosor={3} />
            </div>
          ) : (
            <i key={`v${i}`} className="asiento-vacio" />
          );
        })}
      </div>
    </div>
  );
}

const ICONO_AVISO: Record<string, string> = { comodin: '⚡', escudo: '🛡', asientos: '🎟', info: 'ℹ' };

/** El aviso más reciente (comodines, asientos, escudos, eliminaciones a mano). */
export function Avisos({ avisos }: { avisos: ShowVista['avisos'] }) {
  const ultimo = avisos[avisos.length - 1];
  return (
    <div className="avisos-arriba">
      <>
        {ultimo && (
          <div key={ultimo.id} className={`aviso-arriba ${ultimo.tipo}`}>
            <span>{ICONO_AVISO[ultimo.tipo]}</span> {ultimo.texto}
          </div>
        )}
      </>
    </div>
  );
}

/** Pronóstico del público: abierto en la pausa y el prepárate. */
export function PanelPronostico({ show }: { show: ShowVista }) {
  const p = show.pronostico;
  if (!p) return null;
  const activas = show.bailarinas.filter((b) => b.activa);
  const total = Math.max(1, p.total);
  return (
    <div className="pronostico">
      <h4 className="oro">¿QUIÉN GANA {p.final ? 'LA FINAL' : `LA RONDA ${p.n}`}?</h4>
      <div className="pronostico-sub">
        Escribe <b>{p.pf}</b> + número · {fmt(p.total)} {p.total === 1 ? 'pronóstico' : 'pronósticos'}
      </div>
      {activas.map((b) => {
        const v = p.votos[b.id] ?? 0;
        const pct = Math.round((v / total) * 100);
        return (
          <div key={b.id} className="pron-fila" style={{ '--c': b.color } as CSSProperties}>
            <span className="pron-n">
              {p.pf}
              {b.numero}
            </span>
            <span className="pron-nombre">{b.nombre}</span>
            <span className="pron-barra">
              <i style={{ width: `${p.total ? pct : 0}%` }} />
            </span>
            <span className="pron-pct">{p.total ? pct : 0} %</span>
          </div>
        );
      })}
      {show.profetas.length > 0 && (
        <div className="profetas">
          Profetas de la noche:{' '}
          {show.profetas.map((x, i) => (
            <b key={x.persona.uid}>
              {i > 0 ? ' · ' : ''}
              {x.persona.apodo} ({x.veces})
            </b>
          ))}
        </div>
      )}
    </div>
  );
}

export function TopCombos({ show, top = 1100 }: { show: ShowVista; top?: number }) {
  if (!show.top.length) return null;
  return (
    <div className="tabla top-combos" style={{ top }}>
      <h4>TOP COMBOS DEL SHOW</h4>
      {show.top.map((x, i) => (
        <div key={x.persona.uid} className="fila">
          <span className="p">{i + 1}</span>
          <Avatar nombre={x.persona.apodo} foto={x.persona.foto} tam={38} grosor={2} borde={i === 0 ? '#FFD36E' : '#fff'} />
          <span className="n">{x.persona.apodo}</span>
          <span className="v">{fmt(x.regalos)}</span>
        </div>
      ))}
    </div>
  );
}
