// =============================================================================
// vistas/carrera/VistaCarrera.tsx — Juegos → Competencias → Carrera de regalos
//
// Configura el widget carrera.html: de 1 a 6 integrantes (bailarinas registradas), cada una con su
// meta, y el reloj de la ronda (iniciar, pausar, reiniciar). Desde el 2026-12-14 el público se une
// a una escribiendo su NÚMERO en el chat (el de la semana; panel/datos/numeros.ts). Lo que se
// guarda aquí llega al widget por Supabase al instante. El reloj se guarda como la hora en que
// termina: así el panel y OBS marcan lo mismo aunque el cambio tarde un momento en llegar.
// (Port de la sección 3 de legado/js/panel/vistas/carrera.js.)
// Secciones: 1. Pruebas · 2. Vista · 3. Fila de un integrante
// =============================================================================

import type { Draft } from 'immer';
import { useRef } from 'react';
import { EditorEstilo } from '../../componentes/EditorEstilo';
import { NumerosCompetencia } from '../../componentes/NumerosBailarinas';
import {
  BotonesReloj, CampoDuracion, PanelReloj, useRelojDeRonda,
} from '../../componentes/piezasJuego';
import { TarjetaWidget, type PruebaWidget } from '../../componentes/TarjetaWidget';
import { Campo, Casilla, EntradaNumero, Nota, Tarjeta, useAviso } from '../../componentes/ui';
import { completarParticipante, elegirIntegrante, type Bailarina } from '../../datos/bailarinas';
import { FotoBailarina, SelectorBailarinas } from '../../componentes/Bailarinas';
import { useAjustesWidget, usarAlmacen } from '../../estado/almacen';
import { numerosVigentes, problemasNumeros } from '../../datos/numeros';
import {
  duracionDe, ID, MAX_INTEGRANTES, MAX_NOMBRE, nuevoIntegrante, POR_DEFECTO,
  type AjustesCarrera, type IntegranteAjustes,
} from './config';
import { escribirNumero, regaloSuelto } from '../../datos/pruebasNumero';


// -----------------------------------------------------------------------------
// 2. Vista
// -----------------------------------------------------------------------------

export function VistaCarrera() {
  const [cfg, cambiarCfg] = useAjustesWidget(ID, POR_DEFECTO);
  const duracionS = duracionDe(cfg);
  const reloj = useRelojDeRonda({ id: ID, ajustes: cfg, cambiarAjustes: cambiarCfg, duracionS });
  const panel = usarAlmacen((e) => e);
  const [avisoBailarinas, avisarBailarinas] = useAviso();
  // Con una bailarina, el integrante toma sus datos (los mismos que van al widget).
  const integrantes = cfg.integrantes.map((j) => completarParticipante(panel, j, j.bailarina ? [j.bailarina] : []));
  const numeros = numerosVigentes(panel);
  const enJuego = integrantes.filter((j) => j.miembros.length).map((j) => j.miembros[0]?.id ?? '');
  const problemas = problemasNumeros(integrantes, 'El integrante').map((p) => p.replace('nadie se podrá unir', 'no sale en OBS'));
  const siguiente = useRef(0);

  // Pruebas: escribir el número de una (la persona de prueba queda con ella) y regalos suyos.
  const pruebas: PruebaWidget[] = [
    { texto: 'Escribir el número de la siguiente', evento: escribirNumero(() => enJuego[siguiente.current++ % Math.max(1, enJuego.length)], numeros) },
    { texto: 'Mi regalo de 25', evento: regaloSuelto(1, 25) },
    { texto: 'Mi combo ×10 rosas', evento: regaloSuelto(10, 1) },
    { texto: 'Mi combo ×50 rosas', evento: regaloSuelto(50, 1) },
  ];

  function elegirBailarina(id: string, si: boolean): void {
    let aviso = '';
    cambiarCfg((a) => { aviso = elegirIntegrante(a.integrantes, id, si, () => nuevoIntegrante(a.integrantes.length), MAX_INTEGRANTES); });
    if (aviso) avisarBailarinas(aviso, { error: true });
  }

  return (
    <>
      <TarjetaWidget
        id={ID}
        titulo="Carrera de regalos"
        archivo="carrera.html"
        forma="horizontal"
        // El reloj y la ronda cambian sin reiniciar la vista previa (no se pierden los puntos de prueba).
        sinRecargar={['t', 'ro']}
        campos={(
          <Campo etiqueta="Título sobre el reloj:" valor={cfg.titulo} maxLength={30} alCambiar={(v) => cambiarCfg((a) => { a.titulo = v; })} />
        )}
        personalizar={(
          <>
            <Casilla texto="Contar regalos solo con el reloj en marcha" marcada={cfg.soloConReloj} alCambiar={(v) => cambiarCfg((a) => { a.soloConReloj = v; })} />
            <Casilla texto="Sonidos (metas, últimos segundos y final)" marcada={cfg.sonido} alCambiar={(v) => cambiarCfg((a) => { a.sonido = v; })} />
            <EditorEstilo id={ID} />
          </>
        )}
        pruebas={pruebas}
      />

      <Tarjeta titulo="Reloj de la ronda" ancha>
        <PanelReloj reloj={reloj} />
        <div className="fila-acciones separado-arriba">
          <BotonesReloj reloj={reloj} />
          <button onClick={reloj.reiniciar} title="Detiene el reloj y pone los puntos de todos en 0">Reiniciar</button>
        </div>
        <CampoDuracion etiqueta="Duración (segundos):" valor={cfg.duracion} duracionS={duracionS} alCambiar={(v) => cambiarCfg((a) => { a.duracion = v; })} />
        <NumerosCompetencia ids={enJuego} />
        <Nota>
          Iniciar, pausar y reiniciar llegan a OBS en uno o dos segundos. Reiniciar pone los puntos de todos en 0.{' '}
          Cómo se juega: el público escribe en el chat el número de su bailarina (se ve encima de su foto mientras la ronda está en curso){' '}
          y desde ahí CUALQUIER regalo suyo le suma monedas. Si escribe otro número, se cambia. Al terminar el tiempo, en la ronda{' '}
          siguiente hay que volver a escribirlo. Con «Contar regalos solo con el reloj en marcha» (en Personalizar), en pausa no suman.
        </Nota>
      </Tarjeta>

      <SelectorBailarinas
        columnas={['En la carrera']}
        columnaDe={(id) => (cfg.integrantes.some((j) => j.bailarina === id) ? 0 : -1)}
        alElegir={(id, columna) => elegirBailarina(id, columna === 0)}
        aviso={avisoBailarinas.texto}
        numeros={numeros}
        nota={`Marca a las que corren (hasta ${MAX_INTEGRANTES}): cada una entra con su nombre, color, foto y su número; la meta se pone abajo.`}
      />

      <Tarjeta titulo={`Integrantes (1 a ${MAX_INTEGRANTES})`} ancha>
        <div className="integrante-fila con-numero encabezado">
          <span>Foto</span><span>Nombre</span><span>Número</span><span>Meta</span><span />
        </div>
        <div>
          {integrantes.map((j, i) => (
            <FilaIntegrante key={j.id} j={j} vinculada={j.miembros[0]} numero={numeros[j.miembros[0]?.id ?? '']} i={i} total={cfg.integrantes.length} cambiarCfg={cambiarCfg} />
          ))}
        </div>
        <div className="aviso error" role="status">{problemas.join(' ')}</div>
        <Nota>
          Las integrantes se agregan marcándolas arriba, en «Bailarinas en juego». Cada regalo suma monedas × cantidad: TikTok no{' '}
          siempre manda el precio, y entonces vale el del <a href="#/regalos">Buscador de regalos</a> (si no está ahí, 1).
        </Nota>
      </Tarjeta>

      <Nota>Tamaño recomendado de la fuente en OBS: 1920 × 400, arriba de la escena. Los puntos de la ronda se conservan si OBS recarga la fuente.</Nota>
    </>
  );
}


// -----------------------------------------------------------------------------
// 3. Fila de un integrante: foto · nombre · número · meta · quitar
// -----------------------------------------------------------------------------

function FilaIntegrante({ j, vinculada, numero, i, total, cambiarCfg }: {
  j: IntegranteAjustes; i: number; total: number;
  /** Su bailarina: el nombre y el color son los de ella (se editan en Bailarinas). Sin ella, no juega. */
  vinculada?: Bailarina;
  /** El número de su bailarina de la semana. */
  numero?: number;
  cambiarCfg: (receta: (a: Draft<AjustesCarrera>) => void) => void;
}) {
  const n = i + 1;
  const cambiarEste = (receta: (x: Draft<IntegranteAjustes>) => void): void =>
    cambiarCfg((a) => { const x = a.integrantes[i]; if (x) receta(x); });

  return (
    <div className={vinculada ? 'integrante-fila con-numero con-bailarina' : 'integrante-fila con-numero'} title={vinculada ? 'Sus datos se editan en Bailarinas → Registro' : undefined}>
      {vinculada ? <FotoBailarina b={vinculada} /> : <span className="foto-bailarina" style={{ background: j.color }} aria-hidden="true">?</span>}
      <input value={j.nombre} maxLength={MAX_NOMBRE} readOnly disabled aria-label={`Nombre del integrante ${n}`} />
      {vinculada
        ? <span className="numero-integrante">{numero ? `Número ${numero}` : '—'}</span>
        : <span className="numero-integrante sin-numero">Sin bailarina: no juega</span>}
      <EntradaNumero valor={j.meta} min={1} step={100} aria-label={`Meta del integrante ${n}`} alCambiar={(v) => cambiarEste((x) => { x.meta = v; })} />
      <button
        title="Quitar"
        aria-label={`Quitar al integrante ${n}`}
        disabled={total <= 1}
        onClick={() => cambiarCfg((a) => { a.integrantes.splice(i, 1); })}
      >
        ✕
      </button>
    </div>
  );
}
