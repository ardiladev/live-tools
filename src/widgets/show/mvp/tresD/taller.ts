// =============================================================================
// widgets/show/mvp/tresD/taller.ts — Herramientas para esculpir las historias del MVP en 3D
//
// Secciones: 1. Ruido procedural · 2. Materiales (grano, luz de borde, dispersión interna, lava)
//            3. Mallas esculpidas · 4. Esqueletos · 5. Suelo con reflejo plano y cielo
//            6. Humo, fuego y escombros
// =============================================================================

import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { azarDe, limitar, luzShader, mezcla, type Parte, type Uniformes, VERTICE } from './base';

export type V3 = [number, number, number];


// -----------------------------------------------------------------------------
// 1. Ruido procedural
// -----------------------------------------------------------------------------

const azar3 = (x: number, y: number, z: number): number => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Ruido suave de 0 a 1. */
export function ruido(x: number, y: number, z = 0): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const capa = (c: number) => mezcla(mezcla(azar3(i, j, c), azar3(i + 1, j, c), u), mezcla(azar3(i, j + 1, c), azar3(i + 1, j + 1, c), u), v);
  return mezcla(capa(k), capa(k + 1), w);
}
/** Varias capas de ruido, cada una más fina: de 0 a 1. */
export function fbm(x: number, y: number, z = 0, capas = 4): number {
  let s = 0, a = 0.5, n = 0;
  for (let c = 0; c < capas; c++) {
    s += a * ruido(x, y, z);
    n += a;
    a *= 0.5;
    x = x * 2.03 + 11.3;
    y = y * 2.03 + 5.7;
    z = z * 2.03 + 3.1;
  }
  return s / n;
}
/** Ruido con crestas (montañas, grietas): de 0 a 1. */
export function cresta(x: number, y: number, z = 0, capas = 4): number {
  let s = 0, a = 0.5, n = 0;
  for (let c = 0; c < capas; c++) {
    const r = 1 - Math.abs(ruido(x, y, z) * 2 - 1);
    s += a * r * r;
    n += a;
    a *= 0.5;
    x = x * 2.1 + 7.1;
    y = y * 2.1 + 3.3;
    z = z * 2.1 + 9.2;
  }
  return s / n;
}

const RUIDO3 = /* glsl */ `
  float tAzar(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float tRuido(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(tAzar(i), tAzar(i+vec3(1,0,0)), f.x), mix(tAzar(i+vec3(0,1,0)), tAzar(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(tAzar(i+vec3(0,0,1)), tAzar(i+vec3(1,0,1)), f.x), mix(tAzar(i+vec3(0,1,1)), tAzar(i+vec3(1,1,1)), f.x), f.y), f.z); }
  float tFbm(vec3 p){ return 0.5*tRuido(p) + 0.27*tRuido(p*2.1+3.7) + 0.15*tRuido(p*4.3+9.1) + 0.08*tRuido(p*8.9+1.3); }`;


// -----------------------------------------------------------------------------
// 2. Materiales
// -----------------------------------------------------------------------------

/** Lo que comparten todos los materiales de la escena; el motor lo cambia en cada cuadro. */
export const LUZ = {
  tiempo: { value: 0 },
  borde: { value: new THREE.Color(1, 0.9, 0.75) },
  bordeF: { value: 0.6 },
  /** Dirección hacia la luz de atrás, vista desde la cámara (para la dispersión interna). */
  atras: { value: new THREE.Vector3(0, 0.4, -1).normalize() },
};

export interface Acabado {
  /** Relieve fino en cada píxel (px) y tamaño de su dibujo (px). */
  grano?: number;
  escala?: number;
  /** Cuánto varía el color con el ruido, 0 a 1. */
  manchas?: number;
  /** Dispersión interna: la luz atraviesa el material y sale de este color. */
  sss?: THREE.ColorRepresentation;
  sssF?: number;
  /** Grietas encendidas de este color; `lavaF` (uniforme) dice cuánto. */
  lava?: THREE.ColorRepresentation;
  lavaF?: THREE.IUniform<number>;
  /** (Si `lava` es un THREE.Color se comparte: sigue el color de la bailarina.)
   *  La lava solo aparece entre estas alturas (del objeto): nada abajo, toda arriba. */
  lavaY?: [number, number];
  /** Luz de borde propia (1 = la de la escena). */
  borde?: number;
}

/** Añade a un material estándar el grano, la luz de borde, la dispersión interna y la lava. */
export function acabar<T extends THREE.MeshStandardMaterial>(m: T, a: Acabado = {}): T {
  if (m.userData.acabado) return m;
  m.userData.acabado = true;
  const u: Uniformes = {
    uT: LUZ.tiempo, uBorde: LUZ.borde, uBordeF: LUZ.bordeF, uAtras: LUZ.atras,
    uBordeM: { value: a.borde ?? 1 }, uGrano: { value: a.grano ?? 0 }, uEsc: { value: 1 / (a.escala ?? 60) }, uManchas: { value: a.manchas ?? 0 },
    uSss: { value: new THREE.Color(a.sss ?? 0).multiplyScalar(a.sssF ?? 1) }, uLava: { value: a.lava instanceof THREE.Color ? a.lava : new THREE.Color(a.lava ?? 0) }, uLavaF: a.lavaF ?? { value: 1 }, uLavaY: { value: new THREE.Vector2(...(a.lavaY ?? [-1e6, -1e5])) },
  };
  const def = [a.grano || a.manchas ? '#define T_GRANO' : '', a.sss !== undefined ? '#define T_SSS' : '', a.lava !== undefined ? '#define T_LAVA' : ''].join('\n');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${def}
        varying vec3 vObj; uniform float uT, uBordeF, uBordeM, uGrano, uEsc, uManchas, uLavaF; uniform vec3 uBorde, uAtras, uSss, uLava; uniform vec2 uLavaY;${RUIDO3}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        #ifdef T_GRANO
          float tH = tFbm(vObj * uEsc);
          diffuseColor.rgb *= mix(1.0, 0.35 + 1.3 * tH, uManchas);
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef T_GRANO
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          vec3 gr = sign(det) * (dFdx(tH) * r1 + dFdy(tH) * r2) * uGrano; normal = normalize(abs(det) * normal - gr); }
        #endif`)
      .replace('#include <opaque_fragment>', `
        { vec3 ojo = normalize(vViewPosition); float canto = 1.0 - clamp(dot(normal, ojo), 0.0, 1.0);
          outgoingLight += uBorde * uBordeF * uBordeM * pow(canto, 3.5) * (0.35 + 0.65 * clamp(normal.y * 0.7 + 0.5, 0.0, 1.0)) * (0.25 + diffuseColor.rgb);
          #ifdef T_SSS
            float pasa = pow(clamp(dot(ojo, -normalize(uAtras + normal * 0.45)), 0.0, 1.0), 2.0) + 0.35 * pow(canto, 1.6) + 0.12;
            outgoingLight += uSss * pasa;
          #endif
          #ifdef T_LAVA
            vec3 q = vObj * uEsc * 0.55 + vec3(0.0, -uT * 0.12, 0.0); float w = tRuido(q * 2.0 + 4.0);
            float g = 1.0 - abs(tRuido(q + w * 0.9) * 2.0 - 1.0); g = smoothstep(0.80, 0.985, g) + 0.35 * smoothstep(0.55, 0.9, g) * w;
            outgoingLight += uLava * uLavaF * smoothstep(uLavaY.x, uLavaY.y, vObj.y + (w - 0.5) * 120.0 * step(-1e5, uLavaY.x)) * (g * 3.2 + g * g * g * vec3(1.6, 1.3, 0.5));
          #endif
        }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `mvp${def}`;
  return m;
}

type Props = THREE.MeshPhysicalMaterialParameters & Acabado;
/** Material opaco con su acabado. */
export function materia({ grano, escala, manchas, sss, sssF, lava, lavaF, lavaY, borde, ...p }: Props): THREE.MeshPhysicalMaterial {
  const a: Acabado = {};
  for (const [k, v] of Object.entries({ grano, escala, manchas, sss, sssF, lava, lavaF, lavaY, borde })) if (v !== undefined) (a as Record<string, unknown>)[k] = v;
  return acabar(new THREE.MeshPhysicalMaterial({ roughness: 0.8, ...p }), a);
}
export const piedra = (color: THREE.ColorRepresentation, extra: Props = {}) => materia({ color, roughness: 0.92, grano: 9, escala: 38, manchas: 0.75, ...extra });
export const metal = (color: THREE.ColorRepresentation, extra: Props = {}) => materia({ color, metalness: 0.9, roughness: 0.38, grano: 0.8, escala: 22, manchas: 0.35, ...extra });

export function malla(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}


// -----------------------------------------------------------------------------
// 3. Mallas esculpidas
// -----------------------------------------------------------------------------

/**
 * Esculpe una geometría: empuja cada vértice por su normal lo que diga `f` (px) y oscurece los
 * huecos (`hondo`: a partir de qué hundimiento, en px, queda del todo oscuro).
 */
export function esculpir(geo: THREE.BufferGeometry, f: (p: THREE.Vector3, n: THREE.Vector3) => number, hondo = 0): THREE.BufferGeometry {
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  const g = mergeVertices(geo, 0.01);
  g.computeVertexNormals();
  const p = g.attributes.position as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const m = new THREE.Vector3();
  const e = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    m.fromBufferAttribute(n, i);
    e[i] = f(v, m);
    v.addScaledVector(m, e[i]!);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  if (hondo) {
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) c.fill(mezcla(0.25, 1, limitar(1 + e[i]! / hondo)), i * 3, i * 3 + 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  g.computeVertexNormals();
  return g;
}

/** Una roca de radio `r` aprox. */
export const roca = (r: number, semilla: number, detalle = 4): THREE.BufferGeometry =>
  esculpir(new THREE.IcosahedronGeometry(r, detalle), (p) => {
    const k = 1.6 / r;
    return r * (0.55 * (fbm(p.x * k + semilla, p.y * k, p.z * k, 3) - 0.5) + 0.3 * (cresta(p.x * k * 1.7, p.y * k * 1.7 + semilla, p.z * k * 1.7, 3) - 0.5));
  });

/** Un terreno visto de frente: plano horizontal con la altura que diga `f(x, z)`. */
export function terreno(w: number, l: number, sx: number, sz: number, f: (x: number, z: number) => number, z0 = 0): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, l, sx, sz).rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setY(i, f(p.getX(i), p.getZ(i) + z0));
  g.computeVertexNormals();
  return g;
}

/** Superficie que pasa por anillos: [z, ancho, arriba, abajo, y]. Sirve para hocicos, cascos, colas. */
export function anillos(sec: readonly (readonly [number, number, number, number, number])[], lados = 28, exp = 1): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const curva = new THREE.CatmullRomCurve3(sec.map((s) => new THREE.Vector3(s[0], s[1], s[2])));
  const curva2 = new THREE.CatmullRomCurve3(sec.map((s) => new THREE.Vector3(s[0], s[3], s[4])));
  const N = (sec.length - 1) * 7;
  for (let i = 0; i <= N; i++) {
    const a = curva.getPoint(i / N);
    const b = curva2.getPoint(i / N);
    for (let k = 0; k <= lados; k++) {
      const q = (k / lados) * Math.PI * 2;
      const c = Math.cos(q), s = Math.sin(q);
      pos.push(Math.sign(c) * Math.abs(c) ** exp * a.y, b.z + Math.sign(s) * Math.abs(s) ** exp * (s > 0 ? a.z : b.y), a.x);
    }
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < lados; k++) {
    const a = i * (lados + 1) + k, b = a + lados + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Un cuerno o garra: tubo que se afila a lo largo de una curva. */
export function cuerno(puntos: V3[], r: number, estrias = 0): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(puntos.map((p) => new THREE.Vector3(...p)));
  const N = 36, L = 12;
  const g = new THREE.TubeGeometry(c, N, 1, L);
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const o = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    c.getPointAt(i / N, o);
    const k = r * (1 - i / N) ** 0.8 * (1 + estrias * Math.sin((i / N) * 60)) + 0.4;
    for (let j = 0; j <= L; j++) {
      const q = i * (L + 1) + j;
      v.fromBufferAttribute(p, q).sub(o).multiplyScalar(k).add(o);
      p.setXYZ(q, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}


// -----------------------------------------------------------------------------
// 4. Esqueletos
// -----------------------------------------------------------------------------

export interface Tentaculo {
  objeto: THREE.SkinnedMesh;
  huesos: THREE.Bone[];
}

/**
 * Una malla con esqueleto que crece hacia +y: tentáculos, cuellos, colas, algas, cables, troncos.
 * `r(u)` es el radio de la base (0) a la punta (1); `relieve(u, ángulo, y)` la esculpe.
 */
export function tentaculo(o: { largo: number; r: (u: number) => number; huesos?: number; mat: THREE.Material; lados?: number; tramos?: number; relieve?: (u: number, a: number, y: number) => number }): Tentaculo {
  const n = o.huesos ?? 10;
  const g = new THREE.CylinderGeometry(1, 1, o.largo, o.lados ?? 18, o.tramos ?? 64, true).translate(0, o.largo / 2, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  const si = new Uint16Array(p.count * 4);
  const sw = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const u = y / o.largo;
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const r = o.r(u) + (o.relieve?.(u, a, y) ?? 0);
    p.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r);
    const x = limitar(u * n - 0.5, 0, n - 1);
    const b = Math.min(n - 2, Math.floor(x));
    const k = limitar(x - b);
    si.set([b, b + 1, 0, 0], i * 4);
    sw.set([1 - k, k, 0, 0], i * 4);
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.computeVertexNormals();
  const huesos = Array.from({ length: n }, (_, i) => {
    const h = new THREE.Bone();
    if (i) h.position.y = o.largo / n;
    return h;
  });
  huesos.forEach((h, i) => huesos[i + 1] && h.add(huesos[i + 1]!));
  const objeto = new THREE.SkinnedMesh(g, o.mat);
  objeto.add(huesos[0]!);
  objeto.bind(new THREE.Skeleton(huesos));
  objeto.castShadow = objeto.receiveShadow = true;
  objeto.frustumCulled = false;
  return { objeto, huesos };
}


// -----------------------------------------------------------------------------
// 5. Suelo con reflejo plano y cielo
// -----------------------------------------------------------------------------

/**
 * Reflejo plano sobre un suelo: `charcos` 0 = todo pulido, 1 = solo charcos sueltos; `olas` (px)
 * lo hace temblar como agua.
 */
export function reflejo(y: number, o: { fuerza?: number; charcos?: number; olas?: number; color?: THREE.ColorRepresentation; z?: number; largo?: number; opaco?: boolean } = {}): Parte {
  const r = new Reflector(new THREE.PlaneGeometry(5200, o.largo ?? 4400), {
    textureWidth: 540, textureHeight: 960, clipBias: 0.002, multisample: 0,
    shader: {
      name: 'ReflejoMvp',
      uniforms: {
        color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, t: { value: 0 },
        f: { value: o.fuerza ?? 0.6 }, charcos: { value: o.charcos ?? 0 }, olas: { value: o.olas ?? 0 }, agua: { value: new THREE.Color(o.color ?? 0) }, opaco: { value: o.opaco ? 1 : 0 },
      },
      vertexShader: /* glsl */ `uniform mat4 textureMatrix; varying vec4 vR; varying vec3 vW;
        void main(){ vR = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform sampler2D tDiffuse; uniform vec3 color, agua; uniform float t, f, charcos, olas, opaco; varying vec4 vR; varying vec3 vW;${RUIDO3}
        void main(){
          vec2 p = vW.xz; float e = 0.0016 + olas * 0.00005;
          float a = tFbm(vec3(p / 150.0, t * 0.5)), b = tFbm(vec3(p / 150.0 + 31.0, t * 0.5 + 9.0));
          float c = tFbm(vec3(p.x / 60.0, p.y / 26.0, t * 0.9));
          vec2 uv = vR.xy / vR.w + (vec2(a, b) - 0.5) * (0.012 + olas * 0.0006) + vec2(0.0, (c - 0.5) * olas * 0.0012);
          vec3 s = texture2D(tDiffuse, uv).rgb * 0.4;
          s += 0.15 * (texture2D(tDiffuse, uv + vec2(e, e*2.0)).rgb + texture2D(tDiffuse, uv - vec2(e, e*2.0)).rgb + texture2D(tDiffuse, uv + vec2(-e, e*3.0)).rgb + texture2D(tDiffuse, uv + vec2(e, -e*3.0)).rgb);
          s = min(s, vec3(4.0));
          float m = mix(1.0, smoothstep(0.46, 0.56, tFbm(vec3(p / 330.0, 4.0))), charcos);
          float fr = 0.35 + 0.65 * pow(1.0 - abs(normalize(cameraPosition - vW).y), 3.0);
          float k = f * m * fr;
          vec3 base = agua * (0.5 + c) + agua * pow(c, 6.0) * 14.0;
          gl_FragColor = vec4(mix(mix(vec3(0.0), base, opaco) , s, mix(1.0, k, opaco)), mix(k, 1.0, opaco));
        }`,
    },
  });
  const m = r.material as THREE.ShaderMaterial;
  m.transparent = !o.opaco;
  m.depthWrite = Boolean(o.opaco);
  r.rotation.x = -Math.PI / 2;
  r.position.set(0, y + 1.5, o.z ?? -500);
  return { objeto: r, paso: (t) => { m.uniforms.t!.value = t; } };
}

/** Cielo de fondo: degradado, nubes y estrellas. `rayo` (0 a 1) lo ilumina de golpe. */
export function cielo(o: { arriba: THREE.ColorRepresentation; abajo: THREE.ColorRepresentation; nubes?: THREE.ColorRepresentation; cuanto?: number; estrellas?: number; horizonte?: number }): Parte & { rayo: THREE.IUniform<number> } {
  const rayo = { value: 0 };
  const u: Uniformes = {
    t: { value: 0 }, a: { value: new THREE.Color(o.arriba) }, b: { value: new THREE.Color(o.abajo) }, n: { value: new THREE.Color(o.nubes ?? 0) },
    k: { value: o.cuanto ?? 0.6 }, e: { value: o.estrellas ?? 0 }, h: { value: o.horizonte ?? 0.42 }, rayo,
  };
  const objeto = new THREE.Mesh(new THREE.PlaneGeometry(4600, 6400), new THREE.ShaderMaterial({
    vertexShader: VERTICE, uniforms: u, depthWrite: false,
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform float t, k, e, h, rayo; uniform vec3 a, b, n;${RUIDO3}
      void main(){ vec2 p = vUv * vec2(4.6, 6.4); vec3 c = mix(b, a, smoothstep(h - 0.05, h + 0.42, vUv.y));
        float w = tFbm(vec3(p * vec2(0.8, 1.5) + vec2(t * 0.05, 0.0), t * 0.05)); float q = tFbm(vec3(p * vec2(1.4, 2.6) + w * 2.4, t * 0.07 + 4.0));
        float m = smoothstep(0.34, 0.72, q);
        vec2 s = floor(p * 60.0); float r = tAzar(vec3(s, 3.0)); vec2 f = fract(p * 60.0) - 0.5;
        c += e * step(0.985, r) * smoothstep(0.35, 0.0, length(f)) * (0.6 + 0.4 * sin(t * 3.0 + r * 900.0)) * (1.0 - m);
        c = mix(c, n * (0.35 + 1.3 * q * w * 2.0), m * k);
        c += rayo * vec3(0.7, 0.8, 1.2) * (0.15 + m * q * 1.6);
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  objeto.position.z = -3000;
  objeto.renderOrder = -10;
  return { objeto, rayo, paso: (t) => { u.t!.value = t; } };
}

/** Un haz de luz que sale de un punto y se abre (sol por una rendija, rayo del ovni, faro). */
export function haz(largo: number, r0: number, r1: number, color: THREE.Color, fuerza: THREE.IUniform<number>): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r0, r1, largo, 64, 1, true).translate(0, -largo / 2, 0);
  const m = luzShader(/* glsl */ `varying vec2 vUv; varying vec3 vN, vV, vP; uniform vec3 c; uniform float f, t;${RUIDO3}
    void main(){ float k = pow(abs(dot(normalize(vN), normalize(vV))), 2.2) * (0.25 + 0.75 * vUv.y);
      float n = 0.55 + 0.9 * tRuido(vec3(vP.x / 70.0, vP.y / 260.0 + t * 0.8, vP.z / 70.0)); gl_FragColor = vec4(c * k * n * f, 1.0); }`,
    { c: { value: color }, f: fuerza, t: LUZ.tiempo }, { side: THREE.DoubleSide });
  m.vertexShader = /* glsl */ `varying vec2 vUv; varying vec3 vN, vV, vP; void main(){ vUv = uv; vP = position; vec4 p = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`;
  return new THREE.Mesh(g, m);
}


// -----------------------------------------------------------------------------
// 6. Humo, fuego y escombros
// -----------------------------------------------------------------------------

export interface Bocanada { o: V3; v: V3; nace: number; vida: number; tam: number }

/** Partículas en la tarjeta de video: humo, polvo, fuego, vapor o agua (según color y `fuego`). */
export function humo(n: number, crear: (i: number, az: () => number) => Bocanada, o: { color?: THREE.ColorRepresentation; fuego?: number; crece?: number; grav?: number; roce?: number; opaco?: number; semilla?: number; tono?: THREE.ColorRepresentation } = {}): Parte {
  const az = azarDe(o.semilla ?? 3);
  const g = new THREE.InstancedBufferGeometry();
  const q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index;
  g.setAttribute('position', q.attributes.position!);
  g.setAttribute('uv', q.attributes.uv!);
  const A = new Float32Array(n * 3), B = new Float32Array(n * 3), C = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const b = crear(i, az);
    A.set(b.o, i * 3);
    B.set(b.v, i * 3);
    C.set([b.nace, b.vida, az() * 100, b.tam], i * 4);
  }
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(A, 3));
  g.setAttribute('aV', new THREE.InstancedBufferAttribute(B, 3));
  g.setAttribute('aD', new THREE.InstancedBufferAttribute(C, 4));
  g.instanceCount = n;
  const u: Uniformes = {
    t: { value: 0 }, c: { value: new THREE.Color(o.color ?? 0x40383a) }, tono: { value: new THREE.Color(o.tono ?? 0xff5a12) }, fuego: { value: o.fuego ?? 0 },
    crece: { value: o.crece ?? 2.6 }, grav: { value: o.grav ?? 0 }, roce: { value: o.roce ?? 2.2 }, opaco: { value: o.opaco ?? 0.85 },
  };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `attribute vec3 aO, aV; attribute vec4 aD; uniform float t, crece, grav, roce; varying vec2 vUv; varying float vP, vS;
      void main(){ vUv = uv; float e = t - aD.x; vP = e / aD.y; vS = aD.z;
        if (e < 0.0 || vP > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec3 p = aO + aV * (1.0 - exp(-roce * e)) / roce + vec3(sin(e * 1.7 + vS) * 14.0 * e, 0.5 * grav * e * e, 0.0);
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0); float a = vS + e * (fract(vS) - 0.5) * 1.6; float c = cos(a), s = sin(a);
        mv.xy += mat2(c, s, -s, c) * position.xy * aD.w * mix(1.0, crece, 1.0 - pow(1.0 - vP, 2.5));
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `varying vec2 vUv; varying float vP, vS; uniform vec3 c, tono; uniform float fuego, opaco;${RUIDO3}
      void main(){ vec2 q = vUv * 2.0 - 1.0; float r = length(q); if (r > 1.0) discard;
        float n = 0.6 * tRuido(vec3(q * 2.1, vS + vP * 2.0)) + 0.4 * tRuido(vec3(q * 5.2, vS + vP * 3.4));
        float a = smoothstep(1.0, 0.25, r + (n - 0.42) * 0.95) * smoothstep(0.0, 0.06, vP) * pow(1.0 - vP, 0.8) * opaco;
        float h = clamp(fuego * (1.25 - vP * 2.3) * (0.55 + n) - r * 0.25, 0.0, 1.0);
        vec3 col = c * (0.45 + 0.75 * n + 0.3 * q.y);
        vec3 fue = mix(tono * 0.6, vec3(1.0, 0.82, 0.42), h * h) * h * 2.6;
        gl_FragColor = vec4((col * (1.0 - h) + fue) * a, a * (1.0 - h * 0.55)); }`,
  });
  const objeto = new THREE.Mesh(g, m);
  objeto.frustumCulled = false;
  objeto.renderOrder = 3;
  return { objeto, paso: (t) => { u.t!.value = t; } };
}

export interface Trozo { o: V3; v: V3; nace: number; s: number | V3; giro?: number; quieto?: boolean }
/** Escombros rígidos que vuelan y caen; con `piso`, rebotan y se quedan. Antes de nacer no se ven (o esperan quietos). */
export function escombros(geo: THREE.BufferGeometry, mat: THREE.Material, trozos: Trozo[], o: { grav?: number; piso?: number; roce?: number } = {}): Parte & { malla: THREE.InstancedMesh } {
  const objeto = new THREE.InstancedMesh(geo, mat, trozos.length);
  objeto.castShadow = objeto.receiveShadow = true;
  objeto.frustumCulled = false;
  const az = azarDe(trozos.length + 17);
  const ds = trozos.map((x) => ({ ...x, r: x.quieto ? [0, 0, 0] : [az() * 6, az() * 6, az() * 6], w: [az() - 0.5, az() - 0.5, az() - 0.5].map((k) => k * (x.giro ?? 12)) }));
  const q = new THREE.Object3D();
  const k = o.roce ?? 0.6;
  return {
    objeto, malla: objeto,
    paso(t) {
      ds.forEach((x, i) => {
        const e = t - x.nace;
        if (e < 0 && !x.quieto) q.scale.setScalar(0);
        else {
          let f = Math.max(0, e);
          if (o.piso !== undefined) {
            // Hasta que toca el piso; después se desliza un poco y para.
            const alto = x.o[1] - o.piso, g = o.grav ?? 1500;
            const cae = (x.v[1] + Math.sqrt(Math.max(0, x.v[1] ** 2 + 2 * g * alto))) / g;
            if (f > cae) f = cae + (1 - Math.exp(-4 * (f - cae))) * 0.06;
          }
          const s = (1 - Math.exp(-k * f)) / k;
          let y = x.o[1] + x.v[1] * f - 0.5 * (o.grav ?? 1500) * f * f;
          if (o.piso !== undefined) y = Math.max(o.piso, y);
          q.position.set(x.o[0] + x.v[0] * s, y, x.o[2] + x.v[2] * s);
          q.rotation.set(x.r[0]! + x.w[0]! * f, x.r[1]! + x.w[1]! * f, x.r[2]! + x.w[2]! * f);
          // Lo que pasa rozando la cámara se va: no puede quedar delante de la medalla.
          const cabe = q.position.z > 200 ? 1 - limitar((f - 0.75) / 0.35) : 1;
          if (typeof x.s === 'number') q.scale.setScalar(x.s * cabe);
          else q.scale.set(...x.s).multiplyScalar(cabe);
        }
        q.updateMatrix();
        objeto.setMatrixAt(i, q.matrix);
      });
      objeto.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Junta varias partes en un solo grupo que se anima con una llamada. */
export function juntar(objeto: THREE.Object3D, ...partes: Parte[]): (t: number, d: number) => void {
  objeto.add(...partes.map((p) => p.objeto));
  return (t, d) => { for (const p of partes) p.paso?.(t, d); };
}
