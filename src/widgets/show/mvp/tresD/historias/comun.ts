// =============================================================================
// widgets/show/mvp/tresD/historias/comun.ts — Lo que comparten varias historias del MVP: el suelo, cómo sale la
// medalla hacia la cámara, el goteo de su borde, las cuevas y las cadenas
// =============================================================================

import * as THREE from 'three';
import { azarDe, entra, frena, limitar, mezcla, pista, type Pose, suave, Y0 } from '../base';
import { cresta, esculpir, fbm, malla, piedra, tentaculo, type V3 } from '../taller';

/** Altura del suelo en todas las historias. */
export const PISO = -640;
export const TAU = Math.PI * 2;

/** La medalla sale de `desde` en `t0`, pasa cerca de la cámara y queda en su sitio en el choque. */
export function sale(p: Pose, t: number, T: number, t0: number, desde: V3, o: { s?: number; arco?: number; cerca?: number; vueltas?: number } = {}): void {
  if (t < t0) {
    p.s = 0;
    return;
  }
  const k = limitar((t - t0) / (T - t0));
  if (k >= 1) return;
  p.x = mezcla(desde[0], 0, suave(k));
  p.y = mezcla(desde[1], Y0, frena(k)) + Math.sin(k * Math.PI) * (o.arco ?? 0);
  p.z = pista(k, [[0, desde[2]], [0.78, o.cerca ?? 620, suave], [1, 0, entra]]);
  p.s = mezcla(o.s ?? 0.5, 1, frena(k));
  p.ry = (1 - frena(k)) * TAU * (o.vueltas ?? 1.5);
  p.rx = Math.sin(k * Math.PI) * -0.45;
}

/** Gotas que escurren del borde de la medalla (lava o agua): cuelgan, se estiran y caen. */
export function goteo(mat: THREE.Material, n: number, dura: number): { objeto: THREE.Group; paso(d: number, p: { x: number; y: number }): void } {
  const objeto = new THREE.Group();
  const az = azarDe(n * 7);
  const gota = esculpir(new THREE.SphereGeometry(1, 20, 20), (v) => (v.y > 0 ? -0.55 * v.y : 0) + (fbm(v.x * 2, v.y * 2, v.z * 2, 2) - 0.5) * 0.15);
  const hilos = Array.from({ length: n }, (_, i) => {
    const a = Math.PI * (1.02 + ((i + 0.5) / n) * 0.96) + (az() - 0.5) * 0.1;
    const h = malla(gota, mat);
    const c = malla(gota, mat);
    objeto.add(h, c);
    return { h, c, x: Math.cos(a) * 268, y: Math.sin(a) * 268, r: 9 + az() * 13, l: 50 + az() * 130, ritmo: 0.8 + az() * 0.7, f: az() };
  });
  return {
    objeto,
    paso(d, p) {
      objeto.visible = d > 0.05;
      const queda = 1 - suave(limitar((d - dura) / 1.4));
      for (const g of hilos) {
        const crece = frena(limitar((d - g.f * 0.35) / 0.9)) * queda;
        const l = g.l * crece * (0.9 + 0.1 * Math.sin(d * 3 + g.f * 9)) + 1;
        g.h.position.set(p.x + g.x, p.y + g.y - l * 0.75, 8);
        g.h.scale.set(g.r * (0.4 + 0.6 * crece), l, g.r * (0.4 + 0.6 * crece));
        const e = (Math.max(0, d - 0.6) * g.ritmo + g.f) % 1;
        const cae = e * e * 1150;
        g.c.visible = d > 0.7 && queda > 0.1;
        g.c.position.set(p.x + g.x, p.y + g.y - l * 1.5 - cae, 8);
        g.c.scale.set(g.r * 0.62 * queda, g.r * (0.9 + e) * queda, g.r * 0.62 * queda);
      }
    },
  };
}

/** Pared o fondo de roca viva. */
export function cueva(color: number, z: number, semilla: number): THREE.Mesh {
  const g = esculpir(new THREE.PlaneGeometry(2600, 3000, 120, 140), (p) => {
    const borde = limitar((Math.abs(p.x) - 380) / 600) * 520;
    return borde + (cresta(p.x / 420 + semilla, p.y / 420, 3, 4) - 0.4) * 230 + (fbm(p.x / 90, p.y / 90, semilla) - 0.5) * 60;
  }, 0);
  return malla(g, piedra(color, { grano: 12, escala: 55 }), 0, 200, z);
}

/** Cadena o cable con esqueleto que cuelga de arriba. */
export function cadena(largo: number, r: number, mat: THREE.Material): ReturnType<typeof tentaculo> {
  const c = tentaculo({ largo, r: () => r, huesos: 12, tramos: Math.round(largo / 7), lados: 10, mat, relieve: (_u, a, y) => r * 0.75 * (Math.abs(Math.sin(y / 17)) * Math.abs(Math.cos(a)) + Math.abs(Math.cos(y / 17)) * Math.abs(Math.sin(a)) - 0.4) });
  c.objeto.rotation.x = Math.PI;
  return c;
}
