// widgets/show/mvp/tresD/historias/kraken.ts — Historia del MVP: Kraken
import * as THREE from 'three';
import { CHOQUE_S } from '../../repertorio';
import { entra, type Escenario, frena, limitar, luzShader, mezcla, pista, suave, type Taller, tenir, Y0 } from '../base';
import { cielo, fbm, humo, juntar, LUZ, malla, materia, piedra, reflejo, roca, tentaculo } from '../taller';
import { goteo, PISO, TAU } from './comun';

export function kraken({ tinte }: Taller): Escenario {
  const objeto = new THREE.Group();
  const SUBE = 1.0;
  const MAR = PISO + 130;
  const Z = -260;
  const fondo = cielo({ arriba: 0x060a1a, abajo: 0x24405a, nubes: 0x2a3a50, cuanto: 0.85, estrellas: 1.2 });
  const luna = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), luzShader(/* glsl */ `varying vec2 vUv;
    float az(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); } float ru(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(az(i),az(i+vec2(1,0)),f.x),mix(az(i+vec2(0,1)),az(i+vec2(1,1)),f.x),f.y); }
    void main(){ vec2 p = (vUv-0.5)*2.0; float r = length(p); float d = smoothstep(0.262, 0.255, r); float n = ru(p*9.0)*0.6+ru(p*21.0)*0.4;
      gl_FragColor = vec4(vec3(0.95,0.93,0.82)*(d*(0.55+0.7*n) + exp(-r*4.6)*0.38), 1.0); }`, {}));
  luna.position.set(270, 760, -2900);
  objeto.add(luna);

  // El mar: olas en la tarjeta de video, espuma en las crestas y reflejo plano de todo lo que sale.
  const aguaU = { t: LUZ.tiempo, golpe: { value: 0 } };
  const mar = reflejo(MAR, { fuerza: 0.95, olas: 26, color: 0x041a24, opaco: true, largo: 3900, z: -500 });
  mar.objeto.receiveShadow = true;
  const espuma = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500).rotateX(-Math.PI / 2), luzShader(/* glsl */ `varying vec2 vUv; uniform float t, golpe;
    float az(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); } float ru(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(az(i),az(i+vec2(1,0)),f.x),mix(az(i+vec2(0,1)),az(i+vec2(1,1)),f.x),f.y); }
    void main(){ vec2 p = (vUv-0.5)*2.0; float r = length(p); float a = atan(p.y,p.x);
      float n = ru(vec2(a*5.0+r*7.0-t*1.4, r*13.0-t*1.8))*0.6 + ru(p*26.0+t)*0.4;
      float k = smoothstep(0.52,0.78,n)*smoothstep(1.0,0.35,r)*golpe; gl_FragColor = vec4(vec3(0.5,0.72,0.8)*k*0.8, 1.0); }`, aguaU));
  espuma.position.set(0, MAR + 5, Z);
  objeto.add(espuma);

  // Tentáculos: piel húmeda, ventosas en relieve y esqueleto de 16 huesos.
  const piel = tenir(tinte, materia({ roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.18, grano: 5, escala: 26, manchas: 0.85, sss: 0xb0303a, sssF: 0.42 }), 0.42, 0.04);
  const L = 1250;
  const ventosas = (u: number, a: number, y: number) => {
    const cara = Math.abs(a); // las ventosas miran hacia +z (ángulo 0)
    const paso = 46 * (1 - u * 0.62);
    let r = 0;
    for (const l of [-0.36, 0.36]) {
      const q = Math.hypot((((y + (l > 0 ? paso / 2 : 0)) % paso) - paso / 2) / (paso * 0.42), (a - l) / 0.3);
      r += q < 1 ? (q > 0.55 ? 9 : -5) * (1 - u * 0.75) : 0;
    }
    return cara < 0.8 ? r - 5 * (1 - u) : 5 * (fbm(a * 3, y / 34) - 0.5) * (1 - u);
  };
  const datos: [number, number, number, number, number][] = [[-330, -620, 1.15, 0.25, 0.0], [350, -660, 1.2, -0.3, 0.12], [-560, -900, 1.35, 0.35, 0.05], [590, -930, 1.3, -0.35, 0.18], [-130, -1050, 1.25, 0.15, 0.22], [180, -150, 0.95, -0.35, 0.3], [-215, -120, 0.92, 0.38, 0.26]];
  const patas = datos.map(([x, z, s, giro, tarde], i) => {
    const c = tentaculo({ largo: L, r: (u) => 74 * (1 - u) ** 0.86 + 5, huesos: 16, tramos: 210, lados: 40, mat: piel, relieve: ventosas });
    c.objeto.position.set(x, MAR - 1400, z);
    c.objeto.scale.setScalar(s * (i > 4 ? 0.62 : 1));
    c.objeto.rotation.y = giro * 2;
    objeto.add(c.objeto);
    return { ...c, tarde, i, x };
  });
  // Un faro roto que sobresale: da la escala.
  objeto.add(malla(roca(260, 71, 5), piedra(0x1c242c, { roughness: 0.4 }), -640, MAR - 30, -1500), malla(roca(200, 13, 5), piedra(0x1c242c, { roughness: 0.4 }), 720, MAR - 50, -1300));
  const agua = (n: number, t0: number, x: number, z: number, f: number, s: number) => humo(n, (_i, a) => { const q = a() * TAU, v = 150 + a() * 620 * f; return { o: [x + Math.cos(q) * 70, MAR, z + Math.sin(q) * 60], v: [Math.cos(q) * v, (700 + a() * 1500) * f, Math.sin(q) * v + 100], nace: t0 + a() * 0.18, vida: 0.9 + a() * 0.7, tam: 36 + a() * 90 }; }, { color: 0x9ac4d4, grav: -2300, crece: 1.9, roce: 0.8, semilla: s, opaco: 0.6 });
  const salpica = [...patas.map((p, i) => agua(36, 0.32 + p.tarde * 1.4, p.x, datos[i]![1], 0.8, i + 3)), agua(130, SUBE, 0, Z, 1.35, 40)];
  const lluvia = humo(170, (_i, a) => ({ o: [(a() - 0.5) * 1500, 1050, -500 + a() * 900], v: [-160, -900 - a() * 400, 0], nace: a() * 7 - 1.5, vida: 1.9, tam: 5 + a() * 5 }), { color: 0x9ab8d0, crece: 1, roce: 0.01, semilla: 77, opaco: 0.5 });
  const gota = goteo(materia({ color: 0x5a9ab0, roughness: 0.04, clearcoat: 1, sss: 0x3a9ac0, sssF: 0.5, transparent: true, opacity: 0.8 }), 13, 5);
  objeto.add(gota.objeto);
  const paso = juntar(objeto, fondo, mar, ...salpica, lluvia);
  const pos = { x: 0, y: Y0 };
  return {
    objeto, ambiente: 0.6, principal: 0.7, rayos: 0.8,
    sol: { color: 0xb8d0f0, pos: [900, 1200, 700] }, borde: { color: 0x7ac8f0, fuerza: 1.5 },
    niebla: { color: 0x10242e, densidad: 0.8, alto: MAR + 80, caida: 330 },
    pose(t, d, p) {
      if (t < SUBE) { p.s = 0; return; }
      const k = limitar((t - SUBE) / (CHOQUE_S.kraken - SUBE));
      if (d < 0) {
        p.y = pista(k, [[0, MAR - 330], [0.4, 210, frena], [0.75, 120], [1, Y0, entra]]);
        p.z = pista(k, [[0, Z], [0.55, Z + 40], [0.85, 420], [1, 0, entra]]);
        p.s = 0.86 + 0.14 * k;
        p.rz = Math.sin(k * 7) * 0.2 * (1 - k);
        p.ry = Math.sin(k * 5) * 0.5 * (1 - k);
      }
      pos.y = p.y;
    },
    destello: (t) => ({ x: 0, y: MAR + 260, z: Z + 260, color: 0x8ad4ff, f: t < SUBE ? 0.25 : 1.6 * Math.exp(-(t - SUBE) * 2) + 0.35 }),
    camara: (t) => ({ tiembla: t > 0.3 && t < 1.6 ? 6 : 0, y: Math.sin(t * 1.4) * 12 + pista(t, [[0, 60], [2.2, 0]]) }),
    paso(t, d) {
      aguaU.golpe.value = suave(limitar((t - 0.3) / 0.5)) * mezcla(1, 0.6, limitar(d / 2));
      for (const c of patas) {
        const k = frena(limitar((t - 0.3 - c.tarde * 1.4) / 0.95));
        c.objeto.position.y = mezcla(MAR - 1350, MAR - 130, k) + Math.sin(t * 1.6 + c.i) * 16;
        const lado = c.x < 0 ? -1 : 1;
        // Las dos de adelante envuelven la medalla al subirla; después se abren.
        const abraza = c.i > 4 ? suave(limitar((t - SUBE) / 0.4)) * (1 - suave(limitar((t - 1.95) / 0.5))) : 0;
        c.huesos.forEach((h, i) => {
          const u = i / 15;
          h.rotation.z = lado * (0.03 + 0.05 * Math.sin(t * 1.5 + c.i * 1.7) + abraza * 0.11) + Math.sin(t * 2.3 + c.i * 2 - i * 0.55) * 0.075 * (0.4 + u) - lado * u * u * 0.62 * (0.6 + 0.4 * Math.sin(t * 1.1 + c.i));
          h.rotation.x = Math.cos(t * 1.9 + c.i - i * 0.5) * 0.05 + u * 0.1;
        });
      }
      gota.paso(d, pos);
      paso(t, d);
    },
  };
}
