// =============================================================================
// widgets/show/mvp/tresD/motor3d.ts — Las animaciones del MVP en 3D de verdad (three.js, WebGL)
//
// Dibuja en un <canvas> la escena de cada animación: la pared o el cielo, la medalla de oro, la
// corona, luces con sombras, chispas y confeti, con resplandor (bloom). La foto del MVP es
// HTML (TikTok puede no permitir usarla como textura; solo se intenta mientras una historia puede
// taparla) y se coloca sobre la medalla con la misma perspectiva (matrix3d). Los textos también son HTML (RevelacionMvp.tsx, mvp.css).
// Se carga aparte y solo en el show (RevelacionMvp.tsx, prepararMvp); sin WebGL queda la versión de CSS.
//
// Piezas comunes en base.ts; las escenas, en cortas.ts (6) y historias/ (15);
// la oclusión, la tinta y la niebla, en atmosfera.ts.
// =============================================================================

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Atmosfera } from './atmosfera';
import {
  ALTO, ANCHO, CAMARA, crearChispas, crearConfeti, crearCorona, crearMedalla, crearOndas, crearPolvo, crearRayos,
  type Datos3D, entra, type Escenario, frena, lienzo, limitar, type Parte, pista, type Pose, texturaLuz, type Tinte, Y0,
} from './base';
import { ESCENARIOS, poseDe, SIN_ORIGEN } from './cortas';
import { HISTORIAS } from './historias';
import { acabar, LUZ } from './taller';
import { type AnimacionMvp, CHOQUE_S, esHistoria } from '../repertorio';

interface Montaje {
  anim: AnimacionMvp;
  escena: THREE.Scene;
  partes: Parte[];
  escenario: Escenario;
  medalla: THREE.Group;
  corona: THREE.Group;
  tinte: Tinte;
  contraluz: THREE.PointLight;
  golpe: THREE.PointLight;
  /** La luz del fuego, la explosión o el rayo de cada historia. */
  fuego: THREE.PointLight;
  /** La foto dentro de la escena: se ve mientras algo puede taparla (antes del choque). */
  cara: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  metales: THREE.MeshStandardMaterial[];
}

class Motor3D {
  readonly canvas: HTMLCanvasElement;
  private readonly render: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly pasada: RenderPass;
  private readonly atmosfera = new Atmosfera();
  private readonly bloom: UnrealBloomPass;
  private readonly camara = new THREE.PerspectiveCamera((Math.atan(ALTO / 2 / CAMARA) * 360) / Math.PI, ANCHO / ALTO, 60, 9000);
  private readonly entorno: THREE.Texture;
  private readonly luz = texturaLuz();
  private montaje: Montaje | null = null;
  private marco = 0;
  private salida = 0;
  perdido = false;

  constructor() {
    this.render = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.canvas = this.render.domElement;
    this.canvas.className = 'rev-canvas';
    this.canvas.addEventListener('webglcontextlost', () => { this.perdido = true; });
    this.render.setPixelRatio(1);
    this.render.setSize(ANCHO, ALTO, false);
    this.render.shadowMap.enabled = true;
    this.render.shadowMap.type = THREE.PCFShadowMap;
    this.render.toneMapping = THREE.ACESFilmicToneMapping;
    this.render.toneMappingExposure = 0.95;
    const pmrem = new THREE.PMREMGenerator(this.render);
    this.entorno = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    pmrem.dispose();
    this.composer = new EffectComposer(this.render, new THREE.WebGLRenderTarget(ANCHO, ALTO, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(ANCHO, ALTO) }));
    this.pasada = new RenderPass(new THREE.Scene(), this.camara);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(ANCHO / 2, ALTO / 2), 0.4, 0.55, 1);
    this.composer.addPass(this.pasada);
    this.composer.addPass(this.atmosfera);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  get lista(): AnimacionMvp | null {
    return this.perdido ? null : (this.montaje?.anim ?? null);
  }

  /** Crea la escena y compila todo antes de que haga falta: así no hay tirón al empezar. */
  async preparar(anim: AnimacionMvp): Promise<void> {
    this.quitar();
    const tinte: Tinte = { c: new THREE.Color(), mats: [] };
    const taller = { tinte, luz: this.luz };
    const escena = new THREE.Scene();
    escena.background = new THREE.Color(0x05020a);
    escena.environment = this.entorno;
    const escenario = esHistoria(anim) ? HISTORIAS[anim](taller) : ESCENARIOS[anim](taller);
    escena.environmentIntensity = 0.24 * (escenario.ambiente ?? 1);

    const sol = new THREE.DirectionalLight(escenario.sol?.color ?? 0xfff1dc, 2.1 * (escenario.principal ?? 1));
    sol.position.set(...(escenario.sol?.pos ?? [-620, 1050, 1500]));
    sol.target.position.set(0, Y0, 0);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    Object.assign(sol.shadow.camera, { left: -950, right: 950, top: 1250, bottom: -1250, near: 100, far: 5200 });
    sol.shadow.bias = -0.0005;
    sol.shadow.normalBias = 3;
    sol.shadow.radius = 7;
    const contraluz = new THREE.PointLight(0xffffff, 0, 0, 0);
    contraluz.position.set(0, Y0, -110);
    const golpe = new THREE.PointLight(0xffe2a0, 0, 0, 0);
    golpe.position.set(0, Y0 + 40, 420);
    const fuego = new THREE.PointLight(0xffffff, 0, 0, 2);
    escena.add(sol, sol.target, contraluz, golpe, fuego);
    tinte.mats.push({ color: contraluz.color, fuerza: 1, blanco: 0.25 });

    const medalla = crearMedalla(tinte);
    const corona = crearCorona(tinte);
    corona.scale.setScalar(0.84);
    const cara = new THREE.Mesh(new THREE.CircleGeometry(208, 72), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    cara.position.z = 8.5;
    const metales: THREE.MeshStandardMaterial[] = [];
    medalla.traverse((o) => { if (o instanceof THREE.Mesh) metales.push(o.material as THREE.MeshStandardMaterial); });
    medalla.add(corona, cara);
    const partes = [escenario, crearRayos(tinte, escenario.rayos), crearOndas(tinte), crearChispas(), crearConfeti(), crearPolvo(this.luz, tinte)];
    escena.add(medalla, ...partes.map((p) => p.objeto));
    // El oro y las piedras reflejan el entorno entero aunque la escena esté a oscuras.
    escena.traverse((o) => {
      const mat = o instanceof THREE.Mesh ? o.material : null;
      if (mat instanceof THREE.MeshStandardMaterial && (mat.metalness === 1 || mat.envMapIntensity < 1)) mat.envMap = this.entorno;
      if (mat instanceof THREE.MeshStandardMaterial) acabar(mat);
    });
    const montaje: Montaje = { anim, escena, partes, escenario, medalla, corona, tinte, contraluz, golpe, fuego, cara, metales };
    LUZ.borde.value.set(escenario.borde?.color ?? 0xffe6c0);
    LUZ.bordeF.value = escenario.borde?.fuerza ?? 0.35;
    this.atmosfera.escena(escenario, sol);
    this.poner(montaje, { color: '#ff4fa3', numero: 1, nombre: '', iniciales: '', origen: SIN_ORIGEN });
    this.pasada.scene = escena;
    // Con el destino del composer puesto: si no, three compila otros programas (con mapeo tonal) y los
    // buenos se compilarían de golpe en el primer cuadro, congelando la pantalla.
    this.render.setRenderTarget(this.composer.renderTarget1);
    const compila = this.render.compileAsync(escena, this.camara);
    this.render.setRenderTarget(null);
    await compila;
    // Dos cuadros de ensayo: suben texturas y mapas de sombras a la tarjeta de video.
    for (const t of [0.05, CHOQUE_S[anim] + 0.3]) {
      this.dibujar(montaje, t, SIN_ORIGEN, null);
      await new Promise((r) => setTimeout(r, 30));
    }
    this.montaje = montaje;
  }

  private poner(m: Montaje, d: Datos3D): void {
    m.tinte.c.set(d.color);
    const blanco = new THREE.Color(1, 1, 1);
    for (const x of m.tinte.mats) x.color.copy(m.tinte.c).lerp(blanco, x.blanco).multiplyScalar(x.fuerza);
    m.escenario.poner?.(d);
    // Mientras llega la foto (o si TikTok no deja usarla en WebGL), las iniciales.
    m.cara.material.map?.dispose();
    m.cara.material.map = lienzo(256, 256, (g) => {
      const f = g.createLinearGradient(0, 0, 160, 256);
      f.addColorStop(0, d.color);
      f.addColorStop(1, '#1a0826');
      g.fillStyle = f;
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '800 96px Inter, Montserrat, sans-serif';
      g.fillText(d.iniciales, 128, 134);
    });
    m.cara.material.needsUpdate = true;
    if (!d.foto) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (this.montaje !== m) return;
      m.cara.material.map?.dispose();
      // Recortada al centro, como la foto HTML (y a tamaño fijo, que un SVG puede no traerlo).
      m.cara.material.map = lienzo(512, 512, (g) => {
        const w = img.naturalWidth || 1, h = img.naturalHeight || 1, k = 512 / Math.min(w, h);
        g.drawImage(img, (512 - w * k) / 2, (512 - h * k) / 2, w * k, h * k);
      });
    };
    img.src = d.foto;
  }

  private dibujar(m: Montaje, t: number, origen: Datos3D['origen'], foto: HTMLElement | null, sale = 0): void {
    const d = t - CHOQUE_S[m.anim];
    LUZ.tiempo.value = t;
    const historia = esHistoria(m.anim);
    const p = historia ? poseCalma(d) : poseDe(m.anim, t, origen);
    m.escenario.pose?.(t, d, p);
    for (const x of m.partes) x.paso?.(t, d);
    const calor = m.escenario.calor?.(t, d) ?? 0;
    if (m.escenario.calor) for (const x of m.metales) x.emissive.setRGB(2.6, 0.62, 0.07).multiplyScalar(calor);
    const luz = m.escenario.destello?.(t, d);
    m.fuego.intensity = luz ? luz.f * 260_000 : 0;
    if (luz) {
      m.fuego.position.set(luz.x, luz.y, luz.z);
      m.fuego.color.set(luz.color);
    }
    m.medalla.visible = p.s > 0;
    m.medalla.position.set(p.x, p.y, p.z);
    m.medalla.rotation.set(p.rx, p.ry, p.rz);
    m.medalla.scale.setScalar(Math.max(0.001, p.s));

    // La corona cae, rebota y queda un poco inclinada hacia la cámara.
    const k = d - 0.5;
    m.corona.visible = k > 0;
    m.corona.position.set(0, 262 + pista(k, [[0, 1000], [0.3, 0, entra], [0.44, 52, frena], [0.58, 0, entra], [0.65, 12, frena], [0.72, 0, entra]]), 0);
    m.corona.rotation.set(pista(k, [[0, -0.7], [0.3, 0.27], [0.44, 0.12], [0.6, 0.27]]), pista(k, [[0, -4], [0.75, 0, frena]]) + Math.max(0, k - 0.75) * 0.35, pista(k, [[0, 0.5], [0.3, -0.05], [0.44, 0.09], [0.72, 0]]));

    const estallido = d > 0 ? Math.exp(-d * 6) : 0;
    m.contraluz.intensity = d > 0 ? 0.5 + estallido * 1.6 : historia ? 0 : 0.15;
    m.golpe.intensity = estallido * 1.5;
    this.bloom.strength = 0.26 + estallido * 0.3;

    const cam = this.camara;
    const viva = limitar(d / 0.6);
    const mov = m.escenario.camara?.(t, d);
    const temblor = (d > 0 ? Math.exp(-d * 6.5) * 26 : 0) + (mov?.tiembla ?? 0);
    cam.position.set(
      Math.sin(d * 0.9) * 46 * viva + Math.sin(t * 71) * temblor + (mov?.x ?? 0),
      Math.sin(d * 0.6) * 26 * viva + Math.cos(t * 83) * temblor + (mov?.y ?? 0),
      CAMARA - (d > 0 ? frena(limitar(d / 4)) * 130 - estallido * 60 * limitar(d / 0.05) : 0) - entra(sale) * 1100 + (mov?.z ?? 0),
    );
    cam.lookAt(cam.position.x * 0.35, cam.position.y * 0.35, 0);
    cam.updateMatrixWorld();
    LUZ.atras.value.set(0, Y0 + 260, -700).applyMatrix4(cam.matrixWorldInverse).sub(new THREE.Vector3(0, 0, -CAMARA)).normalize();
    // En las historias, la foto HTML (nítida y con sus colores) entra cuando ya nada la tapa.
    if (foto) this.colocar(foto, m.medalla, !historia || d > 0);
    if (luz && luz.f > estallido) this.atmosfera.cuadro(t, cam, m.fuego.position, m.fuego.color, luz.f * 1.1);
    else this.atmosfera.cuadro(t, cam, m.medalla.position, m.contraluz.color, d > 0 ? 0.25 + estallido * 1.5 : 0);
    this.composer.render();
  }

  /** La foto (HTML) sobre la medalla, con la misma perspectiva que la cámara. */
  private colocar(foto: HTMLElement, medalla: THREE.Group, ver: boolean): void {
    medalla.updateMatrixWorld();
    const m = new THREE.Matrix4().multiplyMatrices(this.camara.matrixWorldInverse, medalla.matrixWorld);
    m.multiply(new THREE.Matrix4().makeTranslation(0, 0, 9)).scale(new THREE.Vector3(0.955, 0.955, 1));
    const e = m.elements;
    // Solo si la cara mira a la cámara: normal · (cámara − centro) > 0.
    const deFrente = -(e[8]! * e[12]! + e[9]! * e[13]! + e[10]! * e[14]!) > 0;
    foto.style.visibility = ver && medalla.visible && deFrente ? 'visible' : 'hidden';
    // En CSS la y va hacia abajo y la cámara está en z = CAMARA.
    const c = [e[0]!, -e[1]!, e[2]!, 0, -e[4]!, e[5]!, -e[6]!, 0, e[8]!, -e[9]!, e[10]!, 0, e[12]!, -e[13]!, e[14]! + CAMARA, 1];
    foto.style.transform = `matrix3d(${c.map((x) => x.toFixed(6)).join(',')})`;
  }

  /** Empieza la animación preparada dentro de `sitio`. Devuelve cómo pararla. */
  empezar(sitio: HTMLElement, foto: HTMLElement, datos: Datos3D): () => void {
    const m = this.montaje!;
    this.poner(m, datos);
    this.salida = 0;
    sitio.append(this.canvas);
    // En la vista previa del panel el lienzo se ve pequeño: no hace falta dibujarlo entero.
    let calidad = limitar((this.canvas.getBoundingClientRect().width * devicePixelRatio) / ANCHO, 0.4, 1);
    this.calidad(calidad);
    const inicio = performance.now();
    let antes = inicio;
    let lentos = 0;
    const paso = () => {
      const ahora = performance.now();
      // Si el PC no da abasto (menos de 30 por segundo seguido), se dibuja con menos detalle.
      lentos = ahora - antes > 34 ? lentos + 1 : Math.max(0, lentos - 1);
      antes = ahora;
      if (lentos >= 8 && calidad > 0.45) {
        calidad *= 0.7;
        lentos = 0;
        this.calidad(calidad);
      }
      const t = (ahora - inicio) / 1000;
      this.dibujar(m, t, datos.origen, foto, this.salida ? limitar((ahora - this.salida) / 420) : 0);
      this.marco = requestAnimationFrame(paso);
    };
    paso();
    return () => {
      cancelAnimationFrame(this.marco);
      this.canvas.remove();
      this.quitar();
    };
  }

  salir(): void {
    this.salida ||= performance.now();
  }

  private calidad(c: number): void {
    this.composer.setPixelRatio(c);
    this.composer.setSize(ANCHO, ALTO);
    this.render.setPixelRatio(c);
    this.render.setSize(ANCHO, ALTO, false);
  }

  private quitar(): void {
    const m = this.montaje;
    this.montaje = null;
    if (!m) return;
    m.escena.traverse((o) => {
      if (o instanceof THREE.InstancedMesh || o instanceof Reflector) o.dispose();
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
      if (o instanceof THREE.Light) o.dispose();
      if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
        o.geometry.dispose();
        const mat = o.material as THREE.Material & { map?: THREE.Texture | null };
        if (mat.map && mat.map !== this.luz) mat.map.dispose();
        mat.dispose();
      }
    });
  }
}

/** La medalla en su sitio, meciéndose despacio. */
function poseCalma(d: number): Pose {
  const calma = limitar((d - 0.5) / 0.8);
  return {
    x: 0, y: Y0 + Math.sin((d - 0.5) * 1.8) * 6 * calma, z: 0,
    rx: Math.sin((d - 0.5) * 1.1 + 1) * 0.08 * calma, ry: Math.sin((d - 0.5) * 1.5) * 0.26 * calma, rz: 0, s: 1,
  };
}

export type { Motor3D };
/** null si el navegador no tiene WebGL. */
export function crearMotor3D(): Motor3D | null {
  try {
    return new Motor3D();
  } catch {
    return null;
  }
}
