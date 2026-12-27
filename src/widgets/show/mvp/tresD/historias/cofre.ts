// widgets/show/mvp/tresD/historias/cofre.ts — Historia del MVP: Cofre del tesoro
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CHOQUE_S } from '../../repertorio';
import { azarDe, type Escenario, frena, limitar, mezcla, oro, pista, type Taller } from '../base';
import { cielo, escombros, esculpir, fbm, haz, humo, juntar, malla, materia, piedra, roca, tentaculo, terreno, type Trozo } from '../taller';
import { PISO, sale, TAU } from './comun';

export function cofre(_: Taller): Escenario {
  const objeto = new THREE.Group();
  const ABRE = 1.0;
  const Z = -420;
  const Y = PISO + 20;
  const fondo = cielo({ arriba: 0x0f6a8a, abajo: 0x02202e, nubes: 0x0a4a62, cuanto: 0.5, horizonte: 0.35 });
  objeto.add(malla(terreno(3600, 3900, 200, 220, (x, z) => 26 * Math.sin((x + 60 * Math.sin(z / 170)) / 46 + fbm(x / 200, z / 200) * 7) * fbm(x / 260, z / 260, 4) + (fbm(x / 420, z / 420) - 0.5) * 150), piedra(0x9a8a62, { grano: 4, escala: 14, manchas: 0.35, sss: 0x0a3a40, sssF: 0.3 }), 0, PISO - 30, -900));
  const az = azarDe(14);
  for (let i = 0; i < 9; i++) objeto.add(malla(roca(90 + az() * 130, i + 40, 4), piedra(0x3a4a48), (i % 2 ? 1 : -1) * (430 + az() * 420), PISO - 10, -500 - az() * 900));

  // Algas con esqueleto.
  const algas = Array.from({ length: 16 }, (_, i) => {
    const largo = 330 + az() * 520;
    const a = tentaculo({ largo, r: (u) => (13 + 5 * Math.sin(u * 40)) * (1 - u * 0.85), huesos: 12, tramos: 48, lados: 8, mat: materia({ color: i % 3 ? 0x1c5a30 : 0x6a3a1c, sss: i % 3 ? 0x2a9a40 : 0xb06a20, sssF: 0.55, side: THREE.DoubleSide }) });
    a.objeto.scale.z = 0.3;
    a.objeto.position.set((i % 2 ? 1 : -1) * (330 + az() * 460), PISO - 30, -250 - az() * 900);
    objeto.add(a.objeto);
    return { ...a, f: az() * 6 };
  });

  // El cofre: tablas de madera, herrajes de oro y tapa curva que gira en su bisagra.
  const caja = new THREE.Group();
  caja.position.set(0, Y, Z);
  const madera = piedra(0x5a3216, { escala: 46, grano: 7, manchas: 0.6 });
  madera.vertexColors = true;
  const tabla = (g: THREE.BufferGeometry, eje: 'x' | 'y') => esculpir(g, (p) => {
    const q = eje === 'y' ? p.y : p.z;
    return -7 * Math.max(0, 1 - Math.abs(((q + 600) % 48) - 24) / 24 - 0.82) * 5.5 + (fbm(p.x / 90, p.y / 7, p.z / 7, 3) - 0.5) * 7;
  }, 14);
  const W = 460, H = 210, P = 290;
  for (const [w, h, pr, x, y, z] of [[W, H, 24, 0, H / 2, P / 2], [W, H, 24, 0, H / 2, -P / 2], [24, H, P, W / 2, H / 2, 0], [24, H, P, -W / 2, H / 2, 0], [W, 20, P, 0, 12, 0]] as const)
    caja.add(malla(tabla(new THREE.BoxGeometry(w, h, pr, Math.ceil(w / 12), Math.ceil(h / 6), Math.ceil(pr / 12)), 'y'), madera, x, y, z));
  const tapa = new THREE.Group();
  tapa.position.set(0, H, -P / 2);
  const arco = tabla(new THREE.CylinderGeometry(P / 2 + 10, P / 2 + 10, W + 14, 56, 30, false, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), 'x');
  const lomo = malla(arco, madera, 0, 0, P / 2);
  lomo.scale.y = 0.75;
  (madera as THREE.Material).side = THREE.DoubleSide;
  tapa.add(lomo);
  const herraje = oro({ roughness: 0.28 });
  for (const x of [-W / 2 + 34, 0, W / 2 - 34]) {
    caja.add(malla(new RoundedBoxGeometry(34, H + 6, 10, 3, 4), herraje, x, H / 2, P / 2 + 15));
    const cinta = malla(new THREE.TorusGeometry(P / 2 + 14, 9, 10, 48, Math.PI).rotateY(Math.PI / 2), herraje, x, 0, P / 2);
    cinta.scale.set(2, 0.75, 1);
    tapa.add(cinta);
  }
  const cerradura = malla(new RoundedBoxGeometry(74, 92, 24, 4, 10), herraje, 0, -26, P + 12);
  tapa.add(cerradura);
  caja.add(tapa);
  const monedaG = new THREE.CylinderGeometry(20, 20, 5, 28);
  const monedaM = oro({ roughness: 0.22 });
  const pila = new THREE.InstancedMesh(monedaG, monedaM, 220);
  const o = new THREE.Object3D();
  for (let i = 0; i < 220; i++) {
    const x = (az() - 0.5) * (W - 60), z = (az() - 0.5) * (P - 60);
    o.position.set(x, H - 60 + 62 * Math.cos((x / W) * 2.6) * Math.cos((z / P) * 2.6) + az() * 14, z);
    o.rotation.set((az() - 0.5) * 1.6, az() * 3, (az() - 0.5) * 1.6);
    o.updateMatrix();
    pila.setMatrixAt(i, o.matrix);
  }
  pila.castShadow = pila.receiveShadow = true;
  caja.add(pila);
  objeto.add(caja);

  const chorro = escombros(monedaG, monedaM, Array.from({ length: 110 }, (): Trozo => {
    const a = az() * TAU, v = 120 + az() * 620;
    return { o: [(az() - 0.5) * 300, Y + H, Z], v: [Math.cos(a) * v, 800 + az() * 1000, 150 + az() * 1000], nace: ABRE + 0.05 + az() * 0.55, s: 0.8 + az() * 0.7, giro: 16 };
  }), { grav: 1050, piso: PISO - 6, roce: 1.4 });
  const burbuja = escombros(new THREE.SphereGeometry(12, 20, 16), new THREE.MeshPhysicalMaterial({ color: 0xbfefff, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.3, clearcoat: 1, envMapIntensity: 0.9 }), Array.from({ length: 120 }, (_, i): Trozo => ({
    o: i < 60 ? [(az() - 0.5) * 380, Y + H, Z] : [(az() - 0.5) * 1100, PISO, -200 - az() * 500], v: [(az() - 0.5) * 260, 120 + az() * 260, az() * 420], nace: i < 60 ? ABRE + az() * 0.8 : az() * 3.5, s: 0.4 + az() * 1.8, giro: 0,
  })), { grav: -190, roce: 0.8 });
  const arena = humo(44, (_i, a) => ({ o: [(a() - 0.5) * 560, PISO + 10, Z + 150], v: [(a() - 0.5) * 760, 120 + a() * 200, 240 * a()], nace: a() < 0.4 ? a() * 0.8 : ABRE + a() * 0.3, vida: 1.6 + a() * 1.6, tam: 130 + a() * 120 }), { color: 0x7a7050, opaco: 0.5, roce: 2.6 });
  const luzF = { value: 0 };
  const solF = { value: 0.13 };
  const oroLuz = haz(2600, 860, 150, new THREE.Color(1, 0.72, 0.3), luzF);
  oroLuz.position.set(0, Y + H + 2560, Z);
  objeto.add(oroLuz);
  for (const x of [-520, -120, 330, 700]) {
    const h = haz(2700, 60, 190, new THREE.Color(0.35, 0.85, 1), solF);
    h.position.set(x, 1400, -800);
    h.rotation.z = -0.22;
    objeto.add(h);
  }
  const paso = juntar(objeto, fondo, arena, chorro, burbuja);
  return {
    objeto, ambiente: 0.6, principal: 0.75, rayos: 0.8,
    sol: { color: 0x9ae4ff, pos: [-420, 1500, 700] }, borde: { color: 0x58d4ff, fuerza: 1 },
    niebla: { color: 0x05303e, densidad: 0.6, alto: 200, caida: 900 },
    pose: (t, _d, p) => sale(p, t, CHOQUE_S.cofre, ABRE + 0.15, [0, Y + 170, Z], { s: 0.42, arco: 210, cerca: 560, vueltas: 1.5 }),
    destello: (t) => ({ x: 0, y: Y + H + 60, z: Z + 60, color: 0xffb440, f: t < ABRE ? 0.2 + 0.5 * limitar(t) * Math.abs(Math.sin(t * 21)) : 2.6 + 3 * Math.exp(-(t - ABRE) * 4) }),
    camara: (t) => ({ z: pista(t, [[0, -260], [1, -200], [1.9, 0]]), y: pista(t, [[0, -160], [1, -120], [1.9, 0]]), tiembla: t < ABRE ? t * 4 : 0 }),
    paso(t, d) {
      const nervio = t < ABRE ? limitar(t - 0.25) * Math.sin(t * 58) : 0;
      caja.rotation.set(0, -0.32 + nervio * 0.03, nervio * 0.045);
      tapa.rotation.x = -(t < ABRE ? Math.max(0, nervio) * 0.12 : pista(t, [[ABRE, 0.05], [ABRE + 0.28, 2.05, frena], [ABRE + 0.5, 1.75], [ABRE + 0.7, 1.86]]));
      luzF.value = 0.75 * frena(limitar((t - ABRE) / 0.4)) * (d > 0.3 ? mezcla(1, 0.45, limitar(d)) : 1);
      for (const a of algas) a.huesos.forEach((h, i) => { h.rotation.z = Math.sin(t * 1.5 + a.f - i * 0.5) * 0.09 + (t > ABRE ? Math.sign(a.objeto.position.x) * -0.05 * Math.exp(-(t - ABRE) * 1.6) : 0); h.rotation.x = Math.cos(t * 1.1 + a.f - i * 0.4) * 0.05; });
      paso(t, d);
    },
  };
}
