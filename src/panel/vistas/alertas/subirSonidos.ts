// =============================================================================
// vistas/alertas/subirSonidos.ts — Elegir, subir y quitar los sonidos propios de las alertas
//
// Al elegir un archivo: se comprueba que el navegador lo pueda tocar, se deja una copia en este
// navegador (la vista previa suena al instante) y se sube a Supabase para el widget en OBS. Si la
// subida falla, queda pendiente (`subido` en falso) y se reintenta al volver a la vista.
// =============================================================================

import { guardarSonidoLocal, MAX_BYTES_SONIDO, olvidarSonidoLocal, sonidoLocal } from '../../../nucleo/sonidosPropios';
import { borrarSonido, guardarSonido, idAleatorio, nubeActiva } from '../../../nucleo/nube';
import { asegurarIdNube, asegurarSecreto, cambiarWidget, obtener } from '../../estado/almacen';
import { subir } from '../../estado/sincronizar';
import { ID, POR_DEFECTO, type AjustesAlertas, type TipoAlerta } from './config';

const sonidosActuales = () => (obtener().widgets[ID] as Partial<AjustesAlertas> | undefined)?.sonidos || {};

function leerArchivo(archivo: File): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result));
    lector.onerror = () => rechazar(new Error('No se pudo leer el archivo.'));
    lector.readAsDataURL(archivo);
  });
}

function comprobarQueSuena(datos: string): Promise<void> {
  return new Promise((resolver, rechazar) => {
    const audio = new Audio();
    audio.oncanplaythrough = () => resolver();
    audio.onerror = () => rechazar(new Error('El navegador no puede reproducir ese archivo. Prueba con un MP3.'));
    audio.src = datos;
  });
}

/** Pone `archivo` como sonido de ese tipo de alerta. Lanza un error con el motivo si no se puede usar. */
export async function elegirSonido(tipo: TipoAlerta, archivo: File): Promise<void> {
  if (archivo.size > MAX_BYTES_SONIDO) {
    throw new Error(`Ese archivo pesa ${Math.ceil(archivo.size / 1024)} KB y el máximo es ${MAX_BYTES_SONIDO / 1024} KB. Recórtalo o guárdalo como MP3.`);
  }
  const datos = await leerArchivo(archivo);
  if (!/^data:audio\/[a-z0-9.+-]+;base64,/.test(datos)) throw new Error('Ese archivo no es un sonido (MP3, WAV, OGG o M4A).');
  await comprobarQueSuena(datos);
  const id = idAleatorio();
  if (!guardarSonidoLocal(id, datos)) throw new Error('El almacenamiento de este navegador está lleno: no se pudo guardar el sonido.');
  const anterior = sonidosActuales()[tipo]?.id;
  cambiarWidget(ID, POR_DEFECTO, (a) => {
    a.sonidos = { ...(a.sonidos || {}), [tipo]: { id, nombre: archivo.name.slice(0, 60), subido: false } };
  });
  olvidar(anterior);
}

export function quitarSonido(tipo: TipoAlerta): void {
  const anterior = sonidosActuales()[tipo]?.id;
  cambiarWidget(ID, POR_DEFECTO, (a) => { delete a.sonidos?.[tipo]; });
  olvidar(anterior);
}

/** Borra un sonido que ya no se usa (si falla en Supabase, solo ocupa lugar). */
function olvidar(id: string | undefined): void {
  if (!id) return;
  olvidarSonidoLocal(id);
  if (!nubeActiva() || !obtener().nube.ids[ID]) return;
  borrarSonido(asegurarIdNube(ID), asegurarSecreto(), id).catch(() => {});
}

let subiendo: Promise<string> = Promise.resolve('');

/** Sube los sonidos pendientes (de a uno, en orden). Devuelve el error, o ''. */
export function subirSonidosPendientes(): Promise<string> {
  subiendo = subiendo.then(subirAhora);
  return subiendo;
}

async function subirAhora(): Promise<string> {
  const pendientes = Object.entries(sonidosActuales()).filter(([, s]) => s && !s.subido);
  if (!nubeActiva() || !pendientes.length) return '';
  try {
    // Supabase solo acepta sonidos de un widget que ya existe: primero se guarda su configuración.
    if (!(await subir(ID))) throw new Error('no se pudo guardar la configuración en Supabase');
    for (const [tipo, s] of pendientes) {
      const datos = sonidoLocal(s.id);
      if (!datos) throw new Error(`este navegador ya no tiene el archivo «${s.nombre}»: elígelo de nuevo`);
      await guardarSonido(asegurarIdNube(ID), asegurarSecreto(), s.id, datos);
      cambiarWidget(ID, POR_DEFECTO, (a) => {
        const actual = a.sonidos?.[tipo as TipoAlerta];
        if (actual?.id === s.id) actual.subido = true;
      });
    }
    return '';
  } catch (e) {
    const mensaje = (e as Error).message;
    return /could not find the function/i.test(mensaje)
      ? 'El sonido ya suena aquí, pero todavía no en OBS: falta ejecutar supabase/sonidos.sql en Supabase (una sola vez).'
      : `El sonido todavía no llegó a OBS: ${mensaje}. Se reintenta al volver a esta sección.`;
  }
}
