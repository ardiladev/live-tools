// widgets/show/mvp/tresD/historias/bombardeo.ts — Historia del MVP: Bombardeo
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CHOQUE_S } from '../../repertorio';
import { azarDe, type Escenario, limitar, mezcla, pista, type Taller } from '../base';
import {
  anillos, cielo, cresta, escombros, esculpir, fbm, humo, juntar, malla, materia, metal, piedra, reflejo, roca, terreno, type Trozo, type V3,
} from '../taller';
import { PISO, sale, TAU } from './comun';

function avion(): { objeto: THREE.Group; helices: THREE.Object3D[] } {
  const objeto = new THREE.Group();
  const chapa = metal(0x56604a, { metalness: 0.45, roughness: 0.5, escala: 30 });
  const oscuro = metal(0x1b1f1c);
  const cuerpo = malla(anillos([[-330, 6, 10, 8, 26], [-230, 22, 26, 24, 18], [-60, 48, 52, 50, 0], [90, 54, 58, 54, 0], [210, 46, 44, 46, -4], [275, 24, 24, 26, -8], [292, 3, 3, 3, -8]], 26), chapa);
  const cabina = malla(new THREE.SphereGeometry(34, 24, 16), materia({ color: 0x0a1c2a, roughness: 0.05, metalness: 0.4, clearcoat: 1 }), 0, 42, 150);
  cabina.scale.set(0.85, 0.75, 2);
  const ala = new THREE.Shape();
  ala.moveTo(0, 70); ala.lineTo(470, 14); ala.quadraticCurveTo(500, -10, 470, -36); ala.lineTo(0, -80); ala.closePath();
  const gAla = new THREE.ExtrudeGeometry(ala, { depth: 10, bevelEnabled: true, bevelSize: 6, bevelThickness: 6, bevelSegments: 3 }).rotateX(Math.PI / 2);
  const cola = new THREE.Shape();
  cola.moveTo(0, 36); cola.lineTo(150, 6); cola.lineTo(150, -24); cola.lineTo(0, -34); cola.closePath();
  const gCola = new THREE.ExtrudeGeometry(cola, { depth: 5, bevelEnabled: true, bevelSize: 3, bevelThickness: 3 }).rotateX(Math.PI / 2);
  const helices: THREE.Object3D[] = [];
  for (const lado of [1, -1]) {
    const a = malla(gAla, chapa, 0, 0, 30);
    a.scale.x = lado;
    const c = malla(gCola, chapa, 0, 32, -290);
    c.scale.x = lado;
    objeto.add(a, c);
    for (const x of [165, 320]) {
      const motor = malla(anillos([[-90, 8, 8, 8, 0], [-30, 24, 24, 24, 0], [60, 27, 27, 27, 0], [84, 18, 18, 18, 0]], 18), oscuro, lado * x, -4, 60);
      const h = new THREE.Group();
      h.position.set(lado * x, -4, 152);
      for (let k = 0; k < 3; k++) {
        const pala = malla(new RoundedBoxGeometry(11, 78, 5, 2, 2), oscuro);
        pala.position.y = 40;
        const eje = new THREE.Group();
        eje.rotation.z = (k / 3) * TAU;
        eje.add(pala);
        h.add(eje);
      }
      helices.push(h);
      objeto.add(motor, h);
    }
  }
  const timon = malla(new THREE.ExtrudeGeometry(cola, { depth: 5, bevelEnabled: true, bevelSize: 3, bevelThickness: 3 }).rotateX(Math.PI / 2), chapa, 0, 34, -290);
  timon.rotation.z = Math.PI / 2;
  objeto.add(cuerpo, cabina, timon);
  return { objeto, helices };
}

export function bombardeo(_: Taller): Escenario {
  const objeto = new THREE.Group();
  const az = azarDe(44);
  const BUM = 1.5;
  const Z = -520;
  const fondo = cielo({ arriba: 0x2a3448, abajo: 0xc8703c, nubes: 0x7a5a50, cuanto: 0.85 });
  // Ciudad en ruinas: bloques con los remates rotos.
  const muro = piedra(0x5a5350, { escala: 70, grano: 7 });
  for (let i = 0; i < 15; i++) {
    const w = 130 + az() * 130, h = 420 + az() * 760, s = az() * 90;
    const g = esculpir(new THREE.BoxGeometry(w, h, 160, 12, 40, 6), (p) => {
      const roto = p.y > h * 0.28 ? -70 * limitar((p.y / h - 0.28) * 4) * cresta(p.x / 60 + s, p.y / 70, p.z / 60, 3) : 0;
      const ventana = Math.abs(((p.x + 500) % 46) - 23) < 11 && Math.abs(((p.y + 900) % 62) - 31) < 17 ? -9 : 0;
      return roto + ventana + (fbm(p.x / 30, p.y / 30 + s, p.z / 30, 3) - 0.5) * 9;
    }, 40);
    muro.vertexColors = true;
    const lado = i % 2 ? 1 : -1;
    objeto.add(malla(g, muro, lado * (250 + (i / 15) * 640 + az() * 60), PISO + h / 2 - 40, -900 - az() * 700));
  }
  const suelo = malla(terreno(3600, 3900, 170, 180, (x, z) => (fbm(x / 130, z / 130, 2, 4) - 0.5) * 60 - 120 * Math.exp(-(x * x + (z - 380) ** 2) / 60000) * 0.5), piedra(0x3c3634, { grano: 11 }), 0, PISO, -900);
  objeto.add(suelo);

  const { objeto: av, helices } = avion();
  av.scale.setScalar(1.05);
  const bomba = new THREE.Group();
  const acero = metal(0x39423a, { roughness: 0.42 });
  bomba.add(malla(new THREE.LatheGeometry([[0, -120], [18, -112], [22, -70], [44, -20], [50, 30], [40, 84], [20, 116], [0, 126]].map(([x, y]) => new THREE.Vector2(x, -y!)), 36), acero));
  const faja = malla(new THREE.TorusGeometry(50, 4, 10, 40).rotateX(Math.PI / 2), materia({ color: 0xc8261a, roughness: 0.4 }), 0, -28, 0);
  bomba.add(faja);
  for (let k = 0; k < 4; k++) {
    const f = malla(new RoundedBoxGeometry(56, 58, 5, 2, 2), acero);
    f.position.set(Math.cos((k * Math.PI) / 2) * 34, 108, Math.sin((k * Math.PI) / 2) * 34);
    f.rotation.y = (-k * Math.PI) / 2;
    bomba.add(f);
  }
  objeto.add(av, bomba);

  const E: V3 = [0, PISO + 40, Z];
  const fuego = humo(110, (_i, a) => { const q = a() * TAU, v = 500 + a() * 1500; return { o: E, v: [Math.cos(q) * v, 250 + a() * 2300, Math.sin(q) * v * 0.6 + 250], nace: BUM + a() * 0.12, vida: 0.8 + a() * 1.1, tam: 170 + a() * 230 }; }, { fuego: 1.3, color: 0x1c1514, crece: 2.8, roce: 3 });
  const hongo = humo(80, (_i, a) => ({ o: [(a() - 0.5) * 200, PISO + 60, Z - 120], v: [(a() - 0.5) * 900, 900 + a() * 1500, -200], nace: BUM + 0.1 + a() * 1.3, vida: 2.8 + a() * 2.4, tam: 220 + a() * 220 }), { fuego: 0.4, color: 0x2e2725, crece: 3.4, roce: 1.8, semilla: 5 });
  const anillo = humo(60, (i) => ({ o: [0, PISO + 30, Z], v: [Math.cos((i / 60) * TAU) * 2600, 40, Math.sin((i / 60) * TAU) * 2000], nace: BUM, vida: 1.5, tam: 150 }), { color: 0x6a5a4e, crece: 2.6, roce: 3, semilla: 6, opaco: 0.65 });
  const trozos = (n: number, s0: number, s1: number, sem: number): Trozo[] => {
    const a = azarDe(sem);
    return Array.from({ length: n }, () => { const q = a() * TAU, v = 250 + a() * 900; return { o: [(a() - 0.5) * 160, PISO + 40, Z], v: [Math.cos(q) * v, 700 + a() * 1700, 500 + a() * 2600], nace: BUM, s: s0 + a() * (s1 - s0), giro: 18 }; });
  };
  const r1 = escombros(roca(36, 4, 3), piedra(0x4e4643), trozos(50, 0.3, 1.5, 3), { piso: PISO + 6 });
  const r2 = escombros(roca(30, 9, 3), piedra(0x6a5a50), trozos(46, 0.3, 1.3, 8), { piso: PISO + 6 });
  const vigas = escombros(new RoundedBoxGeometry(14, 190, 14, 2, 3), metal(0x4a3a30, { roughness: 0.7 }), trozos(16, 0.6, 1.2, 12), { piso: PISO + 10 });
  const paso = juntar(objeto, fondo, reflejo(PISO + 4, { fuerza: 0.6, charcos: 1 }), hongo, anillo, r1, r2, vigas, fuego);
  return {
    objeto, ambiente: 1.1, principal: 1.35,
    sol: { color: 0xffc090, pos: [1100, 700, 500] }, borde: { color: 0xff9a50, fuerza: 1.1 },
    niebla: { color: 0x3a261c, densidad: 0.8, alto: PISO + 220, caida: 380 },
    pose: (t, _d, p) => sale(p, t, CHOQUE_S.bombardeo, BUM + 0.12, E, { s: 0.4, arco: 160, cerca: 1050, vueltas: 2 }),
    destello: (t) => (t < BUM ? undefined : { x: 0, y: PISO + 330, z: Z + 220, color: 0xff8a3a, f: 14 * Math.exp(-(t - BUM) * 3) + 0.9 + 0.25 * Math.sin(t * 19) }),
    camara: (t) => ({ tiembla: t > BUM ? 34 * Math.exp(-(t - BUM) * 3) : 1.5, y: pista(t, [[0, 170], [1.1, 0]]) }),
    paso(t, d) {
      const k = t / 1.5;
      av.position.set(mezcla(-1250, 1500, k), 640 + Math.sin(t * 2.5) * 14 + k * 90, mezcla(-1000, -150, k));
      av.rotation.set(-0.05, Math.PI / 2 - 0.3, -0.16 + Math.sin(t * 3) * 0.03, 'YXZ');
      helices.forEach((h, i) => { h.rotation.z = t * 47 + i; });
      const c = limitar((t - 0.6) / (BUM - 0.6));
      bomba.visible = t > 0.6 && t < BUM;
      bomba.position.set(mezcla(-150, 0, c), mezcla(600, PISO + 90, c ** 1.8), mezcla(-640, Z, c));
      bomba.rotation.set(0, t * 7, (1 - c) * 1.25);
      paso(t, d);
    },
  };
}
