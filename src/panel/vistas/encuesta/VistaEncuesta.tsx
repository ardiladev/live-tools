// =============================================================================
// vistas/encuesta/VistaEncuesta.tsx — Juegos → Con el chat → Encuesta, trivia y sorteo
//
// Un widget (encuesta.html) con tres modos, elegidos arriba:
//   - Encuesta: pregunta, opciones (2 a 6) y reloj de la votación; opcional, regalos = votos.
//   - Trivia: lo mismo con la respuesta correcta marcada (se revela al terminar).
//   - Sorteo: cómo se entra (palabra clave y/o regalo), boletos extra por regalos, abrir o
//     cerrar inscripciones, «Sortear» y «Nuevo sorteo».
// Los votos y los inscritos los cuenta el widget en OBS (el panel no los ve).
// Secciones: 1. Vista · 2. Votación · 3. Sorteo
// =============================================================================

import type { Draft } from 'immer';
import type { EventoChat, EventoLike, EventoRegalo } from '../../../tipos/eventos';
import { LETRAS, MAX_OPCIONES } from '../../../widgets/encuesta/config';
import { EditorEstilo } from '../../componentes/EditorEstilo';
import { BotonesReloj, CampoDuracion, ListaRegalos, PanelReloj, useRelojDeRonda } from '../../componentes/piezasJuego';
import { TarjetaWidget, type PruebaWidget } from '../../componentes/TarjetaWidget';
import { Aviso, Campo, Casilla, Nota, Segmentado, Tarjeta, useAviso } from '../../componentes/ui';
import { nombreRegalo, useAjustesWidget, usarAlmacen } from '../../estado/almacen';
import { subir } from '../../estado/sincronizar';
import type { TextosReloj } from '../../piezas';
import { duracionDe, ID, POR_DEFECTO, type AjustesEncuesta } from './config';

type Cambiar = (receta: (a: Draft<AjustesEncuesta>) => void) => void;

const MODOS = [['encuesta', 'Encuesta'], ['trivia', 'Trivia'], ['sorteo', 'Sorteo']] as const;
const LISTA_REGALOS = 'regalos-encuesta';
const TEXTOS: TextosReloj = {
  listo: ['Lista: todavía no se vota', 'Abrir votación'],
  corre: ['Votación abierta: el chat vota', 'Abrir votación'],
  pausa: ['En pausa: los votos no cuentan', 'Reanudar'],
  fin: ['Votación cerrada', 'Nueva votación'],
};

let siguientePrueba = 0;
const chat = (texto: string) => (usuario: string): EventoChat => ({ tipo: 'chat', usuario: `${usuario} ${++siguientePrueba}`, texto });


// -----------------------------------------------------------------------------
// 1. Vista
// -----------------------------------------------------------------------------

export function VistaEncuesta() {
  const [cfg, cambiarCfg] = useAjustesWidget(ID, POR_DEFECTO);
  const sorteo = cfg.modo === 'sorteo';

  const pruebas: PruebaWidget[] = sorteo ? [
    { texto: 'Alguien entra (chat)', evento: chat(cfg.palabra || '!sorteo') },
    { texto: 'Alguien entra (regalo)', evento: (u): EventoRegalo => ({ tipo: 'regalo', usuario: `${u} ${++siguientePrueba}`, giftId: cfg.regalo && cfg.regalo !== '*' ? cfg.regalo : '5655', nombre: 'Regalo', cantidad: 1, diamantes: 10, imagen: '' }) },
  ] : [
    ...cfg.opciones.slice(0, 4).map((_, i) => ({ texto: `Voto ${LETRAS[i]}`, evento: chat(LETRAS[i] ?? 'A') })),
    { texto: 'Likes (no votan)', evento: (u): EventoLike => ({ tipo: 'like', usuario: u, cantidad: 10, total: 0, propios: 10 }) },
  ];

  return (
    <>
      <Tarjeta titulo="Modo" ancha>
        <Segmentado
          etiqueta="Qué se juega:"
          opciones={MODOS}
          valor={cfg.modo}
          alCambiar={(v) => { cambiarCfg((a) => { a.modo = v; a.ronda = Date.now(); a.reloj = { e: 'listo', fin: 0, r: 0 }; }); void subir(ID); }}
        />
        <Nota>
          {cfg.modo === 'encuesta' ? 'Encuesta: el chat vota escribiendo la letra de una opción (A, B, C…), su número o la opción misma, y las barras crecen en vivo. Sirve para que el público decida algo.'
            : cfg.modo === 'trivia' ? 'Trivia: como la encuesta, con una respuesta correcta. Al cerrar la votación se revela y se ve quién acertó primero. En la trivia vale la primera respuesta de cada persona.'
              : 'Sorteo: quien escribe la palabra clave (o envía el regalo elegido) entra; «Sortear» elige al ganador con una animación. Cada persona entra una sola vez.'}
        </Nota>
      </Tarjeta>

      <TarjetaWidget
        id={ID}
        titulo="Encuesta, trivia y sorteo"
        archivo="encuesta.html"
        forma="cuadrado"
        sinRecargar={['t', 'ro', 'ab', 'sr', 'pq', 'op', 'ok', 'cv', 'vr', 'pc', 'pg', 'tb', 'ti']}
        campos={<Campo etiqueta="Título (arriba; vacío = «Encuesta», «Trivia» o «Sorteo»):" valor={cfg.titulo} maxLength={40} alCambiar={(v) => cambiarCfg((a) => { a.titulo = v; })} />}
        personalizar={(
          <>
            <Casilla texto="Sonidos (votos, inscripciones y el sorteo)" marcada={cfg.sonido} alCambiar={(v) => cambiarCfg((a) => { a.sonido = v; })} />
            <EditorEstilo id={ID} />
          </>
        )}
        pruebas={pruebas}
      />

      {sorteo ? <OpcionesSorteo cfg={cfg} cambiarCfg={cambiarCfg} /> : <OpcionesVotacion cfg={cfg} cambiarCfg={cambiarCfg} />}

      <Nota>Tamaño recomendado de la fuente en OBS: 1080 × 1080 (o 1200 × 800). Los votos y los inscritos los cuenta el widget en OBS y se conservan si OBS recarga la fuente.</Nota>
    </>
  );
}


// -----------------------------------------------------------------------------
// 2. Encuesta y trivia: pregunta, opciones y reloj
// -----------------------------------------------------------------------------

function OpcionesVotacion({ cfg, cambiarCfg }: { cfg: AjustesEncuesta; cambiarCfg: Cambiar }) {
  const reloj = useRelojDeRonda({ id: ID, ajustes: cfg, cambiarAjustes: cambiarCfg, duracionS: duracionDe(cfg), textos: TEXTOS });
  const trivia = cfg.modo === 'trivia';
  return (
    <>
      <Tarjeta titulo="Votación" ancha>
        <PanelReloj reloj={reloj} />
        <div className="fila-acciones separado-arriba">
          <BotonesReloj reloj={reloj} />
          <button onClick={reloj.reiniciar} title="Detiene el reloj y borra todos los votos">Reiniciar</button>
        </div>
        <div className="campos separado-arriba">
          <CampoDuracion etiqueta="Duración (segundos):" valor={cfg.duracion} duracionS={duracionDe(cfg)} alCambiar={(v) => cambiarCfg((a) => { a.duracion = v; })} />
        </div>
        <Nota>Los votos solo cuentan con la votación abierta. «Nueva votación» (al terminar) y «Reiniciar» borran los votos.</Nota>
      </Tarjeta>

      <Tarjeta titulo={trivia ? 'Pregunta y respuestas' : 'Pregunta y opciones'} ancha>
        <div className="campos">
          <Campo etiqueta="Pregunta:" valor={cfg.pregunta} maxLength={120} alCambiar={(v) => cambiarCfg((a) => { a.pregunta = v; })} />
        </div>
        <div className="lista-castigos separado-arriba">
          {cfg.opciones.map((texto, i) => (
            // Las opciones se identifican por su letra (su posición).
            // eslint-disable-next-line react/no-array-index-key
            <div key={i} className={trivia ? 'texto-fila opcion-trivia' : 'texto-fila'}>
              {trivia ? (
                <input type="radio" name="correcta" checked={cfg.correcta === i} aria-label={`La correcta es la ${LETRAS[i]}`} onChange={() => cambiarCfg((a) => { a.correcta = i; })} />
              ) : null}
              <input value={texto} maxLength={60} aria-label={`Opción ${LETRAS[i]}`} placeholder={`Opción ${LETRAS[i]}`} onChange={(e) => cambiarCfg((a) => { a.opciones[i] = e.target.value; })} />
              <button
                type="button"
                aria-label={`Quitar la opción ${LETRAS[i]}`}
                disabled={cfg.opciones.length <= 2}
                onClick={() => cambiarCfg((a) => { a.opciones.splice(i, 1); if (a.correcta >= a.opciones.length) a.correcta = 0; })}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        <button type="button" className="enlace" disabled={cfg.opciones.length >= MAX_OPCIONES} onClick={() => cambiarCfg((a) => { a.opciones.push(''); })}>+ Agregar opción</button>
        {trivia ? <Nota>Marca la respuesta correcta con el círculo de la izquierda. En pantalla no se nota cuál es hasta que se cierra la votación.</Nota> : (
          <>
            <Casilla texto="Se puede cambiar el voto (vale el último mensaje de cada persona)" marcada={cfg.cambiarVoto} alCambiar={(v) => cambiarCfg((a) => { a.cambiarVoto = v; })} />
            <div className="campos">
              <Campo etiqueta="Votos extra con regalos: monedas por voto (0 = no):" tipo="number" min={0} step={10} valor={cfg.monedasPorVoto} alCambiar={(v) => cambiarCfg((a) => { a.monedasPorVoto = v; })} />
            </div>
          </>
        )}
        <Nota>{`Para votar, el chat escribe la letra (${cfg.opciones.map((_, i) => LETRAS[i]).join(', ')}), el número o la opción. Sin importar mayúsculas, tildes ni emojis.`}</Nota>
      </Tarjeta>
    </>
  );
}


// -----------------------------------------------------------------------------
// 3. Sorteo: cómo se entra, boletos y «Sortear»
// -----------------------------------------------------------------------------

function OpcionesSorteo({ cfg, cambiarCfg }: { cfg: AjustesEncuesta; cambiarCfg: Cambiar }) {
  const [aviso, avisar] = useAviso();
  const catalogo = usarAlmacen((e) => e.regalos);
  const modoRegalo = cfg.regalo === '*' ? 'cualquiera' : cfg.regalo ? 'uno' : 'no';
  const ordenar = (receta: (a: Draft<AjustesEncuesta>) => void, mensaje: string): void => {
    cambiarCfg(receta);
    void subir(ID);
    avisar(mensaje);
  };

  return (
    <>
      <Tarjeta titulo="Sorteo" ancha>
        <div className="fila-acciones">
          <button className="principal" onClick={() => ordenar((a) => { a.sortear = Date.now(); }, '¡Sorteando en OBS!')}>Sortear</button>
          <button onClick={() => ordenar((a) => { a.abierto = !a.abierto; }, cfg.abierto ? 'Inscripciones cerradas.' : 'Inscripciones abiertas.')}>
            {cfg.abierto ? 'Cerrar inscripciones' : 'Abrir inscripciones'}
          </button>
          <button title="Borra a los inscritos y al ganador" onClick={() => ordenar((a) => { a.ronda = Date.now(); a.sortear = 0; a.abierto = true; }, 'Sorteo nuevo: nadie inscrito.')}>Nuevo sorteo</button>
        </div>
        <Aviso aviso={aviso} />
        <Nota>
          «Sortear» elige al ganador entre los inscritos (con sus boletos) y lo muestra con una animación; después del sorteo ya no entra nadie hasta{' '}
          «Nuevo sorteo». El panel no ve a los inscritos: los cuenta el widget en OBS.
        </Nota>
      </Tarjeta>

      <Tarjeta titulo="Cómo se entra" ancha>
        <div className="campos">
          <Campo etiqueta="Palabra clave en el chat (vacío = no se entra por el chat):" valor={cfg.palabra} maxLength={30} alCambiar={(v) => cambiarCfg((a) => { a.palabra = v; })} />
        </div>
        <div className="separado-arriba">
          <Segmentado
            etiqueta="Entrar con un regalo:"
            opciones={[['no', 'No'], ['cualquiera', 'Cualquier regalo'], ['uno', 'Un regalo']] as const}
            valor={modoRegalo}
            alCambiar={(v) => cambiarCfg((a) => { a.regalo = v === 'cualquiera' ? '*' : v === 'uno' ? (a.regalo && a.regalo !== '*' ? a.regalo : '5655') : ''; })}
          />
        </div>
        {modoRegalo === 'uno' ? (
          <div className="campos separado-arriba">
            <Campo etiqueta="ID del regalo:" valor={cfg.regalo} inputMode="numeric" list={LISTA_REGALOS} alCambiar={(v) => cambiarCfg((a) => { a.regalo = v.trim(); })} />
            <p className="nota sin-margen">{nombreRegalo(catalogo[cfg.regalo]) || ''}</p>
          </div>
        ) : null}
        <ListaRegalos id={LISTA_REGALOS} />
        <div className="campos separado-arriba">
          <Campo etiqueta="Boletos extra: monedas por boleto (0 = todos con uno):" tipo="number" min={0} step={10} valor={cfg.monedasPorBoleto} alCambiar={(v) => cambiarCfg((a) => { a.monedasPorBoleto = v; })} />
        </div>
        <Nota>Con boletos extra, quien ya está inscrito suma un boleto por cada tantas monedas que regale: más boletos, más probabilidad de ganar.</Nota>
      </Tarjeta>
    </>
  );
}
