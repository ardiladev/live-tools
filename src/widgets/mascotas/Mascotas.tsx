// =============================================================================
// widgets/mascotas/Mascotas.tsx — Widget "Mascotas de bailarinas" (mascotas.html)
//
// La criatura de cada bailarina sobre su placa: nombre, forma, y la barra de diamantes hacia la
// siguiente evolución. Hasta el primer objetivo es un huevo que se va rajando. Todas a la vez o
// por turnos. Cuando una nace o evoluciona MIENTRAS el widget está abierto: destello, cartel y
// fanfarria (al abrirlo solo se anota en qué forma va cada una; lo mismo si cambian las reglas).
// No se conecta al LIVE: suma lo que anotó registro.html en todos los LIVE (leer_mascotas).
// Secciones: 1. Lectura · 2. Evoluciones · 3. Una mascota · 4. Widget
// =============================================================================

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Criatura } from '../../componentes/criatura/Criatura';
import { nombreForma } from '../../componentes/criatura/especies';
import { PildoraEstado } from '../../componentes/PildoraEstado';
import { useCifraAnimada } from '../../hooks/useCifraAnimada';
import { useWidget } from '../../hooks/useWidget';
import { leerMascotas, nubeActiva } from '../../nucleo/nube';
import { esperar, sonar } from '../../nucleo/sonido';
import { conAlfa } from '../../nucleo/tema';
import {
  armarMascotas, normalizarMascotas, totalesDe, totalesDeEjemplo, type AjustesMascotas, type ConfigMascotas, type MascotaViva,
} from './config';
import './mascotas.css';

const LEER_MS = 8000;
const EVOLUCION_MS = 6000;
const FELIZ_MS = 4000;
const formato = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });


// -----------------------------------------------------------------------------
// 1. Lectura
// -----------------------------------------------------------------------------

/** Los diamantes de siempre por bailarina (null = Supabase todavía no respondió). */
function useTotales(registro: string): { totales: Record<string, number> | null; error: string } {
  const [lectura, setLectura] = useState<{ totales: Record<string, number> | null; error: string }>({ totales: null, error: '' });
  useEffect(() => {
    setLectura({ totales: null, error: '' });
    if (!registro || !nubeActiva()) return undefined;
    let vigente = true;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const leer = (): void => {
      leerMascotas(registro)
        .then((filas) => { if (vigente) setLectura({ totales: totalesDe(filas), error: '' }); })
        .catch((e: Error) => {
          if (!vigente) return;
          const error = /leer_mascotas/i.test(e.message) ? 'Falta ejecutar supabase/mascotas.sql en Supabase.' : `No se pudo leer el registro: ${e.message}`;
          console.warn(`[widget] Mascotas de bailarinas: ${error}`);
          setLectura((antes) => ({ ...antes, error })); // se queda con lo último que leyó
        })
        .finally(() => { if (vigente) espera = setTimeout(leer, LEER_MS); });
    };
    leer();
    return () => { vigente = false; clearTimeout(espera); };
  }, [registro]);
  return lectura;
}


// -----------------------------------------------------------------------------
// 2. Evoluciones
// -----------------------------------------------------------------------------

async function sonarEvolucion(): Promise<void> {
  for (const frecuencia of [392, 523, 659, 784, 1047, 1319]) {
    sonar({ frecuencia, duracion: 0.4, volumen: 0.11, onda: 'triangle', subida: 1 });
    await esperar(110);
  }
}

/** Las que acaban de evolucionar, en orden. `reglas`: si cambia, se vuelve a anotar sin celebrar. */
function useEvoluciones(vivas: readonly MascotaViva[], reglas: string, sonido: boolean): string[] {
  const vistas = useRef(new Map<string, number>());
  const reglasVistas = useRef(reglas);
  const [celebrando, setCelebrando] = useState<string[]>([]);
  const firma = vivas.map((m) => `${m.id}:${m.nivel.nivel}`).join('|');
  useEffect(() => {
    if (reglasVistas.current !== reglas) {
      reglasVistas.current = reglas;
      vistas.current.clear();
    }
    const nuevas: string[] = [];
    for (const m of vivas) {
      const antes = vistas.current.get(m.id);
      if (antes !== undefined && m.nivel.nivel > antes) nuevas.push(m.id);
      vistas.current.set(m.id, m.nivel.nivel);
    }
    if (!nuevas.length) return;
    if (sonido) void sonarEvolucion();
    setCelebrando((antes) => [...antes.filter((x) => !nuevas.includes(x)), ...nuevas]);
    // Sin limpieza a propósito: otra lectura no corta la celebración.
    setTimeout(() => setCelebrando((antes) => antes.filter((x) => !nuevas.includes(x))), EVOLUCION_MS);
  }, [firma, reglas]); // eslint-disable-line react-hooks/exhaustive-deps
  return celebrando;
}


// -----------------------------------------------------------------------------
// 3. Una mascota
// -----------------------------------------------------------------------------

function Ficha({ m, cfg, evoluciona }: { m: MascotaViva; cfg: AjustesMascotas; evoluciona: boolean }) {
  const { nivel } = m;
  const mostrado = useCifraAnimada(m.diamantes, { ms: 900 });
  // Un rato contenta cada vez que recibe diamantes.
  const antes = useRef(m.diamantes);
  const [feliz, setFeliz] = useState(false);
  useEffect(() => {
    const subio = m.diamantes > antes.current;
    antes.current = m.diamantes;
    if (!subio) return undefined;
    setFeliz(true);
    const t = setTimeout(() => setFeliz(false), FELIZ_MS);
    return () => clearTimeout(t);
  }, [m.diamantes]);

  const forma = nombreForma(m.aspecto.es, nivel.etapa, nivel.estrellas);
  const magia = m.aspecto.c4;
  const estilo = { '--color': m.color, '--magia': magia, '--magia-suave': conAlfa(magia, 0.45) } as CSSProperties;
  return (
    <section className={evoluciona ? 'mascota-ficha evoluciona' : 'mascota-ficha'} style={estilo}>
      <div className="mascota-dibujo">
        <div className="mascota-rayos" aria-hidden="true" />
        {/* La clave cambia con la forma: así la nueva entra con su animación. */}
        <div className="mascota-cuerpo" key={nivel.etapa}>
          <Criatura aspecto={m.aspecto} etapa={nivel.etapa} estrellas={nivel.estrellas} progreso={nivel.progreso} animo={feliz || evoluciona ? 'feliz' : 'normal'} />
        </div>
        {evoluciona ? (
          <div className="mascota-cartel" aria-live="polite">
            <b>{nivel.nivel === 1 ? '¡Ha nacido!' : '¡Evolucionó!'}</b>
            <span>{forma}</span>
          </div>
        ) : null}
      </div>
      <div className="mascota-rotulo cristal">
        <div className="nombre">{nivel.nivel > 0 && m.nombre ? m.nombre : forma}</div>
        <div className="duena">{nivel.nivel > 0 && m.nombre ? `${forma} · ${m.bailarina}` : `de ${m.bailarina}`}</div>
        <div className="barra"><div className="relleno" style={{ width: `${Math.round(nivel.progreso * 100)}%` }} /></div>
        {cfg.cifras ? <div className="cifra">{`${formato.format(Math.floor(mostrado))} / ${formato.format(nivel.siguiente)} 💎`}</div> : null}
      </div>
    </section>
  );
}


// -----------------------------------------------------------------------------
// 4. Widget
// -----------------------------------------------------------------------------

export function Mascotas() {
  const [cfg, setCfg] = useState<AjustesMascotas>(() => normalizarMascotas({}));
  const [pruebas, setPruebas] = useState<Record<string, number>>({});
  const widget = useWidget<ConfigMascotas>({
    alConfig: (c) => setCfg(normalizarMascotas(c)),
    // Solo llegan los botones de prueba del panel («prueba-<id>»): este widget no escucha el LIVE.
    alEvento: (ev) => {
      if (ev.tipo !== 'regalo') return;
      const id = String(ev.giftId).replace(/^prueba-/, '');
      setPruebas((antes) => ({ ...antes, [id]: (antes[id] || 0) + Math.max(0, Number(ev.diamantes) || 0) }));
    },
    conLive: false,
  });

  const { totales, error } = useTotales(widget.prueba ? '' : cfg.registro);
  const base = widget.prueba ? totalesDeEjemplo(cfg) : totales;
  const sumados = base && Object.fromEntries(cfg.mascotas.map((m) => [m.id, (base[m.id] || 0) + (pruebas[m.id] || 0)]));
  const vivas = sumados ? armarMascotas({ ...cfg, ocultarHuevos: false }, sumados) : [];
  const reglas = [cfg.registro, cfg.desbloqueo, cfg.porEvolucion, ...cfg.mascotas.map((m) => `${m.id}${m.extra}`)].join('|');
  const evoluciones = useEvoluciones(vivas, reglas, cfg.sonido);
  const visibles = vivas.filter((m) => !cfg.ocultarHuevos || m.nivel.nivel > 0);

  // Por turnos: pasa a la siguiente cada `segundos`; una evolución se adelanta en la fila.
  const [turno, setTurno] = useState(0);
  useEffect(() => {
    if (!cfg.turnos) return undefined;
    const t = setInterval(() => setTurno((n) => n + 1), cfg.segundos * 1000);
    return () => clearInterval(t);
  }, [cfg.turnos, cfg.segundos]);
  const deTurno = visibles.find((m) => m.id === evoluciones[0]) ?? visibles[turno % Math.max(1, visibles.length)];
  const enPantalla = cfg.turnos ? (deTurno ? [deTurno] : []) : visibles;

  const aviso = !widget.vistaPrevia ? ''
    : !cfg.mascotas.length ? 'Registra a las bailarinas en el panel (Bailarinas → Registro).'
      : widget.prueba ? 'Vista previa con diamantes de ejemplo'
        : error;
  // Hasta 4 van en una fila; con más, en dos.
  const columnas = enPantalla.length > 4 ? Math.ceil(enPantalla.length / 2) : Math.max(1, enPantalla.length);
  return (
    <>
      <main className="mascotas" style={{ '--columnas': columnas, '--filas': enPantalla.length > 4 ? 2 : 1 } as CSSProperties}>
        {enPantalla.map((m) => <Ficha key={m.id} m={m} cfg={cfg} evoluciona={evoluciones.includes(m.id)} />)}
      </main>
      {aviso ? <p className="aviso-mascotas">{aviso}</p> : null}
      <PildoraEstado widget={widget} />
    </>
  );
}
