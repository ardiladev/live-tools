// widgets/show/mvp/tresD/historias/cohete.ts — Historia del MVP: Cohete
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CHOQUE_S } from '../../repertorio';
import { azarDe, type Escenario, frena, limitar, oro, pista, type Taller, tenir } from '../base';
import { cielo, humo, juntar, malla, materia, metal, piedra, reflejo, type V3 } from '../taller';
import { PISO, sale, TAU } from './comun';

export function cohete({ tinte, luz }: Taller): Escenario {
  const objeto = new THREE.Group();
  const SALE = 1.05, BUM = 1.95;
  const C: V3 = [0, 430, -500];
  const fondo = cielo({ arriba: 0x050818, abajo: 0x2a2450, nubes: 0x2a2a4a, cuanto: 0.45, estrellas: 1.6 });
  objeto.add(malla(new THREE.PlaneGeometry(5000, 4400).rotateX(-Math.PI / 2), piedra(0x4a4c55, { escala: 90, grano: 3 }), 0, PISO, -500));
  const Z = -620;
  const N = new THREE.Group();
  const blanco = materia({ color: 0xdfe3ea, roughness: 0.32, clearcoat: 0.8, grano: 0.5, manchas: 0.12 });
  const pintura = tenir(tinte, materia({ roughness: 0.3, clearcoat: 1 }), 0.8);
  const cuerpo = [[0, 470], [16, 452], [44, 390], [72, 300], [88, 200], [92, 80], [90, -60], [78, -190], [62, -240], [0, -240]].map(([x, y]) => new THREE.Vector2(x, y));
  N.add(malla(new THREE.LatheGeometry([...cuerpo].reverse(), 64), blanco));
  N.add(malla(new THREE.LatheGeometry([[73.5, 302], [46, 392], [18, 456], [0, 476]].map(([x, y]) => new THREE.Vector2(x, y)), 64), pintura));
  for (const y of [180, -120]) N.add(malla(new THREE.TorusGeometry(y > 0 ? 90 : 86, 6, 12, 64).rotateX(Math.PI / 2), pintura, 0, y, 0));
  N.add(malla(new THREE.TorusGeometry(36, 9, 16, 48), oro(), 0, 110, 86), malla(new THREE.SphereGeometry(34, 28, 18).scale(1, 1, 0.3), materia({ color: 0x0c2c44, roughness: 0.04, metalness: 0.5, clearcoat: 1 }), 0, 110, 86));
  const aleta = new THREE.Shape();
  aleta.moveTo(70, -40); aleta.quadraticCurveTo(190, -130, 196, -330); aleta.quadraticCurveTo(140, -262, 60, -226); aleta.closePath();
  const gA = new THREE.ExtrudeGeometry(aleta, { depth: 12, bevelEnabled: true, bevelSize: 5, bevelThickness: 5, bevelSegments: 4 }).translate(0, 0, -6);
  for (let i = 0; i < 4; i++) { const a = malla(gA, pintura); a.rotation.y = (i / 4) * TAU + 0.5; N.add(a); }
  N.add(malla(new THREE.CylinderGeometry(38, 62, 60, 40, 1, true), metal(0x2a2c30, { side: THREE.DoubleSide }), 0, -262, 0));
  objeto.add(N);

  // Torre de lanzamiento.
  const hierro = metal(0x6a3a2c, { roughness: 0.6 });
  const torre = new THREE.InstancedMesh(new RoundedBoxGeometry(12, 1, 12, 1, 2), hierro, 90);
  const o = new THREE.Object3D();
  let q = 0;
  const viga = (a: V3, b: V3) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    o.position.copy(A).add(B).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    o.scale.set(1, A.distanceTo(B), 1);
    o.updateMatrix();
    torre.setMatrixAt(q++, o.matrix);
  };
  for (let i = 0; i < 10; i++) {
    const y = PISO + i * 110, x0 = 260, x1 = 370, z0 = Z - 60, z1 = Z + 60;
    for (const x of [x0, x1]) for (const z of [z0, z1]) viga([x, y, z], [x, y + 110, z]);
    viga([x0, y, z1], [x1, y + 110, z1]);
    viga([x1, y, z1], [x0, y + 110, z1]);
    viga([x0, y + 110, z1], [x1, y + 110, z1]);
  }
  viga([260, PISO + 640, Z], [110, PISO + 640, Z]);
  torre.count = q;
  torre.castShadow = torre.receiveShadow = true;
  objeto.add(torre);

  // Cuenta atrás.
  const cifras = [3, 2, 1].map((n) => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d')!;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '400 430px Anton, Impact, sans-serif';
    g.lineWidth = 26;
    g.strokeStyle = '#5a2c04';
    g.strokeText(String(n), 256, 280);
    g.fillStyle = '#ffd66a';
    g.fillText(String(n), 256, 280);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(620, 620), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    m.position.set(0, 330, 200);
    m.renderOrder = 5;
    objeto.add(m);
    return m;
  });

  const alturaN = (t: number) => PISO + 300 + (t < SALE ? 0 : 1500 * ((t - SALE) / 0.9) ** 2.3);
  const chorro = humo(120, (_i, a) => { const nace = 0.85 + a() * 1.0; return { o: [(a() - 0.5) * 50, alturaN(nace) - 290, Z], v: [(a() - 0.5) * 200, -900 - a() * 500, (a() - 0.5) * 200], nace, vida: 0.3 + a() * 0.4, tam: 90 + a() * 70 }; }, { fuego: 1.7, color: 0x8a8a92, crece: 2, roce: 2 });
  const nube = humo(110, (_i, a) => { const g = a() * TAU, v = 700 + a() * 1300; return { o: [0, PISO + 40, Z], v: [Math.cos(g) * v, 60 + a() * 260, Math.sin(g) * v * 0.7 + 200], nace: 0.8 + a() * 0.9, vida: 2.4 + a() * 2.4, tam: 170 + a() * 170 }; }, { fuego: 0.28, color: 0x9a96a4, crece: 2.8, roce: 2.4, semilla: 4 });
  const estela = humo(70, (i) => { const nace = SALE + (i / 70) * 0.85; return { o: [Math.sin(i * 3.3) * 26, alturaN(nace) - 330, Z], v: [Math.sin(i * 7) * 60, -160, 0], nace, vida: 2.4, tam: 100 }; }, { fuego: 0.3, color: 0x8a8894, crece: 2.6, semilla: 7 });

  // Fuegos artificiales: cada estallido, cientos de estrellas con su caída.
  const az = azarDe(91);
  const NF = 1500;
  const vel = new Float32Array(NF * 3), org = new Float32Array(NF * 3), dat = new Float32Array(NF * 2), col = new Float32Array(NF * 3);
  const colores = [[4, 2.6, 0.8], [4, 0.8, 1.7], [0.7, 2.3, 4.5], [1.1, 4, 1.4], [2.8, 1.2, 4.5]] as const;
  const salvas = [[C[0], C[1], C[2], BUM, 1500, 0], [-330, 560, -900, BUM + 0.45, 900, 1], [350, 480, -900, BUM + 0.7, 900, 2], [-260, 150, -1100, BUM + 1.25, 850, 3], [300, 720, -1000, BUM + 1.6, 950, 4], [0, 640, -1100, BUM + 2.3, 1000, 1], [-350, 330, -900, BUM + 3, 900, 2], [340, 260, -900, BUM + 3.5, 900, 0]] as const;
  for (let i = 0; i < NF; i++) {
    const s = salvas[i < 500 ? 0 : 1 + (i % 7)]!;
    const a = az() * TAU, z = az() * 2 - 1, r = Math.sqrt(1 - z * z), v = s[4] * (0.75 + az() * 0.3);
    org.set([s[0], s[1], s[2]], i * 3);
    vel.set([Math.cos(a) * r * v, z * v, Math.sin(a) * r * v], i * 3);
    dat.set([s[3], 1.2 + az() * 0.8], i * 2);
    col.set(i < 500 && i % 2 ? colores[1] : colores[s[5]]!, i * 3);
  }
  const gF = new THREE.BufferGeometry();
  gF.setAttribute('position', new THREE.BufferAttribute(org, 3));
  gF.setAttribute('v', new THREE.BufferAttribute(vel, 3));
  gF.setAttribute('dato', new THREE.BufferAttribute(dat, 2));
  gF.setAttribute('col', new THREE.BufferAttribute(col, 3));
  const uF = { t: { value: 0 }, map: { value: luz } };
  const fuegos = new THREE.Points(gF, new THREE.ShaderMaterial({
    uniforms: uF, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec3 v, col; attribute vec2 dato; uniform float t; varying vec3 c;
      void main(){ float e = t - dato.x; float p = e / dato.y; vec3 q = position + v * (1.0 - exp(-2.8 * e)) / 2.8 + vec3(0.0, -150.0 * e * e, 0.0);
        c = col * pow(max(0.0, 1.0 - p), 1.3) * (0.7 + 0.5 * sin(t * 40.0 + position.x + v.x)); vec4 mv = viewMatrix * vec4(q, 1.0);
        gl_PointSize = (e < 0.0 || p > 1.0) ? 0.0 : 46.0 * 1000.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform sampler2D map; varying vec3 c; void main(){ gl_FragColor = vec4(c * texture2D(map, gl_PointCoord).r, 1.0); }`,
  }));
  fuegos.frustumCulled = false;
  objeto.add(fuegos);
  const paso = juntar(objeto, fondo, reflejo(PISO, { fuerza: 0.6, charcos: 0.75, olas: 2 }), estela, nube, chorro);
  return {
    objeto, ambiente: 0.7, principal: 0.8,
    sol: { color: 0xc8d4ff, pos: [-900, 1000, 1200] }, borde: { color: 0x9ab4ff, fuerza: 1 },
    niebla: { color: 0x141430, densidad: 0.55, alto: PISO + 180, caida: 300 },
    pose(t, _d, p) { sale(p, t, CHOQUE_S.cohete, BUM + 0.05, C, { s: 0.25, cerca: 700, vueltas: 2 }); },
    destello: (t) => (t < 0.8 ? undefined : t < BUM ? { x: 0, y: Math.max(PISO + 80, alturaN(t) - 330), z: Z + 90, color: 0xffa050, f: 3 + Math.sin(t * 37) } : { x: 0, y: C[1], z: C[2] + 200, color: 0xffc890, f: 7 * Math.exp(-(t - BUM) * 3) + 0.4 }),
    camara: (t) => ({ tiembla: t > 0.85 && t < 1.8 ? 9 : t > BUM ? 16 * Math.exp(-(t - BUM) * 5) : 0, y: pista(t, [[0, -120], [1.1, -90], [1.8, 190], [2.5, 0]]) }),
    paso(t, d) {
      uF.t.value = t;
      cifras.forEach((c, i) => {
        const k = (t - i * 0.33) / 0.33;
        c.visible = k >= 0 && k < 1;
        c.scale.setScalar(1.7 - 0.7 * frena(limitar(k * 2.4)) + limitar(k - 0.75) * 0.8);
        (c.material as THREE.MeshBasicMaterial).opacity = limitar(k * 6) * limitar((1 - k) * 5);
      });
      N.visible = t < BUM;
      N.position.set(t > 0.75 && t < 1.4 ? Math.sin(t * 80) * 3 : 0, alturaN(t), Z);
      N.rotation.y = t * 0.6;
      paso(t, d);
    },
  };
}
