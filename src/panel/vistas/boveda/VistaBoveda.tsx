// =============================================================================
// vistas/boveda/VistaBoveda.tsx — Juegos → Retos del público → Bóveda dorada
//
// Configura el widget boveda.html: meta, texto secreto, título y pista, con las órdenes
// "Cerrar y reiniciar" y "Abrir ahora" (llegan a OBS al instante).
// (Port de la sección 3 de legado/js/panel/vistas/boveda.js.)
// La misma vista sirve al «Mapa de aventura» (#/mapa, fase 4): las mismas monedas mueven una ficha
// por un camino de casillas (premio, reto o trampa) hasta el tesoro (el texto secreto), y al «Bingo
// de regalos» (#/bingo, fase 5): un cartón de 3 × 3 con un regalo por casilla; cada línea tiene
// premio y el cartón lleno abre el texto secreto. Cada una con sus ajustes y su URL.
// =============================================================================

import type { Draft } from 'immer';
import { nubeActiva } from '../../../nucleo/nube';
import type { TipoCasilla } from '../../../widgets/boveda/config';
import { EditorEstilo } from '../../componentes/EditorEstilo';
import { TarjetaWidget, type PruebaWidget } from '../../componentes/TarjetaWidget';
import { Aviso, Campo, Casilla, Nota, numero, Tarjeta, useAviso } from '../../componentes/ui';
import { ListaRegalos } from '../../componentes/piezasJuego';
import { nombreRegalo, useAjustesWidget, usarAlmacen } from '../../estado/almacen';
import { subir } from '../../estado/sincronizar';
import { asegurarCola } from '../cola/compartido';
import {
  bingoDe, esBingo, esMapa, mapaDe, MAX_CASILLAS_MAPA, POR_DEFECTO_BINGO, POR_DEFECTO_DE, POR_DEFECTO_MAPA, type AjustesBingo,
  type AjustesBoveda, type AjustesMapa, type IdBoveda,
} from './config';

const LISTA_BINGO = 'regalos-bingo';
const TIPOS: ReadonlyArray<readonly [TipoCasilla, string]> = [['p', '🎁 Premio'], ['r', '🔥 Reto'], ['t', '⚠️ Trampa']];

const PRUEBAS: PruebaWidget[] = [
  { texto: 'Regalo de 100', evento: (n) => ({ tipo: 'regalo', usuario: n, giftId: '0', nombre: 'Regalo', cantidad: 1, diamantes: 100, imagen: '' }) },
  { texto: 'Rosa ×10', evento: (n) => ({ tipo: 'regalo', usuario: n, giftId: '5655', nombre: 'Rose', cantidad: 10, diamantes: 1, imagen: '' }) },
  { texto: 'Regalo de 1.000', evento: (n) => ({ tipo: 'regalo', usuario: n, giftId: '0', nombre: 'Regalo', cantidad: 1, diamantes: 1000, imagen: '' }) },
];

export function VistaBoveda({ id }: { id: IdBoveda }) {
  const [cfg, cambiarCfg] = useAjustesWidget(id, POR_DEFECTO_DE[id]);
  const [aviso, avisar] = useAviso();
  const mapa = esMapa(id);
  const bingo = esBingo(id);
  const m = mapaDe(cfg);
  const b = bingoDe(cfg);
  const catalogo = usarAlmacen((e) => e.regalos);
  const cambiarBingo = (cambios: Partial<AjustesBingo>): void => cambiarCfg((a) => { a.bingo = { ...POR_DEFECTO_BINGO, ...(a.bingo || {}), ...cambios }; });
  // Bingo: un regalo de cada casilla con regalo (las primeras 4) y uno al azar del cartón.
  const conRegalo = b.casillas.map((g, i) => [g, i] as const).filter(([g]) => g);
  const regaloBingo = (g: string) => (n: string) => ({ tipo: 'regalo' as const, usuario: n, giftId: g, nombre: nombreRegalo(catalogo[g]) || 'Regalo', cantidad: 1, diamantes: 1, imagen: '' });
  const pruebasBingo: PruebaWidget[] = [
    { texto: 'Regalo al azar del cartón', evento: (n) => regaloBingo(conRegalo[Math.floor(Math.random() * conRegalo.length)]?.[0] ?? '5655')(n) },
    ...conRegalo.slice(0, 4).map(([g, i]) => ({ texto: `Casilla ${i + 1}`, evento: regaloBingo(g) })),
  ];

  /** Llena las casillas vacías con los regalos más recibidos del Buscador (sin repetir). */
  function llenarBingo(): void {
    const usados = new Set(b.casillas.filter(Boolean));
    const libres = Object.values(catalogo).filter((r) => r.giftId && !usados.has(r.giftId)).sort((x, y) => (y.veces || 0) - (x.veces || 0)).map((r) => r.giftId);
    if (!libres.length) {
      avisar('El Buscador de regalos todavía no tiene regalos: conéctate al LIVE (Actividad) o agrégalos a mano.');
      return;
    }
    cambiarBingo({ casillas: b.casillas.map((g) => g || libres.shift() || '') });
  }
  const cambiarMapa = (receta: (x: Draft<AjustesMapa>) => void): void => cambiarCfg((a) => {
    const actual = { ...POR_DEFECTO_MAPA, ...(a.mapa || {}) } as AjustesMapa;
    a.mapa = { ...actual, casillas: actual.casillas.map((c) => ({ ...c })) };
    receta(a.mapa as Draft<AjustesMapa>);
  });

  /** Guarda y manda a OBS de inmediato (sin la espera habitual). */
  function ordenar(cambios: Partial<AjustesBoveda>, mensaje: string): void {
    cambiarCfg((a) => { Object.assign(a, cambios); });
    void subir(id);
    avisar(mensaje);
  }

  const casillasValidas = m.casillas.filter((c) => c.texto.trim()).length;
  const estado = bingo
    ? (cfg.abierta
      ? 'Cartón lleno: se muestra el premio mayor. «Cartón nuevo» borra las marcas.'
      : `Cada regalo del cartón sella su casilla${b.porCasilla > 1 ? ` (hacen falta ${b.porCasilla} de ese regalo)` : ''}. Cada línea muestra su premio y el cartón lleno, el premio mayor.`)
    : mapa
    ? (cfg.abierta
      ? 'Tesoro abierto desde el panel. «Volver a la salida» empieza el camino de nuevo.'
      : `La ficha avanza una casilla cada ${numero(m.porCasilla)} monedas: el tesoro está a ${numero((casillasValidas + 1) * m.porCasilla)} monedas.`)
    : cfg.abierta
      ? 'Abierta desde el panel con «Abrir ahora». Se cierra con «Cerrar y reiniciar».'
      : `Cerrada: se abre sola al juntar ${numero(Math.max(1, Number(cfg.meta) || 1))} monedas en regalos.`;

  return (
    <>
      <TarjetaWidget
        id={id}
        titulo={bingo ? 'Bingo de regalos' : mapa ? 'Mapa de aventura' : 'Bóveda dorada'}
        archivo="boveda.html"
        forma={bingo ? 'cuadrado' : 'horizontal'}
        // Las órdenes del panel llegan a la vista previa sin recargarla (no se pierde el progreso de prueba).
        sinRecargar={['ro', 'ab']}
        campos={bingo ? (
          <>
            <Campo etiqueta="Premio de cada línea:" valor={b.premioLinea} maxLength={80} alCambiar={(v) => cambiarBingo({ premioLinea: v })} />
            <Campo etiqueta="Premio del cartón lleno (secreto):" valor={cfg.secreto} maxLength={80} placeholder="K-pop dance solo" alCambiar={(v) => cambiarCfg((a) => { a.secreto = v; })} />
            <Campo etiqueta="Título:" valor={cfg.titulo} maxLength={40} alCambiar={(v) => cambiarCfg((a) => { a.titulo = v; })} />
            <Campo etiqueta="Pista:" valor={cfg.pista} maxLength={60} alCambiar={(v) => cambiarCfg((a) => { a.pista = v; })} />
          </>
        ) : mapa ? (
          <>
            <Campo etiqueta="Monedas por casilla:" tipo="number" valor={m.porCasilla} min={1} step={10} alCambiar={(v) => cambiarMapa((x) => { x.porCasilla = v; })} />
            <Campo etiqueta="Premio del tesoro (secreto):" valor={cfg.secreto} maxLength={80} placeholder="K-pop dance solo" alCambiar={(v) => cambiarCfg((a) => { a.secreto = v; })} />
            <Campo etiqueta="Título:" valor={cfg.titulo} maxLength={40} alCambiar={(v) => cambiarCfg((a) => { a.titulo = v; })} />
            <Campo etiqueta="Pista (abajo del mapa):" valor={cfg.pista} maxLength={60} alCambiar={(v) => cambiarCfg((a) => { a.pista = v; })} />
          </>
        ) : (
          <>
            <Campo etiqueta="Meta (monedas):" tipo="number" valor={cfg.meta} min={1} step={100} alCambiar={(v) => cambiarCfg((a) => { a.meta = v; })} />
            <Campo etiqueta="Texto secreto:" valor={cfg.secreto} maxLength={80} placeholder="K-pop dance solo" alCambiar={(v) => cambiarCfg((a) => { a.secreto = v; })} />
            <Campo etiqueta="Título:" valor={cfg.titulo} maxLength={40} alCambiar={(v) => cambiarCfg((a) => { a.titulo = v; })} />
            <Campo etiqueta="Pista (se ve con la bóveda cerrada):" valor={cfg.pista} maxLength={60} alCambiar={(v) => cambiarCfg((a) => { a.pista = v; })} />
          </>
        )}
        personalizar={(
          <>
            <Campo etiqueta="Monedas de un regalo sin precio:" tipo="number" valor={cfg.valorRegalo} min={0} step={1} alCambiar={(v) => cambiarCfg((a) => { a.valorRegalo = v; })} />
            <Casilla texto="Sonido al abrirse" marcada={cfg.sonido} alCambiar={(v) => cambiarCfg((a) => { a.sonido = v; })} />
            <EditorEstilo id={id} />
          </>
        )}
        pruebas={bingo ? pruebasBingo : PRUEBAS}
      />

      {bingo ? (
        <Tarjeta titulo="Cartón del bingo" ancha>
          <div className="carton-panel">
            {b.casillas.map((g, i) => (
              // Las casillas se identifican por su lugar en el cartón.
              // eslint-disable-next-line react/no-array-index-key
              <label key={i} className="casilla-panel">
                <span>{`Casilla ${i + 1}`}</span>
                <input value={g} inputMode="numeric" placeholder="ID (vacío = libre)" list={LISTA_BINGO} onChange={(e) => cambiarBingo({ casillas: b.casillas.map((x, j) => (j === i ? e.target.value.trim() : x)) })} />
                <small>{g ? nombreRegalo(catalogo[g]) || 'No está en el Buscador' : 'Libre (ya viene marcada)'}</small>
              </label>
            ))}
          </div>
          <ListaRegalos id={LISTA_BINGO} />
          <div className="fila-acciones separado-arriba">
            <button onClick={llenarBingo} title="Pone en las casillas vacías los regalos que más llegan (del Buscador)">Llenar con el Buscador</button>
            <button onClick={() => cambiarBingo({ casillas: Array(9).fill('') })}>Vaciar el cartón</button>
          </div>
          <div className="campos separado-arriba">
            <Campo etiqueta="Regalos por casilla:" tipo="number" min={1} max={100} valor={b.porCasilla} alCambiar={(v) => cambiarBingo({ porCasilla: v })} />
          </div>
          {nubeActiva() && b.premioLinea.trim() ? (
            <Casilla texto="Mandar el premio de cada línea a la Cola de retos" marcada={b.aCola} alCambiar={(v) => { cambiarBingo({ aCola: v }); if (v) void asegurarCola(); }} />
          ) : null}
          <Nota>Las casillas van de izquierda a derecha y de arriba abajo. Líneas: 3 filas, 3 columnas y 2 diagonales. La imagen y el nombre de cada regalo salen del Buscador de regalos. Una casilla vacía es libre: ya viene marcada.</Nota>
        </Tarjeta>
      ) : null}

      {mapa ? (
        <Tarjeta titulo={`Casillas del camino (${numero(casillasValidas)})`} ancha>
          <div className="lista-castigos">
            {m.casillas.map((c, i) => (
              // Las casillas no tienen id: se identifican por su posición en el camino.
              // eslint-disable-next-line react/no-array-index-key
              <div key={i} className="texto-fila casilla-mapa">
                <select value={c.tipo} aria-label={`Tipo de la casilla ${i + 1}`} onChange={(e) => cambiarMapa((x) => { const y = x.casillas[i]; if (y) y.tipo = e.target.value as TipoCasilla; })}>
                  {TIPOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </select>
                <input value={c.texto} maxLength={60} aria-label={`Casilla ${i + 1}`} onChange={(e) => cambiarMapa((x) => { const y = x.casillas[i]; if (y) y.texto = e.target.value; })} />
                <button type="button" aria-label={`Quitar la casilla ${i + 1}`} onClick={() => cambiarMapa((x) => { x.casillas.splice(i, 1); })}>✕</button>
              </div>
            ))}
          </div>
          <button type="button" className="enlace" disabled={m.casillas.length >= MAX_CASILLAS_MAPA} onClick={() => cambiarMapa((x) => { x.casillas.push({ tipo: 'r', texto: '' }); })}>
            + Agregar casilla
          </button>
          {nubeActiva() && m.casillas.some((c) => c.tipo !== 'p' && c.texto.trim()) ? (
            <Casilla
              texto="Mandar los retos y trampas a la Cola de retos al caer en ellos"
              marcada={m.aCola}
              alCambiar={(v) => { cambiarMapa((x) => { x.aCola = v; }); if (v) void asegurarCola(); }}
            />
          ) : null}
          <Nota>
            {`Hasta ${MAX_CASILLAS_MAPA} casillas, en orden desde la salida. Después de la última está el tesoro (el premio secreto). `
              + 'Si un regalo grande hace avanzar varias casillas, cuenta la casilla donde cae la ficha.'}
          </Nota>
        </Tarjeta>
      ) : null}

      <Tarjeta titulo={bingo ? 'Partida' : mapa ? 'Camino' : 'Bóveda'} ancha>
        <p className="nota sin-margen">{estado}</p>
        <div className="fila-acciones separado-arriba">
          <button
            className="principal"
            title={bingo ? 'Borra todas las marcas del cartón' : mapa ? 'La ficha vuelve a la salida y las monedas a 0' : 'Cierra la bóveda y pone el progreso en 0'}
            onClick={() => ordenar({ ronda: Date.now(), abierta: false }, bingo ? 'Cartón nuevo en OBS.' : mapa ? 'La ficha volvió a la salida en OBS.' : 'Bóveda cerrada y en 0 en OBS.')}
          >
            {bingo ? 'Cartón nuevo' : mapa ? 'Volver a la salida' : 'Cerrar y reiniciar'}
          </button>
          <button
            title={bingo ? 'Muestra el premio mayor aunque el cartón no esté lleno' : mapa ? 'Abre el tesoro aunque la ficha no haya llegado' : 'Abre la bóveda y revela el secreto aunque no se haya llegado a la meta'}
            onClick={() => ordenar({ abierta: true }, bingo ? 'Premio mayor abierto en OBS.' : mapa ? 'Tesoro abierto en OBS.' : 'Bóveda abierta en OBS.')}
          >
            {bingo ? 'Abrir el premio mayor' : mapa ? 'Abrir el tesoro' : 'Abrir ahora'}
          </button>
        </div>
        <Aviso aviso={aviso} />
        <Nota>
          Las órdenes llegan a OBS en uno o dos segundos. El progreso lo cuenta el widget en OBS, que es quien recibe los regalos:{' '}
          el panel no lo ve. Si OBS recarga la fuente, el progreso se conserva hasta que cierres y reinicies.
        </Nota>
      </Tarjeta>

      <Nota>
        Cada regalo suma precio × cantidad. TikTok casi nunca manda el precio: entonces cuenta como «Monedas de un regalo sin precio»{' '}
        (en Personalizar). El texto secreto no se muestra en pantalla hasta que la bóveda se abre.{' '}
        {`Tamaño recomendado de la fuente en OBS: ${bingo ? '1080 × 1080 (o 1200 × 700)' : '1200 × 400'}.`}
      </Nota>
    </>
  );
}
