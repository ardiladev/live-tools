// widgets/show/mvp/tresD/historias/forja.ts — Historia del MVP: Forja
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CHOQUE_S } from '../../repertorio';
import { entra, type Escenario, frena, limitar, mezcla, oro, pista, suave, type Taller, Y0 } from '../base';
import { anillos, cresta, esculpir, fbm, humo, juntar, malla, materia, metal, piedra, reflejo, tentaculo, terreno } from '../taller';
import { cadena, cueva, goteo, PISO, sale, TAU } from './comun';

export function forja(_: Taller): Escenario {
  const objeto = new THREE.Group();
  const Z = -330;
  const MESA = PISO + 330;
  const golpes = [0.95, 1.3, 1.65];
  objeto.add(cueva(0x3a2c28, -1250, 4));
  objeto.add(malla(terreno(3600, 3900, 120, 140, (x, z) => 9 * Math.max(0, 1 - Math.abs((((x + 9000) % 190) - 95) / 95) * 1.05) - 9 + (fbm(x / 70, z / 70) - 0.5) * 16), piedra(0x3a3436, { grano: 6 }), 0, PISO, -900));
  // Yunque esculpido y tronco.
  const hierro = metal(0x4a4c52, { roughness: 0.45, grano: 3, escala: 26 });
  objeto.add(malla(esculpir(new THREE.CylinderGeometry(150, 175, 210, 48, 20), (p) => 9 * cresta(Math.atan2(p.x, p.z) * 4, p.y / 160) - 5), piedra(0x4a2c18, { escala: 26 }), 0, PISO + 100, Z));
  const yunque = malla(esculpir(new RoundedBoxGeometry(430, 150, 190, 18, 14), (p) => (fbm(p.x / 40, p.y / 40, p.z / 40) - 0.5) * 7), hierro, 0, MESA - 75, Z);
  const g = yunque.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < g.count; i++) {
    const y = g.getY(i), k = Math.abs(y) < 62 ? 0.62 + 0.38 * (y / 62) ** 2 : 1;
    g.setXYZ(i, g.getX(i) * k, y, g.getZ(i) * k);
  }
  yunque.geometry.computeVertexNormals();
  objeto.add(yunque, malla(anillos([[0, 82, 26, 60, 0], [90, 56, 22, 40, 4], [190, 24, 14, 18, 12], [250, 4, 3, 3, 18]], 32).rotateY(Math.PI / 2), hierro, 205, MESA - 30, Z));

  // El crisol, su chorro de oro y el molde.
  const lavaF = { value: 1.6 };
  const fundido = materia({ color: 0x3a1400, roughness: 0.25, lava: 0xff9a20, lavaF, escala: 16, emissive: 0xff5a08, emissiveIntensity: 0.7 });
  const crisol = new THREE.Group();
  crisol.add(malla(new THREE.LatheGeometry([[0, -120], [70, -116], [106, -60], [118, 40], [128, 90], [110, 92], [98, 40], [88, -50], [0, -96]].map(([x, y]) => new THREE.Vector2(x, y)), 48), metal(0x3a3230, { side: THREE.DoubleSide, roughness: 0.6, grano: 5 })));
  crisol.add(malla(new THREE.CircleGeometry(100, 40).rotateX(-Math.PI / 2), fundido, 0, 52, 0));
  objeto.add(crisol);
  const chorro = malla(new THREE.CylinderGeometry(9, 15, 1, 20, 12).translate(0, -0.5, 0), fundido);
  objeto.add(chorro);
  const masa = malla(esculpir(new THREE.CylinderGeometry(118, 124, 30, 64, 4), (p) => (fbm(p.x / 30, p.y / 30, p.z / 30) - 0.5) * 9), fundido, 0, MESA + 14, Z);
  objeto.add(masa);

  // El martillo y el brazo mecánico (con esqueleto) que lo mueve.
  const martillo = new THREE.Group();
  martillo.add(malla(esculpir(new RoundedBoxGeometry(150, 190, 150, 12, 18), (p) => (fbm(p.x / 34, p.y / 34, p.z / 34) - 0.5) * 6), metal(0x6a6e78, { roughness: 0.3 }), 0, 95, 0));
  martillo.add(malla(new THREE.TorusGeometry(82, 11, 12, 48).rotateX(Math.PI / 2), oro({ roughness: 0.3 }), 0, 130, 0));
  const brazo = tentaculo({ largo: 900, r: (u) => 42 - 12 * u, huesos: 6, tramos: 90, lados: 20, mat: metal(0x5a4038, { roughness: 0.4 }), relieve: (_u, _a, y) => 7 * Math.sign(Math.sin(y / 22)) });
  brazo.objeto.position.y = 180;
  martillo.add(brazo.objeto);
  objeto.add(martillo);
  const cadenas = [-430, -330, 360, 470].map((x, i) => {
    const c = cadena(620 + i * 90, 10, metal(0x4a4648, { roughness: 0.5 }));
    c.objeto.position.set(x, 1150, -700 + i * 60);
    objeto.add(c.objeto);
    return c;
  });
  // Horno al fondo.
  objeto.add(malla(new THREE.CircleGeometry(190, 40), materia({ color: 0x1a0600, lava: 0xff6a14, lavaF: { value: 0.8 }, escala: 60, emissive: 0xff3a04, emissiveIntensity: 0.35 }), 350, 60, -1130), malla(new THREE.TorusGeometry(205, 46, 16, 40), piedra(0x4a3a34), 350, 60, -1110));

  const chispas = golpes.map((t0, i) => humo(120, (_i, a) => { const q = a() * TAU, v = 500 + a() * 1700; return { o: [0, MESA + 34, Z], v: [Math.cos(q) * v, 200 + a() * 1500, Math.sin(q) * v + 300], nace: t0, vida: 0.5 + a() * 0.7, tam: 8 + a() * 13 }; }, { fuego: 3, grav: -2300, crece: 0.4, roce: 0.8, semilla: 30 + i }));
  const vapor = humo(60, (_i, a) => ({ o: [(a() - 0.5) * 260, MESA + 20, Z], v: [(a() - 0.5) * 500, 400 + a() * 600, 100 + a() * 200], nace: 1.75 + a() * 1.2, vida: 1.2 + a() * 1.3, tam: 110 + a() * 110 }), { color: 0x7a6a66, fuego: 0.25, opaco: 0.5 });
  const pavesas = humo(100, (_i, a) => ({ o: [(a() - 0.5) * 900, PISO + a() * 800, -900 + a() * 1000], v: [(a() - 0.5) * 160, 130 + a() * 260, 60], nace: a() * 5.5 - 0.5, vida: 1.6 + a() * 1.5, tam: 6 + a() * 8 }), { fuego: 2.4, crece: 0.6, roce: 0.4, semilla: 2 });
  const gota = goteo(fundido, 9, 1.6);
  objeto.add(gota.objeto);
  const paso = juntar(objeto, reflejo(PISO + 5, { fuerza: 0.55, charcos: 1 }), pavesas, vapor, ...chispas);
  const pos = { x: 0, y: Y0 };
  const golpe = (t: number) => Math.max(0, ...golpes.map((g0) => (t > g0 ? Math.exp(-(t - g0) * 9) : 0)));
  return {
    objeto, ambiente: 0.5, principal: 0.6, rayos: 0.7,
    sol: { color: 0xffb888, pos: [-700, 1100, 1100] }, borde: { color: 0xff7a2a, fuerza: 1.3 },
    niebla: { color: 0x2a140c, densidad: 0.6, alto: PISO + 300, caida: 500 },
    pose(t, _d, p) {
      sale(p, t, CHOQUE_S.forja, 1.78, [0, MESA + 60, Z], { s: 0.46, arco: 60, cerca: 480, vueltas: 1 });
      if (t < 2.1 && t >= 1.78) p.rx = -Math.PI / 2 * (1 - suave(limitar((t - 1.78) / 0.32)));
      pos.y = p.y;
    },
    calor: (_t, d) => (d < 0 ? 1.5 : 1.5 * Math.exp(-d * 0.9)),
    destello: (t) => ({ x: 0, y: MESA + 170, z: Z + 160, color: 0xff8a30, f: 0.9 + Math.sin(t * 17) * 0.12 + golpe(t) * 2.4 }),
    camara: (t) => ({ tiembla: golpe(t) * 20, z: pista(t, [[0, -420], [1.7, -380], [2.4, 0]]), y: pista(t, [[0, -170], [1.7, -170], [2.4, 0]]) }),
    paso(t, d) {
      // Vierte el oro hasta 0,8 s y se va.
      const v = pista(t, [[0, 0.5], [0.2, 1.25], [0.68, 1.25], [0.85, 0]]);
      crisol.position.set(pista(t, [[0.7, -150], [1.05, -900, entra]]), MESA + 470, Z);
      crisol.rotation.z = -v;
      const corre = limitar((t - 0.1) / 0.14) - limitar((t - 0.68) / 0.12);
      chorro.visible = corre > 0.02;
      chorro.position.set(-26, MESA + 500, Z);
      chorro.scale.set(corre * (1 + 0.1 * Math.sin(t * 40)), 480 * limitar((t - 0.1) / 0.14), corre);
      masa.visible = t < 1.84;
      masa.scale.set(limitar((t - 0.2) / 0.55), 1 + golpe(t) * -0.35, limitar((t - 0.2) / 0.55));
      let y = MESA + 1000;
      for (const g0 of golpes) {
        const e = t - g0;
        if (e > -0.17 && e <= 0) y = mezcla(MESA + 420, MESA + 24, entra(1 + e / 0.17));
        else if (e > 0 && e < 0.18) y = mezcla(MESA + 24, MESA + 420, frena(e / 0.18));
      }
      if (t < golpes[0]! - 0.17) y = mezcla(MESA + 1200, MESA + 420, suave(limitar((t - 0.5) / 0.28)));
      if (t > golpes[2]! + 0.18) y = mezcla(MESA + 420, MESA + 1500, entra(limitar((t - golpes[2]! - 0.18) / 0.4)));
      martillo.position.set(0, y, Z);
      brazo.huesos.forEach((h, i) => { h.rotation.z = Math.sin(t * 9 - i * 0.7) * 0.03; });
      cadenas.forEach((c, k) => c.huesos.forEach((h, i) => { h.rotation.z = Math.sin(t * 2.2 + k * 2 - i * 0.3) * 0.016 + golpe(t) * 0.02 * Math.sin(t * 40 + i); }));
      gota.paso(d, pos);
      paso(t, d);
    },
  };
}
