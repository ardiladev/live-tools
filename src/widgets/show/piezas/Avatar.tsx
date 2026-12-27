// =============================================================================
// widgets/show/piezas/Avatar.tsx — Foto redonda (bailarina o espectador) y la corona del show
//
// Port de aurea-tools (apps/web/src/comun/Avatar.tsx). La foto de una bailarina llega por su id
// (`fotoId`, la busca useFotos como en los demás juegos); la de un espectador, por su URL de TikTok.
// Sin foto (o si no carga), sus iniciales sobre un color.
// =============================================================================

import { useId, useState, type CSSProperties } from 'react';
import { useFotos } from '../../../hooks/useFotos';
import { hash, iniciales } from '../motor/formato';

interface Props {
  nombre: string;
  /** URL de la foto (espectadores: la de TikTok). */
  foto?: string | undefined;
  /** Id de la foto de una bailarina (useFotos). */
  fotoId?: string | undefined;
  /** Color de fondo de las iniciales; si no hay, sale uno estable del nombre. */
  color?: string | undefined;
  tam: number;
  borde?: string;
  grosor?: number;
  className?: string;
}

/** La foto de una bailarina por su id ('' mientras no llega). */
function useFotoBailarina(fotoId: string | undefined): string {
  const fotos = useFotos(fotoId ? [fotoId] : []);
  return fotoId ? (fotos[fotoId] ?? '') : '';
}

export function Avatar({ nombre, foto, fotoId, color, tam, borde = '#fff', grosor = 3, className }: Props) {
  const [fallo, setFallo] = useState<string | null>(null);
  const deBailarina = useFotoBailarina(fotoId);
  const src = deBailarina || foto || '';
  const tono = hash(nombre) % 360;
  const fondo = color ?? `linear-gradient(160deg, hsl(${tono} 70% 62%), hsl(${(tono + 40) % 360} 45% 32%))`;
  const usarFoto = Boolean(src) && fallo !== src;
  return (
    <div
      className={`avatar ${className ?? ''}`}
      style={{ width: tam, height: tam, border: `${grosor}px solid ${borde}`, background: usarFoto ? '#2a1a3a' : fondo }}
    >
      {usarFoto ? (
        <img src={src} alt="" referrerPolicy="no-referrer" draggable={false} onError={() => setFallo(src)} />
      ) : (
        <span style={{ fontSize: Math.round(tam * 0.36) }}>{iniciales(nombre)}</span>
      )}
    </div>
  );
}

export function Corona({ ancho, className, style }: { ancho: number; className?: string; style?: CSSProperties }) {
  const id = `corona${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg viewBox="0 0 30 22" width={ancho} height={(ancho * 22) / 30} className={className} style={style} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF0B8" />
          <stop offset="1" stopColor="#E3A23A" />
        </linearGradient>
      </defs>
      <path d="M2 19 L4 6 L10 12 L15 2 L20 12 L26 6 L28 19 Z" fill={`url(#${id})`} stroke="#8a5a10" strokeWidth="1" />
      <rect x="2" y="18" width="26" height="3" rx="1" fill="#D8932B" />
    </svg>
  );
}
