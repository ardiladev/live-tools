// =============================================================================
// panel/componentes/NumerosBailarinas.tsx — Los números de las bailarinas en el panel (2026-12-14)
//
//   <NumerosCompetencia ids={[…]} />              en la tarjeta del reloj de cada competencia: el
//                                                  número de cada bailarina que juega y de dónde sale
//   <TarjetaNumeros />                             en Bailarinas → Registro: todos los números de
//                                                  la semana y cómo se reparten
// Las reglas están en panel/datos/numeros.ts (panel) y src/nucleo/numeros.ts (widgets).
// Estilos: .numeros-panel en src/estilos/panel.css.
// =============================================================================

import { bailarinasActivas, type Bailarina } from '../datos/bailarinas';
import { ajustesDe, usarAlmacen } from '../estado/almacen';
import { ID_LIGA, POR_DEFECTO_LIGA, semanaPasada } from '../datos/liga';
import { numerosVigentes } from '../datos/numeros';
import type { EstadoPanel } from '../../tipos/panel';
import { FotoBailarina } from './Bailarinas';
import { Nota, Tarjeta } from './ui';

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

/** De dónde salen los números de esta semana. */
function textoNumeros(estado: EstadoPanel): string {
  const pasada = semanaPasada(ajustesDe(estado, ID_LIGA, POR_DEFECTO_LIGA));
  return pasada
    ? `Los números de esta semana: el puesto de cada una en la Liga de la semana ${pasada.numero} (las que no jugaron, a continuación).`
    : 'Todavía no se ha cerrado ninguna semana de la Liga con rondas: por ahora los números siguen el orden del registro.';
}

/** En la tarjeta del reloj de una competencia: el número de las bailarinas que juegan. */
export function NumerosCompetencia({ ids }: { ids: readonly string[] }) {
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
      <Nota className="sin-margen">{textoNumeros(estado)} El público escribe en el chat el de su bailarina para unirse.</Nota>
    </div>
  );
}

/** Bailarinas → Registro: todos los números de la semana. */
export function TarjetaNumeros() {
  const estado = usarAlmacen((e) => e);
  const activas = bailarinasActivas(estado);
  if (!activas.length) return null;

  return (
    <Tarjeta titulo="Números de las competencias" ancha>
      <Fichas lista={activas} numeros={numerosVigentes(estado)} />
      <Nota>
        {textoNumeros(estado)} Cambian al pulsar «Nueva semana» en la <a href="#/liga">Liga de la semana</a>; quien se activa a mitad{' '}
        de semana recibe el siguiente número libre.{' '}
        En la Carrera, el Activador, la Batalla, la Barra de activación, el Duelo VS y la batalla PK de Zukaa la única forma de unirse a una bailarina es{' '}
        escribir su número en el chat (se ve encima de su foto mientras la ronda está en curso). Desde ahí, cualquier regalo de esa{' '}
        persona le suma. Al terminar el tiempo, en la ronda siguiente hay que volver a escribirlo.
      </Nota>
    </Tarjeta>
  );
}
