// =============================================================================
// panel/componentes/NumerosBailarinas.tsx — Los números de las bailarinas en el panel (2026-12-14)
//
//   <NumerosCompetencia id="duelo" ids={[…]} />   en la tarjeta del reloj de cada competencia: el
//                                                  número de cada bailarina que juega y cuándo se
//                                                  sortea (al iniciar, o si se usan los que hay)
//   <TarjetaNumeros />                             en Bailarinas → Registro: todos los números del
//                                                  sorteo y el botón «Sortear ahora»
// Las reglas están en panel/numeros.ts (panel) y src/nucleo/numeros.ts (widgets).
// Estilos: .numeros-panel en src/estilos/panel.css.
// =============================================================================

import { bailarinasActivas, type Bailarina } from '../bailarinas';
import { usarAlmacen } from '../estado/almacen';
import {
  competenciasEnCurso, horaSorteo, ID_SHOW, NOMBRE_COMPETENCIA, numerosVigentes, relojDe, showEnCurso, sortearAhora, subirNumeros,
  type IdCompetencia,
} from '../numeros';
import { rondaEnCurso } from '../../nucleo/numeros';
import { FotoBailarina } from './Bailarinas';
import { Nota, Tarjeta } from './ui';

const hora = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' });

/** Las fichas «3 · Ana» (en el orden de los números). */
function Fichas({ lista, numeros }: { lista: readonly Bailarina[]; numeros: Record<string, number> }) {
  const ordenadas = [...lista].sort((a, b) => (numeros[a.id] ?? 999) - (numeros[b.id] ?? 999));
  return (
    <ul className="numeros-panel">
      {ordenadas.map((b) => (
        <li key={b.id}>
          <span className="numero">{numeros[b.id] ?? '—'}</span>
          <FotoBailarina b={b} />
          <span className="nombre">{b.nombre}</span>
        </li>
      ))}
    </ul>
  );
}

/** El estado del sorteo, visto desde una competencia (o desde Bailarinas, sin `id`). */
function textoSorteo(estado: Parameters<typeof horaSorteo>[0], id?: IdCompetencia | typeof ID_SHOW): string {
  const sorteo = horaSorteo(estado);
  const ahora = Date.now();
  const enCurso = id === ID_SHOW ? showEnCurso(estado, ahora) : Boolean(id && rondaEnCurso(relojDe(estado, id), ahora));
  if (id === ID_SHOW && enCurso) {
    return `Los números de este show${sorteo ? ` (sorteados a las ${hora.format(sorteo)})` : ''}: el público escribe en el chat el de su bailarina para unirse.`;
  }
  if (id && enCurso) {
    return `Los números de esta ronda${sorteo ? ` (sorteados a las ${hora.format(sorteo)})` : ''}: el público escribe en el chat el de su bailarina para unirse.`;
  }
  const otras = competenciasEnCurso(estado, ahora, id);
  if (id !== ID_SHOW && showEnCurso(estado, ahora)) return 'El show por rondas está en curso: al iniciar se usan estos mismos números.';
  if (otras[0]) return `${NOMBRE_COMPETENCIA[otras[0]].replace(/^./, (c) => c.toUpperCase())} está en curso: al iniciar se usan estos mismos números.`;
  return id
    ? 'Al pulsar Iniciar se sortean números nuevos para todas las bailarinas (los de abajo pueden cambiar).'
    : `${sorteo ? `Último sorteo: ${hora.format(sorteo)}.` : 'Todavía no se ha sorteado.'} Al iniciar cualquier competencia se sortean números nuevos.`;
}

/** En la tarjeta del reloj de una competencia: el número de las bailarinas que juegan. */
export function NumerosCompetencia({ id, ids }: { id: IdCompetencia | typeof ID_SHOW; ids: readonly string[] }) {
  const estado = usarAlmacen((e) => e);
  const activas = bailarinasActivas(estado);
  const lista = ids.map((x) => activas.find((b) => b.id === x)).filter((b): b is Bailarina => Boolean(b));
  if (!lista.length) {
    return (
      <div className="aviso error separado-arriba" role="status">
        Marca abajo a las bailarinas que juegan: solo ellas tienen número, y el público se une escribiéndolo en el chat.
      </div>
    );
  }
  return (
    <div className="separado-arriba">
      <Fichas lista={lista} numeros={numerosVigentes(estado)} />
      <Nota className="sin-margen">{textoSorteo(estado, id)}</Nota>
    </div>
  );
}

/** Bailarinas → Registro: todos los números y el botón para sortear de nuevo. */
export function TarjetaNumeros() {
  const estado = usarAlmacen((e) => e);
  const activas = bailarinasActivas(estado);
  const enCurso = competenciasEnCurso(estado);
  if (!activas.length) return null;

  function sortear(): void {
    sortearAhora();
    subirNumeros();
  }

  return (
    <Tarjeta titulo="Números de las competencias" ancha>
      <Fichas lista={activas} numeros={numerosVigentes(estado)} />
      <div className="fila-acciones separado-arriba">
        <button
          onClick={sortear}
          disabled={enCurso.length > 0}
          title={enCurso.length ? 'Hay una competencia en curso: termínala o reiníciala para sortear' : 'Reparte números nuevos del 1 al último, al azar'}
        >
          Sortear ahora
        </button>
      </div>
      <Nota>
        {textoSorteo(estado)}{' '}
        En la Carrera, el Activador, la Batalla, la Barra de activación y el Duelo VS la única forma de unirse a una bailarina es{' '}
        escribir su número en el chat (se ve encima de su foto mientras la ronda está en curso). Desde ahí, cualquier regalo de esa{' '}
        persona le suma. Al terminar el tiempo, en la ronda siguiente hay que volver a escribirlo.
      </Nota>
    </Tarjeta>
  );
}
