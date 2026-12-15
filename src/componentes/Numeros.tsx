// =============================================================================
// componentes/Numeros.tsx — El número de una bailarina, encima de su foto (2026-12-14)
//
//   <div className={['icono', conNumeros(e.numeros) && 'con-numero'].join(' ')}>
//     …<Numeros numeros={e.numeros} />
//   </div>
//
// Va DENTRO del círculo que ya tiene cada competencia (el mismo que recibe <Fotos>) y se pinta
// encima de su borde de arriba. Un equipo de varias bailarinas lleva el número de cada una. Mide
// según ese círculo (unidades de contenedor: la clase con-numero), así sirve en cualquier widget.
// Es lo que el público escribe en el chat para unirse (ver src/nucleo/numeros.ts).
// Estilos: .numeros-bailarina en src/estilos/widget.css.
// =============================================================================

/** ¿Hay número que mostrar? (para que el widget ponga la clase con-numero). */
export const conNumeros = (numeros: readonly number[] | undefined): boolean => Boolean(numeros?.length);

export function Numeros({ numeros }: { numeros: readonly number[] }) {
  if (!numeros.length) return null;
  return (
    <span className="numeros-bailarina" data-n={Math.min(numeros.length, 4)} aria-label={`Escribe ${numeros.join(' o ')} en el chat`}>
      {numeros.slice(0, 4).map((n) => <span key={n} className="numero-bailarina">{n}</span>)}
    </span>
  );
}
