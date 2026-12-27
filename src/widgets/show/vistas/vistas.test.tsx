// @vitest-environment jsdom
// Las vistas que miran el show de OBS (retorno y serie) se pintan con un show de verdad del motor.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Serie } from './EnVivo';
import { Motor } from '../motor/motor';
import { Retorno } from './Retorno';

function showDePrueba(formato: 'rondas' | 'elim') {
  const m = new Motor({ config: {
    formato,
    rondas: 2,
    mvp: false,
    dur: { pausa: 2, prep: 1, ronda: 10, valida: 2, mvp: 4, podio: 5, remontada: 10 },
    bailarinas: [
      { id: 'a', nombre: 'Ana', color: '#ff0000', numero: 3 },
      { id: 'b', nombre: 'Bea', color: '#00ff00', numero: 8 },
      { id: 'c', nombre: 'Caro', color: '#0000ff', numero: 5 },
    ],
  } });
  m.iniciarShow(0);
  m.evento({ tipo: 'chat', persona: { uid: 'u1', apodo: 'Leo' }, texto: '8', t: 500 }, 500);
  m.evento({ tipo: 'regalo', persona: { uid: 'u1', apodo: 'Leo' }, giftId: '1', unidades: 1, monedas: 40, t: 4_000 }, 4_000);
  m.tick(16_000);
  return m.publico(16_000).show;
}

describe('vistas en vivo', () => {
  it('la pantalla de retorno muestra la fase y a las bailarinas', () => {
    const html = renderToStaticMarkup(<Retorno show={showDePrueba('rondas')} t={16_000} />);
    expect(html).toContain('Bea');
    expect(html).toContain('Ana');
    expect(renderToStaticMarkup(<Retorno show={null} t={0} />)).not.toBe('');
  });

  it('la serie de la noche ordena por serie y muestra lo que sumó cada una', () => {
    const html = renderToStaticMarkup(<Serie show={showDePrueba('rondas')} />);
    expect(html).toContain('SERIE DE LA NOCHE');
    expect(html.indexOf('Bea')).toBeLessThan(html.indexOf('Ana'));
    expect(html).toContain('#8');
    expect(renderToStaticMarkup(<Serie show={showDePrueba('elim')} />)).toContain('ACUMULADO DEL SHOW');
    expect(renderToStaticMarkup(<Serie show={null} />)).toContain('Todavía no hay un show');
  });
});
