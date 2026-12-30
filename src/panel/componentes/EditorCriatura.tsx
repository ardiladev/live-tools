// =============================================================================
// panel/componentes/EditorCriatura.tsx — Armar una criatura: especie, colores y detalles
//
//   <EditorCriatura aspecto={aspecto} alCambiar={(a) => …} />
//
// Lo usan «Mascotas de bailarinas» y «Mascota del LIVE». Muestra todas sus evoluciones a la vez,
// así se ve cómo queda en cada forma. Dibujo y opciones: src/componentes/criatura/.
// Estilos: «Criaturas» en src/estilos/panel.css.
// =============================================================================

import { Criatura } from '../../componentes/criatura/Criatura';
import {
  ACCESORIOS, aspectoDe, DATOS_ESPECIE, ESPECIES, MAGIAS, nombreForma, OJOS, PIELES, type Aspecto, type Etapa,
} from '../../componentes/criatura/especies';
import { Campo, Segmentado } from './ui';

const COLORES = [['c1', 'Color del cuerpo:'], ['c2', 'Alas, crin y orejas:'], ['c3', 'Color de los ojos:'], ['c4', 'Color de la magia:']] as const;
const azar = <T,>(lista: readonly T[]): T => lista[Math.floor(Math.random() * lista.length)]!;

/** Un color al azar que se vea bien (saturado y ni muy claro ni muy oscuro). */
function colorAlAzar(): string {
  const h = Math.random() * 360;
  const s = 0.55 + Math.random() * 0.4;
  const l = 0.5 + Math.random() * 0.28;
  const canal = (n: number): string => {
    const k = (n + h / 30) % 12;
    const v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255).toString(16).padStart(2, '0');
  };
  return `#${canal(0)}${canal(8)}${canal(4)}`.toUpperCase();
}

export function EditorCriatura({ aspecto, alCambiar, conHuevo = false }: { aspecto: Aspecto; alCambiar: (a: Aspecto) => void; conHuevo?: boolean }) {
  const cambiar = (c: Partial<Aspecto>): void => alCambiar({ ...aspecto, ...c });
  const etapas: Etapa[] = conHuevo ? [0, 1, 2, 3, 4, 5] : [1, 2, 3, 4, 5];
  return (
    <div className="editor-criatura">
      <div className="evoluciones" role="group" aria-label="Sus evoluciones">
        {etapas.map((n) => (
          <figure key={n}>
            <Criatura aspecto={aspecto} etapa={n} progreso={0.7} />
            <figcaption>{nombreForma(aspecto.es, n)}</figcaption>
          </figure>
        ))}
      </div>

      <div className="selector-criatura" role="group" aria-label="Especie">
        {ESPECIES.map((es) => (
          <button key={es} type="button" aria-pressed={es === aspecto.es} title={DATOS_ESPECIE[es].evoluciona} onClick={() => { if (es !== aspecto.es) alCambiar({ ...aspectoDe(es), ac: aspecto.ac, oj: aspecto.oj }); }}>
            <Criatura aspecto={es === aspecto.es ? aspecto : aspectoDe(es)} etapa={3} quieta />
            <span>{DATOS_ESPECIE[es].nombre}</span>
          </button>
        ))}
      </div>
      <p className="nota">{`${DATOS_ESPECIE[aspecto.es].evoluciona}. Al cambiar de especie se ponen sus colores de fábrica; después cámbialos como quieras.`}</p>

      <div className="campos">
        {COLORES.map(([clave, etiqueta]) => (
          <Campo key={clave} etiqueta={etiqueta} tipo="color" valor={aspecto[clave]} alCambiar={(v) => cambiar({ [clave]: v })} />
        ))}
      </div>
      <div className="opciones-criatura">
        <Segmentado etiqueta="Piel" opciones={PIELES} valor={aspecto.mk} alCambiar={(v) => cambiar({ mk: v })} />
        <Segmentado etiqueta="Ojos" opciones={OJOS} valor={aspecto.oj} alCambiar={(v) => cambiar({ oj: v })} />
        <Segmentado etiqueta="Accesorio" opciones={ACCESORIOS} valor={aspecto.ac} alCambiar={(v) => cambiar({ ac: v })} />
        <Segmentado etiqueta="Magia" opciones={MAGIAS} valor={aspecto.pw} alCambiar={(v) => cambiar({ pw: v })} />
      </div>
      <div className="fila-acciones separado-arriba">
        <button
          type="button"
          onClick={() => cambiar({
            c1: colorAlAzar(), c2: colorAlAzar(), c3: colorAlAzar(), c4: colorAlAzar(),
            mk: azar(PIELES)[0], oj: azar(OJOS)[0], ac: azar(ACCESORIOS)[0], pw: azar(MAGIAS)[0],
          })}
        >
          Sorpréndeme
        </button>
        <button type="button" onClick={() => alCambiar(aspectoDe(aspecto.es))}>Colores de fábrica</button>
      </div>
    </div>
  );
}
