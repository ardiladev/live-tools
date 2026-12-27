// widgets/show/mvp/tresD/historias/agujero.ts — Historia del MVP: Agujero negro
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CHOQUE_S } from '../../repertorio';
import { azarDe, entra, type Escenario, frena, limitar, mezcla, oro, pista, type Taller, tenir, VERTICE, Y0 } from '../base';
import { escombros, humo, juntar, malla, materia, metal, piedra, roca, tentaculo, type Trozo } from '../taller';
import { sale, TAU } from './comun';

export function agujero({ tinte }: Taller): Escenario {
  const objeto = new THREE.Group();
  const T = CHOQUE_S.agujero;
  const BUM = 1.75;
  const c = tenir(tinte, { color: new THREE.Color() }, 1, 0.1).color;
  const u = { t: { value: 0 }, k: { value: 0 }, nova: { value: 0 }, c: { value: c } };
  // Se sigue la luz paso a paso alrededor del agujero: curva las estrellas y el disco.
  const espacio = new THREE.Mesh(new THREE.PlaneGeometry(4600, 6400), new THREE.ShaderMaterial({
    vertexShader: VERTICE, uniforms: u, depthWrite: false,
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform float t, k, nova; uniform vec3 c;
      float az(vec3 p){ p = fract(p*0.3183+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float ru(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(az(i),az(i+vec3(1,0,0)),f.x),mix(az(i+vec3(0,1,0)),az(i+vec3(1,1,0)),f.x),f.y),mix(mix(az(i+vec3(0,0,1)),az(i+vec3(1,0,1)),f.x),mix(az(i+vec3(0,1,1)),az(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fb(vec3 p){ return 0.5*ru(p)+0.27*ru(p*2.1)+0.15*ru(p*4.3)+0.08*ru(p*8.7); }
      vec3 fondo(vec3 d){ float n = fb(d*3.0+2.0); float m = fb(d*6.0+n*2.0); vec3 s = c*pow(n,2.5)*0.5*smoothstep(0.3,0.7,m)+vec3(0.02,0.05,0.18)*m*0.6;
        vec3 g = floor(d*130.0); float r = az(g); return s + step(0.992,r)*smoothstep(0.5,0.1,length(fract(d*130.0)-0.5))*vec3(1.4)*(0.5+r); }
      void main(){
        vec2 p = (vUv-0.5)*vec2(4.6,6.4)*0.95; p.y += 0.07;
        vec3 o = vec3(0.0,1.25,-6.0), d = normalize(vec3(p, 4.2)); float cy = cos(0.205), sy = sin(0.205); d.yz = mat2(cy, sy, -sy, cy)*d.yz; float rl = 0.28; d.xy = mat2(cos(rl),sin(rl),-sin(rl),cos(rl))*d.xy; o.xy = mat2(cos(rl),sin(rl),-sin(rl),cos(rl))*o.xy;
        vec3 q = o, sum = vec3(0.0); float a = 1.0; float R = 0.27*k; bool cae = false; vec3 giro = cross(q, d); float L2 = dot(giro, giro);
        for (int i = 0; i < 90; i++) {
          float r = length(q); if (r < R) { cae = true; break; } if (r > 9.0) break;
          float h = max(0.03, min(0.3, (r - R*0.8)*0.22)); d = normalize(d - q*(1.5*R*L2/pow(r,5.0))*h); vec3 n = q + d*h;
          if (q.y*n.y < 0.0) { vec3 x = mix(q, n, q.y/(q.y-n.y)); float rr = length(x.xz);
            if (rr > R*1.7 && rr < 2.35*k+0.02) { float an = atan(x.z,x.x); float g = an*1.0 + 5.0/(rr+0.2) + t*3.4/(rr+0.35);
              float b = fb(vec3(cos(g)*rr*3.0, sin(g)*rr*3.0, rr*7.0)); b = pow(b*1.75, 3.0)*smoothstep(R*1.7,R*2.4,rr)*smoothstep(2.35*k,1.0*k,rr);
              float dop = 1.0 + 0.65*sin(an+1.6); vec3 co = mix(mix(c*1.3,vec3(1.0,0.45,0.12),0.55), vec3(1.0,0.86,0.62), smoothstep(1.5,0.5,rr/max(k,0.1)));
              sum += a*co*b*dop*1.5; a *= 1.0 - clamp(b*0.7,0.0,0.85); } }
          q = n;
        }
        vec3 col = sum + (cae ? vec3(0.0) : a*fondo(d));
        float rr = length(p + vec2(0.0, -0.05));
        col += nova*(vec3(1.0,0.85,0.6)*exp(-rr*2.6)*1.6 + c*exp(-rr*1.1)*0.6*fb(vec3(p*3.0, t*0.6))*2.0);
        gl_FragColor = vec4(col, 1.0); }`,
  }));
  espacio.position.z = -3000;
  espacio.renderOrder = -10;
  objeto.add(espacio);

  // Restos que caen en espiral: rocas, y un satélite con antena.
  const az = azarDe(29);
  const N = 90;
  const piedras = new THREE.InstancedMesh(roca(24, 8, 3), piedra(0x5a5560), N);
  piedras.castShadow = piedras.receiveShadow = true;
  piedras.frustumCulled = false;
  objeto.add(piedras);
  const ds = Array.from({ length: N }, () => ({ r: 420 + az() * 760, a: az() * TAU, z: (az() - 0.5) * 500 - 200, s: 0.4 + az() * 1.5, v: 1.6 + az(), t: az() * 0.35, f: az() * 6 }));
  const satelite = new THREE.Group();
  satelite.add(malla(new RoundedBoxGeometry(90, 120, 90, 4, 10), oro({ roughness: 0.35 })));
  for (const l of [1, -1]) {
    const panel = malla(new RoundedBoxGeometry(210, 92, 6, 2, 3), materia({ color: 0x12265a, metalness: 0.6, roughness: 0.2, clearcoat: 1 }), l * 165, 0, 0);
    satelite.add(panel, malla(new THREE.CylinderGeometry(5, 5, 60, 10).rotateZ(Math.PI / 2), metal(0xaaaaaa), l * 60, 0, 0));
  }
  satelite.add(malla(new THREE.SphereGeometry(56, 32, 12, 0, TAU, 0, 1), metal(0xc8ccd4, { side: THREE.DoubleSide }), 0, 104, 0));
  // Su cable de amarre tiene esqueleto: se estira hacia el agujero.
  const cable = tentaculo({ largo: 330, r: () => 4, huesos: 10, tramos: 40, lados: 8, mat: metal(0x8a8a92) });
  cable.objeto.rotation.x = Math.PI;
  satelite.add(cable.objeto);
  objeto.add(satelite);

  const polvo = humo(150, (_i, a) => { const q = a() * TAU, r = 520 + a() * 500; return { o: [Math.cos(q) * r, Y0 + Math.sin(q) * r * 0.6, -300 + a() * 200], v: [-Math.cos(q) * r * 2.1 - Math.sin(q) * 900, -Math.sin(q) * r * 1.3 + Math.cos(q) * 600, 0], nace: a() * 1.3, vida: 0.6 + a() * 0.4, tam: 14 + a() * 26 }; }, { fuego: 1.6, crece: 0.4, roce: 1.4, tono: 0xff8a50 });
  const nova = humo(120, (_i, a) => { const q = a() * TAU, v = 700 + a() * 2600; return { o: [0, Y0, -100], v: [Math.cos(q) * v, Math.sin(q) * v, (a() - 0.3) * 1200], nace: BUM, vida: 0.9 + a() * 1.8, tam: 120 + a() * 220 }; }, { fuego: 1, color: 0x2a1c3a, crece: 3, roce: 2.6, semilla: 8, opaco: 0.6 });
  const esquirlas = escombros(roca(20, 5, 3), piedra(0x4a4550, { lava: 0xff7a30, lavaF: { value: 1.4 }, escala: 18 }), Array.from({ length: 90 }, (): Trozo => { const q = az() * TAU, v = 500 + az() * 1700; return { o: [0, Y0, -80], v: [Math.cos(q) * v, Math.sin(q) * v, (az() - 0.35) * 1900], nace: BUM, s: 0.3 + az() * 1.3, giro: 10 }; }), { grav: 0, roce: 1.1 });
  const paso = juntar(objeto, polvo, nova, esquirlas);
  const o = new THREE.Object3D();
  return {
    objeto, ambiente: 0.5, principal: 0.7,
    sol: { color: 0xffd8b8, pos: [-800, 700, 1200] }, borde: { color: 0xffa060, fuerza: 1.4 },
    niebla: { color: 0x0c0614, densidad: 0.06, alto: 2000, caida: 500 },
    pose: (t, _d, p) => sale(p, t, T, BUM + 0.02, [0, Y0, -400], { s: 0.05, cerca: 900, vueltas: 2.5 }),
    destello: (t) => ({ x: 0, y: Y0, z: t < BUM ? -500 : 300, color: 0xffb070, f: t < BUM ? 0.03 * u.k.value : 5 * Math.exp(-(t - BUM) * 4) + 0.2 }),
    camara: (t) => ({ tiembla: t < BUM ? 2 + limitar(t - 0.9) * 14 : 30 * Math.exp(-(t - BUM) * 4), z: pista(t, [[0, 100], [1.6, -520, entra], [BUM + 0.05, 0]]) }),
    paso(t, d) {
      u.t.value = t * mezcla(1, 2.2, limitar(t - 0.6));
      u.k.value = pista(t, [[0, 0.55], [0.7, 1, frena], [1.35, 1.08], [1.68, 0.02, entra]]);
      u.nova.value = t < BUM ? 0 : 1.1 * Math.exp(-(t - BUM) * 3) + 0.4 * limitar(1.4 - (t - BUM) * 0.12);
      const cae = (r: number, t0: number, v: number) => { const e = Math.max(0, t - t0); return Math.max(0, r * (1 - (e / 1.45) ** 2 * (0.7 + v * 0.2))); };
      piedras.visible = t < BUM;
      ds.forEach((x, i) => {
        const r = cae(x.r, x.t, x.v), a = x.a + t * x.v * (1 + 330 / (r + 120));
        o.position.set(Math.cos(a) * r, Y0 + Math.sin(a) * r * 0.62 + Math.cos(a) * r * 0.28, x.z * (r / x.r) - 200);
        o.rotation.set(t * 3 + x.f, t * 2, x.f);
        const s = x.s * limitar(r / 200);
        o.scale.set(s, s, s * (1 + 160 / (r + 60)));
        o.updateMatrix();
        piedras.setMatrixAt(i, o.matrix);
      });
      piedras.instanceMatrix.needsUpdate = true;
      const r = cae(620, 0.2, 1.4), a = 2.2 - t * 1.2 - 180 / (r + 80);
      satelite.visible = r > 12 && t < BUM;
      satelite.position.set(Math.cos(a) * r, Y0 + Math.sin(a) * r, -60);
      satelite.rotation.set(t * 1.5, t, t * 2.2);
      satelite.scale.setScalar(1.2 * limitar(r / 260));
      cable.huesos.forEach((h, i) => { h.rotation.z = Math.sin(t * 6 - i * 0.6) * 0.16; });
      paso(t, d);
    },
  };
}
