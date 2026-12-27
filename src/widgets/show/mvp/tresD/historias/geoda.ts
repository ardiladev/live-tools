// widgets/show/mvp/tresD/historias/geoda.ts — Historia del MVP: Geoda (meteorito de cristal)
import * as THREE from 'three';
import { CHOQUE_S } from '../../repertorio';
import { azarDe, type Escenario, frena, limitar, mezcla, pista, type Taller, tenir } from '../base';
import {
  cielo, cresta, escombros, esculpir, fbm, humo, juntar, malla, materia, piedra, reflejo, roca, tentaculo, terreno, type Trozo,
} from '../taller';
import { PISO, sale, TAU } from './comun';

export function geoda({ tinte }: Taller): Escenario {
  const objeto = new THREE.Group();
  const CAE = 0.6, ABRE = 1.3;
  const R = 330, Z = -330;
  const Y = PISO + 300;
  const fondo = cielo({ arriba: 0x0c0a24, abajo: 0x4a2a5a, nubes: 0x3a2450, cuanto: 0.7, estrellas: 1.6 });
  objeto.add(malla(terreno(3600, 3900, 220, 230, (x, z) => { const r = Math.hypot(x, z - 570); return (fbm(x / 260, z / 260, 9) - 0.5) * 160 * limitar(r / 600) + 46 * Math.exp(-((r - 470) ** 2) / 9000) - 40 * Math.exp(-(r * r) / 90000) + (fbm(x / 40, z / 40) - 0.5) * 20; }), piedra(0x4a3f52, { grano: 11 }), 0, PISO - 20, -900));
  const cristal = tenir(tinte, materia({ roughness: 0.07, clearcoat: 1, metalness: 0.1, flatShading: true, sss: 0xffffff, sssF: 0.1, envMapIntensity: 0.9 }), 0.95, 0.06);
  const emite = tenir(tinte, { color: new THREE.Color() }, 1, 0.1).color;
  const az = azarDe(37);
  // Una punta de cuarzo de seis caras.
  const punta = new THREE.LatheGeometry([[0, 0], [1, 0], [0.92, 2.6], [0, 3.7]].map(([x, y]) => new THREE.Vector2(x, y)), 6).toNonIndexed();
  punta.computeVertexNormals();
  const roto = { value: 0 };
  const corteza = piedra(0x4a3c38, { grano: 14, escala: 44, lava: emite, lavaF: roto, vertexColors: true, side: THREE.DoubleSide });
  const mitades = [1, -1].map((l) => {
    const g = new THREE.Group();
    // Media cáscara: por fuera roca, por dentro cavidad.
    const fuera = esculpir(new THREE.SphereGeometry(R, 90, 90, l > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI), (p) => 90 * (fbm(p.x / 150 + 3, p.y / 150, p.z / 150, 4) - 0.5) + 44 * (cresta(p.x / 90, p.y / 90, p.z / 90, 3) - 0.5), 60);
    g.add(malla(fuera, corteza));
    const dentro = malla(esculpir(new THREE.SphereGeometry(R * 0.76, 48, 48, l > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI), (p) => 26 * (cresta(p.x / 40, p.y / 40, p.z / 40, 2) - 0.5)), cristal);
    (cristal as THREE.Material).side = THREE.DoubleSide;
    g.add(dentro);
    const N = 170;
    const c = new THREE.InstancedMesh(punta, cristal, N);
    const o = new THREE.Object3D();
    const arriba = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < N; i++) {
      const borde = i < 60;
      const y = az() * 2 - 1, a = (az() - 0.5) * Math.PI;
      const rr = Math.sqrt(1 - y * y);
      const v = borde ? new THREE.Vector3(0.04 + az() * 0.1, Math.sin((i / 60) * TAU), Math.cos((i / 60) * TAU)).normalize() : new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
      v.x *= l;
      o.position.copy(v).multiplyScalar(R * (borde ? 0.86 : 0.8));
      const dir = borde ? new THREE.Vector3(-l * 0.8, -v.y * 0.4, -v.z * 0.4) : v.clone().negate();
      dir.add(new THREE.Vector3(az() - 0.5, az() - 0.5, az() - 0.5).multiplyScalar(0.6)).normalize();
      o.quaternion.setFromUnitVectors(arriba, dir);
      const s = 9 + az() * 15;
      o.scale.set(s, s * (0.8 + az() * 0.9), s);
      o.updateMatrix();
      c.setMatrixAt(i, o.matrix);
    }
    c.castShadow = c.receiveShadow = true;
    g.add(c);
    objeto.add(g);
    return { g, l };
  });
  // Cristales que ya había en el suelo, y raíces con esqueleto que tiemblan con el golpe.
  const suelo = new THREE.InstancedMesh(punta, cristal, 46);
  const q = new THREE.Object3D();
  for (let i = 0; i < 46; i++) {
    const l = i % 2 ? 1 : -1;
    q.position.set(l * (390 + az() * 480), PISO - 30, -900 + az() * 900);
    q.rotation.set((az() - 0.5) * 0.7, az() * 3, -l * az() * 0.5);
    const s = 16 + az() * 42;
    q.scale.set(s, s * (1.2 + az()), s);
    q.updateMatrix();
    suelo.setMatrixAt(i, q.matrix);
  }
  suelo.castShadow = suelo.receiveShadow = true;
  objeto.add(suelo);
  const hierba = Array.from({ length: 14 }, (_, i) => {
    const c = tentaculo({ largo: 190 + az() * 170, r: (u) => 9 * (1 - u) + 2 + (u > 0.9 ? 9 : 0), huesos: 7, tramos: 26, lados: 9, mat: materia({ color: 0x2a3a5a, sss: 0x4ab0e0, sssF: 0.6 }) });
    c.objeto.position.set((i % 2 ? 1 : -1) * (330 + az() * 330), PISO - 20, -250 + az() * 420);
    objeto.add(c.objeto);
    return { ...c, f: az() * 6 };
  });
  const polvo = humo(80, (i, a) => { const g = (i / 80) * TAU; return { o: [Math.cos(g) * 130, PISO + 20, Z + Math.sin(g) * 130], v: [Math.cos(g) * (1100 + a() * 1200), 120 + a() * 420, Math.sin(g) * 1200], nace: CAE, vida: 1.3 + a() * 1.3, tam: 140 + a() * 130 }; }, { color: 0x5a4a60, roce: 2.8, opaco: 0.7 });
  const cola = humo(80, (i, a) => { const nace = (i / 80) * CAE; const k = nace / CAE; return { o: [mezcla(700, 0, k) + (a() - 0.5) * 160, mezcla(1900, Y, k) + (a() - 0.5) * 160, mezcla(-1500, Z, k)], v: [140, 300, 0], nace, vida: 0.4 + a() * 0.5, tam: 260 }; }, { fuego: 1.4, color: 0x2a1c28, crece: 1.4 });
  const astillas = escombros(punta.clone().translate(0, -1.8, 0), cristal, Array.from({ length: 80 }, (): Trozo => { const g = az() * TAU, v = 200 + az() * 900; const s = 6 + az() * 13; return { o: [0, Y, Z + 60], v: [Math.cos(g) * v, 200 + az() * 1300, 200 + az() * 1700], nace: ABRE, s: [s, s * 1.2, s], giro: 14 }; }), { piso: PISO });
  const cascos = escombros(roca(26, 2, 3), piedra(0x4a3c38), Array.from({ length: 50 }, (): Trozo => { const g = az() * TAU, v = 300 + az() * 900; return { o: [Math.cos(g) * 200, PISO + 40, Z + Math.sin(g) * 200], v: [Math.cos(g) * v, 400 + az() * 1000, Math.sin(g) * v + 200], nace: az() < 0.6 ? CAE : ABRE, s: 0.3 + az() * 1.2, giro: 14 }; }), { piso: PISO });
  const motas = humo(120, (_i, a) => { const g = a() * TAU; return { o: [Math.cos(g) * 160, Y + (a() - 0.5) * 300, Z + 80], v: [Math.cos(g) * 500, a() * 500, 200 + a() * 400], nace: ABRE + a() * 3, vida: 1.2 + a() * 1.4, tam: 8 + a() * 14 }; }, { fuego: 2.2, tono: 0xc080ff, crece: 0.8, roce: 1.4, semilla: 4 });
  const paso = juntar(objeto, fondo, reflejo(PISO - 34, { fuerza: 0.8, charcos: 1, olas: 3 }), cola, polvo, cascos, astillas, motas);
  return {
    objeto, ambiente: 0.65, principal: 0.75,
    sol: { color: 0xe0d0ff, pos: [-800, 1000, 1200] }, borde: { color: 0xc890ff, fuerza: 1.1 },
    niebla: { color: 0x1e1230, densidad: 0.6, alto: PISO + 220, caida: 350 },
    pose: (t, _d, p) => sale(p, t, CHOQUE_S.geoda, ABRE + 0.1, [0, Y, Z], { s: 0.5, arco: 100, cerca: 620, vueltas: 1.5 }),
    destello: (t) => ({ x: 0, y: Y + 40, z: t < CAE ? Z + 300 : Z + 40, color: t < CAE ? 0xff8a40 : emite, f: t < CAE ? 1 : t < ABRE ? roto.value * 0.8 : 2.2 * Math.exp(-(t - ABRE) * 2) + 1 }),
    camara: (t) => ({ tiembla: (t > CAE ? 32 * Math.exp(-(t - CAE) * 5) : 0) + (t > ABRE ? 12 * Math.exp(-(t - ABRE) * 4) : 0), z: pista(t, [[CAE, 0], [ABRE, -330], [2.2, 0]]), y: pista(t, [[CAE, 60], [ABRE, -150], [2.2, 0]]) }),
    paso(t, d) {
      const k = limitar(t / CAE);
      const abre = pista(t, [[ABRE, 0], [ABRE + 0.45, 1.05, frena], [ABRE + 0.7, 0.98]]);
      roto.value = t < CAE ? 0.7 * (1 - k * 0.4) : t < ABRE ? 0.15 + 0.9 * limitar((t - CAE - 0.15) / 0.5) : 0.2;
      for (const { g, l } of mitades) {
        g.position.set(mezcla(700, 0, k) + l * abre * 215, mezcla(1900, Y, k ** 1.4) - abre * 40, mezcla(-1500, Z, k));
        g.rotation.set(t < CAE ? (1 - k) * 7 : 0, l * abre * -0.95, l * -abre * 0.3 + (t > CAE + 0.2 && t < ABRE ? Math.sin(t * 75) * 0.008 : 0));
      }
      const golpe = t > CAE ? Math.exp(-(t - CAE) * 2) * Math.sin((t - CAE) * 16) : 0;
      for (const c of hierba) c.huesos.forEach((h, i) => { h.rotation.z = Math.sin(t * 2 + c.f - i * 0.5) * 0.06 + Math.sign(c.objeto.position.x) * -golpe * 0.16; });
      paso(t, d);
    },
  };
}
