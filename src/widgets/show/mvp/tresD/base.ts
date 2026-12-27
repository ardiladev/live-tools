// =============================================================================
// widgets/show/mvp/tresD/base.ts — Piezas comunes de las animaciones del MVP en 3D
// =============================================================================

// Medidas: 1 unidad = 1 px del lienzo en z = 0; el (0, 0) es el centro de la pantalla.
// Secciones: 1. Ayudas · 2. Medalla y corona · 3. Efectos comunes · 4. Lo que define una escena

import * as THREE from 'three';

export const ANCHO = 1080;
export const ALTO = 1920;
/** Distancia de la cámara: con ella, z = 0 mide exactamente lo mismo que el lienzo. */
export const CAMARA = 2400;
/** Altura del centro de la medalla. */
export const Y0 = -70;
export const PARED = -240;

export interface Datos3D {
  color: string;
  numero: number;
  nombre: string;
  /** La foto del MVP (URL) y sus iniciales, para la cara de la medalla. */
  foto?: string;
  iniciales: string;
  /** De dónde sale la foto en «vuelo»: x, y (desde el centro de la pantalla, y hacia arriba) y escala. */
  origen: { x: number; y: number; e: number };
}


// -----------------------------------------------------------------------------
// 1. Ayudas
// -----------------------------------------------------------------------------

export type Curva = (p: number) => number;
export const entra: Curva = (p) => p * p * p;
export const frena: Curva = (p) => 1 - (1 - p) ** 3;
export const suave: Curva = (p) => p * p * (3 - 2 * p);
export const rebota: Curva = (p) => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2;
export const limitar = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mezcla = (a: number, b: number, p: number) => a + (b - a) * p;

/** Valor en `t` de una pista de fotogramas clave [segundo, valor, curva para llegar]. */
export function pista(t: number, claves: readonly (readonly [number, number, Curva?])[]): number {
  let antes = claves[0]!;
  if (t <= antes[0]) return antes[1];
  for (const c of claves) {
    if (t < c[0]) return mezcla(antes[1], c[1], (c[2] ?? suave)((t - antes[0]) / (c[0] - antes[0])));
    antes = c;
  }
  return antes[1];
}

/** Azar repetible: la escena sale igual en OBS y en la vista previa. */
export function azarDe(semilla: number): () => number {
  let s = semilla;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function lienzo(w: number, h: number, pintar: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  pintar(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Un punto de luz difuso (polvo, fuego). */
export const texturaLuz = () =>
  lienzo(64, 64, (g) => {
    const d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, 'rgba(255,255,255,1)');
    d.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    d.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = d;
    g.fillRect(0, 0, 64, 64);
  });

/** Los colores de la bailarina; se cambian al empezar sin volver a crear nada. */
export interface Tinte {
  c: THREE.Color;
  /** Materiales del color de la bailarina: material, cuánta luz y cuánto blanco. */
  mats: { color: THREE.Color; fuerza: number; blanco: number }[];
}
export function tenir<T extends { color: THREE.Color }>(tinte: Tinte, m: T, fuerza = 1, blanco = 0): T {
  tinte.mats.push({ color: m.color, fuerza, blanco });
  return m;
}

export const RUIDO = /* glsl */ `
  float azar(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(azar(i), azar(i+vec2(1,0)), f.x), mix(azar(i+vec2(0,1)), azar(i+vec2(1,1)), f.x), f.y); }
  float nubes(vec2 p){ float s = 0.0, a = 0.5; for(int i=0;i<5;i++){ s += a*ruido(p); p = p*2.03+17.0; a *= 0.5; } return s; }`;
export const VERTICE = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

export type Uniformes = Record<string, THREE.IUniform>;
export const luzShader = (fragmentShader: string, uniforms: Uniformes, extra: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...extra });

export const oro = (extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color: 0xffb43c, metalness: 1, roughness: 0.2, envMapIntensity: 0.42, ...extra });

/**
 * Pared en relieve. `alto(x, y)` da la altura de 0 a 1; los huecos se oscurecen (oclusión ambiental
 * calculada en cada vértice).
 */
export function relieve(w: number, h: number, sx: number, sy: number, fondo: number, alto: (x: number, y: number) => number, mat: THREE.MeshStandardMaterial): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, h, sx, sy);
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const a = alto(p.getX(i), p.getY(i));
    p.setZ(i, a * fondo);
    col.fill(0.1 + 0.9 * limitar(a) ** 0.8, i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  mat.vertexColors = true;
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}


// -----------------------------------------------------------------------------
// 2. Medalla y corona
// -----------------------------------------------------------------------------

export function crearMedalla(tinte: Tinte): THREE.Group {
  const g = new THREE.Group();
  const perfil = [
    [206, -16], [206, 6], [212, 14], [220, 15], [226, 7], [250, 7], [256, 16], [266, 22], [278, 17], [283, 4], [281, -10], [270, -18], [206, -16],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const aro = new THREE.Mesh(new THREE.LatheGeometry(perfil, 160), oro({ side: THREE.DoubleSide }));
  aro.rotation.x = Math.PI / 2;
  // Perlas de oro en el canal y un esmalte del color de la bailarina.
  const n = 60;
  const perlas = new THREE.InstancedMesh(new THREE.SphereGeometry(6.5, 14, 10), oro({ roughness: 0.12 }), n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    perlas.setMatrixAt(i, m.makeTranslation(Math.cos(a) * 238, Math.sin(a) * 238, 10));
  }
  const esmalte = new THREE.Mesh(
    new THREE.RingGeometry(226, 250, 120),
    tenir(tinte, new THREE.MeshPhysicalMaterial({ metalness: 0.3, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }), 0.9),
  );
  esmalte.position.z = 7.5;
  const atras = new THREE.Mesh(new THREE.CylinderGeometry(210, 210, 12, 80), oro({ roughness: 0.38 }));
  atras.rotation.x = Math.PI / 2;
  atras.position.z = -6;
  g.add(aro, perlas, esmalte, atras);
  g.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  esmalte.castShadow = false;
  return g;
}

export function crearCorona(tinte: Tinte): THREE.Group {
  const g = new THREE.Group();
  const PUNTAS = 8;
  const N = 256;
  const F = 18;
  const R = 92;
  const alto = (a: number) => {
    const p = Math.abs((((a / (Math.PI * 2)) * PUNTAS + 0.5) % 1) - 0.5) * 2; // 0 en la punta, 1 en el valle
    return 48 + 72 * (1 - p) ** 1.5;
  };
  const radio = (h: number) => R + 0.0021 * h * h;
  const pos: number[] = [];
  const idx: number[] = [];
  // Pared de afuera, canto y pared de adentro, en una sola tira.
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const H = alto(a);
    for (let k = 0; k <= F * 2 + 1; k++) {
      const dentro = k > F;
      const h = H * (dentro ? (F * 2 + 1 - k) / F : k / F);
      const r = radio(h) - (dentro ? 7 : 0);
      pos.push(Math.sin(a) * r, h, Math.cos(a) * r);
    }
  }
  const fila = F * 2 + 2;
  for (let i = 0; i < N; i++)
    for (let k = 0; k < fila - 1; k++) {
      const a = i * fila + k;
      idx.push(a, a + fila, a + 1, a + 1, a + fila, a + fila + 1);
    }
  const cuerpo = new THREE.BufferGeometry();
  cuerpo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cuerpo.setIndex(idx);
  cuerpo.computeVertexNormals();
  g.add(new THREE.Mesh(cuerpo, oro({ side: THREE.DoubleSide, roughness: 0.17 })));

  const toro = (r: number, grosor: number, y: number) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, grosor, 16, 100), oro({ roughness: 0.14 }));
    t.rotation.x = Math.PI / 2;
    t.position.y = y;
    g.add(t);
  };
  toro(R + 2, 7, 0);
  toro(R + 3, 4.5, 34);
  const gorro = new THREE.Mesh(
    new THREE.SphereGeometry(R - 8, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2),
    tenir(tinte, new THREE.MeshPhysicalMaterial({ roughness: 0.9, sheen: 1, sheenRoughness: 0.4, sheenColor: 0xffffff }), 0.45),
  );
  gorro.scale.y = 0.75;
  g.add(gorro);

  const gema = tenir(tinte, new THREE.MeshPhysicalMaterial({ metalness: 0.1, roughness: 0.04, clearcoat: 1, envMapIntensity: 0.9 }), 1.1, 0.12);
  const diamante = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.2, roughness: 0.03, clearcoat: 1, envMapIntensity: 0.8 });
  for (let i = 0; i < PUNTAS; i++) {
    const a = (i / PUNTAS) * Math.PI * 2;
    const poner = (malla: THREE.Mesh, ang: number, h: number, sale: number) => {
      const r = radio(h) + sale;
      malla.position.set(Math.sin(ang) * r, h, Math.cos(ang) * r);
      malla.rotation.y = ang;
      g.add(malla);
    };
    poner(new THREE.Mesh(new THREE.SphereGeometry(9.5, 20, 14), oro({ roughness: 0.1 })), a, 124, -3);
    const grande = new THREE.Mesh(new THREE.OctahedronGeometry(12, 1), gema);
    grande.scale.set(0.9, 1.3, 0.6);
    poner(grande, a, 62, 2);
    const chica = new THREE.Mesh(new THREE.IcosahedronGeometry(9, 0), i % 2 ? gema : diamante);
    poner(chica, a, 17, 3);
    poner(new THREE.Mesh(new THREE.IcosahedronGeometry(5.5, 0), diamante), a + Math.PI / PUNTAS, 17, 2);
  }
  g.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return g;
}


// -----------------------------------------------------------------------------
// 3. Efectos comunes (rayos, ondas, chispas, confeti y polvo)
// -----------------------------------------------------------------------------

export interface Parte {
  objeto: THREE.Object3D;
  /** `t`: segundos desde que empieza; `d`: segundos desde el choque (negativo antes). */
  paso?(t: number, d: number): void;
}

export function crearRayos(tinte: Tinte, fuerza = 1): Parte {
  const color = tenir(tinte, { color: new THREE.Color() }, 1, 0.35).color;
  const u: Uniformes = { t: { value: 0 }, f: { value: 0 }, c: { value: color } };
  const objeto = new THREE.Mesh(
    new THREE.PlaneGeometry(2600, 2600),
    luzShader(/* glsl */ `varying vec2 vUv; uniform float t, f; uniform vec3 c; ${RUIDO}
      void main(){
        vec2 p = (vUv - 0.5) * 2.0; float r = length(p); float a = atan(p.y, p.x);
        vec2 q = vec2(cos(a), sin(a));
        float k = ruido(q*5.0 + t*0.16) * ruido(q*11.0 - t*0.22 + 9.0);
        k = smoothstep(0.12, 0.62, k);
        float cae = smoothstep(1.0, 0.12, r); cae *= cae;
        float halo = exp(-r*r*16.0);
        vec3 col = mix(vec3(1.0, 0.78, 0.38), c, smoothstep(0.1, 0.75, r));
        gl_FragColor = vec4(col * (k*cae*0.2 + halo*0.05) * f, 1.0);
      }`, u),
  );
  objeto.position.set(0, Y0, -120);
  return {
    objeto,
    paso(t, d) {
      u.t!.value = t;
      u.f!.value = d < 0 ? 0 : frena(limitar(d / 0.5)) * (1 + 1.3 * Math.exp(-d * 5)) * fuerza;
      objeto.scale.setScalar(d < 0 ? 0.01 : mezcla(0.35, 1, frena(limitar(d / 0.7))));
    },
  };
}

export function crearOndas(tinte: Tinte): Parte {
  const objeto = new THREE.Group();
  const color = tenir(tinte, { color: new THREE.Color() }, 1.6, 0.2).color;
  const ondas = [
    { desde: 0, c: new THREE.Color(2.2, 1.7, 0.8), max: 1500 },
    { desde: 0.13, c: color, max: 1900 },
  ].map(({ desde, c, max }) => {
    const u: Uniformes = { f: { value: 0 }, c: { value: c } };
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      luzShader(/* glsl */ `varying vec2 vUv; uniform float f; uniform vec3 c;
        void main(){ float r = length(vUv - 0.5) * 2.0;
          float o = smoothstep(0.62, 0.93, r) * smoothstep(1.0, 0.94, r); gl_FragColor = vec4(c * o * f, 1.0); }`, u),
    );
    m.position.set(0, Y0, -30);
    objeto.add(m);
    return { m, u, desde, max };
  });
  return {
    objeto,
    paso(_t, d) {
      for (const o of ondas) {
        const p = limitar((d - o.desde) / 0.9);
        o.m.visible = p > 0 && p < 1;
        o.m.scale.setScalar(mezcla(400, o.max, frena(p)));
        o.u.f!.value = 0.2 * (1 - p) ** 1.6;
      }
    },
  };
}

export function crearChispas(): Parte {
  const N = 150;
  const az = azarDe(71);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const objeto = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, N);
  objeto.frustumCulled = false;
  const ps = Array.from({ length: N }, (_, i) => {
    const a = az() * Math.PI * 2;
    const v = 700 + az() * 1900;
    objeto.setColorAt(i, new THREE.Color(4, 2.2 + az() * 1.4, 0.7 + az() * 0.9));
    return { vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: (az() - 0.15) * 1300, vida: 0.5 + az() * 0.9, g: 2 + az() * 3.5 };
  });
  const o = new THREE.Object3D();
  const v = new THREE.Vector3();
  const eje = new THREE.Vector3(1, 0, 0);
  return {
    objeto,
    paso(_t, d) {
      objeto.visible = d > 0 && d < 1.5;
      if (!objeto.visible) return;
      ps.forEach((p, i) => {
        const k = 3.2; // roce del aire
        const s = (1 - Math.exp(-k * d)) / k;
        const e = Math.exp(-k * d);
        const queda = limitar(1 - d / p.vida);
        o.position.set(p.vx * s, Y0 + p.vy * s - 520 * d * d, p.vz * s);
        v.set(p.vx * e, p.vy * e - 1040 * d, p.vz * e);
        const largo = v.length();
        o.quaternion.setFromUnitVectors(eje, v.normalize());
        o.scale.set(12 + largo * 0.055, p.g * queda, p.g * queda);
        o.updateMatrix();
        objeto.setMatrixAt(i, o.matrix);
      });
      objeto.instanceMatrix.needsUpdate = true;
    },
  };
}

export const COLORES = [0xffc83d, 0xff3f98, 0x2e9dff, 0x18c56a, 0x8d5bff, 0xff7a2a, 0xffffff];

/** Papelitos con luz y sombra: un estallido desde la medalla y, al llegar al total, dos cañones. */
export function crearConfeti(): Parte {
  const N = 260;
  const az = azarDe(19);
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.4, metalness: 0 });
  const objeto = new THREE.InstancedMesh(new THREE.PlaneGeometry(17, 26), mat, N);
  objeto.castShadow = true;
  objeto.frustumCulled = false;
  const ps = Array.from({ length: N }, (_, i) => {
    objeto.setColorAt(i, new THREE.Color(COLORES[i % COLORES.length]));
    const canon = i >= 140;
    const lado = i % 2 ? 1 : -1;
    const a = canon ? Math.PI / 2 + lado * (0.15 + az() * 0.55) : az() * Math.PI * 2;
    const v = canon ? 2600 + az() * 2600 : 900 + az() * 2300;
    return {
      desde: canon ? 1.75 + az() * 0.15 : az() * 0.05,
      x: canon ? lado * 620 : 0,
      y: canon ? -900 : Y0,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v + (canon ? 0 : 500),
      vz: (az() - 0.35) * 900,
      cae: 190 + az() * 190,
      giro: [az() * 9 - 4.5, az() * 11 - 5.5, az() * 5] as const,
      fase: az() * 6.3,
    };
  });
  const o = new THREE.Object3D();
  return {
    objeto,
    paso(_t, d) {
      objeto.visible = d > 0;
      if (!objeto.visible) return;
      ps.forEach((p, i) => {
        const e = d - p.desde;
        if (e <= 0) o.scale.setScalar(0);
        else {
          const s = (1 - Math.exp(-2.6 * e)) / 2.6;
          const caida = p.cae * (e - s * 0.9);
          o.position.set(p.x + p.vx * s + Math.sin(e * 2.6 + p.fase) * 28, p.y + p.vy * s - caida, Math.max(PARED + 60, p.vz * s));
          o.rotation.set(p.fase + e * p.giro[0], e * p.giro[1], p.fase + e * p.giro[2]);
          o.scale.setScalar(1);
        }
        o.updateMatrix();
        objeto.setMatrixAt(i, o.matrix);
      });
      objeto.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Polvo que flota en la luz: puntos finos y algunos grandes, cerca de la cámara y desenfocados. */
export function crearPolvo(luz: THREE.Texture, tinte: Tinte): Parte {
  const objeto = new THREE.Group();
  const az = azarDe(5);
  const capa = (n: number, tam: number, z0: number, z1: number, opacidad: number, propio: boolean) => {
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([(az() - 0.5) * 1500, (az() - 0.5) * 2400, mezcla(z0, z1, az())], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ map: luz, size: tam, color: 0xffdf9a, transparent: true, opacity: opacidad, depthWrite: false, blending: THREE.AdditiveBlending });
    if (propio) tenir(tinte, m, 1.2, 0.3);
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    objeto.add(p);
    return p;
  };
  const fino = capa(130, 13, -150, 500, 0.75, false);
  const medio = capa(26, 90, 100, 700, 0.13, true);
  return {
    objeto,
    paso(t) {
      fino.position.set(Math.sin(t * 0.5) * 24, t * 26, 0);
      medio.position.set(Math.sin(t * 0.35) * 40, t * 44, 0);
    },
  };
}


// -----------------------------------------------------------------------------
// 4. Lo que define una escena
// -----------------------------------------------------------------------------

/** Ambiente de una escena: todo es opcional, hay valores de fábrica en el motor. */
export interface Escenario extends Parte {
  /** Cambia lo que depende de la bailarina (la carta lleva su número). */
  poner?(d: Datos3D): void;
  /** Luz general y luz principal (los focos y el espacio van más a oscuras). */
  ambiente?: number;
  principal?: number;
  sol?: { color: number; pos: [number, number, number] };
  /** Luz de borde: color y fuerza. */
  borde?: { color: number; fuerza: number };
  /** Niebla volumétrica: densidad, altura hasta la que es espesa y en cuánto se pierde. */
  niebla?: { color: number; densidad: number; alto: number; caida: number };
  /** Rayos de luz detrás de la medalla (1 = los de siempre). */
  rayos?: number;
  /** La medalla antes del choque y al llegar (`p` ya trae el lugar final). */
  pose?(t: number, d: number, p: Pose): void;
  /** Movimiento de cámara propio, en px, que se suma al de siempre. */
  camara?(t: number, d: number): { x?: number; y?: number; z?: number; tiembla?: number };
  /** Una luz de fuego o explosión: dónde, qué color y cuánta (1 = fuerte a 500 px). */
  destello?(t: number, d: number): { x: number; y: number; z: number; f: number; color: THREE.ColorRepresentation } | undefined;
  /** Metal al rojo vivo: 1 recién salido del fuego, 0 frío. */
  calor?(t: number, d: number): number;
}
export interface Taller {
  tinte: Tinte;
  luz: THREE.Texture;
}
export interface Pose { x: number; y: number; z: number; rx: number; ry: number; rz: number; s: number }
