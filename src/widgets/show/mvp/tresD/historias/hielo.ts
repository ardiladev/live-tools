// widgets/show/mvp/tresD/historias/hielo.ts — Historia del MVP: Hielo
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CHOQUE_S } from '../../repertorio';
import { azarDe, entra, type Escenario, frena, limitar, luzShader, mezcla, pista, type Taller, tenir, Y0 } from '../base';
import {
  cielo, cresta, escombros, esculpir, fbm, humo, juntar, LUZ, malla, materia, piedra, reflejo, ruido, terreno, type Trozo, type V3,
} from '../taller';
import { goteo, PISO, TAU } from './comun';

export function hielo({ tinte }: Taller): Escenario {
  const objeto = new THREE.Group();
  const ROMPE = 1.55;
  const fondo = cielo({ arriba: 0x0a1c3a, abajo: 0x2a5a80, nubes: 0x2a4a70, cuanto: 0.5, estrellas: 1 });
  // Auroras del color de la bailarina.
  const c = tenir(tinte, { color: new THREE.Color() }, 0.9, 0.1).color;
  const aurora = new THREE.Mesh(new THREE.PlaneGeometry(3600, 1900), luzShader(/* glsl */ `varying vec2 vUv; uniform float t; uniform vec3 c;
    float w(float x){ return sin(x*3.1+t*0.5)*0.5+sin(x*7.3-t*0.8)*0.25+sin(x*13.0+t)*0.12; }
    void main(){ float s = 0.0; for(int i=0;i<3;i++){ float f = float(i); float y = vUv.y - 0.32 - f*0.11 - w(vUv.x*1.6+f*2.0)*0.13;
      s += smoothstep(0.0,0.02,y)*exp(-y*7.0)*(0.6+0.4*sin(vUv.x*90.0+f*7.0+t*2.0)); }
      gl_FragColor = vec4(mix(c, vec3(0.1,0.9,0.6), vUv.y)*s*0.3*smoothstep(0.0,0.2,vUv.x)*smoothstep(1.0,0.8,vUv.x)*smoothstep(1.0,0.6,vUv.y),1.0); }`, { t: LUZ.tiempo, c: { value: c } }));
  aurora.position.set(0, 620, -2700);
  objeto.add(aurora);
  const nieve = piedra(0x86a4ba, { grano: 4, escala: 40, manchas: 0.15, sss: 0x3a8ac0, sssF: 0.4, roughness: 0.7 });
  objeto.add(malla(terreno(3600, 3900, 200, 210, (x, z) => (fbm(x / 340, z / 340, 3) - 0.5) * 170 * limitar((Math.abs(x) - 120) / 400)), nieve, 0, PISO - 20, -900));
  const glaciar = materia({ color: 0x7ab8dc, roughness: 0.25, grano: 7, escala: 60, manchas: 0.35, sss: 0x2a90d8, sssF: 0.6, clearcoat: 0.6, vertexColors: true });
  const az = azarDe(18);
  for (let i = 0; i < 12; i++) {
    const h = 420 + az() * 900, w = 130 + az() * 130;
    const g = esculpir(new THREE.CylinderGeometry(w * 0.16, w, h, 7, 34), (p) => (cresta(p.x / 110 + i, p.y / 200, p.z / 110, 3) - 0.5) * 90, 50);
    const m = malla(g, glaciar, (i % 2 ? 1 : -1) * (400 + az() * 560), PISO + h / 2 - 60, -600 - az() * 1200);
    m.rotation.z = (az() - 0.5) * 0.3;
    objeto.add(m);
  }

  // El bloque: hielo tallado a facetas, con grietas que se encienden.
  const grieta = { value: 0 };
  const cristal = materia({ color: 0x4a9cc8, roughness: 0.1, clearcoat: 1, grano: 5, escala: 90, sss: 0x1a78c0, sssF: 0.4, transparent: true, opacity: 0.45, lava: 0x3a8ab0, lavaF: grieta, envMapIntensity: 0.6 });
  const bloque = malla(esculpir(new RoundedBoxGeometry(640, 720, 360, 14, 40), (p) => (cresta(p.x / 190, p.y / 190, p.z / 190, 3) - 0.5) * 46 + 14 * ruido(p.x / 50, p.y / 50, p.z / 50)), cristal, 0, Y0 - 30, 0);
  objeto.add(bloque);
  const esquirla = (s: number) => esculpir(new THREE.IcosahedronGeometry(46, 1), (p) => (ruido(p.x / 30 + s, p.y / 30, p.z / 30) - 0.5) * 44).toNonIndexed();
  const vidrio = materia({ color: 0x5aaedc, roughness: 0.08, clearcoat: 1, sss: 0x2a88d0, sssF: 0.4, transparent: true, opacity: 0.8, flatShading: true, envMapIntensity: 0.7 });
  const pedazos = [1, 2, 3].map((s) => escombros(esquirla(s * 5), vidrio, Array.from({ length: 46 }, (): Trozo => {
    const o: V3 = [(az() - 0.5) * 600, Y0 - 30 + (az() - 0.5) * 680, (az() - 0.3) * 240];
    return { o, v: [o[0] * (1.6 + az() * 2.2), (o[1] - Y0) * 2 + 260 + az() * 500, 500 + az() * 2700], nace: ROMPE, s: 0.4 + az() * 1.4, giro: 11 };
  }), { piso: PISO + 12, grav: 1500 }));
  const escarcha = humo(80, (_i, a) => { const g = a() * TAU, v = 400 + a() * 1200; return { o: [(a() - 0.5) * 300, Y0 + (a() - 0.5) * 300, 0], v: [Math.cos(g) * v, Math.sin(g) * v, 200 + a() * 600], nace: ROMPE + a() * 0.06, vida: 0.7 + a() * 0.9, tam: 130 + a() * 170 }; }, { color: 0x9ac4dc, roce: 3.4, opaco: 0.4 });
  const nevada = humo(240, (_i, a) => ({ o: [(a() - 0.5) * 1700, 1100, -700 + a() * 1300], v: [-60 + a() * 60, -330 - a() * 260, 0], nace: -5 + a() * 11, vida: 6, tam: 7 + a() * 11 }), { color: 0xffffff, crece: 1, roce: 0.02, semilla: 15 });
  const vaho = humo(40, (_i, a) => ({ o: [(a() - 0.5) * 1000, PISO + 30, -100 + a() * 300], v: [(a() - 0.5) * 200, 20, 60], nace: a() * 5 - 1, vida: 3, tam: 200 + a() * 120 }), { color: 0x6a9cb8, opaco: 0.22, semilla: 21 });
  const gota = goteo(materia({ color: 0x8fd4f4, roughness: 0.05, clearcoat: 1, sss: 0x4ab8ff, sssF: 0.5, transparent: true, opacity: 0.85 }), 9, 9);
  objeto.add(gota.objeto);
  const paso = juntar(objeto, fondo, reflejo(PISO + 4, { fuerza: 0.75, olas: 1 }), vaho, escarcha, ...pedazos, nevada);
  return {
    objeto, ambiente: 0.7, principal: 0.7,
    sol: { color: 0xe4f2ff, pos: [-700, 1100, 1200] }, borde: { color: 0x8ad8ff, fuerza: 1.1 },
    niebla: { color: 0x2a5a78, densidad: 0.5, alto: PISO + 160, caida: 300 },
    pose(t, d, p) {
      if (d >= 0) return;
      p.s = 0.86;
      if (t < ROMPE) p.ry = -0.25;
      else {
        const k = limitar((t - ROMPE) / (CHOQUE_S.hielo - ROMPE));
        p.z = pista(k, [[0, 0], [0.7, 760, frena], [1, 0, entra]]);
        p.ry = -0.25 + frena(k) * (TAU + 0.25);
        p.s = mezcla(0.86, 1, k);
      }
    },
    destello: (t) => ({ x: 0, y: Y0, z: t < ROMPE ? -200 : 260, color: 0x8adcff, f: t < ROMPE ? 0.4 + grieta.value * 1.6 : 2.4 * Math.exp(-(t - ROMPE) * 4) + 0.03 }),
    camara: (t) => ({ tiembla: t < ROMPE ? grieta.value * 7 : 18 * Math.exp(-(t - ROMPE) * 5), z: pista(t, [[0, 120], [ROMPE, -140], [2.1, 0]]) }),
    paso(t, d) {
      grieta.value = t < 0.4 ? 0 : t < 0.75 ? 0.2 : t < 1.1 ? 0.5 : mezcla(0.8, 1.7, limitar((t - 1.1) / 0.45));
      bloque.visible = t < ROMPE;
      bloque.rotation.y = -0.25 + (t > 0.4 ? Math.sin(t * 70) * 0.004 * (1 + grieta.value) : 0);
      gota.paso(d, { x: 0, y: Y0 });
      paso(t, d);
    },
  };
}
