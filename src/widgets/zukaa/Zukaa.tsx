// =============================================================================
// widgets/zukaa/Zukaa.tsx — Widget «Zukaa» (zukaa.html, pantalla completa: 1080 × 1920)
//
// Va encima de la cámara y ocupa la parte de arriba (abajo TikTok pone el chat y los botones).
// Según el momento muestra la batalla PK, la rotación en solitario o la clasificación; al terminar una
// de las dos primeras pasa sola a la clasificación (vistaAhora, en motor.ts).
// Reglas en motor.ts; estilos en zukaa.css.
// Secciones: 1. Widget · 2. Batalla PK · 3. Rotación en solitario · 4. Clasificación · 5. Piezas
// =============================================================================

import { memo, useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { FinalJuego } from '../../componentes/FinalJuego';
import { conFotos, Fotos } from '../../componentes/Fotos';
import { conNumeros, Numeros } from '../../componentes/Numeros';
import { PildoraEstado } from '../../componentes/PildoraEstado';
import { useCifraAnimada } from '../../hooks/useCifraAnimada';
import { useMotor } from '../../hooks/useMotor';
import { useReiniciarAnimacion } from '../../hooks/useReiniciarAnimacion';
import { useRondaReloj } from '../../hooks/useRondaReloj';
import { useWidget } from '../../hooks/useWidget';
import { enGracia, prueba } from '../../nucleo/juego';
import { numerosVisibles } from '../../nucleo/numeros';
import { formatoReloj } from '../../nucleo/reloj';
import { conAlfa } from '../../nucleo/tema';
import { leerTurno, type LecturaTurno } from '../../nucleo/turnos';
import type { LecturaReloj } from '../../tipos/reloj';
import { mezclar } from '../duelo/config';
import type { BailarinaZukaa, ConfigZukaa } from './config';
import { anchosDe, crearMotorZukaa, liderDe, tablaDe, vistaAhora, type EstadoZukaa, type MotorZukaa } from './motor';
import './zukaa.css';

const CONTEO_MS = 500;
const formato = new Intl.NumberFormat('es-CO');
const lista = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const vars = (v: Record<string, string | number>): CSSProperties => v as CSSProperties;

/** Los colores de una bailarina para el CSS (sin color-mix: algunas versiones de OBS lo pintan negro). */
const coloresDe = (color: string): CSSProperties => vars({
  '--color': color, '--claro': mezclar(color, 0.4), '--oscuro': mezclar(color, -0.4), '--halo': conAlfa(color, 0.65),
});


// -----------------------------------------------------------------------------
// 1. Widget
// -----------------------------------------------------------------------------

export function Zukaa() {
  const [estado, motor] = useMotor(crearMotorZukaa);
  const widget = useWidget<ConfigZukaa>({ alConfig: motor.aplicarConfig, alEvento: motor.alEvento });
  const pk = useRondaReloj(estado.reloj); // vuelve a pintar cada 200 ms: también la rotación
  const turno = leerTurno(estado.rotacion);
  useEffect(() => { motor.alPintarReloj(pk, turno); });

  const escena = useRef<HTMLElement>(null);
  useReiniciarAnimacion(escena, 'tiembla', estado.temblor);
  const vista = vistaAhora(estado, pk, turno);
  const faltan = estado.bailarinas.length < (vista === 'pk' ? 2 : 1);

  return (
    <>
      <main className="zukaa" data-vista={vista} ref={escena}>
        {faltan ? (
          widget.vistaPrevia ? <p className="vacio cristal">Registra y activa a las bailarinas en el panel (Bailarinas → Registro).</p> : null
        ) : vista === 'pk' ? <Batalla estado={estado} motor={motor} reloj={pk} />
          : vista === 'solo' ? <Rotacion estado={estado} motor={motor} turno={turno} />
            : <Clasificacion estado={estado} />}
      </main>
      <FinalJuego
        reloj={estado.reloj} lectura={pk} equipos={estado.bailarinas} puntos={estado.bailarinas.map((b) => estado.puntos[b.id] ?? 0)}
        final={estado.final} ronda={estado.ronda} widget={estado.widget} sonido={estado.sonido}
        liga={estado.liga} competencia="zukaa" bailarinas={estado.bailarinas.map((b) => [b.id])}
      />
      <PildoraEstado widget={widget} />
    </>
  );
}


// -----------------------------------------------------------------------------
// 2. Batalla PK (de 2 a 8)
// -----------------------------------------------------------------------------

const TEXTO_RELOJ = { listo: 'Prepárense', corre: 'Batalla PK', pausa: 'En pausa', fin: 'Final' } as const;

function Batalla({ estado, motor, reloj }: { estado: EstadoZukaa; motor: MotorZukaa; reloj: LecturaReloj }) {
  const { bailarinas, puntos } = estado;
  const valores = bailarinas.map((b) => puntos[b.id] ?? 0);
  const anchos = anchosDe(valores);
  const lider = liderDe(bailarinas, puntos);
  const contando = reloj.estado === 'fin' && enGracia(estado.reloj);
  const terminada = reloj.estado === 'fin' && !contando;
  const urgente = reloj.estado === 'corre' && reloj.restanteMs <= 10000;
  const puestos = valores.map((v) => (v > 0 ? 1 + valores.filter((x) => x > v).length : 0));
  const quien = bailarinas.find((b) => b.id === lider);
  const ordenados = [...valores].sort((a, b) => b - a);
  const ventaja = (ordenados[0] ?? 0) - (ordenados[1] ?? 0);

  let aviso = 'Escribe en el chat el número de tu bailarina';
  if (contando) aviso = '¡Tiempo! Contando los últimos regalos…';
  else if (terminada) aviso = quien ? `¡${quien.nombre} gana la batalla!` : ordenados[0] ? '¡Empate!' : 'Terminó sin regalos';
  else if (reloj.estado === 'listo') aviso = 'Los números salen al empezar';
  else if (quien) aviso = `${quien.nombre} va ganando por ${formato.format(ventaja)}`;
  else if (ordenados[0]) aviso = '¡Van empatadas!';

  // Las uniones de la barra (entre un color y el siguiente), donde saltan las chispas.
  let acumulado = 0;
  const uniones = anchos.slice(0, -1).map((a) => { acumulado += a; return acumulado; });

  return (
    <section className={urgente ? 'pk urgente' : 'pk'} data-n={bailarinas.length} data-terminada={terminada || undefined}>
      <Cabecera titulo={estado.titulo} etiqueta={TEXTO_RELOJ[reloj.estado]} tiempo={formatoReloj(reloj.restanteMs)} urgente={urgente} />

      <div className="rivales">
        {bailarinas.map((b, i) => (
          <Rival
            key={b.id} b={b} estado={estado} motor={motor} puesto={puestos[i] ?? 0}
            gana={b.id === lider} final={terminada ? (b.id === lider ? 'gana' : lider ? 'pierde' : '') : ''}
            verNumero={numerosVisibles(true, reloj.estado, prueba)}
          />
        ))}
        {bailarinas.length === 2 ? <span className="vs" aria-hidden="true">VS</span> : null}
      </div>

      <div className="medidor">
        <div className="pista">
          {bailarinas.map((b, i) => (
            <div key={b.id} className={b.id === lider ? 'tramo gana' : 'tramo'} style={{ ...coloresDe(b.color), width: `${anchos[i]}%` }}>
              <span key={estado.golpes[b.id] ?? 0} className={estado.golpes[b.id] ? 'pulso' : undefined} />
              {bailarinas.length <= 4 && (anchos[i] ?? 0) >= 13
                ? <span className="parte">{`${Math.round(((valores[i] ?? 0) / Math.max(1, valores.reduce((a, x) => a + x, 0))) * 100)}%`}</span> : null}
            </div>
          ))}
        </div>
        {reloj.estado === 'corre' ? uniones.map((x, i) => <Choque key={i} x={x} />) : null}
      </div>

      <div className="zona-aviso">
        <Aviso color={quien?.color} fuerte={terminada}>{aviso}</Aviso>
        {estado.lider.id && reloj.estado !== 'fin' && bailarinas.some((b) => b.id === estado.lider.id) ? (
          <div key={estado.lider.n} className="cambio-lider" style={coloresDe(bailarinas.find((b) => b.id === estado.lider.id)?.color ?? '#D4AF37')}>
            <small>Toma la delantera</small>
            {bailarinas.find((b) => b.id === estado.lider.id)?.nombre}
          </div>
        ) : null}
      </div>
      {terminada && quien ? <Confeti color={quien.color} /> : null}
    </section>
  );
}

function Rival({ b, estado, motor, puesto, gana, final, verNumero }: {
  b: BailarinaZukaa; estado: EstadoZukaa; motor: MotorZukaa; puesto: number; gana: boolean; final: '' | 'gana' | 'pierde'; verNumero: boolean;
}) {
  const nodo = useRef<HTMLDivElement>(null);
  const golpes = estado.golpes[b.id] ?? 0;
  useReiniciarAnimacion(nodo, 'golpe', golpes);
  return (
    <article className={['rival', gana && 'gana', final && `final-${final}`].filter(Boolean).join(' ')} style={coloresDe(b.color)}>
      <div className="cara" ref={nodo}>
        <Retrato b={b} numero={verNumero} />
        {gana ? <span className="corona" aria-hidden="true">♛</span> : null}
        {golpes ? <Estallido key={golpes} /> : null}
        <Sumas estado={estado} motor={motor} id={b.id} />
      </div>
      <div className="nombre">{b.nombre}</div>
      <div className="marcador">
        {puesto && estado.bailarinas.length > 2 ? <span className="puesto">{`${puesto}.º`}</span> : null}
        <Cifra valor={estado.puntos[b.id] ?? 0} animar={estado.animar} />
      </div>
    </article>
  );
}

/** Donde se tocan dos colores: una luz y chispas que saltan. */
const Choque = memo(function Choque({ x }: { x: number }) {
  return (
    <span className="choque" style={{ left: `${x}%` }} aria-hidden="true">
      {lista(6).map((i) => <i key={i} style={vars({ '--g': `${i * 60 + 15}deg`, '--e': `${-i * 0.17}s` })} />)}
    </span>
  );
});


// -----------------------------------------------------------------------------
// 3. Rotación en solitario
// -----------------------------------------------------------------------------

function Rotacion({ estado, motor, turno }: { estado: EstadoZukaa; motor: MotorZukaa; turno: LecturaTurno }) {
  const orden = (estado.rotacion.o ?? []).map((id) => estado.bailarinas.find((b) => b.id === id)).map((b, i) => b ?? sinDatos(i));
  const cara = useRef<HTMLDivElement>(null);
  const actual = orden[turno.turno];
  const golpes = actual ? (estado.golpes[actual.id] ?? 0) : 0;
  useReiniciarAnimacion(cara, 'golpe', golpes);
  if (!actual) return null;

  const siguiente = turno.fase === 'fin' ? undefined : orden[turno.turno + 1];
  const mejor = Math.max(0, ...orden.map((b) => estado.turnos[b.id]?.puntos ?? 0));
  const ganadoras = turno.fase === 'fin' && mejor > 0 ? orden.filter((b) => estado.turnos[b.id]?.puntos === mejor) : [];
  const enFoco = ganadoras.length === 1 && ganadoras[0] ? ganadoras[0] : actual;
  const suyo = estado.turnos[enFoco.id] ?? { puntos: 0, votos: 0 };
  const urgente = turno.fase === 'corre' && turno.restanteMs <= 10000;
  const queda = turno.fase === 'fin' ? 0 : turno.fase === 'cambio' ? 0 : turno.restanteMs / turno.duracionMs;
  const numero = enFoco.numeros[0];

  let aviso: string;
  if (turno.fase === 'fin') aviso = ganadoras.length === 1 ? `¡${enFoco.nombre} fue la más apoyada!` : ganadoras.length ? '¡Empate en lo más alto!' : 'Terminó la rotación';
  else if (turno.fase === 'cambio') aviso = siguiente ? `Sigue ${siguiente.nombre}${turno.restanteMs ? ` en ${Math.ceil(turno.restanteMs / 1000)}` : ''}` : '';
  else if (turno.fase === 'pausa') aviso = 'En pausa';
  else if (turno.fase === 'listo') aviso = `Empieza ${actual.nombre}`;
  else aviso = numero ? `Vota escribiendo ${numero} o apóyala con regalos` : 'Vota escribiendo VOTO o apóyala con regalos';

  return (
    <section className={urgente ? 'solo urgente' : 'solo'} data-fase={turno.fase}>
      <Cabecera
        titulo={estado.titulo}
        etiqueta={turno.fase === 'fin' ? 'Final' : `Turno ${turno.turno + 1} de ${turno.total}`}
        tiempo={formatoReloj(turno.fase === 'cambio' ? 0 : turno.restanteMs)}
        urgente={urgente}
      />
      {/* La key la hace entrar de nuevo con cada turno. */}
      <article key={enFoco.id} className="frente cristal" style={coloresDe(enFoco.color)}>
        <span className="foco" aria-hidden="true" />
        <div className="cara" ref={cara}>
          <svg className="aro" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="47" />
            <circle cx="50" cy="50" r="47" pathLength={1} style={{ strokeDashoffset: 1 - queda }} />
          </svg>
          <Retrato b={enFoco} numero={turno.fase !== 'fin'} />
          {ganadoras.length === 1 ? <span className="corona" aria-hidden="true">♛</span> : null}
          {golpes ? <Estallido key={golpes} /> : null}
          <Sumas estado={estado} motor={motor} id={enFoco.id} />
        </div>
        <div className="datos">
          <div className="nombre">{enFoco.nombre}</div>
          <Cifra valor={suyo.puntos} animar={estado.animar} />
          <div className="detalle">{`puntos · ${formato.format(suyo.votos)} ${suyo.votos === 1 ? 'voto' : 'votos'}`}</div>
        </div>
      </article>
      <Aviso color={turno.fase === 'cambio' ? siguiente?.color : enFoco.color} fuerte={turno.fase === 'cambio' || turno.fase === 'fin'}>{aviso}</Aviso>

      {/* La fila de turnos: quién ya pasó (con sus puntos), quién está y quién sigue */}
      <ol className="fila-turnos" data-n={orden.length}>
        {orden.map((b, i) => {
          const paso = i < turno.turno || turno.fase === 'fin' || (i === turno.turno && turno.fase === 'cambio');
          const p = estado.turnos[b.id]?.puntos ?? 0;
          const clase = paso ? 'paso' : i === turno.turno ? 'ahora' : 'espera';
          return (
            <li key={`${b.id}-${i}`} className={`${clase}${p > 0 && p === mejor ? ' mejor' : ''}`} style={coloresDe(b.color)}>
              <Retrato b={b} />
              <span className="nombre">{b.nombre}</span>
              <span className="puntos">{paso || p ? formato.format(p) : i === turno.turno ? 'Al frente' : `${i + 1}.º`}</span>
            </li>
          );
        })}
      </ol>
      {ganadoras.length === 1 ? <Confeti color={enFoco.color} /> : null}
    </section>
  );
}

/** Una bailarina de la rotación que ya no está en la lista (se desactivó a mitad de la noche). */
const sinDatos = (i: number): BailarinaZukaa => ({ id: `sin-${i}`, nombre: 'Bailarina', color: '#9C9AA3', numeros: [], fotos: [] });


// -----------------------------------------------------------------------------
// 4. Clasificación
// -----------------------------------------------------------------------------

function Clasificacion({ estado }: { estado: EstadoZukaa }) {
  const filas = tablaDe(estado.bailarinas, estado.noche);
  const maximo = Math.max(1, filas[0]?.total ?? 0);
  return (
    <section className="tabla-noche">
      <h1 className="titulo-tabla"><small>{estado.titulo}</small>Clasificación</h1>
      {/* Se pintan siempre en el mismo orden y se mueven con transform: al cambiar de puesto, se deslizan. */}
      <ol className="puestos" style={vars({ '--filas': filas.length })}>
        {estado.bailarinas.map((b) => {
          const lugar = filas.findIndex((f) => f.id === b.id);
          const f = filas[lugar];
          if (!f) return null;
          const primera = f.puesto === 1 && f.total > 0;
          return (
            <li key={b.id} className={primera ? 'cristal primera' : 'cristal'} data-puesto={f.total ? f.puesto : undefined} style={{ ...coloresDe(b.color), ...vars({ '--lugar': lugar }) }}>
              <span className="avance" style={{ width: `${(f.total / maximo) * 100}%` }} />
              <span className="puesto">{primera ? '♛' : f.puesto}</span>
              <Retrato b={b} />
              <span className="quien">
                <span className="nombre">{b.nombre}</span>
                <span className="detalle">
                  {[`PK ${formato.format(f.pk)}`, `Solo ${formato.format(f.solo)}`,
                    f.votos ? `${formato.format(f.votos)} ${f.votos === 1 ? 'voto' : 'votos'}` : '',
                    f.victorias ? `🏆 ${f.victorias}` : ''].filter(Boolean).join(' · ')}
                </span>
              </span>
              <Cifra valor={f.total} animar={estado.animar} />
            </li>
          );
        })}
      </ol>
      {estado.verFans && estado.fans.length ? (
        <div className="fans cristal">
          <h2>Quienes más apoyan</h2>
          <ol>
            {estado.fans.map((f, i) => (
              <li key={`${f.nombre}-${i}`}>
                <span className="foto-fan">
                  <span>{(Array.from(f.nombre.trim())[0] ?? '?').toUpperCase()}</span>
                  {f.foto ? <img key={f.foto} src={f.foto} alt="" referrerPolicy="no-referrer" onError={(ev) => { ev.currentTarget.hidden = true; }} /> : null}
                  <b>{i + 1}</b>
                </span>
                <span className="nombre">{f.nombre}</span>
                <span className="monedas">{formato.format(f.monedas)}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </section>
  );
}


// -----------------------------------------------------------------------------
// 5. Piezas
// -----------------------------------------------------------------------------

function Cabecera({ titulo, etiqueta, tiempo, urgente }: { titulo: string; etiqueta: string; tiempo: string; urgente: boolean }) {
  return (
    <header className="cabecera">
      {titulo ? <span className="titulo">{titulo}</span> : null}
      <div className={urgente ? 'reloj cristal urgente' : 'reloj cristal'} role="timer">
        <span className="tiempo">{tiempo}</span>
        <span className="etiqueta">{etiqueta}</span>
      </div>
    </header>
  );
}

function Aviso({ color, fuerte = false, children }: { color?: string; fuerte?: boolean; children: ReactNode }) {
  return <div className={fuerte ? 'aviso-zukaa fuerte' : 'aviso-zukaa'} role="status" aria-live="polite" style={color ? coloresDe(color) : undefined}>{children}</div>;
}

function Retrato({ b, numero = false }: { b: BailarinaZukaa; numero?: boolean }) {
  const ver = numero && conNumeros(b.numeros);
  return (
    <span className={['retrato', conFotos(b.fotos) && 'con-fotos', ver && 'con-numero'].filter(Boolean).join(' ')}>
      <span className="inicial" aria-hidden="true">{b.nombre.charAt(0).toUpperCase()}</span>
      <Fotos ids={b.fotos} />
      <Numeros numeros={ver ? b.numeros : []} />
    </span>
  );
}

function Cifra({ valor, animar }: { valor: number; animar: boolean }) {
  return <span className="cifra">{formato.format(useCifraAnimada(valor, { ms: CONTEO_MS, animar }))}</span>;
}

function Sumas({ estado, motor, id }: { estado: EstadoZukaa; motor: MotorZukaa; id: string }) {
  return estado.sumas.filter((s) => s.bailarina === id).map((s) => (
    <span key={s.id} className={s.grande ? 'suma grande' : 'suma'} onAnimationEnd={() => motor.quitarSuma(s.id)}>{s.texto}</span>
  ));
}

/** La onda y las chispas que salen del retrato con cada regalo. */
const Estallido = memo(function Estallido() {
  return (
    <span className="estallido" aria-hidden="true">
      {lista(12).map((i) => <i key={i} style={vars({ '--g': `${i * 30}deg`, '--l': 0.8 + ((i * 7) % 5) / 8 })} />)}
    </span>
  );
});

/** Confeti para la ganadora (siempre igual: cada pieza sale de su índice). */
const Confeti = memo(function Confeti({ color }: { color: string }) {
  const colores = [color, mezclar(color, 0.5), '#FFD76A', '#FFFFFF'];
  return (
    <div className="confeti" aria-hidden="true">
      {lista(54).map((i) => (
        <i
          key={i}
          style={vars({
            left: `${(i * 37) % 100}%`, background: colores[i % 4] ?? color,
            '--e': `${((i * 13) % 30) / 10}s`, '--d': `${2.6 + ((i * 7) % 18) / 10}s`, '--v': `${((i * 29) % 24) - 12}`,
          })}
        />
      ))}
    </div>
  );
});
