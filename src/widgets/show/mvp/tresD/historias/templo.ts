// widgets/show/mvp/tresD/historias/templo.ts — Historia del MVP: Templo perdido
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CHOQUE_S } from '../../repertorio';
import { azarDe, type Escenario, limitar, luzShader, mezcla, pista, suave, type Taller } from '../base';
import {
  cielo, cresta, escombros, esculpir, fbm, haz, humo, juntar, malla, materia, metal, piedra, reflejo, roca, ruido, tentaculo, terreno, type Trozo,
} from '../taller';
import { PISO, sale } from './comun';

export function templo(_: Taller): Escenario {
  const objeto = new THREE.Group();
  const Z = -520;
  const ABRE = 0.75;
  const arenisca = piedra(0x8a7048, { grano: 9, escala: 34, vertexColors: true });
  const bloque = (w: number, h: number, p: number, s: number) => esculpir(new RoundedBoxGeometry(w, h, p, 10, 14), (v) => {
    const junta = Math.abs(((v.y + 4000 + s * 37) % 150) - 75) > 70 ? -9 : 0;
    return junta + (fbm(v.x / 46 + s, v.y / 46, v.z / 46) - 0.5) * 24;
  }, 22);
  // Las dos hojas con glifos tallados: un sol partido en dos.
  const puertas = [-1, 1].map((l) => {
    const W = 330, H = 1130;
    const g = new THREE.PlaneGeometry(W, H, 110, 340);
    const p = esculpir(g, (v) => {
      const x = v.x + (l * W) / 2, y = v.y - 90, r = Math.hypot(x, y), a = Math.atan2(y, x);
      const anillo = r < 275 && (Math.abs(r - 250) < 13 || Math.abs(r - 150) < 9 || r < 62) ? 15 : 0;
      const sol = r > 165 && r < 236 && Math.cos(a * 16) > 0.2 ? 13 : 0;
      const cara = r < 140 && r > 74 && Math.cos(a * 8 + 0.4) > 0.45 ? 11 : 0;
      const cx = ((x + 990) % 82) - 41, cy = ((y + 1640) % 82) - 41;
      const glifo = r > 300 && Math.max(Math.abs(cx), Math.abs(cy)) < 32 ? (Math.abs(Math.hypot(cx, cy) - 18 - 9 * ruido(Math.floor((x + 990) / 82), Math.floor((y + 1640) / 82))) < 6 || Math.abs(cx) < 4 ? 11 : 3) : 0;
      return anillo + sol + cara + glifo + (fbm(v.x / 40, v.y / 40, l) - 0.5) * 12 - 10 * limitar((cresta(v.x / 120, v.y / 120, l * 3, 2) - 0.86) * 9);
    }, 14);
    const hoja = new THREE.Group();
    const cuerpo = malla(new THREE.BoxGeometry(W, H, 90), piedra(0x7a6240), l * (W / 2), 0, -46);
    const cara = malla(p, arenisca, l * (W / 2), 0, 0);
    hoja.add(cuerpo, cara);
    objeto.add(hoja);
    return { hoja, l };
  });
  for (const l of [-1, 1]) {
    objeto.add(malla(bloque(330, 1700, 330, l), arenisca, l * 505, PISO + 800, Z - 40));
    const fuste = esculpir(new THREE.CylinderGeometry(78, 92, 1500, 64, 70), (v) => 9 * Math.abs(Math.cos(Math.atan2(v.x, v.z) * 9)) - 6 + (fbm(v.x / 40, v.y / 40, v.z / 40) - 0.5) * 16 - 40 * limitar((cresta(v.x / 170 + l, v.y / 220, v.z / 170, 2) - 0.84) * 7), 24);
    objeto.add(malla(fuste, arenisca, l * 455, PISO + 700, Z + 300), malla(bloque(250, 90, 250, l * 2), arenisca, l * 455, PISO + 30, Z + 300));
  }
  objeto.add(malla(bloque(1500, 330, 380, 5), arenisca, 0, PISO + 1300, Z - 20));
  for (let i = 0; i < 4; i++) objeto.add(malla(bloque(1500 - i * 40, 46, 170, 9 + i), arenisca, 0, PISO + 14 - i * 9 + 40 - i * 32, Z + 130 + i * 120));
  objeto.add(malla(terreno(3600, 3900, 140, 160, (x, z) => -14 * Number(Math.abs(((x + 9000) % 240) - 120) > 113 || Math.abs(((z + 9000) % 240) - 120) > 113) + (fbm(x / 80, z / 80) - 0.5) * 22), piedra(0x5a4c34), 0, PISO - 60, -900));
  // Sala de atrás: luz de sol y un pedestal.
  objeto.add(malla(esculpir(new THREE.CylinderGeometry(105, 140, 330, 8, 24), (v) => (fbm(v.x / 40, v.y / 40, v.z / 40) - 0.5) * 14 + (Math.abs(v.y) > 130 ? 16 : 0)), arenisca, 0, PISO + 180, Z - 560));
  const luzF = { value: 0 };
  const cortina = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1400), luzShader(/* glsl */ `varying vec2 vUv; uniform float f; void main(){ vec2 p = (vUv - vec2(0.5, 0.42)) * vec2(1.4, 1.0); gl_FragColor = vec4(vec3(1.0, 0.72, 0.34) * exp(-dot(p, p) * 9.0) * f * 0.9, 1.0); }`, { f: luzF }));
  cortina.position.set(0, PISO + 640, Z - 900);
  objeto.add(cortina);
  const sol = haz(2700, 60, 300, new THREE.Color(0.5, 0.4, 0.22), luzF);
  sol.position.set(-640, 1750, Z + 30);
  sol.rotation.set(0.16, 0, 0.3);
  objeto.add(sol);

  // Enredaderas y helechos con esqueleto.
  const az = azarDe(12);
  const verde = materia({ color: 0x2e4a1c, side: THREE.DoubleSide, sss: 0x7ab030, sssF: 0.4, grano: 2, escala: 14 });
  const hojaG = esculpir(new THREE.SphereGeometry(17, 10, 8).scale(1, 0.18, 1.7), () => 0);
  const lianas = Array.from({ length: 13 }, (_, i) => {
    const largo = 330 + az() * 620;
    const c = tentaculo({ largo, r: (u) => 9 * (1 - u * 0.6), huesos: 10, tramos: 44, lados: 8, mat: verde, relieve: (_u, a, y) => 3 * Math.sin(y / 11 + a * 2) });
    c.objeto.rotation.x = Math.PI;
    c.objeto.position.set((i % 2 ? 1 : -1) * (210 + az() * 330), PISO + 1200 + az() * 260, Z + 190 + az() * 230);
    c.huesos.forEach((h, k) => { for (let q = 0; q < 2; q++) { const f = malla(hojaG, verde, (q ? 1 : -1) * 15, 14 + q * 16, 8); f.rotation.set(0.5, q * 2.6 + k, 0.5); f.scale.setScalar(0.9 + az() * 0.8); h.add(f); } });
    objeto.add(c.objeto);
    return { ...c, f: az() * 6 };
  });
  // Antorchas.
  const antorchas = [-1, 1].map((l) => humo(46, (_i, a) => ({ o: [l * 330, PISO + 640, Z + 330], v: [(a() - 0.5) * 60, 220 + a() * 180, 0], nace: a() * 6 - 0.6, vida: 0.4 + a() * 0.4, tam: 60 + a() * 44 }), { fuego: 1.7, crece: 0.6, roce: 0.6, semilla: 5 + l }));
  for (const l of [-1, 1]) objeto.add(malla(new THREE.CylinderGeometry(26, 9, 130, 14), metal(0x4a3420), l * 330, PISO + 560, Z + 330));
  const polvo = humo(110, (_i, a) => ({ o: [(a() - 0.5) * 660, PISO + a() * 1150, Z + 40], v: [(a() - 0.5) * 300, -120 + a() * 160, 260 + a() * 420], nace: ABRE - 0.35 + a() * 1.1, vida: 1.3 + a() * 1.5, tam: 110 + a() * 150 }), { color: 0x8a744c, opaco: 0.45, roce: 2 });
  const motas = humo(150, (_i, a) => ({ o: [(a() - 0.5) * 900, PISO + a() * 1400, Z + a() * 700], v: [30, -24 + a() * 40, 20], nace: a() * 5 - 1, vida: 2.6, tam: 5 + a() * 7 }), { color: 0xffe0a0, fuego: 1.6, tono: 0xffc060, crece: 1, roce: 0.1, semilla: 6 });
  const cascotes = escombros(roca(20, 3, 3), piedra(0x7a6240), Array.from({ length: 40 }, (): Trozo => ({ o: [(az() - 0.5) * 760, PISO + 1050 + az() * 160, Z + 160 + az() * 120], v: [(az() - 0.5) * 160, 0, az() * 200], nace: ABRE - 0.4 + az() * 1.2, s: 0.3 + az() * 1.1, giro: 9 })), { piso: PISO - 40 });
  const paso = juntar(objeto, cielo({ arriba: 0x1a4a7a, abajo: 0xd8a868, nubes: 0xc8b090, cuanto: 0.6 }), reflejo(PISO - 54, { fuerza: 0.7, charcos: 1, olas: 2 }), ...antorchas, polvo, cascotes, motas);
  return {
    objeto, ambiente: 0.5, principal: 0.75, rayos: 0.9,
    sol: { color: 0xffdca8, pos: [-900, 1200, 1100] }, borde: { color: 0xffb860, fuerza: 0.9 },
    niebla: { color: 0x2c2010, densidad: 0.6, alto: PISO + 400, caida: 600 },
    pose: (t, _d, p) => sale(p, t, CHOQUE_S.templo, 1.15, [0, PISO + 520, Z - 560], { s: 0.62, cerca: 430, vueltas: 1 }),
    destello: (t) => ({ x: 0, y: PISO + 620, z: Z - 260, color: 0xffb450, f: 0.12 + 0.9 * luzF.value }),
    camara: (t) => ({ tiembla: t > 0.3 && t < 1.75 ? 7 : 0, z: pista(t, [[0, -160], [0.8, -120], [2.2, 0]]), y: pista(t, [[0, 60], [2, 0]]) }),
    paso(t, d) {
      const abre = pista(t, [[0.35, 0], [ABRE, 0.04], [1.75, 1, suave]]);
      for (const { hoja, l } of puertas) {
        hoja.position.set(l * (2 + abre * 330), PISO + 610, Z + 60 - Math.min(1, abre * 9) * 34);
        if (t > 0.3 && t < 1.7) hoja.position.x += Math.sin(t * 90) * 1.6;
      }
      luzF.value = suave(limitar((abre - 0.03) / 0.6)) * (d > 0 ? mezcla(1, 0.6, limitar(d)) : 1);
      for (const c of lianas) c.huesos.forEach((h, i) => { h.rotation.z = Math.sin(t * 1.6 + c.f - i * 0.4) * 0.03 + (t > 0.35 && t < 1.8 ? Math.sin(t * 24 + i) * 0.012 : 0); });
      paso(t, d);
    },
  };
}
