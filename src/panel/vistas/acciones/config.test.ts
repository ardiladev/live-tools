// Pruebas de la configuración de las Acciones: qué reglas llegan al widget y con qué código de regalo.
import { describe, expect, it } from 'vitest';
import type { EstadoPanel } from '../../../tipos/panel';
import { normalizarReglas, reglasPara } from '../../../widgets/acciones/reglas';
import { estadoInicial } from '../../estado/almacen';
import { configAcciones, eventoDePrueba, ID, reglaNueva, validarAcciones, type ReglaAjustes } from './config';

const con = (reglas: ReglaAjustes[], cambios: Partial<EstadoPanel> = {}): EstadoPanel =>
  ({ ...estadoInicial(), widgets: { [ID]: { reglas } }, ...cambios });
const deRegalo: ReglaAjustes = { ...reglaNueva('regalo'), giftId: '5655' };
const deComando: ReglaAjustes = { ...reglaNueva('comando'), comando: '!baile' };

describe('configAcciones', () => {
  it('solo manda las encendidas y completas', () => {
    const estado = con([deRegalo, deComando, { ...deRegalo, id: 'x', activa: false }, reglaNueva('regalo')]);
    expect(configAcciones(estado).rg?.map((r) => r.i)).toEqual([deRegalo.id, deComando.id]);
  });

  it('si el regalo cambió de código, usa el actual', () => {
    const estado = con([deRegalo], { regalos: { 777: { giftId: '777', nombre: 'Rose', idsAnteriores: ['5655'] } } });
    expect(configAcciones(estado).rg?.[0]).toMatchObject({ g: '777', gn: 'Rose' });
  });

  it('el evento de prueba dispara su propia regla', () => {
    for (const r of [{ ...deRegalo, minimo: 5 }, deComando]) {
      const reglas = normalizarReglas(configAcciones(con([r])).rg);
      expect(reglasPara(reglas, eventoDePrueba(r, {}, 'Ana')).map((x) => x.id)).toEqual([r.id]);
    }
  });

  it('avisa si no cabe en Supabase', () => {
    const larga = { ...deComando, imagen: `https://a.co/${'x'.repeat(1500)}` };
    expect(validarAcciones(con([deComando]))).toBe('');
    expect(validarAcciones(con(Array.from({ length: 12 }, (_, i) => ({ ...larga, id: String(i) }))))).not.toBe('');
  });
});
