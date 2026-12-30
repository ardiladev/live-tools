// Pruebas de la configuración de las alertas: sonidos propios y voz del chat.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../../estado/almacen';
import { configAlertas, POR_DEFECTO, validarAlertas, type AjustesAlertas } from './config';

const estado = (cambios: Partial<AjustesAlertas> = {}) => ({ ...estadoInicial(), widgets: { alertas: { ...POR_DEFECTO, ...cambios } } });

describe('Configuración de las alertas', () => {
  it('sin sonidos ni voz, es la de siempre', () => {
    expect(Object.keys(configAlertas(estado()))).toEqual(['ev', 'min', 'd', 's']);
  });

  it('manda el id de cada sonido y los ajustes de la voz', () => {
    expect(configAlertas(estado({
      sonidos: { follow: { id: 'abcdefgh', nombre: 'x.mp3', subido: false } },
      voz: { activa: true, bloqueadas: 'uno, , dos', prefijo: ' ! ' },
    }))).toMatchObject({ sp: { follow: 'abcdefgh' }, sv: 1, vz: { p: '!', n: 1, mx: 120, bl: ['uno', 'dos'] } });
  });

  it('con la voz encendida vale no alertar ningún evento', () => {
    const eventos = { regalo: false, follow: false, share: false };
    expect(validarAlertas(estado({ eventos }))).not.toBe('');
    expect(validarAlertas(estado({ eventos, voz: { activa: true } }))).toBe('');
  });
});
