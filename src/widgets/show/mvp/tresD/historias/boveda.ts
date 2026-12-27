// widgets/show/mvp/tresD/historias/boveda.ts — Historia del MVP: Bóveda de banco
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CHOQUE_S } from '../../repertorio';
import { azarDe, entra, type Escenario, frena, limitar, oro, pista, suave, type Taller, tenir, Y0 } from '../base';
import { humo, juntar, malla, materia, metal, reflejo } from '../taller';
import { PISO, sale, TAU } from './comun';

export function boveda({ tinte }: Taller): Escenario {
  const objeto = new THREE.Group();
  const Z = -480;
  const R = 440;
  const acero = metal(0x9aa2ac, { roughness: 0.28, metalness: 1, envMapIntensity: 0.5 });
  const oscuro = metal(0x3a4048, { roughness: 0.4, metalness: 1, envMapIntensity: 0.5 });
  // Pared con el hueco redondo.
  const f = new THREE.Shape();
  f.moveTo(-1300, -1500); f.lineTo(1300, -1500); f.lineTo(1300, 1700); f.lineTo(-1300, 1700); f.closePath();
  f.holes.push(new THREE.Path().absarc(0, 0, R + 14, 0, TAU, true));
  const pared = malla(new THREE.ExtrudeGeometry(f, { depth: 130, bevelEnabled: true, bevelSize: 14, bevelThickness: 14, bevelSegments: 5, curveSegments: 90 }), metal(0x2c323b, { roughness: 0.55, escala: 90, metalness: 0.7 }), 0, Y0, Z - 130);
  objeto.add(pared);
  const marco = malla(new THREE.TorusGeometry(R + 44, 34, 20, 120), oro({ roughness: 0.3 }), 0, Y0, Z + 14);
  objeto.add(marco);
  const remaches = new THREE.InstancedMesh(new THREE.SphereGeometry(13, 18, 12), acero, 40);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 40; i++) remaches.setMatrixAt(i, m4.makeTranslation(Math.cos((i / 40) * TAU) * (R + 118), Y0 + Math.sin((i / 40) * TAU) * (R + 118), Z + 14));
  remaches.castShadow = true;
  objeto.add(remaches);

  // La puerta: disco de acero torneado, cerrojos y volante.
  const bisagra = new THREE.Group();
  bisagra.position.set(-R - 20, Y0, Z + 30);
  const puerta = new THREE.Group();
  puerta.position.x = R + 20;
  const perfil = [[0, 34], [70, 34], [84, 22], [190, 22], [200, 34], [290, 34], [304, 20], [392, 20], [402, 34], [R - 14, 34], [R, 20], [R, -90], [R - 30, -120], [0, -120]].map(([x, y]) => new THREE.Vector2(x, y));
  puerta.add(malla(new THREE.LatheGeometry(perfil, 128).rotateX(Math.PI / 2), acero));
  const cerrojos = Array.from({ length: 12 }, (_, i) => {
    const c = malla(new THREE.CylinderGeometry(19, 19, 150, 24).rotateZ(Math.PI / 2), oro({ roughness: 0.2 }));
    const g = new THREE.Group();
    g.rotation.z = (i / 12) * TAU;
    g.position.z = 40;
    g.add(c, malla(new RoundedBoxGeometry(50, 62, 34, 3, 8), oscuro, 290, 0, 0));
    puerta.add(g);
    return c;
  });
  const volante = new THREE.Group();
  volante.position.z = 92;
  volante.add(malla(new THREE.TorusGeometry(150, 15, 18, 80), oro({ roughness: 0.16 })), malla(new THREE.SphereGeometry(42, 32, 20), oro({ roughness: 0.16 })));
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    g.rotation.z = (i / 5) * TAU;
    g.add(malla(new THREE.CylinderGeometry(9, 12, 150, 18), acero, 0, 78, 0), malla(new THREE.SphereGeometry(20, 20, 14), acero, 0, 178, 0));
    volante.add(g);
  }
  puerta.add(malla(new THREE.CylinderGeometry(30, 40, 90, 32).rotateX(Math.PI / 2), oscuro, 0, 0, 50), volante);
  bisagra.add(puerta);
  objeto.add(bisagra);

  // Adentro: túnel, montañas de lingotes y láseres del color de la bailarina.
  const tunel = malla(new THREE.CylinderGeometry(R + 10, R + 10, 1500, 90, 12, true).rotateX(Math.PI / 2), metal(0x6a5a3a, { side: THREE.BackSide, roughness: 0.45 }), 0, Y0, Z - 880);
  const tope = malla(new THREE.CircleGeometry(R + 10, 60), metal(0x4a4030), 0, Y0, Z - 1620);
  objeto.add(tunel, tope);
  const az = azarDe(21);
  const lingote = new THREE.CylinderGeometry(38, 54, 40, 4, 1).rotateY(Math.PI / 4).scale(1.9, 1, 0.8);
  const L = new THREE.InstancedMesh(lingote.toNonIndexed(), oro({ roughness: 0.24, flatShading: true }), 130);
  let n = 0;
  for (const [x0, z0, b] of [[-240, -420, 5], [240, -420, 5], [0, -800, 7]] as const) for (let y = 0; y < b; y++) for (let k = 0; k < b - y; k++) for (let q = 0; q < 2 && n < 130; q++)
    L.setMatrixAt(n++, m4.makeTranslation(x0 + (k - (b - y - 1) / 2) * 130 + (az() - 0.5) * 8, Y0 - R + 110 + y * 41, Z + z0 - q * 95));
  L.count = n;
  L.castShadow = L.receiveShadow = true;
  objeto.add(L);
  const laserC = tenir(tinte, { color: new THREE.Color() }, 5, 0.12).color;
  const laseres = Array.from({ length: 9 }, (_, i) => {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 1500, 8), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    (l.material as THREE.MeshBasicMaterial).color = laserC;
    l.position.set(0, Y0 + (az() - 0.5) * 500, Z - 180 - i * 55);
    objeto.add(l);
    return { l, a: az() * 3, v: (az() - 0.5) * 3 };
  });
  objeto.add(malla(new THREE.PlaneGeometry(5000, 3000).rotateX(-Math.PI / 2), materia({ color: 0x1c2026, roughness: 0.25, clearcoat: 1, grano: 0.4, escala: 120, manchas: 0.5 }), 0, PISO, 300));
  const vapor = humo(60, (i, a) => { const q = (i / 60) * TAU; return { o: [Math.cos(q) * R, Y0 + Math.sin(q) * R, Z + 40], v: [Math.cos(q) * 420, Math.sin(q) * 420, 300 + a() * 400], nace: 0.95 + a() * 0.4, vida: 1 + a(), tam: 90 + a() * 90 }; }, { color: 0xaab4c0, opaco: 0.4 });
  const paso = juntar(objeto, reflejo(PISO, { fuerza: 0.7, z: 300, largo: 3000 }), vapor);
  return {
    objeto, ambiente: 0.75, principal: 0.65,
    sol: { color: 0xeaf2ff, pos: [-700, 1000, 1500] }, borde: { color: 0x9ad0ff, fuerza: 0.6 },
    niebla: { color: 0x1a2028, densidad: 0.35, alto: PISO + 200, caida: 420 },
    pose: (t, _d, p) => sale(p, t, CHOQUE_S.boveda, 1.35, [0, Y0 - 40, Z - 620], { s: 0.7, cerca: 520, vueltas: 1 }),
    destello: (t) => ({ x: 0, y: Y0 + 60, z: Z - 330, color: 0xffc050, f: t < 1 ? 0.3 : 0.5 * suave(limitar((t - 1) / 0.6)) + 0.15 }),
    camara: (t) => ({ z: pista(t, [[0, -380], [0.8, -300], [1.8, 0]]), tiembla: t > 0.85 && t < 1.5 ? 4 : 0 }),
    paso(t, d) {
      volante.rotation.z = -pista(t, [[0, 0], [0.8, TAU * 1.25, suave]]);
      const suelta = pista(t, [[0.5, 0], [0.86, 1, frena]]);
      for (const c of cerrojos) c.position.x = 385 - suelta * 96;
      bisagra.rotation.y = -pista(t, [[0.95, 0], [1.25, 0.25, entra], [1.95, 1.92, frena]]);
      laseres.forEach(({ l, a, v }) => {
        l.rotation.z = a + t * v;
        l.visible = d < 0.1;
      });
      paso(t, d);
    },
  };
}
