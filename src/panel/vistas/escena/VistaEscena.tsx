// =============================================================================
// vistas/escena/VistaEscena.tsx — Superposiciones → Escena → Escena única
//
// UNA sola URL (escena.html) para varias dinámicas a la vez:
//   1. La URL (se copia una vez y se pone a pantalla completa en LIVE Studio / OBS).
//   2. Qué dinámicas van: casillas por grupo. Apagar una no olvida dónde estaba.
//   3. El editor: la escena real de fondo y un marco por dinámica para arrastrar y redimensionar;
//      al lado, la elegida (posición exacta, capa, ocultar, apagar) y la consola de pruebas.
// Cada dinámica se configura en su vista de siempre: la escena usa esa misma configuración.
// =============================================================================

import { useEffect, useRef, useState, type RefObject } from 'react';
import type { EventoLive } from '../../../tipos/eventos';
import { nubeActiva } from '../../../nucleo/nube';
import { BotonAnular } from '../../componentes/BotonAnular';
import { urlObs } from '../../componentes/TarjetaWidget';
import { Aviso, Campo, Casilla, Icono, Nota, Segmentado, Tarjeta, useAviso } from '../../componentes/ui';
import { faltaConexion } from '../../estado/acceso';
import { asegurarIdNube, obtener, usarAlmacen } from '../../estado/almacen';
import { configDe, subir, useEstadoNube, validarDe } from '../../estado/sincronizar';
import { DINAMICAS, GRUPOS_ESCENA } from './catalogo';
import {
  ajustesEscena, apagar, cambiarCapa, cambiarLienzo, capasEncendidas, encender, fijarCaja, ID_ESCENA, ocultar,
} from './config';
import type { Lienzo as FormaLienzo } from './geometria';
import { Lienzo } from './Lienzo';

const ARCHIVO = 'escena.html';
const OPCIONES_LIENZO = [['vertical', 'Vertical 9:16'], ['horizontal', 'Horizontal 16:9']] as const;

/** Pruebas para toda la escena: cada evento le llega a todas las dinámicas encendidas. */
const PRUEBAS: Array<{ texto: string; evento: (n: string) => EventoLive }> = [
  { texto: 'Regalo (rosa)', evento: (n) => ({ tipo: 'regalo', usuario: n, giftId: '5655', nombre: 'Rose', cantidad: 1, diamantes: 1, imagen: '' }) },
  { texto: 'Regalo de 100', evento: (n) => ({ tipo: 'regalo', usuario: n, giftId: '0', nombre: 'Regalo de prueba', cantidad: 1, diamantes: 100, imagen: '' }) },
  { texto: '15 likes', evento: (n) => ({ tipo: 'like', usuario: n, cantidad: 15, total: 0, propios: 15 }) },
  { texto: 'Escribe «1»', evento: (n) => ({ tipo: 'chat', usuario: n, texto: '1' }) },
  { texto: 'Seguidor', evento: (n) => ({ tipo: 'follow', usuario: n }) },
  { texto: 'Compartido', evento: (n) => ({ tipo: 'share', usuario: n }) },
];

export function VistaEscena() {
  const estado = usarAlmacen((e) => e);
  const ajustes = ajustesEscena(estado);
  const encendidas = capasEncendidas(ajustes);
  const [seleccion, setSeleccion] = useState('');
  const elegida = encendidas.find(([id]) => id === seleccion)?.[1];
  const previa = useRef<HTMLIFrameElement>(null);

  // Con cambios en vivo, la escena tiene su identificador fijo (va en su URL): se crea al mostrarla.
  useEffect(() => { if (nubeActiva()) asegurarIdNube(ID_ESCENA); }, []);

  // Problemas de configuración de las encendidas (no llegan a la escena hasta corregirlos).
  const problemas = encendidas
    .map(([id]) => [id, validarDe(id, estado)] as const)
    .filter(([, p]) => p);

  return (
    <>
      <FilaEscena />

      <Tarjeta titulo="Qué dinámicas van en la escena" ancha>
        <div className="grupos-escena">
          {GRUPOS_ESCENA.map((g) => (
            <fieldset key={g.titulo} className="grupo-escena">
              <legend>{g.titulo}</legend>
              {g.dinamicas.map((d) => {
                const capa = ajustes.capas[d.id];
                const activa = Boolean(capa?.activa);
                return (
                  <div key={d.id} className="fila-dinamica">
                    <Casilla
                      texto={activa && capa?.oculta ? `${d.titulo} (oculta)` : d.titulo}
                      marcada={activa}
                      alCambiar={(v) => {
                        if (v) { encender(d.id); setSeleccion(d.id); } else apagar(d.id);
                      }}
                    />
                    <a className="enlace mini" href={`#/${d.id}`} title={`Ajustes de ${d.titulo}`}>Ajustes</a>
                  </div>
                );
              })}
            </fieldset>
          ))}
        </div>
        <Nota>
          Cada dinámica usa los ajustes de su propia vista (los cambios llegan solos a la escena).
          {' '}<b>Ocultar</b> (al elegirla en la pantalla de abajo): no se ve pero sigue contando. <b>Apagar</b> (quitar la palomita): sale de la escena; al volver a encenderla
          aparece donde la dejaste. El progreso (puntos, reloj, daño…) se guarda como siempre, pero lo que estaba en el aire
          (una ruleta girando, un combo a medias) se pierde al apagarla.
        </Nota>
        {problemas.length ? (
          <div className="aviso error" role="status">
            {problemas.map(([id, p]) => <div key={id}>{`${DINAMICAS.get(id)?.titulo || id}: ${p}`}</div>)}
          </div>
        ) : null}
      </Tarjeta>

      <Tarjeta titulo="Acomodar" ancha>
        <div className="campos">
          <Segmentado<FormaLienzo> etiqueta="Pantalla del LIVE:" opciones={OPCIONES_LIENZO} valor={ajustes.lienzo} alCambiar={cambiarLienzo} />
        </div>
        <div className={`editor-escena ${ajustes.lienzo}`}>
          <div className="monitor">
            <Lienzo forma={ajustes.lienzo} seleccion={seleccion} alElegir={setSeleccion} previa={previa} />
          </div>
          <div className="lado-escena">
            {elegida ? (
              <Elegida id={seleccion} />
            ) : (
              <Nota className="sin-margen">
                {encendidas.length
                  ? 'Toca una dinámica en la pantalla para elegirla: arrástrala para moverla y estírala desde sus bordes. Las flechas del teclado la mueven de a poco (con Mayús, de a 5 %). Los bordes se pegan solos al centro y a las orillas; con Alt apretado, no.'
                  : 'Enciende una dinámica arriba para verla aquí.'}
              </Nota>
            )}
            <ConsolaPruebas previa={previa} />
          </div>
        </div>
      </Tarjeta>
    </>
  );
}

// -----------------------------------------------------------------------------
// La URL de la escena
// -----------------------------------------------------------------------------

function FilaEscena() {
  const estado = usarAlmacen((e) => e);
  const nube = useEstadoNube(ID_ESCENA);
  const [aviso, avisar] = useAviso();
  const campo = useRef<HTMLInputElement>(null);
  const url = urlObs(ARCHIVO, ID_ESCENA, estado, configDe(ID_ESCENA, estado));

  async function copiar(): Promise<void> {
    const falta = faltaConexion(obtener().conexion);
    if (falta) {
      avisar(falta, { error: true });
      return;
    }
    if (!nubeActiva()) {
      avisar('La escena única necesita los cambios en vivo (Supabase).', { error: true });
      return;
    }
    if (!(await subir(ID_ESCENA))) {
      avisar('No se pudo guardar la escena en Supabase. Revisa tu conexión e inténtalo de nuevo.', { error: true });
      return;
    }
    try {
      await navigator.clipboard.writeText(urlObs(ARCHIVO, ID_ESCENA, obtener(), configDe(ID_ESCENA)));
      avisar('URL copiada. Pégala en una fuente de navegador a pantalla completa.');
    } catch {
      campo.current?.select();
      avisar('Selecciona la URL y cópiala con Ctrl+C.');
    }
  }

  return (
    <Tarjeta titulo="Escena única" ancha>
      <Nota className="sin-margen">
        Una sola fuente de navegador para todas las dinámicas: la copias una vez y desde aquí eliges cuáles se ven y dónde.
        Además, usa <b>una sola conexión</b> con el LIVE (las fuentes sueltas abren una cada una).
      </Nota>
      <div className="fila-url separado-arriba">
        <input ref={campo} readOnly aria-label="URL de la escena única" value={url} />
        <button className="copiar" onClick={() => { void copiar(); }}><Icono nombre="enlace" />Copy URL</button>
      </div>
      <div className={`estado-nube ${nube.tipo}`} role="status" hidden={!nubeActiva()}>
        {nube.mensaje || 'Cambios en vivo: copia esta URL una sola vez; lo que cambies aquí llega solo a la escena.'}
      </div>
      <BotonAnular id={ID_ESCENA} avisar={avisar} />
      <Aviso aviso={aviso} />
      <Nota>
        En LIVE Studio u OBS: fuente de navegador del tamaño de tu pantalla (1080 × 1920 en vertical o 1920 × 1080 en
        horizontal), encima de la cámara. <b>Quita las fuentes sueltas</b> de las dinámicas que pongas aquí: si quedan las dos,
        cuentan doble (y el Registro anotaría dos veces cada regalo).
      </Nota>
    </Tarjeta>
  );
}

// -----------------------------------------------------------------------------
// La dinámica elegida
// -----------------------------------------------------------------------------

function Elegida({ id }: { id: string }) {
  const capa = usarAlmacen((e) => ajustesEscena(e).capas[id]);
  if (!capa) return null;
  const titulo = DINAMICAS.get(id)?.titulo || id;
  const campo = (etiqueta: string, clave: 'x' | 'y' | 'an' | 'al') => (
    <Campo
      etiqueta={etiqueta}
      tipo="number"
      min={0}
      max={100}
      step={0.5}
      valor={capa[clave]}
      alCambiar={(v) => fijarCaja(id, { x: capa.x, y: capa.y, an: capa.an, al: capa.al, [clave]: v })}
    />
  );
  return (
    <div className="elegida-escena">
      <h3 className="subtitulo">{titulo}</h3>
      <div className="campos cuatro">
        {campo('Izquierda (%):', 'x')}
        {campo('Arriba (%):', 'y')}
        {campo('Ancho (%):', 'an')}
        {campo('Alto (%):', 'al')}
      </div>
      <div className="fila-acciones">
        <button type="button" onClick={() => cambiarCapa(id, 'frente')}>Al frente</button>
        <button type="button" onClick={() => cambiarCapa(id, 'arriba')}>Subir</button>
        <button type="button" onClick={() => cambiarCapa(id, 'abajo')}>Bajar</button>
        <button type="button" onClick={() => cambiarCapa(id, 'fondo')}>Al fondo</button>
      </div>
      <div className="fila-acciones">
        <button type="button" aria-pressed={capa.oculta} onClick={() => ocultar(id, !capa.oculta)}>{capa.oculta ? 'Mostrar' : 'Ocultar'}</button>
        <button type="button" onClick={() => apagar(id)}>Quitar de la escena</button>
        <a className="enlace" href={`#/${id}`}>Ir a sus ajustes</a>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Consola de pruebas (a la escena de la vista previa: nunca se conecta al LIVE ni guarda nada)
// -----------------------------------------------------------------------------

function ConsolaPruebas({ previa }: { previa: RefObject<HTMLIFrameElement | null> }) {
  const [nombre, setNombre] = useState('Valentina');
  const probar = (evento: EventoLive): void => {
    previa.current?.contentWindow?.postMessage({ tipo: 'simular', evento }, location.origin);
  };
  return (
    <div className="pruebas consola-escena">
      <label>
        Nombre para las pruebas
        <input value={nombre} aria-label="Nombre para las pruebas" onChange={(e) => setNombre(e.target.value)} />
      </label>
      <div className="fila">
        {PRUEBAS.map((p, i) => (
          <button key={p.texto} type="button" className={i === 0 ? 'principal' : ''} onClick={() => probar(p.evento(nombre || 'Espectador'))}>{p.texto}</button>
        ))}
      </div>
      <Nota className="sin-margen">Cada prueba le llega a todas las dinámicas de la vista previa, como un evento real. La vista previa nunca se conecta al LIVE ni guarda nada.</Nota>
    </div>
  );
}
