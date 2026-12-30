// =============================================================================
// widgets/duelo/luz/CapaLuz.tsx — El lienzo con los efectos iluminados (una sola capa para las dos mitades)
//
// Solo conecta React con MotorLuz. Si el motor no arranca o deja de poder, llama a `alFallar` y Duelo.tsx
// pone los efectos de siempre (Efectos.tsx).
// =============================================================================

import { useEffect, useRef } from 'react';
import type { Efecto } from '../config';
import { MotorLuz, type EstadoMitad } from './motorLuz';

export function CapaLuz({ efecto, mitades, alFallar }: {
  /** El efecto de esta ronda: se compila de antemano. */
  efecto: Efecto;
  mitades: readonly [EstadoMitad, EstadoMitad];
  alFallar: () => void;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const motor = useRef<MotorLuz | null>(null);

  useEffect(() => {
    if (!lienzo.current) return undefined;
    try {
      motor.current = new MotorLuz(lienzo.current, alFallar);
    } catch {
      alFallar();
    }
    return () => { motor.current?.destruir(); motor.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { motor.current?.preparar([efecto, 'victoria']); }, [efecto]);

  const [izq, der] = mitades;
  useEffect(() => { motor.current?.poner(0, izq); }, [izq.efecto, izq.color, izq.fuerza]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { motor.current?.poner(1, der); }, [der.efecto, der.color, der.fuerza]); // eslint-disable-line react-hooks/exhaustive-deps

  return <canvas ref={lienzo} className="capa-luz" aria-hidden="true" />;
}
