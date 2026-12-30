// =============================================================================
// vistas/duelo/VistaDuelo.tsx — Juegos → Competencias → Duelo VS
//
// Configura el widget duelo.html: dos bailarinas (izquierda y derecha) con la barra de activación
// arriba. Durante todo el duelo, la mitad de quien va perdiendo se ve presa del efecto elegido
// (celda, invierno, telaraña, tormenta o uno al azar en cada ronda); al terminar, quien perdió se
// queda así con su cartel. Iniciar/Pausar/Terminar ahora/
// Reiniciar cambian el reloj (`t`) o la ronda (`ro`) y se suben a Supabase al instante.
// Desde el 2026-12-14 el público se une escribiendo en el chat el NÚMERO de la bailarina (el de
// la semana; panel/datos/numeros.ts): el regalo activador ya no une a nadie.
// Secciones: 1. Pruebas · 2. Vista · 3. Tarjeta de una bailarina
// =============================================================================

import type { Draft } from 'immer';
import { DATOS_EFECTO, efectoDeRonda, MAX_CARTEL, type EleccionEfecto } from '../../../widgets/duelo/config';
import { metaDe, type MejorDe } from '../../../widgets/duelo/serie';
import { OpcionesConteo } from '../../componentes/Modulos';
import { OpcionesFinal } from '../../componentes/OpcionesFinal';
import { fuenteDe } from '../../datos/modulos';
import type { EventoLike } from '../../../tipos/eventos';
import { EditorEstilo } from '../../componentes/EditorEstilo';
import { NumerosCompetencia } from '../../componentes/NumerosBailarinas';
import {
  BotonesReloj, CampoDuracion, PanelReloj, useRelojDeRonda,
} from '../../componentes/piezasJuego';
import { TarjetaWidget, type PruebaWidget } from '../../componentes/TarjetaWidget';
import { Aviso, Campo, Casilla, Nota, Segmentado, Tarjeta, useAviso } from '../../componentes/ui';
import { asignarBailarina, bailarinasDe, completarParticipante, type Bailarina } from '../../datos/bailarinas';
import { MiembrosEquipo, SelectorBailarinas, useBailarinasActivas } from '../../componentes/Bailarinas';
import { useAjustesWidget, usarAlmacen } from '../../estado/almacen';
import { numerosVigentes, problemasNumeros } from '../../datos/numeros';
import { escribirNumero, regaloSuelto } from '../../datos/pruebasNumero';
import { textoLimpio, type TextosReloj } from '../../utiles/piezas';
import {
  duracionDe, equiposDe, ID, MAX_NOMBRE, POR_DEFECTO,
  type AjustesDuelo, type EquipoDuelo,
} from './config';

const LADOS = ['izquierda', 'derecha'] as const;

const OPCIONES_EFECTO: ReadonlyArray<readonly [EleccionEfecto, string]> = [
  ['azar', '🎲 Al azar'],
  ['celda', '⛓️ Celda'],
  ['hielo', '❄️ Invierno'],
  ['telarana', '🕸️ Telaraña'],
  ['tormenta', '⛈️ Tormenta'],
];

const DESCRIPCION_EFECTO: Record<EleccionEfecto, string> = {
  azar: 'Cada ronda trae un efecto distinto.',
  celda: 'Los barrotes de una celda bajan de golpe sobre su mitad, se cierran los travesaños y cae un candado.',
  hielo: 'La escarcha crece desde los bordes, cuelgan carámbanos, nieva y su mitad queda dentro de un bloque de hielo.',
  telarana: 'Se tejen telarañas en las esquinas y sobre ella, y baja una araña por su hilo.',
  tormenta: 'Llega una nube negra sobre ella: lluvia, rayos y un charco a sus pies.',
};

const OPCIONES_RONDAS: ReadonlyArray<readonly [MejorDe, string]> = [
  [1, 'Una ronda'],
  [3, 'Mejor de 3'],
  [5, 'Mejor de 5'],
];

const TEXTOS: TextosReloj = {
  listo: ['Listo: al iniciar salen los números y el público se une', 'Iniciar'],
  corre: ['En juego: los regalos suman', 'Iniciar'],
  pausa: ['En pausa: los regalos no suman', 'Reanudar'],
  fin: ['Terminó la ronda: quien perdió queda atrapada hasta la próxima ronda', 'Nueva ronda'],
};


// -----------------------------------------------------------------------------
// 1. Pruebas: escribir el número de una (unirse) y regalos de quien ya se unió (panel/datos/pruebasNumero.ts)
// -----------------------------------------------------------------------------

const NOMBRES = ['Camila', 'Mateo', 'Sofía', 'Samuel', 'Isabella', 'Tomás', 'Mariana', 'Emiliano'];
const alAzar = <T,>(lista: readonly T[]): T | undefined => lista[Math.floor(Math.random() * lista.length)];


// -----------------------------------------------------------------------------
// 2. Vista
// -----------------------------------------------------------------------------

export function VistaDuelo() {
  const [cfg, cambiarCfg] = useAjustesWidget(ID, POR_DEFECTO);
  const duracionS = duracionDe(cfg);
  const reloj = useRelojDeRonda({ id: ID, ajustes: cfg, cambiarAjustes: cambiarCfg, duracionS, textos: TEXTOS });
  const [avisoReinicio, avisarReinicio] = useAviso();
  const panel = usarAlmacen((e) => e);
  const registradas = useBailarinasActivas();
  // Con una bailarina elegida, el lado toma sus datos (los mismos que van al widget).
  const equipos = equiposDe(cfg).map((e) => completarParticipante(panel, e, e.bailarinas));
  const numeros = numerosVigentes(panel);
  const avisos = problemasNumeros(equipos.map((e, i) => ({ ...e, nombre: `El lado ${LADOS[i]}` })));
  const { estado } = reloj.lectura;
  const tocaEstaRonda = DATOS_EFECTO[efectoDeRonda(cfg.efecto, cfg.ronda)].nombre;

  const pruebas: PruebaWidget[] = [
    { texto: `Escribir el número de ${textoLimpio(equipos[0]?.nombre) || 'Bailarina 1'}`, evento: escribirNumero(() => equipos[0]?.miembros[0]?.id, numeros) },
    { texto: `Escribir el número de ${textoLimpio(equipos[1]?.nombre) || 'Bailarina 2'}`, evento: escribirNumero(() => equipos[1]?.miembros[0]?.id, numeros) },
    { texto: 'Mi regalo de 25', evento: regaloSuelto(1, 25) },
    { texto: 'Mi combo ×10 rosas', evento: regaloSuelto(10, 1) },
    {
      texto: 'Otra persona escribe un número',
      evento: escribirNumero(() => alAzar(equipos)?.miembros[0]?.id, numeros, () => alAzar(NOMBRES) ?? 'Camila'),
    },
  ];
  if (fuenteDe(cfg) !== 'regalos') {
    pruebas.push({ texto: 'Tap tap ×50', evento: (nombre): EventoLike => ({ tipo: 'like', usuario: nombre, cantidad: 50, total: 0, propios: 50 }) });
  }

  /** Termina la ronda ya (como si el reloj llegara a 0): a los 3 s quien pierde se queda atrapada. */
  function terminarAhora(): void {
    reloj.aplicar({ e: 'corre', fin: Date.now(), r: 0 });
  }

  /** Monedas y equipos en 0, reloj detenido con la duración completa y nadie atrapada. */
  function reiniciar(): void {
    cambiarCfg((a) => { a.serie = Date.now(); a.anulada = -1; });
    reloj.reiniciar();
    avisarReinicio('Duelo reiniciado: las dos vuelven a 0 (monedas y rondas ganadas), quedan libres y el público tiene que volver a unirse.');
  }

  /** Otra cantidad de rondas: la serie empieza en la ronda de ahora (o en la próxima, si esta ya terminó). */
  function elegirRondas(mejorDe: MejorDe): void {
    if (mejorDe === cfg.mejorDe) return;
    cambiarCfg((a) => { a.mejorDe = mejorDe; a.serie = estado === 'fin' ? Date.now() : a.ronda; a.anulada = -1; });
  }

  /** Vuelve a jugar esta ronda: si ya la había ganado alguien, esa victoria no cuenta. Las demás se quedan. */
  function repetirRonda(): void {
    cambiarCfg((a) => { a.anulada = a.ronda; });
    reloj.reiniciar();
    avisarReinicio('Se repite la ronda: las monedas vuelven a 0 y las rondas ya ganadas se quedan.');
  }

  return (
    <>
      <TarjetaWidget
        id={ID}
        titulo="Duelo VS"
        archivo="duelo.html"
        forma="vertical"
        // El reinicio, el reloj, el efecto y los carteles llegan a la vista previa sin recargarla
        // (no se pierden los regalos de prueba).
        sinRecargar={['ro', 't', 'ef', 'am', 'tp', 'tg', 'mj', 'se', 'an']}
        personalizar={(
          <>
            <Casilla texto="Sonidos (alguien se une, cambia quién va ganando, final y el efecto al caer)" marcada={cfg.sonido} alCambiar={(v) => cambiarCfg((a) => { a.sonido = v; })} />
            <OpcionesConteo
              ajustes={cfg}
              cambiar={cambiarCfg}
              palabras={[]}
              numero
            />
            <OpcionesFinal ajustes={cfg} cambiar={cambiarCfg} />
            <EditorEstilo id={ID} />
          </>
        )}
        pruebas={pruebas}
      />

      <Tarjeta titulo="Ronda" ancha>
        <Segmentado etiqueta="Rondas que se disputan:" opciones={OPCIONES_RONDAS} valor={cfg.mejorDe} alCambiar={elegirRondas} />
        <p className="nota">
          {cfg.mejorDe === 1
            ? 'El duelo se decide en una sola ronda.'
            : `Gana el duelo la primera que se lleve ${metaDe(cfg.mejorDe)} rondas. Al terminar cada una, pulsa «Nueva ronda». Una ronda empatada se vuelve a jugar.`}
          {' Se ve en el centro de la pantalla. Al cambiarlo, la cuenta de rondas empieza de cero.'}
        </p>
        <div className="separado-arriba"><PanelReloj reloj={reloj} /></div>
        <div className="fila-acciones separado-arriba">
          <BotonesReloj reloj={reloj} />
          <button onClick={terminarAhora} disabled={estado !== 'corre' && estado !== 'pausa'} title="Pone el reloj en 0: a los 3 segundos quien va perdiendo se queda atrapada con su cartel">
            Terminar ahora
          </button>
          <button onClick={reiniciar} title="Detiene el reloj, pone a las dos en 0 (monedas y rondas ganadas), las libera y saca a todos de sus equipos">Reiniciar duelo</button>
          {cfg.mejorDe > 1 && (
            <button onClick={repetirRonda} title="Vuelve a jugar esta ronda sin perder las otras: si ya tenía ganadora, esa victoria se quita">Repetir esta ronda</button>
          )}
        </div>
        <CampoDuracion etiqueta="Duración de cada ronda (segundos):" valor={cfg.duracion} duracionS={duracionS} alCambiar={(v) => cambiarCfg((a) => { a.duracion = v; })} />
        <NumerosCompetencia ids={equipos.flatMap((e) => e.miembros.map((b) => b.id))} />
        <Aviso aviso={avisoReinicio} />
        <div className="aviso error" role="status">{avisos.join(' ')}</div>
        <Nota>
          {'Cómo se juega: al iniciar, cada bailarina recibe un número (se ve encima de su foto). Quien lo escribe en el chat se une a su '
            + 'equipo y, desde ahí, CUALQUIER regalo suyo le suma. Si escribe el de la otra, se cambia. Los regalos de quien no se ha unido '
            + 'no suman, y al terminar el tiempo hay que volver a escribirlo en la ronda siguiente. '
            + 'Arriba, la barra se reparte según las monedas de cada una. Durante todo el duelo, la mitad de la pantalla de quien va '
            + 'perdiendo se ve atrapada (congelada, en la celda, en la telaraña o en la tormenta); si pasa a la otra, se libera y el efecto '
            + 'cae sobre la otra. Al llegar a 0 (o con «Terminar ahora»), se cuentan los últimos regalos durante 3 segundos y quien perdió '
            + 'se queda atrapada con su cartel; la mitad de quien ganó se ilumina. '
            + 'Queda así hasta «Nueva ronda» o «Reiniciar duelo». Si terminan empatadas, nadie queda atrapada.'}
        </Nota>
      </Tarjeta>

      <Tarjeta titulo="Efecto para quien pierde" ancha>
        <Segmentado etiqueta="Qué le cae a su mitad de la pantalla:" opciones={OPCIONES_EFECTO} valor={cfg.efecto} alCambiar={(v) => cambiarCfg((a) => { a.efecto = v; })} />
        <p className="nota">
          {DESCRIPCION_EFECTO[cfg.efecto]}
          {cfg.efecto === 'azar' ? ` En esta ronda tocará: ${tocaEstaRonda}.` : ''}
        </p>
        <Casilla
          texto="Durante todo el duelo, quien va perdiendo ya se ve atrapada (si la pasa, se libera y le cae a la otra). Sin marcar, el efecto cae solo al final."
          marcada={cfg.enVivo}
          alCambiar={(v) => cambiarCfg((a) => { a.enVivo = v; })}
        />
        <div className="campos separado-arriba">
          <Campo
            etiqueta="Cartel de quien pierde:"
            valor={cfg.cartelPierde}
            maxLength={MAX_CARTEL}
            placeholder={cfg.efecto === 'azar' ? 'El del efecto (¡Atrapada!, ¡Congelada!…)' : DATOS_EFECTO[cfg.efecto].cartel}
            alCambiar={(v) => cambiarCfg((a) => { a.cartelPierde = v; })}
          />
          <Campo
            etiqueta="Cartel de quien gana:"
            valor={cfg.cartelGana}
            maxLength={MAX_CARTEL}
            placeholder="¡Ganadora!"
            alCambiar={(v) => cambiarCfg((a) => { a.cartelGana = v; })}
          />
        </div>
      </Tarjeta>

      <SelectorBailarinas
        columnas={['Izquierda', 'Derecha']}
        columnaDe={(id) => equipos.findIndex((e) => e.bailarinas?.includes(id))}
        alElegir={(id, columna) => cambiarCfg((a) => {
          while (a.equipos.length < 2) a.equipos.push({ ...(POR_DEFECTO.equipos[a.equipos.length] as EquipoDuelo) });
          asignarBailarina(a.equipos, id, columna, registradas);
        })}
        numeros={numeros}
        nota="Marca en qué mitad de la pantalla baila cada una: el lado toma su nombre, color y foto. Si marcas a varias en un lado, el público se une a ese lado escribiendo el número de cualquiera de ellas."
      />

      {equiposDe(cfg).map((b, i) => (
        <TarjetaBailarina key={i} b={b} i={i} miembros={bailarinasDe(panel, b.bailarinas)} numeros={numeros} cambiarCfg={cambiarCfg} />
      ))}

      <Nota>
        {'En TikTok LIVE Studio (u OBS), pon esta fuente de navegador en PANTALLA COMPLETA (1080 × 1920 en vertical) encima de la cámara, '
          + 'con cada bailarina en su mitad: la 1 a la izquierda y la 2 a la derecha. TikTok no siempre manda el precio de los regalos: '
          + 'entonces valen su precio del '}
        <a href="#/regalos">Buscador de regalos</a>
        {' (si no está ahí, suman 1). Para ver el efecto en la vista previa: Iniciar y unos regalos de prueba (cae sobre quien va perdiendo); '
          + 'para ver el final, «Terminar ahora».'}
      </Nota>
    </>
  );
}


// -----------------------------------------------------------------------------
// 3. Tarjeta de una bailarina: nombre · color (con varias en un lado)
// -----------------------------------------------------------------------------

function TarjetaBailarina({ b, i, miembros, numeros, cambiarCfg }: {
  b: EquipoDuelo; i: number;
  /** Las bailarinas elegidas para este lado (con una, el lado es ella: no hay nada que editar aquí). */
  miembros: Bailarina[];
  numeros: Record<string, number>;
  cambiarCfg: (receta: (a: Draft<AjustesDuelo>) => void) => void;
}) {
  const cambiarEsta = (receta: (x: Draft<EquipoDuelo>) => void): void =>
    cambiarCfg((a) => {
      // Si lo guardado tenía menos de 2, se completa con la de siempre antes de cambiarla.
      while (a.equipos.length <= i) a.equipos.push({ ...(POR_DEFECTO.equipos[a.equipos.length] as EquipoDuelo) });
      const x = a.equipos[i];
      if (x) receta(x);
    });

  if (miembros.length === 1) {
    return (
      <Tarjeta titulo={`Bailarina ${i + 1} · mitad ${LADOS[i]}`}>
        <MiembrosEquipo miembros={miembros} numeros={numeros} />
      </Tarjeta>
    );
  }

  return (
    <Tarjeta titulo={`Bailarina ${i + 1} · mitad ${LADOS[i]}`}>
      <MiembrosEquipo miembros={miembros} numeros={numeros} />
      <div className="campos">
        <Campo etiqueta="Nombre:" valor={b.nombre} maxLength={MAX_NOMBRE} alCambiar={(v) => cambiarEsta((x) => { x.nombre = v; })} />
        <Campo etiqueta="Color:" tipo="color" valor={b.color} alCambiar={(v) => cambiarEsta((x) => { x.color = v; })} />
      </div>
      {miembros.length ? null : <p className="nota sin-margen">Marca arriba a su bailarina: sin ella, este lado no tiene número y nadie se puede unir.</p>}
    </Tarjeta>
  );
}
