// widgets/show/mvp/tresD/historias/volcan.ts — Historia del MVP: Volcán
import * as THREE from 'three';
import { CHOQUE_S } from '../../repertorio';
import { azarDe, type Escenario, limitar, mezcla, suave, type Taller, Y0 } from '../base';
import {
  cielo, cresta, escombros, fbm, humo, juntar, malla, materia, piedra, reflejo, roca, tentaculo, terreno, type Trozo, type V3,
} from '../taller';
import { goteo, PISO, sale, TAU } from './comun';

export function volcan(_: Taller): Escenario {
  const objeto = new THREE.Group();
  const lavaF = { value: 0.3 };
  const Z = -1050;
  // La montaña: crestas y barrancos que bajan del cráter.
  const altura = (x: number, z: number) => {
    const r = Math.hypot(x, z * 1.05), a = Math.atan2(z, x);
    const barranco = cresta(Math.cos(a) * 2.6 + 5, Math.sin(a) * 2.6, r / 900, 4);
    const falda = 760 * Math.exp(-Math.max(0, r - 130) / 330);
    const boca = r < 150 ? -190 * (1 - (r / 150) ** 2) : 0;
    return falda * (0.8 + 0.32 * barranco) + boca + (fbm(x / 90, z / 90, 1, 4) - 0.5) * 90 * limitar(r / 180);
  };
  const monte = malla(terreno(3600, 4300, 260, 290, altura), piedra(0x4a3b38, { grano: 12, escala: 60, lava: 0xff3a06, lavaF, lavaY: [150, 620] }), 0, PISO - 60, Z);
  const lago = malla(new THREE.CircleGeometry(150, 40).rotateX(-Math.PI / 2), materia({ color: 0x2a0800, lava: 0xff5a10, lavaF: { value: 2.4 }, escala: 45 }), 0, PISO + 490, Z);
  const boca: V3 = [0, PISO + 600, Z];
  const fondo = cielo({ arriba: 0x0c0710, abajo: 0x5a1a10, nubes: 0x3a1a18, cuanto: 0.95 });

  // Palmeras con esqueleto: el temblor y la onda las doblan.
  const palmas = [-560, -400, 470, 610].map((x, i) => {
    const tr = tentaculo({ largo: 330 + i * 26, r: (u) => 17 - 8 * u, huesos: 8, tramos: 40, lados: 12, mat: piedra(0x3a2416, { escala: 12 }), relieve: (_u, _a, y) => 3 * Math.abs(Math.sin(y / 9)) });
    tr.objeto.position.set(x, PISO - 20, -260 - (i % 2) * 160);
    const hoja = materia({ color: 0x24401c, side: THREE.DoubleSide, sss: 0x6a8a18, sssF: 0.5 });
    for (let k = 0; k < 9; k++) {
      const h = tentaculo({ largo: 190, r: (u) => 20 * Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.08)) + 1, huesos: 5, tramos: 16, lados: 8, mat: hoja });
      h.objeto.scale.z = 0.18;
      h.objeto.position.y = (330 + i * 26) / 8;
      h.objeto.rotation.set(0, (k / 9) * TAU, 0.9 + (k % 3) * 0.25, 'YXZ');
      h.huesos.forEach((b) => { b.rotation.z = 0.24; });
      tr.huesos.at(-1)!.add(h.objeto);
    }
    objeto.add(tr.objeto);
    return tr;
  });

  const rocas = [1, 2, 3].map((s) => {
    const az = azarDe(s * 31);
    const ts: Trozo[] = Array.from({ length: 22 }, () => {
      const a = az() * TAU, v = 260 + az() * 620;
      return { o: boca, v: [Math.cos(a) * v, 1300 + az() * 1150, 300 + az() * 1500], nace: 1.0 + az() * 0.9, s: 0.35 + az() * 1.1, giro: 14 };
    });
    return escombros(roca(38, s, 3), piedra(0x2a1a17, { lava: 0xff4508, lavaF: { value: 1.5 }, escala: 26 }), ts, { grav: 1700, piso: PISO - 10 });
  });
  const fuente = humo(150, (_i, az) => ({ o: [(az() - 0.5) * 130, boca[1] - 60, Z], v: [(az() - 0.5) * 620, 1500 + az() * 2100, (az() - 0.2) * 700], nace: 1.0 + az() * 3.6, vida: 0.8 + az() * 0.8, tam: 80 + az() * 120 }), { fuego: 1.25, color: 0x1a0d0c, grav: -900, crece: 2.2, roce: 1.6 });
  const pluma = humo(120, (_i, az) => ({ o: [(az() - 0.5) * 150, boca[1], Z - 60], v: [(az() - 0.5) * 900, 1300 + az() * 1500, -100 - az() * 200], nace: 0.2 + az() * 4.6, vida: 2.4 + az() * 2, tam: 190 + az() * 210 }), { fuego: 0.35, color: 0x2c2224, crece: 3.6, roce: 1.3, semilla: 9 });
  const base = humo(46, (_i, az) => ({ o: [(az() - 0.5) * 1500, PISO, -500 + az() * 300], v: [(az() - 0.5) * 300, 60 + az() * 90, 60], nace: az() * 3, vida: 2.5 + az() * 2, tam: 200 + az() * 160 }), { color: 0x4a2c26, opaco: 0.4, semilla: 12 });
  const gotas = goteo(materia({ color: 0x541000, roughness: 0.3, lava: 0xff4a08, lavaF: { value: 1.9 }, escala: 0.7, emissive: 0xff3000, emissiveIntensity: 1.1 }), 13, 4.6);
  objeto.add(monte, lago, gotas.objeto);
  const paso = juntar(objeto, fondo, base, pluma, ...rocas, fuente, reflejo(PISO - 38, { fuerza: 0.5, charcos: 1, olas: 4 }));
  const pos = { x: 0, y: Y0 };
  return {
    objeto, ambiente: 0.5, principal: 0.55, rayos: 0.6,
    sol: { color: 0xffb08a, pos: [-900, 900, 900] }, borde: { color: 0xff6a24, fuerza: 1.5 },
    niebla: { color: 0x2a0f0a, densidad: 0.75, alto: PISO + 160, caida: 330 },
    pose(t, d, p) {
      sale(p, t, CHOQUE_S.volcan, 1.35, boca, { s: 0.35, arco: 520, cerca: 760, vueltas: 2 });
      pos.y = p.y;
      if (d > 0) p.rz = Math.sin(d * 1.3) * 0.02;
    },
    calor: (_t, d) => (d < 0 ? 1 : Math.exp(-d * 1.1) * 0.9),
    destello: (t) => ({ x: 0, y: boca[1] + 260, z: Z + 330, color: 0xff5a18, f: t < 1 ? 0.5 + t * 0.6 : 3.2 + Math.sin(t * 23) * 0.5 + 6 * Math.exp(-(t - 1) * 5) }),
    camara: (t, d) => ({ tiembla: d > 0 ? 2 : t < 1 ? 3 + t * 8 : 15 * Math.exp(-(t - 1) * 1.6), z: d < 0 ? (1 - suave(limitar(t / 1.2))) * 160 : 0 }),
    paso(t, d) {
      lavaF.value = mezcla(0.25, 1.35, limitar(t / 1.1));
      palmas.forEach(({ huesos }, i) => {
        const golpe = t > 1.05 ? Math.exp(-(t - 1.05) * 1.7) * Math.cos((t - 1.05) * 9) : 0;
        huesos.forEach((h, k) => { h.rotation.z = (i < 2 ? 1 : -1) * (0.02 + golpe * 0.13) + Math.sin(t * 2.3 + i + k * 0.4) * 0.014; });
      });
      gotas.paso(d, pos);
      paso(t, d);
    },
  };
}
