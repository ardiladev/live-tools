// =============================================================================
// componentes/Numeros.tsx — El número de una bailarina, encima de su foto (2026-12-14)
//
//   <div className={['icono', (numero || lider) && 'con-numero'].join(' ')}>
//     …<Numeros numeros={numero ? e.numeros : []} lider={lider} />
//   </div>
//
// Va DENTRO del círculo que ya tiene cada competencia (el mismo que recibe <Fotos>) y se pinta
// encima de su borde de arriba. Un equipo de varias bailarinas lleva el número de cada una. Mide
// según ese círculo (unidades de contenedor: la clase con-numero), así sirve en cualquier widget.
// Es lo que el público escribe en el chat para unirse (ver src/nucleo/numeros.ts).
// Con `lider`, además, una coronita en la esquina: va primera en la Liga de la semana
// (src/nucleo/liga.ts). Estilos: .numeros-bailarina y .lider-bailarina en src/estilos/widget.css.
// =============================================================================

/** ¿Hay número que mostrar? (para que el widget ponga la clase con-numero). */
export const conNumeros = (numeros: readonly number[] | undefined): boolean => Boolean(numeros?.length);

/** ¿Alguna de estas bailarinas es la líder de la semana? */
export const esLider = (bailarinas: readonly string[] | undefined, lider: string): boolean =>
  Boolean(lider && bailarinas?.includes(lider));

export function Numeros({ numeros, lider = false }: { numeros: readonly number[]; lider?: boolean }) {
  return (
    <>
      {numeros.length ? (
        <span className="numeros-bailarina" data-n={Math.min(numeros.length, 4)} aria-label={`Escribe ${numeros.join(' o ')} en el chat`}>
          {numeros.slice(0, 4).map((n) => <span key={n} className="numero-bailarina">{n}</span>)}
        </span>
      ) : null}
      {lider ? <span className="lider-bailarina" title="Líder de la semana" aria-label="Líder de la semana">♛</span> : null}
    </>
  );
}
