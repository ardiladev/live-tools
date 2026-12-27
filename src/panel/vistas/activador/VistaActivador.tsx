// =============================================================================
// vistas/activador/VistaActivador.tsx — Juegos → Competencias → Activador (antes "Marcador")
//
// Configura el widget marcador.html: de 1 a 6 integrantes (color opcional), los segundos que queda
// activa cada una con cada regalo (siempre iguales o según las monedas que vale), si se ve el puntaje y el reloj de la ronda (Iniciar, Pausar,
// Reiniciar), que llega a OBS al instante. Desde el 2026-11-29: «Cómo se encienden» (todas a la vez o
// una a la vez, con fila) y cómo se ven las inactivas (opacidad y gris). Desde el 2026-12-14 solo
// juegan bailarinas registradas y el público se une escribiendo su NÚMERO en el chat (el de la
// semana; panel/datos/numeros.ts): desde ahí cualquier regalo suyo la enciende y le suma.
// (Port de la sección 3 de legado/js/panel/vistas/marcador.js.)
// =============================================================================

import type { Draft } from 'immer';
import { useRef } from 'react';
import { EditorEstilo } from '../../componentes/EditorEstilo';
import { NumerosCompetencia } from '../../componentes/NumerosBailarinas';
import { BotonesReloj, CampoDuracion, PanelReloj, useRelojDeRonda } from '../../componentes/piezasJuego';
import { TarjetaWidget, type PruebaWidget } from '../../componentes/TarjetaWidget';
import { Campo, Casilla, Deslizador, Nota, Tarjeta, useAviso } from '../../componentes/ui';
import { completarParticipante, elegirIntegrante, type Bailarina } from '../../datos/bailarinas';
import { FotoBailarina, SelectorBailarinas } from '../../componentes/Bailarinas';
import { useAjustesWidget, usarAlmacen } from '../../estado/almacen';
import { numerosVigentes, problemasNumeros } from '../../datos/numeros';
import { escribirNumero, regaloSuelto } from '../../datos/pruebasNumero';
import {
  duracionDe, ID, MAX_INTEGRANTES, MAX_NOMBRE, MAX_SEGUNDOS_ACTIVA, nuevoIntegrante, opacidadDe, POR_DEFECTO,
  segundosActivaDe, segundosPorMonedaDe, type AjustesActivador, type IntegranteActivadorAjustes,
} from './config';

const segundos = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
/** «5 s», «1 min 30 s»… para los ejemplos del modo monedas (tope: 1 hora). */
function textoSegundos(s: number): string {
  const n = Math.min(MAX_SEGUNDOS_ACTIVA, s);
  if (n < 60) return `${segundos.format(n)} s`;
  const min = Math.floor(n / 60);
  const resto = Math.round(n - min * 60);
  return resto ? `${min} min ${resto} s` : `${min} min`;
}

export function VistaActivador() {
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
    { texto: 'Mi regalo de 10', evento: regaloSuelto(1, 10) },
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
        titulo="Activador"
        archivo="marcador.html"
        forma="horizontal"
        sinRecargar={['t', 'ro']}
        campos={(
          <>
            <Campo etiqueta="Título junto al reloj (opcional):" valor={cfg.titulo} maxLength={30} alCambiar={(v) => cambiarCfg((a) => { a.titulo = v; })} />
            <Campo
              etiqueta="Tiempo que queda activa:"
              tipo="select"
              opciones={[['monedas', 'Por monedas'], ['fijo', 'Fijo']]}
              valor={cfg.modoTiempo}
              alCambiar={(v) => cambiarCfg((a) => { a.modoTiempo = v === 'fijo' ? 'fijo' : 'monedas'; })}
            />
            {cfg.modoTiempo === 'fijo' ? (
              <Campo
                etiqueta="Segundos que queda activa con cada regalo:"
                tipo="number"
                valor={cfg.segundosActiva}
                min={1}
                max={MAX_SEGUNDOS_ACTIVA}
                step={1}
                alCambiar={(v) => cambiarCfg((a) => { a.segundosActiva = v; })}
              />
            ) : (
              <>
                <Campo etiqueta="Por cada (monedas):" tipo="number" valor={cfg.monedasTiempo} min={1} step={1} alCambiar={(v) => cambiarCfg((a) => { a.monedasTiempo = v; })} />
                <Campo etiqueta="Queda activa (segundos):" tipo="number" valor={cfg.segundosTiempo} min={1} max={MAX_SEGUNDOS_ACTIVA} step={1} alCambiar={(v) => cambiarCfg((a) => { a.segundosTiempo = v; })} />
              </>
            )}
            <Casilla texto="Mostrar el puntaje de cada bailarina" marcada={cfg.mostrarPuntos} alCambiar={(v) => cambiarCfg((a) => { a.mostrarPuntos = v; })} />
            {cfg.modoTiempo === 'fijo' ? (
              <Nota>
                Quien escribe en el chat el número de una queda con ella: cada regalo suyo la enciende {segundosActivaDe(cfg)} s{' '}
                y luego se apaga sola; si le llega otro mientras sigue encendida, la cuenta vuelve a empezar.{' '}
                El puntaje sigue sumando aunque esté oculto.
              </Nota>
            ) : (
              <Nota>
                Más monedas, más tiempo: regalo de 10 = {textoSegundos(10 * segundosPorMonedaDe(cfg))},{' '}
                de 20 = {textoSegundos(20 * segundosPorMonedaDe(cfg))}, combo de 20 rosas = {textoSegundos(20 * segundosPorMonedaDe(cfg))}.{' '}
                Si le llega otro encendida, se suma al tiempo que le quedaba (máx. 1 hora).{' '}
                Suman los regalos de quien escribió su número en el chat. El puntaje suma aunque esté oculto.
              </Nota>
            )}
          </>
        )}
        personalizar={(
          <>
            <Casilla texto="Contar regalos solo con el reloj en marcha" marcada={cfg.soloConReloj} alCambiar={(v) => cambiarCfg((a) => { a.soloConReloj = v; })} />
            <Casilla texto="Sonido al terminar el tiempo" marcada={cfg.sonido} alCambiar={(v) => cambiarCfg((a) => { a.sonido = v; })} />
            <EditorEstilo id={ID} />
          </>
        )}
        pruebas={pruebas}
      />

      <Tarjeta titulo="Cómo se encienden y cómo se ven las inactivas" ancha>
        <div className="campos">
          <Campo
            etiqueta="Cómo se encienden:"
            tipo="select"
            opciones={[['todas', 'Todas a la vez (como siempre)'], ['turnos', 'Una a la vez (las demás esperan turno)']]}
            valor={cfg.unaALaVez ? 'turnos' : 'todas'}
            alCambiar={(v) => cambiarCfg((a) => { a.unaALaVez = v === 'turnos'; })}
          />
          <Deslizador
            etiqueta="Opacidad de las inactivas:"
            valor={opacidadDe(cfg)}
            min={10}
            max={100}
            paso={5}
            formato={(v) => `${v} %`}
            alCambiar={(v) => cambiarCfg((a) => { a.opacidadInactiva = v; })}
          />
        </div>
        <div className="separado-arriba">
          <Casilla texto="Inactivas en blanco y negro" marcada={cfg.inactivasGris} alCambiar={(v) => cambiarCfg((a) => { a.inactivasGris = v; })} />
        </div>
        <Nota>
          {cfg.unaALaVez
            ? 'Una a la vez: mientras una está encendida, los regalos de las demás suman sus puntos, pero su tiempo queda en espera: entran a la fila en el orden en que les llegó el regalo («En espera · 1.ª») y siguen juntando tiempo. La encendida puede seguir sumando tiempo; cuando se apaga, se enciende sola la primera de la fila con todo su tiempo.'
            : 'Todas a la vez: cada una se enciende con los regalos de quienes escribieron su número, aunque haya otras encendidas. Con «Una a la vez», solo se enciende una y las demás esperan turno.'}
          {' '}Con 100 % de opacidad y sin blanco y negro, las inactivas se ven casi como las encendidas (sin el brillo).
        </Nota>
      </Tarjeta>

      <Tarjeta titulo="Reloj de la ronda" ancha>
        <PanelReloj reloj={reloj} />
        <div className="fila-acciones separado-arriba">
          <BotonesReloj reloj={reloj} />
          <button onClick={reloj.reiniciar} title="Detiene el reloj y pone los puntos de todos en 0">Reiniciar</button>
        </div>
        <CampoDuracion etiqueta="Duración (segundos):" valor={cfg.duracion} duracionS={duracionS} alCambiar={(v) => cambiarCfg((a) => { a.duracion = v; })} />
        <NumerosCompetencia ids={enJuego} />
        <Nota>
          Iniciar, pausar y reiniciar llegan a OBS en uno o dos segundos. Reiniciar pone los puntos de todos en 0 y las apaga.{' '}
          Cómo se juega: el público escribe en el chat el número de su bailarina (se ve encima de su foto mientras la ronda está en{' '}
          curso) y desde ahí CUALQUIER regalo suyo la enciende y le suma. Si escribe otro número, se cambia. Al terminar el tiempo, en{' '}
          la ronda siguiente hay que volver a escribirlo. Con «Contar regalos solo con el reloj en marcha» (en Personalizar), en pausa no suman.
        </Nota>
      </Tarjeta>

      <SelectorBailarinas
        columnas={['En el activador']}
        columnaDe={(id) => (cfg.integrantes.some((j) => j.bailarina === id) ? 0 : -1)}
        alElegir={(id, columna) => elegirBailarina(id, columna === 0)}
        aviso={avisoBailarinas.texto}
        numeros={numeros}
        nota={`Marca a las que participan (hasta ${MAX_INTEGRANTES}): cada una entra con su nombre, color, foto y su número.`}
      />

      <Tarjeta titulo={`Integrantes (1 a ${MAX_INTEGRANTES})`} ancha>
        <div className="integrante-fila sin-meta con-numero encabezado">
          <span>Foto</span><span>Nombre</span><span>Número</span><span />
        </div>
        <div>
          {integrantes.map((j, i) => (
            <FilaIntegrante key={j.id} j={j} vinculada={j.miembros[0]} numero={numeros[j.miembros[0]?.id ?? '']} i={i} total={cfg.integrantes.length} cambiarCfg={cambiarCfg} />
          ))}
        </div>
        <div className="aviso error" role="status">{problemas.join(' ')}</div>
        <Nota>
          Las integrantes se agregan marcándolas arriba, en «Bailarinas en juego». Cada regalo la enciende y suma monedas × cantidad:{' '}
          TikTok no siempre manda el precio, y entonces vale el del <a href="#/regalos">Buscador de regalos</a> (si no está ahí, 1).
        </Nota>
      </Tarjeta>

      <Nota>Tamaño recomendado de la fuente en OBS: 1920 × 400, arriba de la escena. Los puntos de la ronda se conservan si OBS recarga la fuente.</Nota>
    </>
  );
}

/** Una fila: foto · nombre · número · quitar (sin bailarina, no juega). */
function FilaIntegrante({ j, vinculada, numero, i, total, cambiarCfg }: {
  j: IntegranteActivadorAjustes; i: number; total: number;
  /** Su bailarina: el nombre y el color son los de ella (se editan en Bailarinas). Sin ella, no juega. */
  vinculada?: Bailarina;
  /** El número de su bailarina de la semana. */
  numero?: number;
  cambiarCfg: (receta: (a: Draft<AjustesActivador>) => void) => void;
}) {
  const n = i + 1;
  return (
    <div className={vinculada ? 'integrante-fila sin-meta con-numero con-bailarina' : 'integrante-fila sin-meta con-numero'} title={vinculada ? 'Sus datos se editan en Bailarinas → Registro' : undefined}>
      {vinculada ? <FotoBailarina b={vinculada} /> : <span className="foto-bailarina" style={{ background: j.color }} aria-hidden="true">?</span>}
      <input value={j.nombre} maxLength={MAX_NOMBRE} readOnly disabled aria-label={`Nombre del integrante ${n}`} />
      {vinculada
        ? <span className="numero-integrante">{numero ? `Número ${numero}` : '—'}</span>
        : <span className="numero-integrante sin-numero">Sin bailarina: no juega</span>}
      <button title="Quitar" aria-label={`Quitar al integrante ${n}`} disabled={total <= 1} onClick={() => cambiarCfg((a) => { a.integrantes.splice(i, 1); })}>✕</button>
    </div>
  );
}
