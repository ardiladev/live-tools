// =============================================================================
// vistas/alertas/OpcionesSonido.tsx — Sonidos propios y voz del chat (Alertas → Personalizar)
// =============================================================================

import { useEffect, useRef, useState } from 'react';
import { hayVoz } from '../../../nucleo/voz';
import { Aviso, Campo, Casilla, Deslizador, Nota, useAviso, type OpcionesSelect } from '../../componentes/ui';
import { POR_DEFECTO_VOZ, vozDe, type AjustesAlertas, type AjustesVozPanel, type TipoAlerta } from './config';
import { elegirSonido, quitarSonido, subirSonidosPendientes } from './subirSonidos';

const TIPOS: ReadonlyArray<readonly [TipoAlerta, string]> = [['regalo', 'Regalos'], ['follow', 'Nuevos seguidores'], ['share', 'Compartidos']];
const porcentaje = (v: number): string => `${Math.round(v * 100)} %`;

type Cambiar = (receta: (a: AjustesAlertas) => void) => void;

export function SonidosPropios({ cfg, cambiarCfg }: { cfg: AjustesAlertas; cambiarCfg: Cambiar }) {
  const [aviso, avisar] = useAviso(12000);
  const archivo = useRef<HTMLInputElement>(null);
  const tipoElegido = useRef<TipoAlerta>('regalo');
  const subirPendientes = (): Promise<void> =>
    subirSonidosPendientes().then((error) => { if (error) avisar(error, { error: true }); });

  // Al abrir la vista, se suben los que hayan quedado pendientes.
  useEffect(() => { void subirPendientes(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function alElegir(elegido: File | undefined): Promise<void> {
    if (!elegido) return;
    try {
      await elegirSonido(tipoElegido.current, elegido);
      avisar('Sonido listo. Pruébalo con los botones de la vista previa.');
      await subirPendientes();
    } catch (e) {
      avisar((e as Error).message, { error: true });
    }
  }

  return (
    <div className="opciones-conteo">
      <h3 className="subtitulo">Sonidos propios</h3>
      <input ref={archivo} type="file" accept="audio/*" hidden aria-label="Archivo de sonido" onChange={(e) => { void alElegir(e.target.files?.[0]); e.target.value = ''; }} />
      {TIPOS.map(([tipo, titulo]) => {
        const sonido = cfg.sonidos?.[tipo];
        return (
          <div key={tipo} className="fila-acciones sin-margen">
            <span>{titulo}: <b>{sonido ? sonido.nombre : 'el de siempre'}</b></span>
            <button type="button" aria-label={`Elegir sonido para ${titulo}`} onClick={() => { tipoElegido.current = tipo; archivo.current?.click(); }}>{sonido ? 'Cambiar…' : 'Elegir sonido…'}</button>
            {sonido ? <button type="button" aria-label={`Quitar el sonido de ${titulo}`} onClick={() => quitarSonido(tipo)}>Quitar</button> : null}
          </div>
        );
      })}
      {Object.keys(cfg.sonidos || {}).length ? (
        <Deslizador etiqueta="Volumen de tus sonidos" valor={cfg.volumenSonidos ?? 1} min={0} max={1} paso={0.05} formato={porcentaje} alCambiar={(v) => cambiarCfg((a) => { a.volumenSonidos = v; })} />
      ) : null}
      <Aviso aviso={aviso} />
      <Nota className="sin-margen">MP3, WAV, OGG o M4A de hasta 300 KB (unos 15 segundos en MP3). Necesitan la casilla «Sonido» encendida.</Nota>
    </div>
  );
}

/** Las voces de este PC (el navegador las entrega un momento después de cargar). */
function useVoces(): SpeechSynthesisVoice[] {
  const [voces, setVoces] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!hayVoz()) return undefined;
    const leer = (): void => setVoces(speechSynthesis.getVoices());
    leer();
    speechSynthesis.addEventListener('voiceschanged', leer);
    return () => speechSynthesis.removeEventListener('voiceschanged', leer);
  }, []);
  return voces;
}

export function VozDelChat({ cfg, cambiarCfg }: { cfg: AjustesAlertas; cambiarCfg: Cambiar }) {
  const voz = vozDe(cfg);
  const cambiar = (cambios: Partial<AjustesVozPanel>): void =>
    cambiarCfg((a) => { a.voz = { ...POR_DEFECTO_VOZ, ...(a.voz || {}), ...cambios }; });
  // Solo las instaladas en el PC: las que Chrome trae de internet no existen dentro de OBS.
  const voces = useVoces().filter((v) => v.localService).sort((a, b) => Number(/^es/i.test(b.lang)) - Number(/^es/i.test(a.lang)) || a.name.localeCompare(b.name));
  const opciones: OpcionesSelect = [
    ['', 'Automática (en español)'],
    ...voces.map((v) => [v.name, `${v.name} (${v.lang})`] as const),
    ...(voz.nombreVoz && !voces.some((v) => v.name === voz.nombreVoz) ? [[voz.nombreVoz, `${voz.nombreVoz} (no está en este PC)`] as const] : []),
  ];
  return (
    <div className="opciones-conteo">
      <h3 className="subtitulo">Voz del chat</h3>
      <Casilla texto="Leer los mensajes del chat en voz alta" marcada={voz.activa} alCambiar={(v) => cambiar({ activa: v })} />
      {voz.activa ? (
        <>
          <div className="campos">
            <Campo etiqueta="Voz:" tipo="select" opciones={opciones} valor={voz.nombreVoz} alCambiar={(v) => cambiar({ nombreVoz: v })} />
            <Campo etiqueta="Leer solo si empieza por (vacío = todos):" valor={voz.prefijo} maxLength={12} placeholder="!" alCambiar={(v) => cambiar({ prefijo: v })} />
            <Campo etiqueta="Máximo de letras por mensaje:" tipo="number" min={20} max={300} valor={voz.maximo} alCambiar={(v) => cambiar({ maximo: v })} />
          </div>
          <Deslizador etiqueta="Velocidad" valor={voz.velocidad} min={0.5} max={2} paso={0.1} formato={(v) => `${v.toFixed(1)}×`} alCambiar={(v) => cambiar({ velocidad: v })} />
          <Deslizador etiqueta="Volumen de la voz" valor={voz.volumen} min={0} max={1} paso={0.05} formato={porcentaje} alCambiar={(v) => cambiar({ volumen: v })} />
          <Casilla texto="Decir quién escribe" marcada={voz.conNombre} alCambiar={(v) => cambiar({ conNombre: v })} />
          <Campo etiqueta="No leer mensajes con estas palabras (separadas por comas):" valor={voz.bloqueadas} maxLength={2000} alCambiar={(v) => cambiar({ bloqueadas: v })} />
        </>
      ) : null}
      <Nota className="sin-margen">
        No se leen los mensajes que son solo números (los votos de las competencias), emojis o enlaces. Si el chat va muy rápido, se
        salta los más viejos. <b>En OBS</b>, deja sin marcar «Controlar audio a través de OBS» en la fuente de las alertas (si no, la voz no
        suena) y transmite el audio del escritorio: por ahí sale la voz.
      </Nota>
    </div>
  );
}
