// widgets/show/mvp/tresD/historias/dragon.ts — Historia del MVP: Dragón
import * as THREE from 'three';
import { azarDe, entra, type Escenario, frena, limitar, mezcla, pista, type Taller, tenir, Y0 } from '../base';
import {
  anillos, cielo, cresta, cuerno, esculpir, fbm, humo, juntar, malla, materia, piedra, reflejo, ruido, tentaculo, terreno, type V3,
} from '../taller';
import { PISO } from './comun';

/** Una ala con esqueleto: brazo, antebrazo y cuatro dedos que tensan la membrana. */
function alaDragon(piel: THREE.Material, membrana: THREE.Material): { objeto: THREE.Group; hombro: THREE.Bone; codo: THREE.Bone; muneca: THREE.Bone; dedos: THREE.Bone[] } {
  const S = new THREE.Vector3(0, 0, 0), E = new THREE.Vector3(200, 130, 0), W = new THREE.Vector3(430, 230, 0);
  const puntas = [[960, 330], [980, 20], [820, -260], [560, -400]].map(([x, y]) => new THREE.Vector3(x, y, 0));
  const raiz = new THREE.Vector3(20, -230, 0);
  const hombro = new THREE.Bone(), codo = new THREE.Bone(), muneca = new THREE.Bone();
  codo.position.copy(E);
  muneca.position.copy(W).sub(E);
  hombro.add(codo);
  codo.add(muneca);
  const dedos = puntas.map(() => { const b = new THREE.Bone(); muneca.add(b); return b; });
  const huesos = [hombro, codo, muneca, ...dedos];
  const pos: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [];
  const v = new THREE.Vector3();
  const vert = (p: THREE.Vector3, h: [number, number][]) => {
    pos.push(p.x, p.y, p.z + (ruido(p.x / 60, p.y / 60) - 0.5) * 14);
    for (let i = 0; i < 4; i++) { si.push(h[i]?.[0] ?? 0); sw.push(h[i]?.[1] ?? 0); }
    return pos.length / 3 - 1;
  };
  const rejilla = (nu: number, nv: number, f: (u: number, w: number) => [THREE.Vector3, [number, number][]]) => {
    const base = pos.length / 3;
    for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) vert(...f(i / nu, k / nv));
    for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) { const a = base + i * (nv + 1) + k, b = a + nv + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  };
  rejilla(36, 20, (u, w) => {
    const x = Math.min(2.9999, u * 3), i = Math.floor(x), q = x - i;
    v.lerpVectors(puntas[i]!, puntas[i + 1]!, q).sub(W).multiplyScalar(w * (1 - 0.24 * Math.sin(q * Math.PI))).add(W);
    v.z = -34 * Math.sin(q * Math.PI) * w;
    return [v.clone(), [[3 + i, 1 - q], [4 + i, q]]];
  });
  rejilla(26, 20, (u, w) => {
    const alto = u < 0.45 ? S.clone().lerp(E, u / 0.45) : E.clone().lerp(W, (u - 0.45) / 0.55);
    const bajo = raiz.clone().lerp(puntas[3]!, u);
    bajo.y += 100 * Math.sin(u * Math.PI);
    v.lerpVectors(alto, bajo, w);
    v.z = -30 * Math.sin(u * Math.PI) * Math.sin(w * Math.PI);
    const arriba: [number, number][] = u < 0.45 ? [[0, 1 - u / 0.9], [1, u / 0.9]] : [[1, 1 - (u - 0.45) / 0.55], [2, (u - 0.45) / 0.55]];
    const k = u * w; // hacia la punta manda el último dedo
    return [v.clone(), [...arriba.map(([b, p]): [number, number] => [b, p * (1 - k)]), [6, k]]];
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  const tela = new THREE.SkinnedMesh(g, membrana);
  tela.castShadow = tela.receiveShadow = true;
  tela.frustumCulled = false;
  tela.add(hombro);
  tela.bind(new THREE.Skeleton(huesos));
  const tubo = (h: THREE.Bone, a: THREE.Vector3, r: number, r1: number) => {
    const l = a.length();
    const t = malla(esculpir(new THREE.CylinderGeometry(r1, r, l, 12, 16).translate(0, l / 2, 0), (p) => (fbm(p.x / 9, p.y / 14, p.z / 9, 2) - 0.5) * r * 0.5 + r * 0.35 * Math.exp(-((p.y / l) ** 2) * 60)), piel);
    t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().normalize());
    h.add(t);
  };
  tubo(hombro, E, 34, 22);
  tubo(codo, W.clone().sub(E), 23, 15);
  dedos.forEach((b, i) => tubo(b, puntas[i]!.clone().sub(W), 12, 3));
  const garra = malla(cuerno([[0, 0, 0], [10, 44, 10], [44, 70, 24]], 12), piel);
  muneca.add(garra);
  const objeto = new THREE.Group();
  objeto.add(tela);
  return { objeto, hombro, codo, muneca, dedos };
}

export function dragon({ tinte }: Taller): Escenario {
  const objeto = new THREE.Group();
  const FUEGO = 1.35;
  const fondo = cielo({ arriba: 0x0a0c1c, abajo: 0x6a2a18, nubes: 0x3a2030, cuanto: 0.9, estrellas: 0.8 });
  const escamas = (e: number) => (u: number, a: number, y: number) => e * Math.abs(Math.sin(y / 13)) * Math.abs(Math.sin(a * 7 + (Math.floor(y / 41) % 2) * 0.22)) + (Math.cos(a - Math.PI) > 0.95 ? e * 2.4 * Math.abs(Math.sin(y / 26)) * (1 - u * 0.5) : 0);
  const piel = tenir(tinte, materia({ roughness: 0.42, grano: 4, escala: 17, manchas: 0.7, clearcoat: 0.35, clearcoatRoughness: 0.4, sss: 0x6a1408, sssF: 0.35 }), 0.36);
  const tela = tenir(tinte, materia({ roughness: 0.6, grano: 5, escala: 40, manchas: 0.6, side: THREE.DoubleSide, sss: 0xff5a1c, sssF: 0.3 }), 0.3);
  const hueso = piedra(0xb8a68a, { escala: 14, grano: 3 });

  const D = new THREE.Group();
  D.scale.setScalar(0.92);
  objeto.add(D);
  const pecho = malla(esculpir(new THREE.IcosahedronGeometry(120, 24), (p) => {
    const vientre = p.z > 30 ? 6 * Math.abs(Math.sin(p.y / 12)) : 0;
    return vientre + 5 * Math.abs(Math.sin(p.x / 11 + (Math.floor(p.y / 14) % 2))) * Math.abs(Math.sin(p.y / 14)) + (fbm(p.x / 50, p.y / 50, p.z / 50) - 0.5) * 26;
  }), piel);
  pecho.scale.set(0.95, 1.3, 1.05);
  D.add(pecho);
  const cuello = tentaculo({ largo: 430, r: (u) => 76 - 38 * u ** 0.7, huesos: 9, tramos: 110, lados: 36, mat: piel, relieve: escamas(4.5) });
  cuello.objeto.position.set(0, 90, 20);
  const cola = tentaculo({ largo: 900, r: (u) => 84 * (1 - u) ** 1.15 + 4, huesos: 14, tramos: 120, lados: 28, mat: piel, relieve: escamas(4) });
  cola.objeto.position.set(0, -80, -20);
  cola.objeto.rotation.x = -2.5;
  D.add(cuello.objeto, cola.objeto);
  const patas = [1, -1].map((lado) => {
    const p = tentaculo({ largo: 290, r: (u) => 48 * (1 - u) ** 0.8 + 13, huesos: 5, tramos: 40, mat: piel, relieve: escamas(3.5) });
    p.objeto.position.set(lado * 74, -110, 40);
    p.objeto.rotation.set(2.4, 0, lado * -0.3);
    for (let k = -1; k <= 1; k++) {
      const g = malla(cuerno([[0, 0, 0], [k * 14, 40, 14], [k * 20, 62, -18]], 11), hueso, k * 10, 52, 0);
      p.huesos[4]!.add(g);
    }
    D.add(p.objeto);
    return p;
  });
  const alas = [1, -1].map((lado) => {
    const a = alaDragon(piel, tela);
    a.objeto.position.set(lado * 66, 70, -46);
    a.objeto.scale.x = lado;
    D.add(a.objeto);
    return a;
  });

  // La cabeza: cráneo y mandíbula por anillos, cuernos, dientes y ojos encendidos.
  const cabeza = new THREE.Group();
  const craneo = malla(esculpir(anillos([[-74, 20, 26, 20, 6], [-40, 54, 50, 30, 4], [10, 62, 52, 26, 0], [60, 44, 36, 20, -4], [120, 33, 26, 15, -10], [168, 29, 23, 13, -14], [192, 12, 10, 7, -14]], 44), (p, n) => {
    const ceja = 17 * Math.exp(-((Math.abs(p.x) - 36) ** 2) / 160 - (p.z - 34) ** 2 / 700) * (n.y > 0 ? 1 : 0);
    const nariz = 9 * Math.exp(-((Math.abs(p.x) - 13) ** 2) / 50 - (p.z - 172) ** 2 / 120) * (n.y > 0 ? 1 : 0);
    return ceja + nariz + (cresta(p.x / 26, p.y / 26, p.z / 34, 3) - 0.45) * 8;
  }), piel);
  const quijada = new THREE.Group();
  quijada.position.set(0, -18, -20);
  quijada.add(malla(esculpir(anillos([[-10, 40, 12, 26, 0], [60, 38, 9, 20, 0], [130, 27, 7, 15, 2], [188, 16, 6, 10, 6], [204, 5, 3, 4, 8]], 32), (p) => (cresta(p.x / 22, p.y / 22, p.z / 30, 3) - 0.45) * 6), piel));
  const lengua = malla(anillos([[10, 15, 5, 5, 8], [90, 14, 5, 5, 14], [150, 5, 3, 3, 10]], 16), materia({ color: 0x8a1420, roughness: 0.25, sss: 0xff2020, sssF: 0.5 }));
  quijada.add(lengua);
  const diente = cuerno([[0, 0, 0], [0, 10, 1], [0, 21, -3]], 5);
  for (const lado of [1, -1]) {
    for (let i = 0; i < 9; i++) {
      const z = 40 + i * 17, x = lado * (39 - i * 1.9);
      const s = malla(diente, hueso, x, -14, z);
      s.rotation.z = Math.PI;
      s.scale.setScalar(i % 3 === 1 ? 1.7 : 1);
      const b = malla(diente, hueso, x * 0.86, 8, z + 10);
      b.scale.setScalar(i % 3 === 2 ? 1.4 : 0.9);
      cabeza.add(s);
      quijada.add(b);
    }
    cabeza.add(malla(cuerno([[lado * 34, 34, -34], [lado * 66, 78, -100], [lado * 88, 92, -190], [lado * 74, 130, -260]], 19, 0.07), hueso));
    cabeza.add(malla(cuerno([[lado * 50, 8, -40], [lado * 92, 6, -84], [lado * 116, 22, -134]], 12, 0.06), hueso));
    const ojo = new THREE.Mesh(new THREE.SphereGeometry(9, 18, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.9, 0.3) }));
    ojo.position.set(lado * 43, 26, 52);
    ojo.scale.set(0.7, 0.75, 1.2);
    const pupila = new THREE.Mesh(new THREE.SphereGeometry(4.6, 12, 10), new THREE.MeshBasicMaterial({ color: 0x100000 }));
    pupila.position.set(lado * 47.5, 26, 58);
    pupila.scale.set(0.4, 1.4, 1);
    cabeza.add(ojo, pupila);
  }
  cabeza.add(craneo, quijada);
  D.add(cabeza);

  const az = azarDe(63);
  for (let i = 0; i < 12; i++) {
    const lado = i % 2 ? 1 : -1;
    const h = 500 + az() * 800;
    objeto.add(malla(esculpir(new THREE.CylinderGeometry(30 + az() * 30, 150 + az() * 110, h, 28, 40), (p) => (cresta(p.x / 90 + i, p.y / 170, p.z / 90) - 0.5) * 100, 60), piedra(0x2c2430), lado * (430 + az() * 560), PISO + h / 2 - 60, -900 - az() * 900));
  }
  objeto.add(malla(terreno(3600, 3900, 150, 170, (x, z) => (cresta(x / 330, z / 330, 6) - 0.5) * 120), piedra(0x2a2226), 0, PISO - 40, -900));

  const boca: V3 = [0, 400, -170];
  const llama = humo(170, (_i, a) => ({ o: [boca[0] + (a() - 0.5) * 26, boca[1] + (a() - 0.5) * 16, boca[2]], v: [(a() - 0.5) * 900, -620 - a() * 520, 2300 + a() * 1300], nace: FUEGO + a() * 0.95, vida: 0.45 + a() * 0.4, tam: 60 + a() * 60 }), { fuego: 1.5, color: 0x1a0c08, crece: 6, roce: 1.2, opaco: 0.9 });
  const bocanada = humo(60, (_i, a) => ({ o: [(a() - 0.5) * 520, Y0 + (a() - 0.5) * 420, 120 + a() * 240], v: [(a() - 0.5) * 900, 200 + a() * 700, a() * 300], nace: 1.95 + a() * 0.6, vida: 0.7 + a() * 0.9, tam: 150 + a() * 160 }), { fuego: 1.1, color: 0x2a1c1a, crece: 2.6, semilla: 8 });
  const pavesas = humo(130, (_i, a) => ({ o: [(a() - 0.5) * 1200, PISO + a() * 900, -300 + a() * 700], v: [(a() - 0.5) * 260, 150 + a() * 340, a() * 120], nace: a() * 5, vida: 1.4 + a() * 1.6, tam: 7 + a() * 9 }), { fuego: 2.4, crece: 0.6, roce: 0.5, semilla: 11 });
  const paso = juntar(objeto, fondo, reflejo(PISO - 8, { fuerza: 0.65, charcos: 1, olas: 3 }), pavesas, llama, bocanada);
  const p0 = new THREE.Vector3();
  return {
    objeto, ambiente: 0.75, principal: 0.95, rayos: 0.6,
    sol: { color: 0xffc8a0, pos: [-800, 900, 1300] }, borde: { color: 0xff7a34, fuerza: 1.7 },
    niebla: { color: 0x2a1218, densidad: 0.7, alto: PISO + 220, caida: 420 },
    pose(t, d, p) {
      p.s = t < 2.05 ? 0 : mezcla(0.6, 1, frena(limitar((t - 2.05) / 0.45)));
      if (d < 0) p.z = mezcla(420, 0, entra(limitar((t - 2.05) / 0.45)));
      if (d < 0) p.ry = (1 - frena(limitar((t - 2.05) / 0.45))) * Math.PI * 2;
    },
    calor: (_t, d) => (d < 0 ? 1.3 : 1.3 * Math.exp(-d * 1)),
    destello: (t) => {
      const k = t < FUEGO ? limitar((t - 1.05) / 0.3) * 0.7 : t < 2.4 ? 4.5 + Math.sin(t * 31) * 0.9 : 4 * Math.exp(-(t - 2.4) * 2) + 0.5;
      return { x: 0, y: 220, z: t < FUEGO ? -330 : 60, color: 0xff6a1e, f: k };
    },
    camara: (t) => ({ tiembla: t > FUEGO && t < 2.5 ? 7 : 0, y: pista(t, [[0, 200], [1.2, 60], [2.3, 0]]) }),
    paso(t, d) {
      const llega = frena(limitar(t / 1.15));
      const ciclo = t * 6.4;
      const fuerza = mezcla(1, 0.72, limitar(d));
      D.position.set(mezcla(-700, 0, llega) + Math.sin(t * 1.1) * 18, mezcla(900, 190, llega) - Math.sin(ciclo) * 26 * fuerza, mezcla(-2300, -640, llega));
      D.rotation.set(mezcla(0.5, 0.12, llega), mezcla(0.7, 0, llega), mezcla(-0.4, 0, llega) + Math.sin(t * 1.3) * 0.03);
      for (const a of alas) {
        a.hombro.rotation.set(0, Math.sin(ciclo - 0.5) * 0.25, Math.sin(ciclo) * 0.62 * fuerza + 0.12);
        a.codo.rotation.z = Math.sin(ciclo - 0.8) * 0.36 * fuerza - 0.06;
        a.muneca.rotation.z = Math.sin(ciclo - 1.4) * 0.34 * fuerza;
        a.dedos.forEach((f, i) => { f.rotation.z = Math.sin(ciclo - 1.7 - i * 0.12) * 0.1 * i; });
      }
      const toma = pista(t, [[0.95, 0], [1.28, 1], [1.42, -0.55, entra], [2.3, -0.4], [2.8, 0]]);
      cuello.huesos.forEach((h, i) => { h.rotation.x = (i < 3 ? 0.1 : 0.17) - toma * 0.12 + Math.sin(t * 2 - i * 0.5) * 0.02; h.rotation.z = Math.sin(t * 1.4 - i * 0.4) * 0.03; });
      cola.huesos.forEach((h, i) => { h.rotation.z = Math.sin(t * 2.6 - i * 0.45) * 0.13; h.rotation.x = 0.05 + Math.sin(t * 1.9 - i * 0.3) * 0.04; });
      patas.forEach(({ huesos }, k) => huesos.forEach((h, i) => { h.rotation.x = (i ? -0.32 : 0.1) + Math.sin(ciclo + k + i) * 0.03; }));
      D.updateMatrixWorld();
      cuello.huesos[8]!.getWorldPosition(p0);
      D.worldToLocal(p0);
      cabeza.scale.setScalar(1.5);
      cabeza.position.set(p0.x, p0.y + 26, p0.z + 60);
      cabeza.rotation.set(0.3 - toma * 0.3, Math.sin(t * 0.9) * 0.08, Math.sin(t * 1.2) * 0.05);
      quijada.rotation.x = 0.06 + pista(t, [[1, 0], [1.35, 0.72, frena], [2.3, 0.62], [2.75, 0.08]]);
      paso(t, d);
    },
  };
}
