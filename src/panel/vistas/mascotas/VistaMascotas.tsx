// =============================================================================
// vistas/mascotas/VistaMascotas.tsx — Bailarinas → En pantalla → Mascotas de bailarinas
//
// Arriba, las bailarinas con su mascota tal como está hoy (los diamantes de verdad, leídos de
// Supabase cada 30 s); al tocar una se personaliza la suya. Después, las reglas y el widget.
// =============================================================================

import { useEffect, useState } from 'react';
import { Criatura } from '../../../componentes/criatura/Criatura';
import { nivelCriatura, nombreForma } from '../../../componentes/criatura/especies';
import { leerMascotas, nubeActiva } from '../../../nucleo/nube';
import { DESBLOQUEO, MAX_MASCOTAS, POR_EVOLUCION, totalesDe } from '../../../widgets/mascotas/config';
import { useBailarinasActivas } from '../../componentes/Bailarinas';
import { EditorCriatura } from '../../componentes/EditorCriatura';
import { EditorEstilo } from '../../componentes/EditorEstilo';
import { TarjetaWidget, type PruebaWidget } from '../../componentes/TarjetaWidget';
import { Campo, Casilla, Nota, numero, Segmentado, Tarjeta } from '../../componentes/ui';
import { ID_REGISTRO, type Bailarina } from '../../datos/bailarinas';
import { idNubeDe, useAjustesWidget, usarAlmacen } from '../../estado/almacen';
import { aspectoBailarina, enPantalla, ID, POR_DEFECTO, type AjustesMascotaBailarina } from './config';

const MODOS = [['to', 'Todas a la vez'], ['tu', 'Por turnos']] as const;

const regalo = (b: Bailarina, diamantes: number): PruebaWidget['evento'] => (usuario) => ({
  tipo: 'regalo', usuario, giftId: `prueba-${b.id}`, nombre: 'Regalo', cantidad: 1, diamantes, imagen: '',
});

/** Los diamantes de siempre de cada bailarina (null = todavía no se leyeron). */
function useDiamantes(registro: string): { totales: Record<string, number> | null; error: string } {
  const [r, setR] = useState<{ totales: Record<string, number> | null; error: string }>({ totales: null, error: '' });
  useEffect(() => {
    if (!registro || !nubeActiva()) return undefined;
    let vigente = true;
    const leer = (): void => {
      leerMascotas(registro).then(
        (filas) => { if (vigente) setR({ totales: totalesDe(filas), error: '' }); },
        (e: Error) => {
          if (vigente) {
            setR((antes) => ({
              ...antes,
              error: /leer_mascotas/i.test(e.message)
                ? 'Falta ejecutar supabase/mascotas.sql en Supabase (SQL Editor): sin eso, las mascotas no saben cuántos diamantes lleva cada bailarina y no salen en OBS.'
                : `No se pudieron leer los diamantes: ${e.message}`,
            }));
          }
        },
      );
    };
    leer();
    const t = setInterval(leer, 30000);
    return () => { vigente = false; clearInterval(t); };
  }, [registro]);
  return r;
}

export function VistaMascotas() {
  const [cfg, cambiarCfg] = useAjustesWidget(ID, POR_DEFECTO);
  const activas = useBailarinasActivas();
  const registro = usarAlmacen((e) => idNubeDe(e, ID_REGISTRO));
  const { totales, error } = useDiamantes(registro);
  const [elegida, setElegida] = useState('');

  const puesto = Math.max(0, activas.findIndex((b) => b.id === elegida));
  const b = activas[puesto];
  const suya = (b && cfg.mascotas?.[b.id]) || {};
  const cambiarSuya = (c: Partial<AjustesMascotaBailarina>): void => cambiarCfg((a) => {
    if (!b) return;
    a.mascotas ??= {};
    a.mascotas[b.id] = { ...a.mascotas[b.id], ...c };
  });
  const desbloqueo = Number(cfg.desbloqueo) >= 1 ? Number(cfg.desbloqueo) : DESBLOQUEO;
  const paso = Number(cfg.porEvolucion) >= 1 ? Number(cfg.porEvolucion) : POR_EVOLUCION;
  const visibles = enPantalla(cfg, activas);
  const pruebas: PruebaWidget[] = visibles.slice(0, 3).flatMap(({ b: x }, i) => (i === 0
    ? [{ texto: `+${numero(paso)} a ${x.nombre} (evoluciona)`, evento: regalo(x, paso) }, { texto: `+${numero(Math.ceil(paso / 10))} a ${x.nombre}`, evento: regalo(x, Math.ceil(paso / 10)) }]
    : [{ texto: `+${numero(paso)} a ${x.nombre}`, evento: regalo(x, paso) }]));

  if (!b) return <Nota>Primero registra a tus bailarinas en <a href="#/bailarinas">Bailarinas → Registro</a>.</Nota>;
  return (
    <>
      <Tarjeta titulo="La mascota de cada una" ancha>
        {error ? <div className="aviso error">{error}</div> : null}
        <div className="selector-criatura" role="group" aria-label="Bailarina">
          {activas.map((x, i) => {
            const d = (totales?.[x.id] || 0) + (Number(cfg.mascotas?.[x.id]?.extra) || 0);
            const n = nivelCriatura(d, desbloqueo, paso);
            const aspecto = aspectoBailarina(cfg, x.id, i);
            return (
              <button key={x.id} type="button" aria-pressed={x.id === b.id} onClick={() => setElegida(x.id)}>
                <Criatura aspecto={aspecto} etapa={n.etapa} estrellas={n.estrellas} progreso={n.progreso} quieta />
                <span>{x.nombre}</span>
                <small>{totales ? `${numero(Math.floor(d))} / ${numero(n.siguiente)}` : 'Sin datos aún'}</small>
                <small>{nombreForma(aspecto.es, n.etapa, n.estrellas)}</small>
              </button>
            );
          })}
        </div>
        <Nota>
          Diamantes de todos sus LIVE, según el <a href="#/bailarinas">Registro de bailarinas</a>. El Registro solo anota los regalos de quien se unió a una bailarina
          con su número en una competencia o un show, y todos los que llegan mientras una está al frente en la rotación de Zukaa. Los demás no cuentan.
        </Nota>
      </Tarjeta>

      <Tarjeta titulo={`Personalizar la de ${b.nombre}`} ancha>
        <div className="campos">
          <Campo etiqueta="Nombre de la mascota:" valor={suya.nombre ?? ''} maxLength={24} placeholder="Opcional" alCambiar={(v) => cambiarSuya({ nombre: v })} />
          <Campo etiqueta="Diamantes que ya tenía antes:" tipo="number" valor={suya.extra || ''} min={0} step={1000} placeholder="0" alCambiar={(v) => cambiarSuya({ extra: Math.max(0, v) })} />
        </div>
        <EditorCriatura key={b.id} conHuevo aspecto={aspectoBailarina(cfg, b.id, puesto)} alCambiar={(aspecto) => cambiarSuya({ aspecto })} />
        <Casilla texto={`Mostrar la mascota de ${b.nombre} en pantalla`} marcada={!suya.oculta} alCambiar={(v) => cambiarSuya({ oculta: !v })} />
      </Tarjeta>

      <TarjetaWidget
        id={ID}
        titulo="Mascotas de bailarinas"
        archivo="mascotas.html"
        forma={cfg.modo === 'tu' ? 'vertical' : 'cuadrado'}
        sinRecargar={['rg', 'ud', 'pe', 'mo', 'sg', 'ho', 'nd', 's', 'b']}
        campos={(
          <>
            <Campo etiqueta="Diamantes para desbloquearla:" tipo="number" valor={cfg.desbloqueo} min={1} step={10000} alCambiar={(v) => cambiarCfg((a) => { a.desbloqueo = v; })} />
            <Campo etiqueta="Diamantes para cada evolución:" tipo="number" valor={cfg.porEvolucion} min={1} step={10000} alCambiar={(v) => cambiarCfg((a) => { a.porEvolucion = v; })} />
          </>
        )}
        personalizar={(
          <>
            <Segmentado etiqueta="Cómo se ven" opciones={MODOS} valor={cfg.modo} alCambiar={(v) => cambiarCfg((a) => { a.modo = v; })} />
            {cfg.modo === 'tu' ? <div className="campos"><Campo etiqueta="Segundos de cada una:" tipo="number" valor={cfg.segundos} min={3} max={120} alCambiar={(v) => cambiarCfg((a) => { a.segundos = v; })} /></div> : null}
            <Casilla texto="Ocultar las que todavía son un huevo" marcada={cfg.ocultarHuevos} alCambiar={(v) => cambiarCfg((a) => { a.ocultarHuevos = v; })} />
            <Casilla texto="Mostrar las cifras de diamantes" marcada={cfg.cifras} alCambiar={(v) => cambiarCfg((a) => { a.cifras = v; })} />
            <Casilla texto="Sonido al nacer y al evolucionar" marcada={cfg.sonido} alCambiar={(v) => cambiarCfg((a) => { a.sonido = v; })} />
            <EditorEstilo id={ID} />
          </>
        )}
        pruebas={pruebas}
      />
      {!registro ? (
        <div className="aviso error">
          Todavía no está el Registro de bailarinas: copia su URL en <a href="#/bailarinas">Bailarinas → Registro</a> y pégala en LIVE Studio.
        </div>
      ) : null}
      <Nota>
        Tamaño recomendado de la fuente: 1080 × 600 con todas a la vez (hasta {MAX_MASCOTAS}) o 600 × 700 por turnos. Después de la quinta forma, cada{' '}
        {numero(paso)} diamantes le suman una estrella de ascensión.
      </Nota>
    </>
  );
}
