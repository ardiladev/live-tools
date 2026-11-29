// =============================================================================
// panel/estado/separarModos.ts — Los modos de juego pasan a ser vistas propias (2026-11-29)
//
// Hasta el 2026-11-29 la Subasta, la Mascota, el Mapa, el Bingo, la Bomba, la Trivia y el Sorteo
// eran un «Modo de juego» dentro de Personalizar de otro juego (misma vista, mismos ajustes y
// misma URL de OBS). El usuario pidió verlos por separado en el menú: ahora cada uno es una vista
// con su propio id (y su propia URL), y el juego de siempre queda solo en su modo clásico.
//
// Para no perder nada de lo que ya estaba armado, al cargar el panel:
//   - si un juego estaba guardado en otro modo, sus ajustes (y su estilo) pasan a la vista nueva;
//   - también pasa su identificador de Supabase (`nube.ids`): la fuente que ya está en OBS sigue
//     mostrando lo mismo (ahora manejada desde la vista nueva); el juego de siempre recibe un
//     identificador nuevo la próxima vez que se copie su URL;
//   - el juego de siempre vuelve a su modo clásico (y a su título de fábrica, si tenía el del modo).
// Es idempotente: se puede llamar cada vez que se carga o llega el estado de otra pestaña.
// =============================================================================

import type { Draft } from 'immer';
import type { EstadoPanel } from '../../tipos/panel';

/** [id de siempre, modo guardado, id de la vista nueva, título de fábrica que vuelve a lo de siempre]. */
export const SEPARADOS: ReadonlyArray<{ de: string; modo: string; a: string; titulos?: Record<string, string> }> = [
  { de: 'tragamonedas', modo: 'dado', a: 'dado' },
  { de: 'activacion', modo: 'subasta', a: 'subasta' },
  { de: 'jefe', modo: 'mascota', a: 'mascota' },
  { de: 'boveda', modo: 'mapa', a: 'mapa', titulos: { 'Mapa de aventura': 'Bóveda dorada', 'Cada regalo nos acerca al tesoro': 'Premio secreto' } },
  { de: 'boveda', modo: 'bingo', a: 'bingo', titulos: { 'Bingo de regalos': 'Bóveda dorada', 'Cada regalo sella su casilla': 'Premio secreto' } },
  { de: 'subathon', modo: 'bomba', a: 'bomba', titulos: { 'Bomba de tiempo': 'Subathon' } },
  { de: 'encuesta', modo: 'trivia', a: 'trivia' },
  { de: 'encuesta', modo: 'sorteo', a: 'sorteo' },
];

export function separarModos(e: Draft<EstadoPanel>): void {
  for (const { de, modo, a, titulos } of SEPARADOS) {
    const viejo = e.widgets[de];
    if (viejo?.modo === modo) {
      if (!e.widgets[a]) {
        const copia = JSON.parse(JSON.stringify(viejo)) as Record<string, unknown>;
        delete copia.modo;
        e.widgets[a] = copia;
        const tema = e.temasPropios[de];
        if (tema && !e.temasPropios[a]) e.temasPropios[a] = JSON.parse(JSON.stringify(tema));
        const w = e.nube.ids[de];
        if (w && !e.nube.ids[a]) {
          e.nube.ids[a] = w;
          delete e.nube.ids[de];
        }
      }
      // El de siempre vuelve a su modo clásico, empezando de 0 (y con su título, si tenía el del modo).
      delete viejo.modo;
      for (const clave of ['titulo', 'pista']) {
        const t = String(viejo[clave] ?? '').trim();
        if (titulos && t in titulos) viejo[clave] = titulos[t];
      }
      if ('ronda' in viejo) viejo.ronda = Date.now();
      if ('reloj' in viejo) viejo.reloj = { e: 'listo', fin: 0, r: 0 };
      if ('abierta' in viejo) viejo.abierta = false;
      if ('extraPanel' in viejo) viejo.extraPanel = 0;
    }
    // Otra pestaña con el código anterior pudo devolverle al de siempre el identificador que ya es
    // de la vista nueva: dos vistas no pueden mandar al mismo widget.
    if (e.nube.ids[de] && e.nube.ids[de] === e.nube.ids[a]) delete e.nube.ids[de];
  }
  // Lo que quede del campo `modo` en los de siempre (el modo clásico guardado) ya no sirve.
  for (const de of new Set(SEPARADOS.map((s) => s.de))) {
    if (e.widgets[de] && e.widgets[de].modo !== undefined) delete e.widgets[de].modo;
  }
}
