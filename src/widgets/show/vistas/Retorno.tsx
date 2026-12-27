// =============================================================================
// widgets/show/vistas/Retorno.tsx — show.html?vista=retorno: pantalla de retorno para la TV del estudio
//
// Port de aurea-tools (apps/web/src/show/Retorno.tsx). Letra grande para que las bailarinas sigan
// el show sin mirar el celular. Mira el show que corre en OBS (Realtime, ver EnVivo.tsx): no anota
// nada ni se conecta al LIVE.
// =============================================================================

import { Avatar } from '../piezas/Avatar';
import { fmt, reloj } from '../motor/formato';
import type { ShowVista } from '../motor/motor';

export function Retorno({ show: visto, t }: { show: ShowVista | null; t: number }) {
  const show = visto && !visto.fase.terminado ? visto : null;
  if (!show) {
    return (
      <div className="retorno">
        <div className="ret-espera">Esperando el show…</div>
      </div>
    );
  }
  const f = show.fase;
  const restante = f.pausado ? f.restante : Math.max(0, f.fin - t);
  const activas = show.bailarinas.filter((b) => b.activa);
  const porPuntos = [...activas].sort((a, b) => b.puntos - a.puntos || a.numero - b.numero);
  const frente = porPuntos[0] && porPuntos[0].puntos > 0 && porPuntos[0].puntos !== porPuntos[1]?.puntos ? porPuntos[0] : null;
  const ultima =
    show.formato === 'elim'
      ? [...activas].sort((a, b) => a.acumulado - b.acumulado || b.numero - a.numero)[0]
      : porPuntos[porPuntos.length - 1];
  const reto = show.reto;
  const b = reto ? show.bailarinas.find((x) => x.id === reto.b) : null;
  const titulo: Record<string, string> = {
    pausa: 'PAUSA',
    prep: '¡PREPÁRENSE!',
    ronda: f.final ? 'FINAL' : `RONDA ${f.n}`,
    taps: 'RONDA DE TAPS',
    remontada: 'REMONTADA',
    repechaje: 'REPECHAJE',
    valida: 'VALIDANDO',
    confirma: 'CONFIRMANDO',
    resultado: 'RESULTADO',
    mvp: 'MVP',
    podio: 'PODIO',
  };
  const max = Math.max(1, ...activas.map((x) => x.puntos));
  return (
    <div className="retorno">
      <div className="ret-arriba">
        <div className="ret-fase">{titulo[f.tipo]}</div>
        {show.multiplicador && <div className="ret-x">x{show.multiplicador.x} · {reloj(show.multiplicador.hasta - t)}</div>}
      </div>
      <div className="ret-reloj">{f.pausado ? 'EN PAUSA' : reloj(restante)}</div>
      {reto && b ? (
        <div className="ret-reto">
          <Avatar nombre={b.nombre} fotoId={b.fotoId} color={b.color} tam={180} borde={b.color} grosor={8} />
          <div>
            <div className="ret-grande">
              #{b.numero} {b.nombre.toUpperCase()} {f.juego === 'remontada' ? 'SOLA EN ESCENA' : 'EN REPECHAJE'}
            </div>
            <div className="ret-medio">
              VA {fmt(reto.puntos)} · META {fmt(reto.meta)} · FALTAN {fmt(Math.max(0, reto.meta - reto.puntos))}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="ret-lineas">
            <div className="ret-grande">{frente ? `AL FRENTE: #${frente.numero} ${frente.nombre.toUpperCase()}` : 'VAN PAREJAS'}</div>
            {ultima && activas.length > 2 && (
              <div className="ret-medio ret-ultima">
                {show.formato === 'elim' ? 'EN PELIGRO' : 'VA ÚLTIMA'}: #{ultima.numero} {ultima.nombre.toUpperCase()}
              </div>
            )}
          </div>
          <div className="ret-barras">
            {activas.map((x) => (
              <div key={x.id} className="ret-barra">
                <span className="ret-n" style={{ background: x.color }}>
                  {x.numero}
                </span>
                <span className="ret-nombre">{x.nombre}</span>
                <span className="ret-pista">
                  <i style={{ width: `${(x.puntos / max) * 100}%`, background: x.color }} />
                </span>
                <span className="ret-puntos">{fmt(x.puntos)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
