// =============================================================================
// widgets/activador/Activador.tsx — Widget "Activador" (marcador.html, 1920 × 400; antes "Marcador")
//
// Arriba, el reloj de la ronda en una píldora pequeña; abajo, los integrantes en fila: cada uno es una
// burbuja grande con su foto de perfil (sin foto, la imagen del regalo o su inicial), el puntaje sobre
// el borde de abajo y su nombre debajo. En el modo activador (`ta`), cada burbuja está apagada hasta que
// llega su regalo: entonces se enciende con la cuenta de los segundos que le quedan y un anillo que se vacía
// y, debajo, las fotos pequeñas de quienes donaron, cada una el tiempo que aportó, mínimo 3 s (FilaDonantes.tsx)
// (con `tm`, cuantas más monedas, más tiempo). Con `ut` (una a la vez) las demás esperan en fila
// («En espera · 1.ª») y salen solas cuando se apaga la encendida. Si se publica una versión nueva, la fuente se recarga
// sola cuando nadie está encendida y no llegan regalos (LIVE Studio no recarga las fuentes). Reglas en motor.ts; estilos en activador.css
// (medidas con --u para caber en cualquier tamaño de fuente).
// =============================================================================

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Fotos } from '../../componentes/Fotos';
import { conNumeros, esLider, Numeros } from '../../componentes/Numeros';
import { useAnotarLiga, useLiderLiga, useRondaCerrada } from '../../hooks/useLiga';
import { datosDeRonda } from '../../nucleo/liga';
import { PildoraEstado } from '../../componentes/PildoraEstado';
import { useCifraAnimada } from '../../hooks/useCifraAnimada';
import { useIntervalo } from '../../hooks/useIntervalo';
import { useMotor } from '../../hooks/useMotor';
import { useReiniciarAnimacion } from '../../hooks/useReiniciarAnimacion';
import { useRondaReloj } from '../../hooks/useRondaReloj';
import { useVersionNueva } from '../../hooks/useVersionNueva';
import { useWidget } from '../../hooks/useWidget';
import { conAlfa } from '../../nucleo/tema';
import { prueba } from '../../nucleo/juego';
import { numerosVisibles } from '../../nucleo/numeros';
import { formatoReloj } from '../../nucleo/reloj';
import type { EstadoReloj } from '../../tipos/reloj';
import type { IntegranteActivador } from './config';
import { donantesVisibles, type Donante } from './donantes';
import { FilaDonantes } from './FilaDonantes';
import { crearMotorActivador, type EstadoActivador } from './motor';
import './activador.css';

const CONTEO_MS = 600; // duración de la animación del número
const PASO_ACTIVA_MS = 250; // cada cuánto se repinta la cuenta de las activas
const REVISAR_VERSION_MS = 5 * 60 * 1000; // cada cuánto se busca una versión nueva publicada
const CALMA_RECARGA_MS = 20000; // con versión nueva: recarga tras este rato sin regalos ni activas
const ESTADOS: Record<EstadoReloj, string> = { listo: 'Lista', corre: '', pausa: 'En pausa', fin: 'Final' };
const formato = new Intl.NumberFormat('es-CO');
/** «25 s» o, desde un minuto, «01:30». */
const textoTiempo = (ms: number): string => (ms >= 60000 ? formatoReloj(ms) : `${Math.ceil(ms / 1000)} s`);

export function Activador() {
  const [estado, motor] = useMotor(crearMotorActivador);
  const widget = useWidget({ alConfig: motor.aplicarConfig, alEvento: motor.alEvento });
  const lectura = useRondaReloj(estado.reloj);
  const segundo = Math.ceil(lectura.restanteMs / 1000);
  useEffect(() => { motor.alPintarReloj(lectura); }, [lectura.estado, segundo]); // eslint-disable-line react-hooks/exhaustive-deps

  // Liga de la semana: al cerrarse la ronda (pasada la gracia) se anota quién ganó, y la que va
  // primera en la semana lleva una coronita (src/nucleo/liga.ts).
  const cerrada = useRondaCerrada(lectura, estado.reloj);
  useAnotarLiga(cerrada, estado.liga, estado.widget, estado.ronda ?? 0, () =>
    datosDeRonda('marcador', estado.integrantes.map((j) => ({ bailarinas: j.bailarinas, monedas: estado.puntos[j.id] || 0 }))));
  const liderSemana = useLiderLiga(estado.liga);

  // Activador: la hora se repinta solo mientras alguna siga encendida.
  const [ahora, setAhora] = useState(Date.now);
  const activador = estado.segundosActiva > 0 || estado.segundosPorMoneda > 0;
  const hayActivas = activador && (Object.values(estado.activas).some((fin) => fin > ahora) || estado.fila.length > 0
    || Object.values(estado.donantes).some((lista) => lista.some((d) => d.fin > ahora)));
  useEffect(() => { setAhora(Date.now()); }, [estado.activas]);
  useIntervalo(() => { motor.alTic(); setAhora(Date.now()); }, hayActivas ? PASO_ACTIVA_MS : null);

  // Versión nueva publicada: se recarga sola en un momento tranquilo (los puntos, las activas y
  // quién está con quién quedan guardados). Cada regalo vuelve a empezar la espera.
  const versionNueva = useVersionNueva(REVISAR_VERSION_MS) && !prueba;
  const totalGolpes = Object.values(estado.golpes).reduce((a, b) => a + b, 0);
  useEffect(() => {
    if (!versionNueva || hayActivas) return undefined;
    const id = setTimeout(() => location.reload(), CALMA_RECARGA_MS);
    return () => clearTimeout(id);
  }, [versionNueva, hayActivas, totalGolpes]);

  // Brillo para quien va primero (si hay empate, para todos los que empatan).
  // Sin puntajes a la vista no hay "primero".
  const maximo = estado.mostrarPuntos ? Math.max(0, ...estado.integrantes.map((j) => estado.puntos[j.id] || 0)) : 0;
  const urgente = lectura.estado === 'corre' && lectura.restanteMs <= 10000;

  return (
    <>
      <main
        className={estado.inactivasGris ? 'escena' : 'escena sin-gris'}
        style={{ '--opacidad-inactiva': estado.opacidadInactiva } as CSSProperties}
      >
        {/* Arriba: el reloj, en una píldora pequeña */}
        <div className={urgente ? 'reloj cristal urgente' : 'reloj cristal'} id="reloj" data-estado={lectura.estado}>
          <span className="titulo" id="titulo">{estado.titulo}</span>
          <span className="tiempo" id="tiempo" role="timer">{formatoReloj(lectura.restanteMs)}</span>
          <span className="estado-reloj" id="estado-reloj">{ESTADOS[lectura.estado]}</span>
        </div>

        {/* Abajo: los integrantes en fila */}
        <div className="fila" id="fila">
          {estado.integrantes.map((j) => (
            <BurbujaIntegrante
              key={j.id}
              j={j}
              estado={estado}
              lider={maximo > 0 && (estado.puntos[j.id] || 0) === maximo}
              restanteMs={activador ? Math.max(0, (estado.activas[j.id] || 0) - ahora) : null}
              donantes={donantesVisibles(estado.donantes[j.id], ahora)}
              verNumeros={numerosVisibles(estado.modoNumero, lectura.estado, prueba)}
              liderSemana={esLider(j.bailarinas, liderSemana)}
            />
          ))}
        </div>
      </main>
      <PildoraEstado widget={widget} />
    </>
  );
}

/** `restanteMs`: null = sin activación (el marcador de siempre); 0 = apagada; > 0 = encendida. */
function BurbujaIntegrante({ j, estado, lider, restanteMs, donantes, verNumeros = false, liderSemana = false }: {
  j: IntegranteActivador; estado: EstadoActivador; lider: boolean; restanteMs: number | null;
  /** Quienes la encendieron y siguen a la vista (ver donantes.ts). */
  donantes: readonly Donante[];
  /** Modo número con la ronda en curso: el número de su bailarina encima de la foto. */
  verNumeros?: boolean;
  /** Va primera en la Liga de la semana: coronita en la esquina de la foto. */
  liderSemana?: boolean;
}) {
  const nodo = useRef<HTMLElement>(null);
  const golpes = estado.golpes[j.id] || 0;
  const mostrado = useCifraAnimada(estado.puntos[j.id] || 0, { ms: CONTEO_MS, animar: estado.animarPuntos, pintada: estado.pintadas });
  useReiniciarAnimacion(nodo, 'golpe', golpes);
  const imagen = j.imagen || estado.imagenesAprendidas[j.id] || '';
  const activa = restanteMs !== null && restanteMs > 0;
  const turno = activa ? -1 : estado.fila.indexOf(j.id); // con «una a la vez»: su lugar en la fila
  const clases = [
    'integrante', lider && 'lider', golpes > 0 && 'golpe',
    restanteMs !== null && (activa ? 'activa' : 'apagada'), turno >= 0 && 'en-espera',
  ].filter(Boolean).join(' ');
  // Color propio opcional: si no hay, la burbuja usa el acento del estilo (activador.css). El brillo
  // de la activa va calculado (sin color-mix(): en el navegador viejo de algunos OBS queda negro).
  const estilo = j.color
    ? ({ '--color': j.color, '--color-brillo': conAlfa(j.color, 0.55) } as CSSProperties)
    : undefined;
  // El anillo se llena con cada regalo y se vacía hasta apagarse.
  const largo = estado.largos[j.id] || estado.segundosActiva * 1000 || restanteMs || 1;
  const fraccion = activa ? Math.min(1, restanteMs / largo) : 0;

  return (
    <article ref={nodo} className={clases} style={estilo}>
      <div className={((verNumeros && conNumeros(j.numeros)) || liderSemana) ? 'burbuja con-numero' : 'burbuja'}>
        <div className="foto">
          {imagen
            ? <img className="imagen-regalo" alt="" src={imagen} />
            : <span className="inicial" aria-hidden="true">{[...j.nombre.trim()][0] ?? '?'}</span>}
          <Fotos ids={j.fotos} />
        </div>
        <svg className="anillo" viewBox="0 0 100 100" aria-hidden="true">
          <circle className="anillo-base" cx="50" cy="50" r="48" />
          {activa && <circle className="anillo-tiempo" cx="50" cy="50" r="48" pathLength={100} style={{ strokeDashoffset: 100 * (1 - fraccion) }} />}
        </svg>
        {estado.mostrarPuntos && <div className="placa-puntos"><div className="puntos">{formato.format(mostrado)}</div></div>}
        <Numeros numeros={verNumeros ? j.numeros : []} lider={liderSemana} />
      </div>
      <div className="nombre">{j.nombre}</div>
      {restanteMs !== null && (
        <div className="estado-activa" aria-live="polite">
          {activa ? `Activa · ${textoTiempo(restanteMs)}` : turno >= 0 ? `En espera · ${turno + 1}.ª · ${textoTiempo(estado.espera[j.id] || 0)}` : 'Inactiva'}
        </div>
      )}
      {restanteMs !== null && <FilaDonantes donantes={donantes} />}
    </article>
  );
}
