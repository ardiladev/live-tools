// widgets/show/mvp/tresD/historias/rayo.ts — Historia del MVP: Rayo
import * as THREE from 'three';
import { CHOQUE_S } from '../../repertorio';
import { azarDe, type Escenario, limitar, type Taller, Y0 } from '../base';
import {
  cielo, cresta, cuerno, escombros, fbm, humo, juntar, malla, piedra, reflejo, roca, tentaculo, terreno, type Trozo, type V3,
} from '../taller';
import { PISO, TAU } from './comun';

/** Un rayo quebrado de `a` a `b`, con ramas. */
function trazo(a: V3, b: V3, semilla: number, r: number, ramas: number, quiebre = 0.13): THREE.BufferGeometry[] {
  const az = azarDe(semilla);
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  let pts = [A, B];
  let amp = A.distanceTo(B) * quiebre;
  for (let k = 0; k < 5; k++) {
    const sig: THREE.Vector3[] = [];
    pts.forEach((p, i) => {
      sig.push(p);
      const n = pts[i + 1];
      if (n) sig.push(p.clone().lerp(n, 0.5).add(new THREE.Vector3((az() - 0.5) * amp, (az() - 0.5) * amp * 0.5, (az() - 0.5) * amp)));
    });
    pts = sig;
    amp *= 0.54;
  }
  const g: THREE.BufferGeometry[] = [];
  const camino = new THREE.CurvePath<THREE.Vector3>();
  pts.forEach((p, i) => pts[i + 1] && camino.add(new THREE.LineCurve3(p, pts[i + 1]!)));
  g.push(new THREE.TubeGeometry(camino as unknown as THREE.Curve<THREE.Vector3>, 96, r, 5));
  for (let i = 0; i < ramas; i++) {
    const p = pts[Math.floor((0.15 + az() * 0.6) * pts.length)]!;
    const l = A.distanceTo(B) * (0.16 + az() * 0.22);
    g.push(...trazo([p.x, p.y, p.z], [p.x + (az() - 0.5) * l * 2, p.y - l, p.z + (az() - 0.5) * 100], semilla + i * 13 + 1, r * 0.5, 0));
  }
  return g;
}

export function rayo(_: Taller): Escenario {
  const objeto = new THREE.Group();
  const T = CHOQUE_S.rayo;
  const fondo = cielo({ arriba: 0x0a0e1c, abajo: 0x1e2a44, nubes: 0x2c3650, cuanto: 1 });
  objeto.add(malla(terreno(3600, 3900, 230, 240, (x, z) => {
    const r = Math.hypot(x * 0.8, z - 460);
    return 250 * Math.exp(-(r * r) / 90000) * (0.75 + 0.5 * cresta(x / 170, z / 170, 2)) + (cresta(x / 420, z / 420, 5) - 0.45) * 230 * limitar(r / 700) + (fbm(x / 60, z / 60) - 0.5) * 30;
  }), piedra(0x3a4048, { grano: 13, escala: 48, roughness: 0.55 }), 0, PISO - 70, -900));
  // Árboles secos con esqueleto, azotados por el viento.
  const corteza = piedra(0x1c1a1e, { escala: 16 });
  const arboles = [-600, -440, 480, 640].map((x, i) => {
    const largo = 520 + i * 40;
    const a = tentaculo({ largo, r: (u) => 25 * (1 - u) ** 0.8 + 3, huesos: 9, tramos: 60, lados: 14, mat: corteza, relieve: (_u, an, y) => 4 * cresta(an * 2, y / 40) });
    a.objeto.position.set(x, PISO - 30, -420 - (i % 2) * 260);
    for (let k = 0; k < 8; k++) {
      const s = k % 2 ? 1 : -1, l = 130 + (k * 37) % 110;
      a.huesos[3 + (k % 6)]!.add(malla(cuerno([[0, 0, 0], [s * l * 0.4, l * 0.3, 20], [s * l * 0.75, l * 0.8, 10 - k * 6], [s * l, l * 1.25, 0]], 9), corteza));
    }
    objeto.add(a.objeto);
    return a;
  });
  const luzRayo = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 6, 10) });
  const golpes: [number, V3, V3, number, number][] = [[0.3, [-520, 1500, -1900], [-420, PISO + 40, -1900], 6, 3], [0.8, [560, 1500, -1400], [430, PISO + 40, -1300], 8, 4], [1.35, [-460, 1400, -900], [-360, PISO + 60, -800], 10, 4], [T - 0.04, [90, 1350, -260], [0, Y0 + 40, -40], 15, 6], [T + 0.09, [-200, 1350, -300], [0, Y0 + 40, -40], 9, 4], [T + 1.5, [500, 1500, -1500], [420, PISO, -1500], 7, 3], [T + 2.9, [-500, 1500, -1600], [-470, PISO, -1600], 7, 3]];
  const rayos = golpes.map(([t0, a, b, r, n], i) => {
    const g = new THREE.Group();
    g.add(...trazo(a, b, i * 101 + 7, r, n).map((x) => new THREE.Mesh(x, luzRayo)));
    objeto.add(g);
    return { g, t0 };
  });
  // Arcos eléctricos alrededor de la medalla: varios dibujos que se turnan.
  const arcos = Array.from({ length: 9 }, (_, i) => {
    const g = new THREE.Group();
    const az = azarDe(i * 9 + 2);
    for (let k = 0; k < 4; k++) {
      const a = az() * TAU, b = a + (az() - 0.5) * 2.2, r = 275 + az() * 90;
      g.add(...trazo([Math.cos(a) * 272, Math.sin(a) * 272, 12], [Math.cos(b) * r, Math.sin(b) * r, 40], i * 40 + k, 2.8, 1, 0.3).map((x) => new THREE.Mesh(x, luzRayo)));
    }
    g.position.y = Y0;
    objeto.add(g);
    return g;
  });
  const az = azarDe(77);
  const NL = 420;
  const lluvia = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.9, 0.9, 90, 4), new THREE.MeshBasicMaterial({ color: 0x9ab4d8, transparent: true, opacity: 0.32, depthWrite: false }), NL);
  lluvia.frustumCulled = false;
  const gotas = Array.from({ length: NL }, () => ({ x: (az() - 0.5) * 1700, y: az() * 2300, z: -900 + az() * 1700, v: 2300 + az() * 900 }));
  objeto.add(lluvia);
  const m = new THREE.Matrix4().makeRotationZ(-0.13);
  const trozos = escombros(roca(26, 6, 3), piedra(0x454b55), Array.from({ length: 50 }, (): Trozo => { const a = az() * TAU, v = 300 + az() * 900; return { o: [0, Y0 - 160, -100], v: [Math.cos(a) * v, 500 + az() * 1100, Math.sin(a) * v + 500], nace: T, s: 0.3 + az() * 1.1, giro: 16 }; }), { piso: PISO });
  const vapor = humo(46, (_i, a) => { const g = a() * TAU; return { o: [0, Y0 - 120, -80], v: [Math.cos(g) * 900, a() * 500 - 80, Math.sin(g) * 400 - 200], nace: T + a() * 0.1, vida: 1.2 + a() * 1.4, tam: 170 + a() * 160 }; }, { color: 0x46506a, fuego: 0.4, tono: 0x5a8aff, roce: 3 });
  const paso = juntar(objeto, fondo, reflejo(PISO - 22, { fuerza: 0.8, charcos: 1, olas: 5 }), vapor, trozos);
  const chispazo = (t: number) => Math.max(0, ...golpes.map(([t0], i) => (t > t0 ? Math.exp(-(t - t0) * 7) * (0.6 + 0.4 * Math.sin(t * 90)) * (i === 3 ? 1.6 : 0.8) : 0)));
  return {
    objeto, ambiente: 0.5, principal: 0.5, rayos: 0.7,
    sol: { color: 0xa8bcf0, pos: [500, 1100, 900] }, borde: { color: 0x7aa4ff, fuerza: 1.5 },
    niebla: { color: 0x101a30, densidad: 0.9, alto: PISO + 260, caida: 420 },
    pose(t, d, p) {
      p.s = t < T - 0.02 ? 0 : 1;
      if (d > 0) p.ry += Math.exp(-d * 2.6) * Math.PI * 4 * Math.exp(-d);
      if (d > 0 && d < 1) p.x = Math.sin(d * 95) * 7 * (1 - d);
    },
    destello(t) {
      const i = golpes.reduce((q, [t0], k) => (t > t0 && k < 5 ? k : q), 0);
      const b = golpes[i]![2];
      return { x: b[0] * 0.8, y: b[1] + 320, z: b[2] + 320, color: 0x9ac0ff, f: 7 * chispazo(t) + (t > T ? 0.5 : 0) };
    },
    camara: (t) => ({ tiembla: chispazo(t) * 12 }),
    paso(t, d) {
      for (const { g, t0 } of rayos) { const e = t - t0; g.visible = e > 0 && (e < 0.09 || (e > 0.13 && e < 0.21) || (e > 0.25 && e < 0.29)); }
      const k = Math.floor(t * 17);
      arcos.forEach((g, i) => {
        g.visible = d > 0.12 && (k * 7) % arcos.length === i && (k % 5 !== 0 || d < 1.4);
        g.rotation.z = k * 1.7;
      });
      fondo.rayo.value = chispazo(t) * 0.9;
      arboles.forEach(({ huesos }, i) => huesos.forEach((h, q) => { h.rotation.z = -0.035 + Math.sin(t * 5 + i * 2 + q * 0.5) * 0.022; }));
      gotas.forEach((g, i) => {
        const y = 1150 - ((g.y + t * g.v) % 2300);
        m.setPosition(g.x - y * 0.13, y, g.z);
        lluvia.setMatrixAt(i, m);
      });
      lluvia.instanceMatrix.needsUpdate = true;
      paso(t, d);
    },
  };
}
