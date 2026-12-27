// =============================================================================
// vistas/batalla/VistaBatalla.tsx — Juegos → Competencias → Batalla de regalos
//
// Configura el widget batalla.html: dos equipos (nombre, regalo, monedas por regalo, color y foto
// opcional), el cronómetro por rondas (Iniciar / Pausar / Nueva ronda), "Reiniciar batalla" y
// "Reiniciar victorias". Las órdenes llegan a OBS al instante (sincronizar.subir).
// Desde el 2026-12-14, siempre con cronómetro y con NÚMEROS: el público se une escribiendo en el chat
// el número de una bailarina del equipo (el de la semana; panel/datos/numeros.ts).
// (Port de la sección 3 de legado/js/panel/vistas/batalla.js.)
// =============================================================================

import type { Draft } from 'immer';
import { OpcionesConteo } from '../../componentes/Modulos';
import { OpcionesFinal } from '../../componentes/OpcionesFinal';
import { fuenteDe } from '../../datos/modulos';
import type { EventoLike } from '../../../tipos/eventos';
import { EditorEstilo } from '../../componentes/EditorEstilo';
import { NumerosCompetencia } from '../../componentes/NumerosBailarinas';
import { BotonesReloj, CampoDuracion, PanelReloj, useRelojDeRonda } from '../../componentes/piezasJuego';
import { TarjetaWidget, type PruebaWidget } from '../../componentes/TarjetaWidget';
import { Aviso, Campo, Casilla, Nota, Tarjeta, useAviso } from '../../componentes/ui';
import { asignarBailarina, bailarinasDe, completarParticipante, type Bailarina } from '../../datos/bailarinas';
import { MiembrosEquipo, SelectorBailarinas, useBailarinasActivas } from '../../componentes/Bailarinas';
import { useAjustesWidget, usarAlmacen } from '../../estado/almacen';
import { numerosVigentes, problemasNumeros } from '../../datos/numeros';
import { escribirNumero, regaloSuelto } from '../../datos/pruebasNumero';
import { TEXTOS_RELOJ, textoLimpio, type TextosReloj } from '../../utiles/piezas';
import { duracionDe, ID, LETRAS, MAX_NOMBRE, POR_DEFECTO, urlValida, type AjustesBatalla, type EquipoAjustes } from './config';

const TEXTOS: TextosReloj = {
  ...TEXTOS_RELOJ,
  corre: ['En juego: los regalos suman', 'Iniciar'],
  pausa: ['En pausa: los regalos no suman', 'Reanudar'],
};

type CambiarBatalla = (receta: (a: Draft<AjustesBatalla>) => void) => void;

export function VistaBatalla() {
  const [cfg, cambiarCfg] = useAjustesWidget(ID, POR_DEFECTO);
  const [avisoReinicio, avisarReinicio] = useAviso();
  const duracionS = duracionDe(cfg);
  const reloj = useRelojDeRonda({ id: ID, ajustes: cfg, cambiarAjustes: cambiarCfg, duracionS, textos: TEXTOS });
  const sinReloj = false; // con números siempre hay cronómetro (el público se une con la ronda en curso)
  const panel = usarAlmacen((e) => e);
  const registradas = useBailarinasActivas();
  // Con bailarinas, el equipo toma sus datos (los mismos que van al widget).
  const equipos = cfg.equipos.map((e) => completarParticipante(panel, e, e.bailarinas));
  const numeros = numerosVigentes(panel);
  const avisos = [
    ...problemasNumeros(equipos.map((e, i) => ({ ...e, nombre: `El equipo ${LETRAS[i]}` }))),
    ...cfg.equipos.map((e, i) => (textoLimpio(e.avatar) && !urlValida(e.avatar) ? `La foto del equipo ${LETRAS[i]} tiene que ser una dirección que empiece con https://.` : '')).filter(Boolean),
  ];

  // Pruebas: escribir el número de una bailarina de cada equipo y regalos de quien ya se unió.
  const pruebas: PruebaWidget[] = [
    { texto: 'Escribir un número del equipo A', evento: escribirNumero(() => equipos[0]?.miembros[0]?.id, numeros) },
    { texto: 'Escribir un número del equipo B', evento: escribirNumero(() => equipos[1]?.miembros[0]?.id, numeros) },
    { texto: 'Mi regalo de 25', evento: regaloSuelto(1, 25) },
    { texto: 'Mi combo ×10 rosas', evento: regaloSuelto(10, 1) },
  ];
  if (fuenteDe(cfg) !== 'regalos') {
    pruebas.push({ texto: 'Tap tap ×50', evento: (nombre): EventoLike => ({ tipo: 'like', usuario: nombre, cantidad: 50, total: 0, propios: 50 }) });
  }

  /** Puntos en 0 y reloj detenido con la duración completa (las victorias se quedan). */
  function reiniciar(): void {
    reloj.reiniciar();
    avisarReinicio('Batalla reiniciada: los puntos de los dos equipos vuelven a 0 en OBS.');
  }

  /**
   * Victorias en 0. Si la ronda ya terminó, también empieza otra: si no, el widget volvería
   * a darle la victoria de esa ronda al que la ganó.
   */
  function reiniciarVictorias(): void {
    cambiarCfg((a) => { a.rondaVictorias = Date.now(); });
    if (reloj.terminada()) reloj.reiniciar();
    else reloj.aplicar(reloj.actual());
    avisarReinicio('Victorias reiniciadas: los dos equipos vuelven a 0 victorias en OBS.');
  }

  return (
    <>
      <TarjetaWidget
        id={ID}
        titulo="Batalla de regalos"
        archivo="batalla.html"
        forma="horizontal"
        // El reinicio, el reloj y las victorias llegan a la vista previa sin recargarla.
        sinRecargar={['ro', 't', 'rv']}
        personalizar={(
          <>
            <Casilla texto="Sonido cuando cambia quién va ganando" marcada={cfg.sonido} alCambiar={(v) => cambiarCfg((a) => { a.sonido = v; })} />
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

      <Tarjeta titulo="Batalla" ancha>
        <PanelReloj reloj={reloj} oculto={sinReloj} />
        <div className="fila-acciones separado-arriba">
          <BotonesReloj reloj={reloj} oculto={sinReloj} />
          <button onClick={reiniciar} title="Detiene el reloj y pone los puntos de los dos equipos en 0">Reiniciar batalla</button>
          <button onClick={reiniciarVictorias} title="Pone las victorias y las rachas de los dos equipos en 0" hidden={sinReloj}>Reiniciar victorias</button>
        </div>
        <CampoDuracion
          etiqueta="Duración de cada ronda (segundos):"
          valor={cfg.duracion}
          duracionS={duracionS}
          oculto={sinReloj}
          alCambiar={(v) => cambiarCfg((a) => { a.duracion = v; })}
        />
        <NumerosCompetencia ids={equipos.flatMap((e) => e.miembros.map((b) => b.id))} />
        <Aviso aviso={avisoReinicio} />
        <div className="aviso error" role="status">{avisos.join(' ')}</div>
        <p className="nota" hidden={sinReloj}>
          Cómo se juega: el público escribe en el chat el número de una bailarina (se ve encima de su foto mientras la ronda está en{' '}
          curso) y se une a su equipo; desde ahí CUALQUIER regalo suyo le suma. Si escribe el número de una del otro equipo, se cambia.{' '}
          Al terminar el tiempo, en la ronda siguiente hay que volver a escribirlo.{' '}
          Iniciar, pausar y reiniciar llegan a OBS en uno o dos segundos. Con el reloj detenido, los regalos no suman.{' '}
          Cuando el reloj llega a 0, el equipo con más monedas gana la ronda: el widget le suma una victoria y, con 2 o más seguidas,{' '}
          muestra su racha (un empate no suma ni corta la racha). «Nueva ronda» pone los puntos en 0 y conserva las victorias.{' '}
          Las victorias se ven solo en OBS: el panel no recibe los puntos.
        </p>
        <p className="nota" hidden={!sinReloj}>
          El reinicio llega a OBS en uno o dos segundos. Si OBS recarga la fuente, los puntos se conservan hasta que reinicies.
        </p>
      </Tarjeta>

      <SelectorBailarinas
        columnas={['Equipo A', 'Equipo B']}
        columnaDe={(id) => cfg.equipos.findIndex((e) => e.bailarinas?.includes(id))}
        alElegir={(id, columna) => cambiarCfg((a) => { asignarBailarina(a.equipos, id, columna, registradas); })}
        numeros={numeros}
        nota="Marca a cada bailarina en su equipo: con una sola, el equipo toma su nombre, color y foto. Si batallan por equipos (varias en cada uno), el público se une escribiendo el número de cualquiera de ellas."
      />

      {[0, 1].map((i) => {
        const e = cfg.equipos[i] ?? POR_DEFECTO.equipos[0] as EquipoAjustes;
        return <TarjetaEquipo key={i} i={i} e={e} miembros={bailarinasDe(panel, e.bailarinas)} numeros={numeros} cambiarCfg={cambiarCfg} />;
      })}

      <Nota>
        Cada regalo suma monedas × cantidad, y la barra muestra qué parte del total lleva cada equipo. TikTok no siempre manda el precio:{' '}
        entonces vale el del <a href="#/regalos">Buscador de regalos</a> (si no está ahí, 1).{' '}
        Tamaño recomendado de la fuente en OBS: 1600 × 300, arriba de la escena.
      </Nota>
    </>
  );
}

function TarjetaEquipo({ i, e, miembros, numeros, cambiarCfg }: {
  i: number; e: EquipoAjustes; miembros: Bailarina[]; numeros: Record<string, number>; cambiarCfg: CambiarBatalla;
}) {
  const cambiarEste = (receta: (x: Draft<EquipoAjustes>) => void): void =>
    cambiarCfg((a) => { const x = a.equipos[i]; if (x) receta(x); });

  // Con una bailarina, el equipo es ella: no hay nada que editar aquí.
  if (miembros.length === 1) {
    return (
      <Tarjeta titulo={`Equipo ${LETRAS[i]} (${i ? 'derecha' : 'izquierda'})`}>
        <MiembrosEquipo miembros={miembros} numeros={numeros} />
      </Tarjeta>
    );
  }

  return (
    <Tarjeta titulo={`Equipo ${LETRAS[i]} (${i ? 'derecha' : 'izquierda'})`}>
      <MiembrosEquipo miembros={miembros} numeros={numeros} />
      <div className="campos">
        <Campo etiqueta="Nombre:" valor={e.nombre} maxLength={MAX_NOMBRE} alCambiar={(v) => cambiarEste((x) => { x.nombre = v; })} />
        <Campo etiqueta="Color:" tipo="color" valor={e.color} alCambiar={(v) => cambiarEste((x) => { x.color = v; })} />
      </div>
      <div className="campos separado-arriba">
        <Campo etiqueta="Foto (URL, opcional):" valor={e.avatar} placeholder="https://…" alCambiar={(v) => cambiarEste((x) => { x.avatar = v.trim(); })} />
      </div>
      <Nota>
        {miembros.length ? 'Si sus bailarinas tienen foto, se ven sus fotos (esta URL solo se usa si no tienen).' : 'Marca arriba a sus bailarinas: sin ellas, el equipo no tiene número y nadie se puede unir.'}
      </Nota>
    </Tarjeta>
  );
}
