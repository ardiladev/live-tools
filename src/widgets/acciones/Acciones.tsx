// =============================================================================
// widgets/acciones/Acciones.tsx — Widget "Acciones" (acciones.html, 1080 × 1920)
//
// La imagen o GIF de la regla, su mensaje en una placa de cristal y, si lo pide, confeti a pantalla
// completa (las piezas de la «Lluvia de regalos» de las Alertas). Reglas en reglas.ts, fila en motor.ts.
// =============================================================================

import type { CSSProperties } from 'react';
import { PildoraEstado } from '../../componentes/PildoraEstado';
import { useMotor } from '../../hooks/useMotor';
import { useWidget } from '../../hooks/useWidget';
import { COLOR_LLUVIA, piezasLluvia } from '../alertas/reglasLluvia';
import { crearMotorAcciones } from './motor';
import '../alertas/lluvia.css';
import './acciones.css';

const TONOS = ['#FF5C8A', COLOR_LLUVIA, '#FFFFFF'];
const crear = () => crearMotorAcciones();

export function Acciones() {
  const [{ actual }, motor] = useMotor(crear);
  const widget = useWidget({ alConfig: motor.aplicarConfig, alEvento: motor.alEvento });

  return (
    <>
      {actual?.confeti ? <Confeti key={`c${actual.clave}`} clave={actual.clave} /> : null}
      <main className="escena-acciones" role="status" aria-live="polite">
        {actual ? (
          <div className="accion" key={actual.clave} style={{ '--duracion-accion': `${actual.duracionMs}ms` } as CSSProperties}>
            {actual.imagen ? <img className="accion-imagen" src={actual.imagen} alt="" /> : null}
            {actual.texto ? <div className="accion-texto cristal">{actual.texto}</div> : null}
          </div>
        ) : null}
      </main>
      <PildoraEstado widget={widget} />
    </>
  );
}

function Confeti({ clave }: { clave: number }) {
  return (
    <div className="lluvia">
      {piezasLluvia(clave).filter((p) => p.tipo === 'confeti').map((p, i) => (
        <span
          // eslint-disable-next-line react/no-array-index-key
          key={i}
          className="pieza"
          style={{
            left: `${p.x}%`,
            width: `${p.tamano}vmin`,
            height: `${p.tamano * 0.45}vmin`,
            background: TONOS[p.tono],
            animationDelay: `${p.retraso / 2}s`,
            animationDuration: `${p.duracion}s`,
            '--giro': `${p.giro}deg`,
            '--vaiven': `${p.vaiven}vw`,
          } as CSSProperties}
        />
      ))}
    </div>
  );
}
