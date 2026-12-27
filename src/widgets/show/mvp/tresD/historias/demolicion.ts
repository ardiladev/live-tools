// widgets/show/mvp/tresD/historias/demolicion.ts — Historia del MVP: Demolición
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CHOQUE_S } from '../../repertorio';
import { azarDe, entra, type Escenario, frena, limitar, pista, type Taller, tenir, Y0 } from '../base';
import { cielo, escombros, esculpir, fbm, humo, juntar, malla, metal, piedra, reflejo, roca, tentaculo, terreno, type Trozo } from '../taller';
import { cadena, PISO, sale, TAU } from './comun';

export function demolicion({ tinte }: Taller): Escenario {
  const objeto = new THREE.Group();
  const PUM = 1.25;
  const Z = -240;
  const az = azarDe(83);
  const fondo = cielo({ arriba: 0x2a4a7a, abajo: 0xd89a6a, nubes: 0xd8b090, cuanto: 0.6, horizonte: 0.3 });
  // Muro: cada ladrillo es una pieza; los del centro salen volando.
  const LW = 118, LH = 56, NX = 13, NY = 31;
  const ladrillo = esculpir(new RoundedBoxGeometry(LW - 7, LH - 7, 74, 5, 6), (p) => (fbm(p.x / 17, p.y / 17, p.z / 17) - 0.5) * 7);
  const barro = tenir(tinte, piedra(0xffffff, { grano: 5, escala: 14, manchas: 0.5 }), 0.42, 0.05);
  const N = NX * NY;
  const muro = new THREE.InstancedMesh(ladrillo, barro, N);
  muro.castShadow = muro.receiveShadow = true;
  muro.frustumCulled = false;
  const ds = Array.from({ length: N }, (_, i) => {
    const f = Math.floor(i / NX), x = ((i % NX) - (NX - 1) / 2) * LW + (f % 2 ? LW / 2 : 0) - LW / 4, y = PISO + LH / 2 + f * LH;
    const r = Math.hypot(x, y - Y0), tono = 0.65 + az() * 0.5;
    muro.setColorAt(i, new THREE.Color(tono, tono * (0.85 + az() * 0.15), tono * 0.85));
    const vuela = r < 430 + (az() - 0.5) * 120;
    const fuerza = vuela ? 1 - r / 640 : 0;
    return { x, y, r, vuela, v: [(x / (r + 30)) * 900 * fuerza + (az() - 0.5) * 420, ((y - Y0) / (r + 30)) * 700 * fuerza + 200 + az() * 520, 500 + fuerza * 2300 * (0.5 + az() * 0.6)], w: [az() * 12 - 6, az() * 12 - 6, az() * 12 - 6], f: az() - 0.5 };
  });
  objeto.add(muro);
  objeto.add(malla(terreno(3600, 3900, 150, 170, (x, z) => (fbm(x / 90, z / 90) - 0.5) * 34), piedra(0x7a6e62, { grano: 8 }), 0, PISO - 6, -900));
  // Grúa y edificios al fondo (se ven por el hueco).
  for (let i = 0; i < 9; i++) { const h = 500 + az() * 900; objeto.add(malla(new RoundedBoxGeometry(170, h, 150, 2, 4), piedra(0x6a6a74, { escala: 60 }), (az() - 0.5) * 1700, PISO + h / 2, -1500 - az() * 700)); }
  // La bola y su cadena con esqueleto.
  const ALTO = 1500;
  const eje = new THREE.Group();
  eje.position.set(0, Y0 + ALTO, Z - 120);
  const bola = malla(esculpir(new THREE.IcosahedronGeometry(185, 40), (p) => (fbm(p.x / 60, p.y / 60, p.z / 60) - 0.5) * 12 - 9 * limitar((fbm(p.x / 34 + 5, p.y / 34, p.z / 34, 2) - 0.68) * 9)), metal(0x3a3e46, { roughness: 0.34, grano: 3, escala: 40 }), 0, -ALTO, 0);
  const aro = malla(new THREE.TorusGeometry(42, 12, 14, 36), metal(0x5a5e66), 0, -ALTO + 200, 0);
  const cable = cadena(ALTO - 210, 17, metal(0x5a5e66, { roughness: 0.4 }));
  eje.add(bola, aro, cable.objeto);
  objeto.add(eje);
  const varillas = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * TAU + 0.3;
    const c = tentaculo({ largo: 170 + az() * 100, r: () => 5.5, huesos: 6, tramos: 40, lados: 8, mat: metal(0x6a3a26, { roughness: 0.7 }), relieve: (_u, _a, y) => 1.6 * Math.sign(Math.sin(y / 4)) });
    c.objeto.position.set(Math.cos(a) * 490, Y0 + Math.sin(a) * 490, Z);
    c.objeto.rotation.z = a + Math.PI / 2;
    objeto.add(c.objeto);
    return c;
  });
  const polvo = humo(130, (_i, a) => { const q = a() * TAU, r = a() * 260; return { o: [Math.cos(q) * r, Y0 + Math.sin(q) * r, Z + 40], v: [Math.cos(q) * (300 + a() * 1200), Math.sin(q) * (300 + a() * 900), 200 + a() * 1500], nace: PUM + a() * 0.12, vida: 0.7 + a() * 0.9, tam: 120 + a() * 150 }; }, { color: 0x9a8270, roce: 3, opaco: 0.4 });
  const caido = humo(50, (_i, a) => ({ o: [(a() - 0.5) * 900, PISO + 20, Z + 200], v: [(a() - 0.5) * 700, 90, 200], nace: PUM + 0.35 + a() * 0.7, vida: 1 + a() * 1.2, tam: 150 + a() * 110 }), { color: 0x9a8472, opaco: 0.35, semilla: 6 });
  const cascajo = escombros(roca(15, 7, 2), barro, Array.from({ length: 130 }, (): Trozo => { const q = az() * TAU, r = az() * 250, v = 300 + az() * 1000; return { o: [Math.cos(q) * r, Y0 + Math.sin(q) * r, Z], v: [Math.cos(q) * v, Math.sin(q) * v + 260, 300 + az() * 2300], nace: PUM, s: 0.3 + az() * 1.2, giro: 18 }; }), { piso: PISO + 4 });
  const paso = juntar(objeto, fondo, reflejo(PISO - 2, { fuerza: 0.75, charcos: 1, olas: 2 }), caido, cascajo, polvo);
  const o = new THREE.Object3D();
  return {
    objeto, ambiente: 0.85, principal: 1,
    sol: { color: 0xffe0b8, pos: [-900, 1100, 1100] }, borde: { color: 0xffc890, fuerza: 0.8 },
    niebla: { color: 0x4a3828, densidad: 0.45, alto: PISO + 200, caida: 420 },
    pose: (t, _d, p) => sale(p, t, CHOQUE_S.demolicion, PUM + 0.18, [0, Y0, -900], { s: 0.6, cerca: 720, vueltas: 1.5 }),
    destello: (t) => (t < PUM ? undefined : { x: 0, y: Y0 + 60, z: Z - 330, color: 0xffd0a0, f: 2.6 * Math.exp(-(t - PUM) * 3) + 0.12 }),
    camara: (t) => ({ tiembla: t > PUM ? 36 * Math.exp(-(t - PUM) * 4) : [0.42, 0.84].reduce((s, g) => s + (t > g ? 10 * Math.exp(-(t - g) * 9) : 0), 0) }),
    paso(t, d) {
      // Dos golpes de aviso (el muro se comba) y el tercero lo rompe.
      const ang = pista(t, [[0, 0.5], [0.42, 0.045, entra], [0.62, 0.3, frena], [0.84, 0.03, entra], [1.02, 0.42, frena], [PUM, 0, entra], [PUM + 0.2, -0.3, frena], [PUM + 0.75, 0.5], [PUM + 1.5, 0.85]]);
      eje.rotation.x = ang;
      eje.visible = t < PUM + 1.2;
      cable.huesos.forEach((h, i) => { h.rotation.x = Math.sin(t * 13 - i * 0.6) * 0.004; });
      const comba = (t > 0.42 ? 26 : 0) * (1 - Math.exp(-(t - 0.42) * 30)) + (t > 0.84 ? 44 * (1 - Math.exp(-(t - 0.84) * 30)) : 0);
      const e = t - PUM;
      ds.forEach((b, i) => {
        const bulto = comba * Math.exp(-(b.r * b.r) / 62000);
        if (e > 0 && b.vuela) {
          const cae = (b.v[1]! + Math.sqrt(b.v[1]! ** 2 + 2 * 1900 * (b.y - PISO))) / 1900;
          const f = Math.min(e, cae + 0.05);
          const z = Z + bulto + b.v[2]! * f * (1 - 0.18 * f);
          o.position.set(b.x + b.v[0]! * f, Math.max(PISO + 16, b.y + b.v[1]! * f - 950 * f * f), z);
          o.rotation.set(b.w[0]! * f, b.w[1]! * f, b.w[2]! * f);
          o.scale.setScalar(z > 200 ? 1 - limitar((e - 0.55) / 0.3) : 1);
        } else {
          const onda = e > 0 ? Math.exp(-e * 5) * Math.sin(e * 40 - b.r / 60) * 9 : 0;
          o.position.set(b.x, b.y, Z + bulto + onda + (e > 0 && b.r < 580 ? 16 * b.f : 0));
          o.rotation.set(0, 0, e > 0 && b.r < 560 ? b.f * 0.16 : bulto * b.f * 0.002);
          o.scale.setScalar(1);
        }
        o.updateMatrix();
        muro.setMatrixAt(i, o.matrix);
      });
      muro.instanceMatrix.needsUpdate = true;
      varillas.forEach((c, k) => {
        c.objeto.visible = e > 0;
        c.huesos.forEach((h, i) => { h.rotation.x = 0.12 + 0.05 * Math.sin(k * 3 + i) + (e > 0 ? Math.exp(-e * 3) * Math.sin(e * 34 + k) * 0.12 : 0); });
      });
      paso(t, d);
    },
  };
}
