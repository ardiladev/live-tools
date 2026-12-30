// =============================================================================
// widgets/duelo/Duelo.tsx — Widget "Duelo VS" (duelo.html, pantalla completa: 1080 × 1920)
//
// Va ENCIMA de toda la escena: cada bailarina baila en una mitad de la pantalla y una línea
// divisoria de oro las separa. Arriba, el reloj, la barra de activación de 2 cuadrantes con la
// burbuja de cada bailarina a su lado (el nombre encima y su número debajo) y los puntajes dentro;
// debajo de la barra, las burbujas de quienes apoyan a cada una (Hilera.tsx).
// Abajo, el aviso. En el centro, sobre la línea, las rondas de la serie (Serie.tsx, serie.ts).
// Durante TODO el duelo, la mitad de quien va perdiendo ya se ve presa del efecto elegido
// (lo pinta luz/CapaLuz.tsx, iluminado por pases; sin gráfica, Efectos.tsx); si la pasa, se libera (el efecto se va) y el efecto cae sobre la otra.
// Al terminar el tiempo (y los 3 s de gracia), quien perdió se queda presa con su cartel y la
// mitad de quien ganó se ilumina. Así se queda hasta la próxima ronda.
// Reglas en motor.ts (las de la Barra de activación); diseño en duelo.css y efectos.css.
// Secciones: 1. Widget · 2. Mitad de la pantalla · 3. Cuadrante y puntaje · 4. Burbuja · 5. Ficha de un equipo
// =============================================================================

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { FinalJuego } from '../../componentes/FinalJuego';
import { conFotos, Fotos } from '../../componentes/Fotos';
import { conNumeros, esLider, Numeros } from '../../componentes/Numeros';
import { useLiderLiga } from '../../hooks/useLiga';
import { PildoraEstado } from '../../componentes/PildoraEstado';
import { useCifraAnimada } from '../../hooks/useCifraAnimada';
import { useMotor } from '../../hooks/useMotor';
import { useReiniciarAnimacion } from '../../hooks/useReiniciarAnimacion';
import { useRondaReloj } from '../../hooks/useRondaReloj';
import { useWidget } from '../../hooks/useWidget';
import { GRACIA_MS, prueba } from '../../nucleo/juego';
import { numerosVisibles } from '../../nucleo/numeros';
import { formatoReloj } from '../../nucleo/reloj';
import type { EstadoReloj } from '../../tipos/reloj';
import type { EquipoBarraActivacion } from '../barraActivacion/config';
import { avisoDe, quienGana } from '../barraActivacion/motor';
import { conAlfa } from '../../nucleo/tema';
import { mezclar, type ConfigDuelo, type Efecto as TipoEfecto } from './config';
import { CartelEfecto, Efecto, sonarEfecto, Victoria } from './Efectos';
import { Hilera } from './Hilera';
import { Serie } from './Serie';
import { conGanador, marcadorDe } from './serie';
import { anchosDuelo, crearMotorDuelo, faseDuelo, type EstadoDuelo, type FaseDuelo, type MotorDuelo } from './motor';
import { CapaLuz } from './luz/CapaLuz';
import { ventaja, type EstadoMitad } from './luz/motorLuz';
import './duelo.css';
import './efectos.css';

const CONTEO_MS = 500; // duración de la animación del número
const ESTADOS: Record<EstadoReloj, string> = { listo: 'Listo', corre: 'En juego', pausa: 'En pausa', fin: 'Final' };
const formato = new Intl.NumberFormat('es-CO');
const LADOS = ['izq', 'der'] as const;
/** Lo que tarda en irse el efecto cuando la bailarina se libera (la animación «liberar» de efectos.css). */
const SALIDA_MS = 700;

/** Colores de un equipo para el CSS (calculados aquí: sin color-mix, ver config.ts). */
const coloresDe = (color: string): CSSProperties => ({
  '--color': color,
  '--claro': mezclar(color, 0.35),
  '--oscuro': mezclar(color, -0.35),
  '--halo': conAlfa(color, 0.7),
} as CSSProperties);


// -----------------------------------------------------------------------------
// 1. Widget
// -----------------------------------------------------------------------------

export function Duelo() {
  const [estado, motor] = useMotor(crearMotorDuelo);
  const widget = useWidget<ConfigDuelo>({ alConfig: motor.aplicarConfig, alEvento: motor.alEvento });
  const lectura = useRondaReloj(estado.reloj);
  const liderSemana = useLiderLiga(estado.liga);

  // Sonidos del reloj y repintado al cambiar de estado (como la Barra de activación).
  const segundo = Math.ceil(lectura.restanteMs / 1000);
  useEffect(() => { motor.alPintarReloj(lectura); }, [lectura.estado, segundo]); // eslint-disable-line react-hooks/exhaustive-deps

  // Al acabarse la gracia hay que volver a pintar (el reloj ya no cambia: está en 00:00).
  const [, repintar] = useState(0);
  const finReloj = Number(estado.reloj.fin) || 0;
  useEffect(() => {
    if (lectura.estado !== 'fin') return undefined;
    const falta = finReloj + GRACIA_MS - Date.now();
    if (falta <= 0) return undefined;
    const espera = setTimeout(() => repintar((n) => n + 1), falta + 30);
    return () => clearTimeout(espera);
  }, [lectura.estado, finReloj]);

  const duelo = faseDuelo(lectura, estado.reloj, estado.puntos, { enVivo: estado.enVivo });

  // El efecto suena solo si se vio caer (no al recargar OBS con la ronda ya terminada).
  const faseAnterior = useRef<FaseDuelo>(duelo.fase);
  useEffect(() => {
    if (faseAnterior.current === 'conteo' && duelo.fase === 'atrapada' && estado.sonido) sonarEfecto(estado.efecto);
    faseAnterior.current = duelo.fase;
  }, [duelo.fase]); // eslint-disable-line react-hooks/exhaustive-deps

  const { equipos, puntos } = estado;
  // Los efectos con luz (WebGL). Si el equipo no puede, los de siempre (SVG y CSS).
  const [conLuz, setConLuz] = useState(true);
  const enFinal = duelo.fase === 'atrapada';

  // Las rondas ganadas (serie.ts). La de ahora se suma ya al pintar: FinalJuego la necesita en el mismo cuadro.
  const marcador = estado.mejorDe
    ? marcadorDe(conGanador(estado.serie, estado.ronda, duelo.ganador), estado.mejorDe, estado.ronda)
    : null;
  useEffect(() => { motor.anotarRonda(estado.ronda, duelo.ganador); }, [estado.ronda, duelo.ganador]); // eslint-disable-line react-hooks/exhaustive-deps

  const mitadLuz = (i: 0 | 1): EstadoMitad => ({
    efecto: duelo.perdedor === i ? estado.efecto : duelo.ganador === i ? 'victoria' : null,
    color: equipos[i]?.color ?? '#D4AF37',
    fuerza: enFinal ? 1 : ventaja(puntos),
  });
  const medidas = anchosDuelo(puntos);
  const lider = quienGana(puntos);
  // Quien va ganando empuja la barra de la otra (en pausa y al terminar, la barra se queda quieta).
  const empuja = lider !== null && equipos[lider] && duelo.fase !== 'atrapada' && lectura.estado !== 'pausa' ? lider : null;
  const golpes = estado.golpes.reduce((a, b) => a + b, 0);
  const aviso = duelo.fase === 'conteo'
    ? { texto: '¡Tiempo! Contando los últimos regalos…', color: 'transparent' }
    : avisoDe(estado, lectura, Date.now());
  const urgente = lectura.estado === 'corre' && lectura.restanteMs <= 10000;
  const burbuja = (i: 0 | 1) => {
    const e = equipos[i];
    return e ? (
      <Burbuja
        equipo={e}
        golpes={estado.golpes[i] ?? 0}
        gana={lider === i}
        corona={duelo.fase === 'atrapada' && duelo.ganador === i && estado.final.corona}
        verNumeros={numerosVisibles(estado.modoNumero, lectura.estado, prueba)}
        liderSemana={esLider(e.bailarinas, liderSemana)}
      />
    ) : null;
  };

  return (
    <>
      <main className="duelo" data-fase={duelo.fase} data-efecto={estado.efecto}>
        {/* Las dos mitades de la pantalla (debajo de todo) */}
        {conLuz && <CapaLuz efecto={estado.efecto} mitades={[mitadLuz(0), mitadLuz(1)]} alFallar={() => setConLuz(false)} />}
        {equipos.map((e, i) => (
          <Mitad
            key={`${estado.ronda}-${i}`}
            lado={LADOS[i] ?? 'izq'}
            equipo={e}
            efecto={estado.efecto}
            modo={duelo.perdedor === i ? 'atrapada' : duelo.ganador === i ? 'gana' : 'libre'}
            final={enFinal}
            conLuz={conLuz}
            estado={estado}
          />
        ))}

        {/* La línea divisoria, de arriba abajo */}
        <div className="divisoria" aria-hidden="true" />

        {/* En el centro: qué ronda es y cuántas lleva cada una */}
        {marcador && <Serie marcador={marcador} equipos={equipos} />}

        <header className="hud">
          <div className={urgente ? 'reloj cristal urgente' : 'reloj cristal'} role="timer" data-estado={lectura.estado}>
            <span className="tiempo">{formatoReloj(lectura.restanteMs)}</span>
            <span className="estado-reloj">{ESTADOS[lectura.estado]}</span>
          </div>

          {/* La barra de activación (un cuadrante por equipo, con chispas en la unión) y, a cada
              lado, la burbuja con la foto de su bailarina */}
          <div className="linea-barra">
            {burbuja(0)}
            <div className="barra-duelo">
              <div className="pista">
                {equipos.map((e, i) => (
                  <Cuadrante key={i} equipo={e} ancho={medidas[i] ?? 0} gana={lider === i} />
                ))}
                {empuja === null
                  ? <span className="costura" style={{ left: `${medidas[0]}%` }} aria-hidden="true" />
                  : <Frente equipo={equipos[empuja]!} lado={LADOS[empuja] ?? 'izq'} medidas={medidas} golpes={golpes} />}
              </div>
              {empuja === null ? null : <Chispas equipo={equipos[empuja]!} lado={LADOS[empuja] ?? 'izq'} medidas={medidas} />}
              {equipos.map((e, i) => <Puntaje key={i} equipo={e} indice={i} lado={LADOS[i] ?? 'izq'} estado={estado} />)}
            </div>
            {burbuja(1)}
          </div>

          <div className="fichas">
            {equipos.map((e, i) => (
              <Ficha key={i} equipo={e} indice={i} lado={LADOS[i] ?? 'izq'} estado={estado} motor={motor} />
            ))}
          </div>
        </header>

        <div className="aviso-duelo" role="status" aria-live="polite" style={{ '--color': aviso.color } as CSSProperties}>
          {aviso.texto}
        </div>
      </main>
      <FinalJuego
        reloj={estado.reloj} lectura={lectura} puntos={estado.puntos} equipos={estado.equipos}
        final={estado.final} ronda={estado.ronda} widget={estado.widget} sonido={estado.sonido}
        liga={estado.liga} competencia="duelo"
        serie={marcador && marcador.mejorDe > 1 ? marcador.ganador ?? -1 : undefined} bailarinas={estado.equipos.map((e) => e.bailarinas)}
      />
      <PildoraEstado widget={widget} />
    </>
  );
}


// -----------------------------------------------------------------------------
// 2. Mitad de la pantalla: libre, atrapada (durante el duelo o al final) o ganadora
// -----------------------------------------------------------------------------

type ModoMitad = 'libre' | 'atrapada' | 'gana';

function Mitad({ lado, equipo, efecto, modo, final, conLuz, estado }: {
  lado: (typeof LADOS)[number]; equipo: EquipoBarraActivacion; efecto: TipoEfecto; modo: ModoMitad; final: boolean; conLuz: boolean; estado: EstadoDuelo;
}) {
  const atrapada = modo === 'atrapada';
  // Cada vez que vuelve a quedar atrapada, el efecto entra otra vez desde el principio (`vez`);
  // al liberarse no desaparece de golpe: se va durante SALIDA_MS (`saliendo`).
  const [antes, setAntes] = useState(atrapada);
  const [vez, setVez] = useState(0);
  const [saliendo, setSaliendo] = useState(false);
  if (antes !== atrapada) {
    setAntes(atrapada);
    setSaliendo(!atrapada);
    if (atrapada) setVez((n) => n + 1);
  }
  useEffect(() => {
    if (!saliendo) return undefined;
    const espera = setTimeout(() => setSaliendo(false), SALIDA_MS);
    return () => clearTimeout(espera);
  }, [saliendo]);

  return (
    <section className={`mitad ${lado}`} data-modo={modo} style={coloresDe(equipo.color)} aria-label={equipo.nombre}>
      {conLuz && atrapada && final && <CartelEfecto tipo={efecto} texto={estado.cartelPierde} />}
      {conLuz && modo === 'gana' && <CartelEfecto tipo="gana" texto={estado.cartelGana} />}
      {!conLuz && (atrapada || saliendo) && (
        <div key={vez} className={atrapada ? 'efecto' : 'efecto saliendo'}>
          {/* El cartel («¡Congelada!»…) cae solo al final; durante el duelo basta con el efecto. */}
          <Efecto tipo={efecto} cartel={atrapada && final ? estado.cartelPierde : ''} />
        </div>
      )}
      {!conLuz && modo === 'gana' && <Victoria cartel={estado.cartelGana} />}
    </section>
  );
}


// -----------------------------------------------------------------------------
// 3. Cuadrante de la barra, choque (quien gana empuja a la otra) y puntaje
// -----------------------------------------------------------------------------

function Cuadrante({ equipo: e, ancho, gana }: { equipo: EquipoBarraActivacion; ancho: number; gana: boolean }) {
  return <div className={gana ? 'cuadrante gana' : 'cuadrante'} style={{ ...coloresDe(e.color), width: `${ancho}%` }} />;
}

interface PropsFrente {
  /** El equipo que va ganando (el que empuja). */
  equipo: EquipoBarraActivacion;
  lado: (typeof LADOS)[number];
  medidas: readonly [number, number];
}

/** Dónde se tocan las barras y con cuánta fuerza se empuja (más ventaja, empujones más largos). */
const estiloFrente = ({ equipo, medidas }: PropsFrente): CSSProperties => ({
  ...coloresDe(equipo.color),
  left: `${medidas[0]}%`,
  '--fuerza': (0.7 + Math.abs(medidas[0] - 50) / 50).toFixed(2),
} as CSSProperties);

/** El borde de quien va ganando: una punta de su color que embiste a la otra barra. */
function Frente({ golpes, ...props }: PropsFrente & { golpes: number }) {
  return (
    <span className={`frente ${props.lado}`} style={estiloFrente(props)} aria-hidden="true">
      <span className="onda" />
      <span className="onda segunda" />
      <span className="empujon" />
      <span className="flechas" />
      {/* Con cada regalo que suma, un destello del choque (la key lo repite). */}
      {golpes ? <span key={golpes} className="destello" /> : null}
    </span>
  );
}

/** Hacia dónde sale cada chispa del choque: [avance, altura, tamaño], en unidades --u. */
const CHISPAS = [[5, -5, .6], [7.5, -2.6, .45], [8.5, .6, .55], [7, 3, .4], [4.5, 5.2, .6], [2.5, -5.8, .4], [2, 5.8, .45]] as const;

/** Las chispas van fuera de la pista (que recorta), para que salten por encima y por debajo. */
function Chispas(props: PropsFrente) {
  return (
    <span className={`frente chispas ${props.lado}`} style={estiloFrente(props)} aria-hidden="true">
      {CHISPAS.map(([x, y, t], i) => <i key={i} style={{ '--x': x, '--y': y, '--t': t } as CSSProperties} />)}
    </span>
  );
}

/**
 * El puntaje de un equipo, dentro de la barra y pegado a la burbuja de su bailarina. Va encima de
 * los cuadrantes y no dentro del suyo: así se lee completo aunque vaya perdiendo por mucho.
 */
function Puntaje({ equipo: e, indice: i, lado, estado }: { equipo: EquipoBarraActivacion; indice: number; lado: (typeof LADOS)[number]; estado: EstadoDuelo }) {
  const mostrado = useCifraAnimada(estado.puntos[i] ?? 0, { ms: CONTEO_MS, animar: estado.animarCifras, pintada: estado.pintadas });
  return (
    <div className={`puntaje ${lado}`}>
      <img className="regalo" alt="" src={e.imagen || undefined} hidden={!e.imagen} />
      <span className="monedas">{formato.format(mostrado)}</span>
    </div>
  );
}


// -----------------------------------------------------------------------------
// 4. Burbuja con la foto, al lado de la barra (el nombre va encima y su número, en el borde de abajo)
// -----------------------------------------------------------------------------

interface PropsBurbuja {
  equipo: EquipoBarraActivacion;
  /** Sube con cada regalo que suma: la burbuja da un golpe. */
  golpes: number;
  gana: boolean;
  /** Corona de la ganadora (al terminar, si el panel la activó). */
  corona: boolean;
  /** Modo número con la ronda en curso: el número de sus bailarinas debajo de la foto. */
  verNumeros: boolean;
  /** Va primera en la Liga de la semana: coronita en la esquina de la foto. */
  liderSemana: boolean;
}

function Burbuja({ equipo: e, golpes, gana, corona, verNumeros, liderSemana }: PropsBurbuja) {
  const nodo = useRef<HTMLDivElement>(null);
  const golpe = useReiniciarAnimacion(nodo, 'golpe', golpes);
  const numero = verNumeros && !corona && conNumeros(e.numeros);
  const coronita = liderSemana && !corona;

  return (
    <div className={['burbuja', gana && 'gana', golpe && 'golpe'].filter(Boolean).join(' ')} style={coloresDe(e.color)} ref={nodo}>
      <div className="nombre">{e.nombre}</div>
      <div className={['icono', conFotos(e.fotos) && 'con-fotos', corona && 'con-corona', (numero || coronita) && 'con-numero'].filter(Boolean).join(' ')}>
        <img className="regalo" alt="" src={e.imagen || undefined} hidden={!e.imagen} />
        <span className="inicial" aria-hidden="true">{e.imagen ? '' : e.nombre.charAt(0).toUpperCase()}</span>
        <Fotos ids={e.fotos} />
        {corona ? <span className="corona-final" aria-hidden="true">♛</span> : null}
        <Numeros numeros={numero ? e.numeros : []} lider={coronita} />
      </div>
    </div>
  );
}


// -----------------------------------------------------------------------------
// 5. Ficha de un equipo (izquierda o derecha, en espejo): burbujas de quienes la apoyan (sin nombres)
// -----------------------------------------------------------------------------

interface PropsFicha {
  equipo: EquipoBarraActivacion;
  indice: number;
  lado: (typeof LADOS)[number];
  estado: EstadoDuelo;
  motor: MotorDuelo;
}

function Ficha({ equipo: e, indice: i, lado, estado, motor }: PropsFicha) {
  return (
    <div className={`ficha ${lado}`} style={coloresDe(e.color)}>
      <Hilera apoyos={estado.apoyos[i] ?? []} />
      {estado.sumas.filter((s) => s.equipo === i).map((s) => (
        <span key={s.id} className="suma" onAnimationEnd={() => motor.quitarSuma(s.id)}>{`+${formato.format(s.suma)}`}</span>
      ))}
    </div>
  );
}
