// =============================================================================
// widgets/encuesta/Encuesta.tsx — Widget "Encuesta, trivia y sorteo" (encuesta.html)
//
// Encuesta y trivia: la pregunta arriba con el reloj, una fila por opción (su letra, el texto,
// la barra con el porcentaje y los votos) y abajo cómo votar. Al terminar la encuesta brilla la
// opción ganadora; en la trivia se revela la correcta y quién acertó primero.
// Sorteo: cuántos están inscritos, cómo entrar y los últimos nombres; al sortear, los nombres
// giran cada vez más lento hasta caer en el ganador. Reglas en motor.ts; estilos en encuesta.css.
// Secciones: 1. Widget · 2. Encuesta y trivia · 3. Sorteo
// =============================================================================

import { useEffect, useState, type CSSProperties } from 'react';
import { PildoraEstado } from '../../componentes/PildoraEstado';
import { useMotor } from '../../hooks/useMotor';
import { useRondaReloj } from '../../hooks/useRondaReloj';
import { useWidget } from '../../hooks/useWidget';
import { formatoReloj } from '../../nucleo/reloj';
import { esperar, sonar } from '../../nucleo/sonido';
import type { EstadoReloj } from '../../tipos/reloj';
import { LETRAS, type ConfigEncuesta } from './config';
import { acertaron, azarCon, boletosDe, crearMotorEncuesta, MAX_ACIERTOS, votosDe, type EstadoEncuesta } from './motor';
import './encuesta.css';

const COLORES = ['#D4AF37', '#3FA9E8', '#E8508A', '#6EE7A0', '#B388FF', '#FF8A65'];
const ESTADOS: Record<EstadoReloj, string> = { listo: 'Abre pronto', corre: 'Votación abierta', pausa: 'En pausa', fin: 'Votación cerrada' };
const formato = new Intl.NumberFormat('es-CO');
export const GIRO_MS = 4200;


// -----------------------------------------------------------------------------
// 1. Widget
// -----------------------------------------------------------------------------

export function Encuesta() {
  const [estado, motor] = useMotor(crearMotorEncuesta);
  const widget = useWidget<ConfigEncuesta>({ alConfig: motor.aplicarConfig, alEvento: motor.alEvento });
  return (
    <>
      {estado.ajustes.modo === 'sorteo' ? <Sorteo estado={estado} /> : <Votacion estado={estado} />}
      <PildoraEstado widget={widget} />
    </>
  );
}


// -----------------------------------------------------------------------------
// 2. Encuesta y trivia
// -----------------------------------------------------------------------------

function Votacion({ estado }: { estado: EstadoEncuesta }) {
  const a = estado.ajustes;
  const lectura = useRondaReloj(a.reloj);
  const votos = votosDe(estado);
  const total = votos.reduce((s, v) => s + v, 0);
  const maximo = Math.max(0, ...votos);
  const fin = lectura.estado === 'fin';
  const trivia = a.modo === 'trivia';
  const lider = maximo > 0 && votos.filter((v) => v === maximo).length === 1 ? votos.indexOf(maximo) : -1;
  const ganadores = trivia ? acertaron(estado) : [];
  const urgente = lectura.estado === 'corre' && lectura.restanteMs <= 10000;
  const como = a.opciones.length ? `Escribe ${a.opciones.map((_, i) => LETRAS[i]).join(', ').replace(/, ([^,]*)$/, ' o $1')} en el chat` : '';

  return (
    <main className={`encuesta-escena ${trivia ? 'es-trivia' : 'es-encuesta'}`} data-estado={lectura.estado}>
      <header className="encuesta-cabecera">
        <span className="encuesta-etiqueta">{a.titulo || (trivia ? 'Trivia' : 'Encuesta')}</span>
        <span className={urgente ? 'encuesta-reloj cristal urgente' : 'encuesta-reloj cristal'} role="timer">
          <span className="tiempo">{formatoReloj(lectura.restanteMs)}</span>
          <span className="estado-reloj">{ESTADOS[lectura.estado]}</span>
        </span>
      </header>
      <h1 className="pregunta">{a.pregunta || (trivia ? 'Escribe la pregunta en el panel' : 'Escribe la pregunta en el panel')}</h1>

      <ol className="opciones-encuesta cristal">
        {a.opciones.map((texto, i) => {
          const v = votos[i] ?? 0;
          const porcentaje = total ? Math.round((v / total) * 100) : 0;
          const correcta = trivia && fin && i === a.correcta;
          const clases = ['opcion-encuesta',
            !trivia && fin && i === lider && 'gana',
            !trivia && !fin && i === lider && 'lider',
            correcta && 'correcta',
            trivia && fin && i !== a.correcta && 'incorrecta',
          ].filter(Boolean).join(' ');
          return (
            <li key={i} className={clases} style={{ '--color': COLORES[i] ?? '#D4AF37' } as CSSProperties}>
              <span className="letra">{correcta ? '✓' : LETRAS[i]}</span>
              <span className="cuerpo-opcion">
                <span className="texto-opcion">{texto}</span>
                <span className="barra-opcion"><span className="relleno-opcion" style={{ width: `${porcentaje}%` }} /></span>
              </span>
              <span className="cifras-opcion">
                <span className="porcentaje-opcion">{`${porcentaje} %`}</span>
                <span className="votos-opcion">{`${formato.format(v)} ${v === 1 ? 'voto' : 'votos'}`}</span>
              </span>
            </li>
          );
        })}
      </ol>

      <footer className="encuesta-pie">
        {trivia && fin ? (
          <span className="acertaron">
            {ganadores.length
              ? `Acertaron primero: ${ganadores.slice(0, MAX_ACIERTOS).map((p) => p.nombre).join(', ')}${ganadores.length > MAX_ACIERTOS ? ` (+${formato.format(ganadores.length - MAX_ACIERTOS)})` : ''}`
              : 'Nadie acertó'}
          </span>
        ) : !trivia && fin ? (
          <span className="acertaron">{lider >= 0 ? `Ganó ${LETRAS[lider]}: ${a.opciones[lider]}` : total ? 'Empate' : 'Nadie votó'}</span>
        ) : (
          <>
            <span className="como-votar">{lectura.estado === 'corre' ? como : lectura.estado === 'pausa' ? 'Votación en pausa' : 'La votación abre pronto'}</span>
            {estado.aviso && lectura.estado === 'corre' ? <span key={estado.aviso.clave} className="aviso-voto">{estado.aviso.texto}</span> : null}
          </>
        )}
        <span className="total-votos">{`${formato.format(total)} ${total === 1 ? 'voto' : 'votos'}`}</span>
      </footer>
    </main>
  );
}


// -----------------------------------------------------------------------------
// 3. Sorteo
// -----------------------------------------------------------------------------

/** Los nombres que pasan durante el giro: al azar (repetible) y, al final, el ganador. */
export function nombresDelGiro(nombres: readonly string[], ganador: string, semilla: number, cuantos = 26): string[] {
  if (!nombres.length) return [ganador];
  const azar = azarCon(semilla + 7);
  return [...Array.from({ length: cuantos - 1 }, () => nombres[Math.floor(azar() * nombres.length)] ?? ganador), ganador];
}

function Sorteo({ estado }: { estado: EstadoEncuesta }) {
  const a = estado.ajustes;
  const inscritos = estado.personas.filter((p) => p.opcion >= 0);
  const boletos = inscritos.reduce((s, p) => s + boletosDe(p, a.monedasPorBoleto), 0);
  const g = estado.ganador;
  const [mostrado, setMostrado] = useState<string | null>(null);
  const [girando, setGirando] = useState(false);

  // El giro: los nombres pasan cada vez más lento (de 60 a ~400 ms) hasta caer en el ganador.
  useEffect(() => {
    if (!g) { setMostrado(null); return undefined; }
    if (!g.animar) { setMostrado(g.nombre); setGirando(false); return undefined; }
    let vivo = true;
    const lista = nombresDelGiro(inscritos.map((p) => p.nombre), g.nombre, g.sorteo);
    setGirando(true);
    void (async () => {
      for (let i = 0; i < lista.length && vivo; i++) {
        setMostrado(lista[i] ?? g.nombre);
        if (a.sonido) sonar({ frecuencia: 520 + (i % 4) * 60, duracion: 0.04, volumen: 0.05, onda: 'square', subida: 1 });
        await esperar(60 + (340 * i * i) / (lista.length * lista.length));
      }
      if (!vivo) return;
      setGirando(false);
      if (a.sonido) [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => sonar({ frecuencia: f, duracion: 0.35, volumen: 0.1, onda: 'triangle', subida: 1 }), i * 120));
    })();
    return () => { vivo = false; };
  }, [g?.sorteo]); // eslint-disable-line react-hooks/exhaustive-deps

  const como = [a.palabra ? `Escribe «${a.palabra}» en el chat` : '', a.regalo === '*' ? 'envía cualquier regalo' : a.regalo ? 'envía el regalo del sorteo' : '']
    .filter(Boolean).join(' o ');
  const ultimos = [...inscritos].sort((x, y) => y.orden - x.orden).slice(0, 8);

  return (
    <main className="sorteo-escena" data-girando={girando ? 'si' : 'no'}>
      <span className="encuesta-etiqueta">{a.titulo || 'Sorteo'}</span>
      {g || mostrado ? (
        <div className={girando ? 'tarjeta-ganador cristal girando' : 'tarjeta-ganador cristal ganado'} aria-live="polite">
          <span className="etiqueta-ganador">{girando ? 'Sorteando…' : '¡Ganó!'}</span>
          <span className="nombre-ganador">{mostrado}</span>
          {!girando && g && a.monedasPorBoleto > 0 ? <span className="boletos-ganador">{`con ${formato.format(g.boletos)} ${g.boletos === 1 ? 'boleto' : 'boletos'}`}</span> : null}
        </div>
      ) : (
        <>
          <div className="cuenta-sorteo cristal">
            <span className="cifra-sorteo">{formato.format(inscritos.length)}</span>
            <span className="texto-sorteo">{inscritos.length === 1 ? 'persona inscrita' : 'personas inscritas'}</span>
            {a.monedasPorBoleto > 0 ? <span className="boletos-sorteo">{`${formato.format(boletos)} boletos`}</span> : null}
          </div>
          <div className="como-sorteo">{a.abierto ? (como ? `${como.charAt(0).toUpperCase()}${como.slice(1)} para participar` : 'Inscripciones abiertas') : 'Inscripciones cerradas'}</div>
          <ul className="ultimos-sorteo">
            {ultimos.map((p) => <li key={p.id}>{p.nombre}</li>)}
          </ul>
        </>
      )}
      {estado.aviso && !g ? <div key={estado.aviso.clave} className="aviso-voto">{estado.aviso.texto}</div> : null}
    </main>
  );
}
