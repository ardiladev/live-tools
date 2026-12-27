// =============================================================================
// widgets/show/mvp/tresD/atmosfera.ts — Una pasada sobre la imagen ya dibujada: oclusión ambiental,
// contorno de tinta y niebla volumétrica (todo sale de la profundidad de cada píxel)
// =============================================================================

import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import type { Escenario } from './base';

const FRAGMENTO = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tDiffuse, tDepth;
  uniform mat4 invP, camW;
  uniform vec2 res;
  uniform float t, ao, tinta, densidad, alto, caida, brilloSol;
  uniform vec3 cNiebla, sol, cSol, luz, cLuz;

  float cruda(vec2 uv){ return texture2D(tDepth, uv).x; }
  vec3 vista(vec2 uv, float d){ vec4 c = invP * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return c.xyz / c.w; }
  vec3 vista(vec2 uv){ return vista(uv, cruda(uv)); }
  float azar3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float ruido3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(azar3(i), azar3(i+vec3(1,0,0)), f.x), mix(azar3(i+vec3(0,1,0)), azar3(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(azar3(i+vec3(0,0,1)), azar3(i+vec3(1,0,1)), f.x), mix(azar3(i+vec3(0,1,1)), azar3(i+vec3(1,1,1)), f.x), f.y), f.z); }

  void main(){
    vec3 col = texture2D(tDiffuse, vUv).rgb;
    vec2 px = 1.0 / res;
    float d = cruda(vUv);
    vec3 P = vista(vUv, d);
    float grano = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float brillo = dot(col, vec3(0.3, 0.6, 0.1));
    float encendido = smoothstep(0.8, 2.0, brillo); // lo que da luz no se ensucia

    if (d < 0.99999) {
      // Normal a partir de la profundidad: de cada lado, el vecino más parecido.
      vec3 r = vista(vUv + vec2(px.x, 0.0)) - P, l = P - vista(vUv - vec2(px.x, 0.0));
      vec3 u = vista(vUv + vec2(0.0, px.y)) - P, b = P - vista(vUv - vec2(0.0, px.y));
      vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));

      // Oclusión ambiental: cuánta geometría tapa la luz alrededor.
      float tapa = 0.0;
      const float RADIO = 105.0;
      vec2 e = vec2(res.y / res.x, 1.0) * (RADIO / -P.z) * 1.25;
      for (int i = 0; i < 14; i++) {
        float k = (float(i) + grano) / 14.0;
        float a = float(i) * 2.39996 + grano * 6.2831;
        vec3 v = vista(vUv + vec2(cos(a), sin(a)) * k * e) - P;
        float q = length(v);
        tapa += max(0.0, dot(v / max(q, 0.01), N) - 0.12) * smoothstep(RADIO * 1.8, RADIO * 0.3, q);
      }
      col *= mix(1.0, pow(clamp(1.0 - tapa / 14.0 * 1.9, 0.0, 1.0), 1.5), ao * (1.0 - encendido));
    }

    // Tinta: saltos de profundidad. La profundidad cruda es lineal en un plano, así que solo
    // marca siluetas y aristas, no superficies inclinadas.
    vec2 g = px * res.y / 1920.0 * 1.6;
    float dl = cruda(vUv - vec2(g.x, 0.0)), dr = cruda(vUv + vec2(g.x, 0.0)), du = cruda(vUv + vec2(0.0, g.y)), db = cruda(vUv - vec2(0.0, g.y));
    float salto = (abs(dl + dr - 2.0 * d) + abs(du + db - 2.0 * d)) / max(1.0001 - d, 0.0001);
    float cerca = min(min(d, min(dl, dr)), min(du, db));
    float lejos = smoothstep(5200.0, 1500.0, -vista(vUv, cerca).z);
    col *= 1.0 - tinta * lejos * smoothstep(0.012, 0.05, salto) * (1.0 - encendido);

    // Niebla: se recorre el rayo desde la cámara y se suma la luz que rebota en ella.
    if (densidad > 0.0) {
      vec3 o = camW[3].xyz, m = (camW * vec4(P, 1.0)).xyz, dir = m - o;
      float fin = min(length(dir), 5200.0); dir = normalize(dir);
      float ini = min(2300.0, fin), paso = (fin - ini) / 12.0;
      float pasa = 1.0; vec3 suma = vec3(0.0);
      float haz = pow(max(dot(dir, normalize(sol)), 0.0), 6.0);
      for (int i = 0; i < 12; i++) {
        vec3 q = o + dir * (ini + (float(i) + grano) * paso);
        float n = ruido3(q / 330.0 + vec3(t * 0.22, -t * 0.1, t * 0.06)) * 0.65 + ruido3(q / 120.0 + vec3(-t * 0.3, 0.0, t * 0.2)) * 0.35;
        float dens = densidad * exp(-max(0.0, q.y - alto) / caida) * smoothstep(0.2, 0.8, n) * 0.001;
        vec3 v = q - luz;
        float k = 1.0 - exp(-dens * paso);
        suma += pasa * k * (cNiebla + cSol * (0.12 + haz * brilloSol) + cLuz / (1.0 + dot(v, v) / 130000.0));
        pasa *= 1.0 - k;
      }
      col = col * pasa + suma;
    }
    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }`;

export class Atmosfera extends ShaderPass {
  constructor() {
    super(new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: FRAGMENTO,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: null }, tDepth: { value: null }, invP: { value: new THREE.Matrix4() }, camW: { value: new THREE.Matrix4() },
        res: { value: new THREE.Vector2(1080, 1920) }, t: { value: 0 }, ao: { value: 1 }, tinta: { value: 0.8 },
        densidad: { value: 0 }, alto: { value: 0 }, caida: { value: 300 }, brilloSol: { value: 1.5 },
        cNiebla: { value: new THREE.Color() }, sol: { value: new THREE.Vector3(0, 1, 0) }, cSol: { value: new THREE.Color() },
        luz: { value: new THREE.Vector3() }, cLuz: { value: new THREE.Color() },
      },
    }));
  }

  override render(r: THREE.WebGLRenderer, escribe: THREE.WebGLRenderTarget, lee: THREE.WebGLRenderTarget, dt: number, mascara: boolean): void {
    this.uniforms.tDepth!.value = lee.depthTexture;
    (this.uniforms.res!.value as THREE.Vector2).set(lee.width, lee.height);
    super.render(r, escribe, lee, dt, mascara);
  }

  escena(e: Escenario, sol: THREE.DirectionalLight): void {
    const u = this.uniforms;
    u.densidad!.value = e.niebla?.densidad ?? 0;
    u.alto!.value = e.niebla?.alto ?? 0;
    u.caida!.value = e.niebla?.caida ?? 300;
    (u.cNiebla!.value as THREE.Color).set(e.niebla?.color ?? 0);
    (u.cSol!.value as THREE.Color).copy(sol.color).multiplyScalar(Math.min(1, sol.intensity * 0.3));
    (u.sol!.value as THREE.Vector3).copy(sol.position);
  }

  cuadro(t: number, camara: THREE.PerspectiveCamera, luz: THREE.Vector3, color: THREE.Color, fuerza: number): void {
    const u = this.uniforms;
    u.t!.value = t;
    (u.invP!.value as THREE.Matrix4).copy(camara.projectionMatrixInverse);
    (u.camW!.value as THREE.Matrix4).copy(camara.matrixWorld);
    (u.luz!.value as THREE.Vector3).copy(luz);
    (u.cLuz!.value as THREE.Color).copy(color).multiplyScalar(fuerza);
  }
}
