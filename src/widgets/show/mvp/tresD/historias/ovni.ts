// widgets/show/mvp/tresD/historias/ovni.ts — Historia del MVP: Ovni
import * as THREE from 'three';
import { CHOQUE_S } from '../../repertorio';
import { azarDe, entra, type Escenario, frena, limitar, mezcla, pista, suave, type Taller, tenir, Y0 } from '../base';
import { cielo, esculpir, fbm, haz, humo, juntar, malla, materia, metal, piedra, reflejo, tentaculo, terreno } from '../taller';
import { PISO, TAU } from './comun';

export function ovni({ tinte }: Taller): Escenario {
  const objeto = new THREE.Group();
  const T = CHOQUE_S.ovni;
  const Z = -300;
  const fondo = cielo({ arriba: 0x04081c, abajo: 0x123a4a, nubes: 0x1a3a50, cuanto: 0.5, estrellas: 1.8 });
  objeto.add(malla(terreno(4200, 3900, 200, 200, (x, z) => (fbm(x / 420, z / 420, 7) - 0.5) * 250 * limitar((Math.abs(x) - 60) / 500 + limitar((-z - 300) / 700)) + (fbm(x / 40, z / 40) - 0.5) * 16), piedra(0x26361f, { grano: 10, escala: 24 }), 0, PISO - 20, -900));
  // Trigal con esqueleto: el rayo lo aplasta en círculo.
  const az = azarDe(50);
  const hoja = materia({ color: 0x6a7a2c, side: THREE.DoubleSide, sss: 0x7ac040, sssF: 0.4 });
  const trigo = Array.from({ length: 46 }, (_, i) => {
    const a = (i / 46) * TAU + az() * 0.2, r = 330 + az() * 420;
    const c = tentaculo({ largo: 150 + az() * 130, r: (u) => (u > 0.72 ? 9 * Math.sin(((u - 0.72) / 0.28) * Math.PI) + 2.5 : 3), huesos: 4, tramos: 18, lados: 6, mat: hoja, relieve: (u, _a, y) => (u > 0.72 ? 3 * Math.abs(Math.sin(y / 4)) : 0) });
    c.objeto.position.set(Math.cos(a) * r, PISO - 14, Z + Math.sin(a) * r * 0.9 + 60);
    c.objeto.rotation.y = -a + Math.PI / 2;
    objeto.add(c.objeto);
    return { ...c, f: az() * 6 };
  });
  const corteza = piedra(0x14181c, { escala: 20 });
  const copa = esculpir(new THREE.ConeGeometry(110, 420, 26, 34), (p) => 26 * Math.abs(Math.sin(p.y / 24)) + (fbm(p.x / 26, p.y / 26, p.z / 26) - 0.5) * 60);
  const pinos = new THREE.InstancedMesh(copa, corteza, 26);
  const o = new THREE.Object3D();
  for (let i = 0; i < 26; i++) {
    o.position.set((i % 2 ? 1 : -1) * (430 + az() * 900), PISO + 190, -700 - az() * 1300);
    o.scale.setScalar(0.8 + az() * 0.9);
    o.updateMatrix();
    pinos.setMatrixAt(i, o.matrix);
  }
  pinos.castShadow = true;
  objeto.add(pinos);

  // La nave: casco torneado con paneles, cúpula con su piloto y luces que corren.
  const nave = new THREE.Group();
  const casco = metal(0x8a94a4, { roughness: 0.24, metalness: 1, envMapIntensity: 0.5, escala: 60 });
  const perfil = [[0, -46], [90, -48], [130, -40], [230, -26], [330, -4], [352, 6], [332, 18], [220, 44], [140, 66], [120, 70], [0, 70]].map(([x, y]) => new THREE.Vector2(x, y));
  nave.add(malla(esculpir(new THREE.LatheGeometry(perfil, 160), (p) => (Math.abs((((Math.atan2(p.x, p.z) + 9) / TAU) * 24) % 1 - 0.5) < 0.05 && Math.hypot(p.x, p.z) > 150 ? -4 : 0)), casco));
  nave.add(malla(new THREE.TorusGeometry(346, 11, 14, 120).rotateX(Math.PI / 2), tenir(tinte, materia({ roughness: 0.2, clearcoat: 1 }), 0.9), 0, 6, 0));
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(122, 48, 24, 0, TAU, 0, Math.PI / 2), materia({ color: 0x7ae0d0, roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.25, sss: 0x1a8a7a, sssF: 0.4, depthWrite: false, envMapIntensity: 0.8 }));
  cupula.position.y = 66;
  cupula.scale.y = 0.95;
  const verde = materia({ color: 0x5a9a3a, roughness: 0.4, clearcoat: 0.6, grano: 1.2, escala: 9, sss: 0x9aff50, sssF: 0.55 });
  const piloto = new THREE.Group();
  piloto.add(malla(esculpir(new THREE.IcosahedronGeometry(42, 20), (p) => (p.y > 0 ? p.y * 0.3 : p.y * 0.18) - (p.y < 0 ? Math.abs(p.x) * 0.3 : 0) + (fbm(p.x / 16, p.y / 16, p.z / 16) - 0.5) * 4), verde, 0, 44, 0));
  for (const l of [1, -1]) {
    const ojo = malla(new THREE.SphereGeometry(15, 24, 16).scale(0.8, 1.25, 0.5), materia({ color: 0x050508, roughness: 0.04, clearcoat: 1 }), l * 18, 44, 36);
    ojo.rotation.z = l * -0.42;
    piloto.add(ojo);
  }
  const cuelloP = tentaculo({ largo: 60, r: () => 10, huesos: 3, tramos: 12, mat: verde });
  cuelloP.objeto.position.y = -40;
  piloto.add(cuelloP.objeto);
  piloto.position.y = 100;
  nave.add(piloto, cupula);
  const NL = 24;
  const luces = new THREE.InstancedMesh(new THREE.SphereGeometry(13, 16, 12), new THREE.MeshBasicMaterial(), NL);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < NL; i++) luces.setMatrixAt(i, m4.makeTranslation(Math.sin((i / NL) * TAU) * 285, -18, Math.cos((i / NL) * TAU) * 285));
  nave.add(luces);
  const boca = new THREE.Mesh(new THREE.CircleGeometry(92, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 5, 3.6) }));
  boca.position.y = -50;
  nave.add(boca);
  objeto.add(nave);
  const rF = { value: 0 };
  const rayo = haz(1250, 86, 330, new THREE.Color(0.35, 1, 0.75), rF);
  objeto.add(rayo);
  const polvo = humo(120, (_i, a) => { const q = a() * TAU, r = 60 + a() * 260; return { o: [Math.cos(q) * r, PISO + a() * 200, Z + Math.sin(q) * r * 0.6], v: [-Math.cos(q) * 90, 260 + a() * 420, 0], nace: 0.8 + a() * 1.8, vida: 0.9 + a(), tam: 9 + a() * 15 }; }, { color: 0x9affd8, crece: 0.7, fuego: 1.4, tono: 0x3affb0, roce: 0.3 });
  const bruma = humo(50, (_i, a) => { const q = a() * TAU; return { o: [Math.cos(q) * 200, PISO + 20, Z + Math.sin(q) * 200], v: [Math.cos(q) * 600, 30, Math.sin(q) * 500], nace: 0.75 + a() * 1.6, vida: 1.8 + a(), tam: 160 + a() * 130 }; }, { color: 0x3a6a62, opaco: 0.4, semilla: 9 });
  const paso = juntar(objeto, fondo, reflejo(PISO - 26, { fuerza: 0.9, charcos: 1, olas: 4 }), bruma, polvo);
  const col = new THREE.Color();
  const yNave = (t: number) => pista(t, [[0, 1500], [0.8, 520, frena], [T + 0.35, 560], [T + 0.5, 520], [T + 0.95, 2300, entra]]);
  return {
    objeto, ambiente: 0.55, principal: 0.45, rayos: 0.8,
    sol: { color: 0x9ab8ff, pos: [800, 1200, 700] }, borde: { color: 0x5affc8, fuerza: 1.2 },
    niebla: { color: 0x0c2a34, densidad: 0.8, alto: PISO + 200, caida: 350 },
    pose(t, d, p) {
      if (t < 1.05) { p.s = 0; return; }
      if (d >= 0) return;
      const k = limitar((t - 1.05) / (T - 1.05));
      p.y = mezcla(yNave(t) - 60, Y0, suave(k));
      p.z = mezcla(Z, 0, suave(limitar((k - 0.5) / 0.5)));
      p.s = mezcla(0.2, 1, suave(k));
      p.ry = (1 - suave(k)) * TAU * 2;
    },
    destello: (t) => ({ x: 0, y: mezcla(PISO + 160, 200, 0.4), z: Z + 230, color: 0x5affc0, f: rF.value * 2.4 + 0.15 + (t > T + 0.4 ? 0 : 0.2) }),
    camara: (t) => ({ tiembla: t > 0.6 && t < 1 ? 5 : 0, y: pista(t, [[0, 160], [1, 80], [2.2, 0]]), z: pista(t, [[0, 60], [2, 0]]) }),
    paso(t, d) {
      const huye = limitar((d - 0.5) / 0.45);
      nave.position.set(Math.sin(t * 1.7) * 26 + entra(huye) * 1500, yNave(t) + Math.sin(t * 3) * 9, Z - entra(huye) * 1200);
      nave.rotation.set(0.24 + Math.sin(t * 2.1) * 0.05, 0, Math.sin(t * 1.7) * 0.07 - huye * 0.6);
      nave.visible = huye < 1;
      piloto.rotation.y = Math.sin(t * 2.4) * 0.5;
      cuelloP.huesos.forEach((h) => { h.rotation.z = Math.sin(t * 3) * 0.08; });
      for (let i = 0; i < NL; i++) { const k = ((i - t * 22) % 6 + 6) % 6 < 2 ? 1 : 0.12; luces.setColorAt(i, col.setRGB(i % 2 ? 5 * k : k, 3.4 * k, i % 2 ? 0.8 * k : 5 * k)); }
      luces.instanceColor!.needsUpdate = true;
      rF.value = 1.15 * suave(limitar((t - 0.8) / 0.2)) * (1 - 0.75 * limitar((t - 1.6) / 0.3)) * (1 - limitar((d + 0.05) / 0.25)) * (0.92 + 0.08 * Math.sin(t * 50));
      rayo.position.set(nave.position.x * 0.9, nave.position.y - 44, Z);
      const sopla = suave(limitar((t - 0.75) / 0.35));
      for (const c of trigo) c.huesos.forEach((h, i) => { h.rotation.x = sopla * 0.26 + Math.sin(t * (sopla > 0 ? 9 : 2) + c.f - i) * 0.05; });
      paso(t, d);
    },
  };
}
