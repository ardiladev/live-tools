// =============================================================================
// vistas/marcador/VistaMarcador.tsx — Juegos → Competencias → Activador (antes "Marcador")
//
// Configura el widget marcador.html: de 1 a 6 integrantes (color opcional), los segundos que queda
// activa cada una con su regalo (siempre iguales o según las monedas que vale), si se ve el puntaje y el reloj de la ronda (Iniciar, Pausar,
// Reiniciar), que llega a OBS al instante. Desde el 2026-11-29: «Cómo se encienden» (todas a la vez o
// una a la vez, con fila) y cómo se ven las inactivas (opacidad y gris).
// (Port de la sección 3 de legado/js/panel/vistas/marcador.js.)
// =============================================================================

import type { Draft } from 'immer';
import type { EventoRegalo } from '../../../tipos/eventos';
import { EditorEstilo } from '../../componentes/EditorEstilo';
import { BotonesReloj, CampoDuracion, ListaRegalos, PanelReloj, useRelojDeRonda } from '../../componentes/piezasJuego';
import { TarjetaWidget, type PruebaWidget } from '../../componentes/TarjetaWidget';
import { Campo, Casilla, Deslizador, EntradaNumero, Nota, Tarjeta, useAviso } from '../../componentes/ui';
import { completarParticipante, elegirIntegrante, type Bailarina } from '../../bailarinas';
import { FotoBailarina, SelectorBailarinas } from '../../componentes/Bailarinas';
import { nombreRegalo, obtener, useAjustesWidget, usarAlmacen } from '../../estado/almacen';
import { textoLimpio } from '../../piezas';
import {
  duracionDe, ID, MAX_INTEGRANTES, MAX_NOMBRE, MAX_SEGUNDOS_ACTIVA, nuevoIntegrante, opacidadDe, POR_DEFECTO, problemasRegalos,
  REGALOS_INICIALES, segundosActivaDe, segundosPorMonedaDe, type AjustesMarcador, type IntegranteMarcadorAjustes,
} from './config';

const LISTA_REGALOS = 'regalos-marcador';
type Elegir = (lista: readonly IntegranteMarcadorAjustes[]) => IntegranteMarcadorAjustes | undefined;

function regaloDePrueba(lista: readonly IntegranteMarcadorAjustes[], cantidad: number, elegir: Elegir) {
  return (nombre: string): EventoRegalo => {
    const j = elegir(lista) || lista[0];
    return {
      tipo: 'regalo', usuario: nombre, giftId: textoLimpio(j?.giftId), nombre: textoLimpio(j?.regalo),
      cantidad, diamantes: Math.max(1, Number(j?.valor) || 1), imagen: '',
    };
  };
}
const segundos = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
/** «5 s», «1 min 30 s»… para los ejemplos del modo monedas (tope: 1 hora). */
function textoSegundos(s: number): string {
  const n = Math.min(MAX_SEGUNDOS_ACTIVA, s);
  if (n < 60) return `${segundos.format(n)} s`;
  const min = Math.floor(n / 60);
  const resto = Math.round(n - min * 60);
  return resto ? `${min} min ${resto} s` : `${min} min`;
}

/** Un regalo que no es el activador de nadie: suma a quien activó antes la persona de la prueba. */
const otroRegalo = (nombre: string): EventoRegalo => ({
  tipo: 'regalo', usuario: nombre, giftId: '0', nombre: 'Regalo de prueba', cantidad: 1, diamantes: 10, imagen: '',
});

const alAzar: Elegir = (lista) => lista[Math.floor(Math.random() * lista.length)];

export function VistaMarcador() {
  const [cfg, cambiarCfg] = useAjustesWidget(ID, POR_DEFECTO);
  const duracionS = duracionDe(cfg);
  const reloj = useRelojDeRonda({ id: ID, ajustes: cfg, cambiarAjustes: cambiarCfg, duracionS });
  const panel = usarAlmacen((e) => e);
  const [avisoBailarinas, avisarBailarinas] = useAviso();
  // Con una bailarina, el integrante toma sus datos (los mismos que van al widget).
  const integrantes = cfg.integrantes.map((j) => completarParticipante(panel, j, j.bailarina ? [j.bailarina] : []));
  const problemas = problemasRegalos(integrantes);

  const pruebas: PruebaWidget[] = [
    { texto: 'Regalo al azar', evento: regaloDePrueba(integrantes, 1, alAzar) },
    { texto: 'Combo ×10 al azar', evento: regaloDePrueba(integrantes, 10, alAzar) },
    { texto: 'Combo ×50 al primero', evento: regaloDePrueba(integrantes, 50, (lista) => lista[0]) },
    ...(cfg.cualquierRegalo ? [{ texto: 'Otro regalo de 10 (no activador)', evento: otroRegalo }] : []),
  ];

  function elegirBailarina(id: string, si: boolean): void {
    let aviso = '';
    cambiarCfg((a) => { aviso = elegirIntegrante(a.integrantes, id, si, () => nuevoIntegrante(a.integrantes.length), MAX_INTEGRANTES); });
    if (aviso) avisarBailarinas(aviso, { error: true });
  }

  function agregar(): void {
    cambiarCfg((a) => {
      if (a.integrantes.length >= MAX_INTEGRANTES) return;
      // El primer regalo inicial que nadie tenga todavía, para no repetir.
      const usados = new Set(a.integrantes.map((j) => textoLimpio(j.giftId)));
      const libre = REGALOS_INICIALES.find((r) => r.giftId && !usados.has(r.giftId)) || REGALOS_INICIALES[REGALOS_INICIALES.length - 1];
      a.integrantes.push({ ...nuevoIntegrante(a.integrantes.length), ...libre });
    });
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
                etiqueta="Segundos que queda activa con su regalo:"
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
            <Casilla
              texto="Después de activarla, cualquier regalo de esa persona le suma"
              title="Quien envía el regalo de una bailarina queda con ella: sus demás regalos (rosas, leones…) también le suman tiempo y puntos, hasta que active a otra."
              marcada={cfg.cualquierRegalo}
              alCambiar={(v) => cambiarCfg((a) => { a.cualquierRegalo = v; })}
            />
            <Casilla texto="Mostrar el puntaje de cada bailarina" marcada={cfg.mostrarPuntos} alCambiar={(v) => cambiarCfg((a) => { a.mostrarPuntos = v; })} />
            {cfg.modoTiempo === 'fijo' ? (
              <Nota>
                Cuando alguien envía el regalo de una, ella se enciende {segundosActivaDe(cfg)} s y luego se apaga sola;{' '}
                si le llega otro mientras sigue encendida, la cuenta vuelve a empezar.{' '}
                {cfg.cualquierRegalo && 'Quien la activó queda con ella: cualquier otro regalo suyo también la enciende. '}
                El puntaje sigue sumando aunque esté oculto.
              </Nota>
            ) : (
              <Nota>
                Más monedas, más tiempo: regalo de 10 = {textoSegundos(10 * segundosPorMonedaDe(cfg))},{' '}
                de 20 = {textoSegundos(20 * segundosPorMonedaDe(cfg))}, combo de 20 rosas = {textoSegundos(20 * segundosPorMonedaDe(cfg))}.{' '}
                Si le llega otro encendida, se suma al tiempo que le quedaba (máx. 1 hora).{' '}
                {cfg.cualquierRegalo && 'Quien la activó queda con ella: cualquier otro regalo suyo también le suma. '}
                El puntaje suma aunque esté oculto.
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
            : 'Todas a la vez: cada una se enciende con su regalo, aunque haya otras encendidas. Con «Una a la vez», solo se enciende una y las demás esperan turno.'}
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
        <Nota>
          Iniciar, pausar y reiniciar llegan a OBS en uno o dos segundos. Reiniciar pone los puntos de todos en 0 y las apaga.{' '}
          Por defecto los regalos suman siempre, hasta reiniciar; en Personalizar puedes hacer que solo cuenten con el reloj en marcha.
        </Nota>
      </Tarjeta>

      <SelectorBailarinas
        columnas={['En el activador']}
        columnaDe={(id) => (cfg.integrantes.some((j) => j.bailarina === id) ? 0 : -1)}
        alElegir={(id, columna) => elegirBailarina(id, columna === 0)}
        aviso={avisoBailarinas.texto}
        nota={`Marca a las que participan (hasta ${MAX_INTEGRANTES}): cada una entra con su nombre, color, foto y su activador como regalo.`}
      />

      <Tarjeta titulo={`Integrantes (1 a ${MAX_INTEGRANTES})`} ancha>
        <div className="integrante-fila sin-meta encabezado">
          <span>Color</span><span>Nombre</span><span>ID regalo</span><span>Nombre del regalo</span><span>Monedas c/u</span><span />
        </div>
        <div>
          {integrantes.map((j, i) => (
            <FilaIntegrante key={j.id} j={j} vinculada={j.miembros[0]} i={i} total={cfg.integrantes.length} cambiarCfg={cambiarCfg} />
          ))}
        </div>
        <ListaRegalos id={LISTA_REGALOS} />
        <div className="aviso error" role="status">{problemas.join(' ')}</div>
        <button className="enlace separado-arriba" onClick={agregar} disabled={cfg.integrantes.length >= MAX_INTEGRANTES}>+ Agregar integrante</button>
        <Nota>
          Cada regalo la enciende y suma monedas × cantidad. TikTok no siempre manda el precio: entonces vale lo que pongas en «Monedas c/u».{' '}
          Si el ID no coincide, se busca por el nombre del regalo (como lo manda TikTok, en inglés). Con la casilla del color desmarcada,{' '}
          la tarjeta usa el acento del estilo. Busca los IDs en el <a href="#/regalos">Buscador de regalos</a>.
        </Nota>
      </Tarjeta>

      <Nota>Tamaño recomendado de la fuente en OBS: 1920 × 400, arriba de la escena. Los puntos de la ronda se conservan si OBS recarga la fuente.</Nota>
    </>
  );
}

/** Una fila: color (con su casilla) · nombre · ID · nombre del regalo · monedas · quitar. */
function FilaIntegrante({ j, vinculada, i, total, cambiarCfg }: {
  j: IntegranteMarcadorAjustes; i: number; total: number;
  /** Su bailarina: el nombre, el color y el regalo son los de ella (se editan en Bailarinas). */
  vinculada?: Bailarina;
  cambiarCfg: (receta: (a: Draft<AjustesMarcador>) => void) => void;
}) {
  const n = i + 1;
  const cambiarEste = (receta: (x: Draft<IntegranteMarcadorAjustes>) => void): void =>
    cambiarCfg((a) => { const x = a.integrantes[i]; if (x) receta(x); });
  const fija = Boolean(vinculada);

  return (
    <div className={fija ? 'integrante-fila sin-meta con-bailarina' : 'integrante-fila sin-meta'} title={fija ? 'Sus datos se editan en Bailarinas → Registro' : undefined}>
      {vinculada ? <FotoBailarina b={vinculada} /> : (
        // Color opcional: sin marcar, la tarjeta usa el acento del estilo.
        <div className="color-opcional">
          <input type="checkbox" checked={j.usarColor} title="Usar un color propio" aria-label={`Usar color propio en el integrante ${n}`} onChange={(e) => cambiarEste((x) => { x.usarColor = e.target.checked; })} />
          <input type="color" value={j.color} disabled={!j.usarColor} aria-label={`Color del integrante ${n}`} onChange={(e) => cambiarEste((x) => { x.color = e.target.value; })} />
        </div>
      )}
      <input value={j.nombre} maxLength={MAX_NOMBRE} disabled={fija} aria-label={`Nombre del integrante ${n}`} onChange={(e) => cambiarEste((x) => { x.nombre = e.target.value; })} />
      <input
        disabled={fija}
        value={j.giftId}
        inputMode="numeric"
        placeholder="ID"
        list={LISTA_REGALOS}
        aria-label={`ID del regalo del integrante ${n}`}
        onChange={(e) => {
          // Al escribir o elegir un ID del catálogo, se completan su nombre y su precio.
          const giftId = e.target.value.trim();
          const delCatalogo = obtener().regalos[giftId];
          cambiarEste((x) => {
            x.giftId = giftId;
            if (delCatalogo) {
              x.regalo = nombreRegalo(delCatalogo) || x.regalo;
              if (delCatalogo.diamantes) x.valor = delCatalogo.diamantes;
            }
          });
        }}
      />
      <input value={j.regalo} maxLength={40} placeholder="Nombre" disabled={fija} aria-label={`Nombre del regalo del integrante ${n}`} onChange={(e) => cambiarEste((x) => { x.regalo = e.target.value; })} />
      <EntradaNumero valor={j.valor} min={0} step={1} disabled={fija} aria-label={`Monedas por regalo del integrante ${n}`} alCambiar={(v) => cambiarEste((x) => { x.valor = v; })} />
      <button title="Quitar" aria-label={`Quitar al integrante ${n}`} disabled={total <= 1} onClick={() => cambiarCfg((a) => { a.integrantes.splice(i, 1); })}>✕</button>
    </div>
  );
}
