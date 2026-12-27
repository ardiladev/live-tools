// =============================================================================
// vistas/barraActivacion/VistaBarraActivacion.tsx — Juegos → Competencias → Barra de activación
//
// Configura el widget activacion.html: una sola barra repartida en 2 a 4 cuadrantes, uno por
// equipo, cada uno con nombre, regalo activador, monedas del activador (si TikTok no manda el
// precio) y color. Iniciar/Pausar/Reiniciar cambian el reloj (`t`) o la ronda (`ro`) y se suben
// a Supabase al instante. Se guardan siempre los 4 equipos; los que no están en juego se ocultan.
// (Port de la sección 3 de legado/js/panel/vistas/activacion.js.)
// La misma vista sirve a la «Subasta de canciones» (#/subasta, fase 4): las mismas reglas, pero cada
// equipo es una canción y el widget se ve como un tablero de subasta. Cada una con sus ajustes y su URL.
// Desde el 2026-12-14 la Barra usa NÚMEROS: el público se une escribiendo en el chat el número de una
// bailarina del equipo (el de la semana; panel/datos/numeros.ts). La Subasta sigue con su activador.
// Secciones: 1. Pruebas · 2. Vista · 3. Tarjeta de un equipo
// =============================================================================

import type { Draft } from 'immer';
import { useRef } from 'react';
import type { EventoRegalo } from '../../../tipos/eventos';
import { OpcionesConteo } from '../../componentes/Modulos';
import { OpcionesFinal } from '../../componentes/OpcionesFinal';
import { conChat, fuenteDe, palabrasEquipo } from '../../datos/modulos';
import type { EventoChat, EventoLike } from '../../../tipos/eventos';
import { EditorEstilo } from '../../componentes/EditorEstilo';
import { NumerosCompetencia } from '../../componentes/NumerosBailarinas';
import { numerosVigentes, problemasNumeros } from '../../datos/numeros';
import { escribirNumero } from '../../datos/pruebasNumero';
import {
  BotonesReloj, CampoDuracion, ListaRegalos, PanelReloj, useRelojDeRonda,
} from '../../componentes/piezasJuego';
import { TarjetaWidget, type PruebaWidget } from '../../componentes/TarjetaWidget';
import { Aviso, Campo, Casilla, Nota, Segmentado, Tarjeta, useAviso } from '../../componentes/ui';
import { asignarBailarina, bailarinasDe, completarParticipante, type Bailarina } from '../../datos/bailarinas';
import { MiembrosEquipo, SelectorBailarinas, useBailarinasActivas } from '../../componentes/Bailarinas';
import { nombreRegalo, obtener, useAjustesWidget, usarAlmacen } from '../../estado/almacen';
import { textoLimpio, type TextosReloj } from '../../utiles/piezas';
import {
  CANTIDADES, cantidadDe, duracionDe, enJuego, MAX_NOMBRE, POR_DEFECTO_DE, problemas,
  esSubasta, TITULO_SUBASTA, type AjustesBarraActivacion, type EquipoAjustes, type IdBarraActivacion,
} from './config';

const LISTA_REGALOS = 'regalos-activacion';
const OPCIONES_CANTIDAD = CANTIDADES.map((n) => [n, String(n)] as const);

/** La Barra (con números): antes de iniciar nadie se puede unir (los números se ven al iniciar). */
const TEXTOS_BARRA: TextosReloj = {
  listo: ['Lista: al iniciar salen los números y el público se une', 'Iniciar'],
  corre: ['En juego: los regalos suman', 'Iniciar'],
  pausa: ['En pausa: los regalos no suman', 'Reanudar'],
  fin: ['Terminó la ronda', 'Nueva ronda'],
};

const TEXTOS: TextosReloj = {
  listo: ['Lista: ya se pueden unir, pero los regalos aún no suman', 'Iniciar'],
  corre: ['En juego: los regalos suman', 'Iniciar'],
  pausa: ['En pausa: los regalos no suman', 'Reanudar'],
  fin: ['Terminó la ronda', 'Nueva ronda'],
};


// -----------------------------------------------------------------------------
// 1. Pruebas: unirse a un equipo (con su activador) y regalos de quien ya se unió
// -----------------------------------------------------------------------------

const NOMBRES = ['Camila', 'Mateo', 'Sofía', 'Samuel', 'Isabella', 'Tomás', 'Mariana', 'Emiliano'];

const activador = (b: EquipoAjustes | undefined, nombre: string, cantidad = 1): EventoRegalo => ({
  tipo: 'regalo', usuario: nombre, giftId: textoLimpio(b?.giftId), nombre: textoLimpio(b?.regalo),
  cantidad, diamantes: Math.max(1, Number(b?.valor) || 1), imagen: '',
});

const otroRegalo = (cantidad: number, diamantes: number) => (nombre: string): EventoRegalo => ({
  tipo: 'regalo', usuario: nombre, giftId: '0', nombre: 'Regalo', cantidad, diamantes, imagen: '',
});


// -----------------------------------------------------------------------------
// 2. Vista
// -----------------------------------------------------------------------------

export function VistaBarraActivacion({ id }: { id: IdBarraActivacion }) {
  const [cfg, cambiarCfg] = useAjustesWidget(id, POR_DEFECTO_DE[id]);
  const duracionS = duracionDe(cfg);
  const reloj = useRelojDeRonda({ id, ajustes: cfg, cambiarAjustes: cambiarCfg, duracionS, textos: esSubasta(id) ? TEXTOS : TEXTOS_BARRA });
  const [avisoReinicio, avisarReinicio] = useAviso();
  const siguiente = useRef(0); // «Unirme al siguiente equipo» va rotando mientras la vista está abierta
  const cantidad = cantidadDe(cfg);
  const subasta = esSubasta(id);
  const numero = !subasta; // la Barra se juega con números; la Subasta, con su activador
  const estado = usarAlmacen((e) => e);
  const registradas = useBailarinasActivas();
  // Con bailarinas, el equipo toma sus datos (los mismos que van al widget).
  const equipos = enJuego(cfg).map((e) => completarParticipante(estado, e, e.bailarinas));
  const numeros = numerosVigentes(estado);
  const avisosBailarinas = numero
    ? problemasNumeros(equipos.map((e, i) => ({ ...e, nombre: `El equipo ${i + 1}` })))
    : problemas(cfg, estado);

  const siguienteChat = useRef(0);
  const pruebas: PruebaWidget[] = numero ? [
    { texto: 'Escribir el número del siguiente equipo', evento: escribirNumero(() => equipos[siguiente.current++ % cantidad]?.miembros[0]?.id, numeros) },
    { texto: 'Mi regalo de 25', evento: otroRegalo(1, 25) },
    { texto: 'Mi combo ×10 rosas', evento: otroRegalo(10, 1) },
    {
      texto: 'Otra persona escribe un número',
      evento: escribirNumero(
        () => equipos[Math.floor(Math.random() * equipos.length)]?.miembros[0]?.id,
        numeros,
        () => NOMBRES[Math.floor(Math.random() * NOMBRES.length)] ?? 'Camila',
      ),
    },
  ] : [
    { texto: 'Unirme al siguiente equipo', evento: (nombre) => activador(equipos[siguiente.current++ % cantidad], nombre) },
    { texto: 'Mi regalo de 25', evento: otroRegalo(1, 25) },
    { texto: 'Mi combo ×10 rosas', evento: otroRegalo(10, 1) },
    {
      texto: 'Otra persona se une',
      // Primero el equipo y después el nombre (el mismo orden de azar del original).
      evento: () => activador(
        equipos[Math.floor(Math.random() * equipos.length)],
        NOMBRES[Math.floor(Math.random() * NOMBRES.length)] ?? 'Camila',
        5,
      ),
    },
  ];

  // Pruebas de los módulos (solo si están encendidos): unirse por el chat y tap tap.
  if (!numero && conChat(cfg)) {
    pruebas.push({
      texto: 'Escribir en el chat (unirme)',
      evento: (nombre): EventoChat => ({ tipo: 'chat', usuario: nombre, texto: palabrasEquipo(siguienteChat.current % equipos.length, equipos[siguienteChat.current++ % equipos.length]?.nombre ?? '')[0] ?? 'A' }),
    });
  }
  if (fuenteDe(cfg) !== 'regalos') {
    pruebas.push({ texto: 'Tap tap ×50', evento: (nombre): EventoLike => ({ tipo: 'like', usuario: nombre, cantidad: 50, total: 0, propios: 50 }) });
  }

  /** Monedas y equipos en 0 y reloj detenido con la duración completa. */
  function reiniciar(): void {
    reloj.reiniciar();
    avisarReinicio('Ronda reiniciada: los equipos vuelven a 0 monedas y todos tienen que volver a unirse.');
  }

  return (
    <>
      <TarjetaWidget
        id={id}
        titulo={subasta ? 'Subasta de canciones' : 'Barra de activación'}
        archivo="activacion.html"
        forma={subasta ? 'cuadrado' : 'horizontal'}
        // El reinicio y el reloj llegan a la vista previa sin recargarla.
        sinRecargar={['ro', 't']}
        campos={subasta ? (
          <Campo etiqueta="Título del tablero:" valor={cfg.tituloSubasta ?? TITULO_SUBASTA} maxLength={40} alCambiar={(v) => cambiarCfg((a) => { a.tituloSubasta = v; })} />
        ) : undefined}
        personalizar={(
          <>
            <Casilla texto="Sonidos (alguien se une, cambia quién va ganando, final)" marcada={cfg.sonido} alCambiar={(v) => cambiarCfg((a) => { a.sonido = v; })} />
            <OpcionesConteo
              ajustes={cfg}
              cambiar={cambiarCfg}
              palabras={equipos.map((e, i) => ({ equipo: `Equipo ${i + 1}`, lista: palabrasEquipo(i, e.nombre, e.miembros) }))}
              numero={numero}
            />
            {subasta ? null : <OpcionesFinal ajustes={cfg} cambiar={cambiarCfg} />}
            <EditorEstilo id={id} />
          </>
        )}
        pruebas={pruebas}
      />

      <Tarjeta titulo="Ronda" ancha>
        <PanelReloj reloj={reloj} />
        <div className="fila-acciones separado-arriba">
          <BotonesReloj reloj={reloj} />
          <button onClick={reiniciar} title="Detiene el reloj, pone los equipos en 0 y saca a todos de sus equipos">Reiniciar ronda</button>
        </div>
        <CampoDuracion etiqueta="Duración de cada ronda (segundos):" valor={cfg.duracion} duracionS={duracionS} alCambiar={(v) => cambiarCfg((a) => { a.duracion = v; })} />
        <div className="separado-arriba">
          <Segmentado etiqueta="Equipos (cuadrantes de la barra):" opciones={OPCIONES_CANTIDAD} valor={cantidad} alCambiar={(n) => cambiarCfg((a) => { a.cantidad = n; })} />
        </div>
        {numero ? <NumerosCompetencia ids={equipos.flatMap((e) => e.miembros.map((b) => b.id))} /> : null}
        <Aviso aviso={avisoReinicio} />
        <div className="aviso error" role="status">{avisosBailarinas.join(' ')}</div>
        <p className="nota" hidden={!numero}>
          {'Cómo se juega: hay una sola barra, repartida en un cuadrante por equipo. Al iniciar, cada bailarina recibe un número (se ve '
            + 'encima de su foto): quien lo escribe en el chat se une a su equipo y, desde ahí, CUALQUIER regalo suyo le suma. Si escribe '
            + 'el número de una bailarina de otro equipo, se cambia: lo que ya sumó se queda donde estaba. Los regalos de quien no se ha '
            + 'unido no suman. Cada cuadrante ocupa de la barra el porcentaje de monedas de su equipo (al empezar, todos miden lo mismo). '
            + 'Al llegar a 0, gana el equipo con más monedas; en la ronda siguiente todos vuelven a escribir el número.'}
        </p>
        <p className="nota" hidden={numero}>
          {'Cómo se juega: hay una sola barra, repartida en un cuadrante por equipo. Cada equipo tiene su regalo activador: quien lo envía '
            + 'se une a ese equipo (ese regalo ya le suma) y, desde ahí, CUALQUIER regalo suyo le suma. Si envía el activador de otro equipo, '
            + 'se cambia: lo que ya sumó se queda donde estaba. Los regalos de quien no se ha unido no suman. Cada cuadrante ocupa de la barra '
            + 'el porcentaje de monedas de su equipo (al empezar, todos miden lo mismo). Unirse se puede antes de iniciar, pero las monedas '
            + 'solo suman con el reloj en marcha. Al llegar a 0, gana el equipo con más monedas. «Nueva ronda» y «Reiniciar ronda» ponen todo '
            + 'en 0 y todos vuelven a unirse.'}
        </p>
      </Tarjeta>

      <SelectorBailarinas
        columnas={equipos.map((_, i) => `Equipo ${i + 1}`)}
        columnaDe={(id) => equipos.findIndex((e) => e.bailarinas?.includes(id))}
        alElegir={(id, columna) => cambiarCfg((a) => { asignarBailarina(a.barras, id, columna, registradas); })}
        numeros={numero ? numeros : undefined}
        nota={numero
          ? 'Marca a cada bailarina en su equipo: con una sola, el equipo toma su nombre, color y foto. Con varias, el público se une a ese equipo escribiendo el número de cualquiera de ellas.'
          : 'Marca a cada bailarina en su canción: con una sola, la canción toma su nombre, color y foto. El regalo de cada canción se elige abajo; lo que le regalen se reparte entre sus bailarinas en el registro.'}
      />

      {cfg.barras.map((b, i) => (
        // key = posición: los 4 equipos son fijos, cada uno en su lugar
        <TarjetaEquipo
          key={i} b={b} i={i} oculta={i >= cantidad} miembros={bailarinasDe(estado, b.bailarinas)} cambiarCfg={cambiarCfg}
          nombre={subasta ? 'Canción' : 'Equipo'} numeros={numero ? numeros : undefined}
        />
      ))}
      {numero ? null : <ListaRegalos id={LISTA_REGALOS} />}

      <p className="nota" hidden={!numero}>
        {'TikTok no siempre manda el precio de los regalos: entonces valen su precio del '}
        <a href="#/regalos">Buscador de regalos</a>
        {' (si no está ahí, suman 1). Tamaño recomendado de la fuente en OBS: 1600 × 400, arriba de la escena.'}
      </p>
      <p className="nota" hidden={numero}>
        {'TikTok no siempre manda el precio de los regalos: entonces el activador vale lo que pongas en «Monedas del activador» '
          + '(en 0, el precio del Buscador) y los demás regalos valen su precio del '}
        <a href="#/regalos">Buscador de regalos</a>
        {' (si no está ahí, suman 1). Tamaño recomendado de la fuente en OBS: 1600 × 400, arriba de la escena.'}
      </p>
    </>
  );
}


// -----------------------------------------------------------------------------
// 3. Tarjeta de un equipo: nombre · ID del activador · monedas · color
// -----------------------------------------------------------------------------

function TarjetaEquipo({ b, i, oculta, miembros, cambiarCfg, nombre = 'Equipo', numeros }: {
  b: EquipoAjustes; i: number; oculta: boolean;
  /** «Equipo» o, en la subasta, «Canción». */
  nombre?: string;
  /** Sus bailarinas (con una, el equipo toma su nombre y color; en la Subasta, el regalo sigue siendo del equipo). */
  miembros: Bailarina[];
  cambiarCfg: (receta: (a: Draft<AjustesBarraActivacion>) => void) => void;
  /** La Barra (con números): el número de cada bailarina; sin activador que editar. */
  numeros?: Record<string, number>;
}) {
  const cambiarEste = (receta: (x: Draft<EquipoAjustes>) => void): void =>
    cambiarCfg((a) => { const x = a.barras[i]; if (x) receta(x); });

  if (numeros && miembros.length === 1) {
    return (
      <Tarjeta titulo={`${nombre} ${i + 1}`} oculta={oculta}>
        <MiembrosEquipo miembros={miembros} numeros={numeros} />
      </Tarjeta>
    );
  }

  if (numeros) {
    return (
      <Tarjeta titulo={`${nombre} ${i + 1}`} oculta={oculta}>
        <MiembrosEquipo miembros={miembros} numeros={numeros} />
        <div className="campos">
          <Campo etiqueta="Nombre:" valor={b.nombre} maxLength={MAX_NOMBRE} alCambiar={(v) => cambiarEste((x) => { x.nombre = v; })} />
          <Campo etiqueta="Color:" tipo="color" valor={b.color} alCambiar={(v) => cambiarEste((x) => { x.color = v; })} />
        </div>
        {miembros.length ? null : <p className="nota sin-margen">Marca arriba a sus bailarinas: sin ellas, el equipo no tiene número y nadie se puede unir.</p>}
      </Tarjeta>
    );
  }

  return (
    <Tarjeta titulo={`${nombre} ${i + 1}`} oculta={oculta}>
      <MiembrosEquipo miembros={miembros} />
      <div className="campos">
        {miembros.length === 1 ? null : <Campo etiqueta="Nombre:" valor={b.nombre} maxLength={MAX_NOMBRE} alCambiar={(v) => cambiarEste((x) => { x.nombre = v; })} />}
        <Campo
          etiqueta="ID del regalo activador:"
          valor={b.giftId}
          inputMode="numeric"
          placeholder="ID"
          list={LISTA_REGALOS}
          alCambiar={(v) => {
            // Al escribir o elegir un ID del catálogo, se completan su nombre y su precio.
            const giftId = v.trim();
            const delCatalogo = obtener().regalos[giftId];
            cambiarEste((x) => {
              x.giftId = giftId;
              x.regalo = delCatalogo ? nombreRegalo(delCatalogo) : '';
              if (delCatalogo?.diamantes) x.valor = delCatalogo.diamantes;
            });
          }}
        />
        <Campo etiqueta="Monedas del activador:" tipo="number" valor={b.valor} min={0} step={1} alCambiar={(v) => cambiarEste((x) => { x.valor = v; })} />
        {miembros.length === 1 ? null : <Campo etiqueta="Color:" tipo="color" valor={b.color} alCambiar={(v) => cambiarEste((x) => { x.color = v; })} />}
      </div>
      <p className="nota sin-margen">{b.regalo ? `Activador: ${b.regalo}` : ''}</p>
    </Tarjeta>
  );
}
