// =============================================================================
// widgets/show/mvp/tresD/cortas.ts — Las seis primeras animaciones del MVP en 3D
// =============================================================================

// Secciones: 1. Escenarios · 2. Entradas de la medalla

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  azarDe, type Datos3D, entra, type Escenario, frena, lienzo, limitar, luzShader, mezcla, oro, PARED, pista, type Pose, rebota, relieve, RUIDO, suave, type Taller, tenir, type Uniformes, VERTICE, Y0,
} from './base';
import { type AnimacionCss, type AnimacionMvp, CHOQUE_S } from '../repertorio';


// -----------------------------------------------------------------------------
// 1. Escenarios
// -----------------------------------------------------------------------------

/** Vuelo: túnel de papel recortado; cada capa echa sombra sobre la de atrás. */
function escenarioVuelo({ tinte }: Taller): Escenario {
  const objeto = new THREE.Group();
  const capas: THREE.Mesh[] = [];
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3600), tenir(tinte, new THREE.MeshStandardMaterial({ roughness: 0.85 }), 1, 0.3));
  fondo.position.z = PARED - 420;
  fondo.receiveShadow = true;
  objeto.add(fondo);
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Shape();
    f.absarc(0, 0, 2300, 0, Math.PI * 2, false);
    const hueco = new THREE.Path();
    const lobulos = 5 + i;
    const base = 330 + i * 118;
    for (let k = 0; k <= 220; k++) {
      const a = -(k / 220) * Math.PI * 2;
      const r = base + Math.sin(a * lobulos + i * 1.3) * (26 + i * 9) + Math.sin(a * 3 - i) * 20;
      if (k) hueco.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else hueco.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    f.holes.push(hueco);
    const g = new THREE.ExtrudeGeometry(f, { depth: 12, bevelEnabled: true, bevelSize: 5, bevelThickness: 5, bevelSegments: 3, curveSegments: 48 });
    const m = new THREE.Mesh(g, tenir(tinte, new THREE.MeshStandardMaterial({ roughness: 0.62 }), 0.95 - i * 0.13, 0.16 - i * 0.025));
    m.position.set(0, Y0, PARED - 330 + i * 78);
    m.castShadow = true;
    m.receiveShadow = true;
    capas.push(m);
    objeto.add(m);
  }
  return {
    objeto,
    paso(t, d) {
      capas.forEach((m, i) => {
        m.rotation.z = (i % 2 ? 1 : -1) * (t * 0.07 + 0.35 * (1 - frena(limitar(t / 0.9))));
        const golpe = d > i * 0.045 ? Math.exp(-(d - i * 0.045) * 5) * Math.sin((d - i * 0.045) * 22) : 0;
        m.scale.set(1 + golpe * 0.09, 1 + golpe * 0.09, 1);
      });
    },
  };
}

/** Meteoro: nebulosa, estrellas, un planeta con atmósfera, asteroides y la estela de fuego. */
function escenarioMeteoro({ tinte, luz }: Taller): Escenario {
  const objeto = new THREE.Group();
  const color = tenir(tinte, { color: new THREE.Color() }, 1).color;
  const u: Uniformes = { t: { value: 0 }, c: { value: color } };
  const cielo = new THREE.Mesh(
    new THREE.PlaneGeometry(4200, 6200),
    new THREE.ShaderMaterial({
      vertexShader: VERTICE,
      uniforms: u,
      depthWrite: false,
      fragmentShader: /* glsl */ `varying vec2 vUv; uniform float t; uniform vec3 c; ${RUIDO}
        void main(){ vec2 p = vUv * vec2(4.2, 6.2);
          float a = nubes(p + vec2(t*0.03, 0.0)); float b = nubes(p*1.7 + a*2.2 + 5.0);
          float n = smoothstep(0.32, 0.85, a*b*2.1);
          vec3 col = vec3(0.004, 0.004, 0.018) + mix(vec3(0.03, 0.06, 0.32), c, smoothstep(0.3, 0.7, b)) * n * 0.5;
          col += vec3(1.0, 0.75, 0.6) * pow(n, 5.0) * 0.2;
          gl_FragColor = vec4(col, 1.0); }`,
    }),
  );
  cielo.position.z = -1800;
  objeto.add(cielo);

  const az = azarDe(8);
  for (const [n, tam] of [[420, 9], [60, 24]] as const) {
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([(az() - 0.5) * 2600, (az() - 0.5) * 3800, -1700 + az() * 900], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    objeto.add(new THREE.Points(g, new THREE.PointsMaterial({ map: luz, size: tam, color: new THREE.Color(1.6, 1.7, 2.1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  }

  const R = 1900;
  const planeta = new THREE.Mesh(
    new THREE.SphereGeometry(R, 128, 96),
    new THREE.ShaderMaterial({
      uniforms: { t: u.t!, c: { value: color } },
      vertexShader: /* glsl */ `varying vec3 vN, vP; void main(){ vN = normalize(normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `varying vec3 vN, vP; uniform float t; uniform vec3 c; ${RUIDO}
        void main(){ vec3 n = normalize(vN); vec2 p = vP.xz / 330.0 + vec2(t*0.05, 0.0) + vP.y / 700.0;
          float k = nubes(p + nubes(p*2.0)*1.4);
          vec3 col = mix(c*0.05, c*0.5 + 0.03, smoothstep(0.35, 0.75, k));
          float luzSol = smoothstep(-0.1, 0.95, dot(n, normalize(vec3(-0.35, 0.9, 0.25))));
          float borde = pow(1.0 - clamp(n.z, 0.0, 1.0), 3.0);
          gl_FragColor = vec4(col*luzSol*luzSol + (c*0.7 + 0.2)*borde*luzSol*0.8, 1.0); }`,
    }),
  );
  planeta.position.set(0, -R - 690, -900);
  const aire = new THREE.Mesh(
    new THREE.PlaneGeometry(R * 2.5, R * 2.5),
    luzShader(/* glsl */ `varying vec2 vUv; uniform vec3 c; void main(){ float r = length(vUv-0.5)*2.5; float a = smoothstep(1.17, 0.99, r) * smoothstep(0.96, 1.0, r);
      gl_FragColor = vec4((c*0.8+0.1)*a*a*0.5, 1.0); }`, { c: { value: color } }),
  );
  aire.position.copy(planeta.position);
  objeto.add(planeta, aire);

  const roca = new THREE.IcosahedronGeometry(1, 4);
  const rp = roca.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < rp.count; i++) {
    v.fromBufferAttribute(rp, i);
    const k = 1 + 0.2 * Math.sin(v.x * 4.1 + 1) * Math.cos(v.y * 3.7) + 0.13 * Math.sin(v.z * 8.3 + v.x * 5) - 0.1 * Math.abs(Math.sin(v.y * 9));
    rp.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  roca.computeVertexNormals();
  const NR = 18;
  const rocas = new THREE.InstancedMesh(roca, new THREE.MeshStandardMaterial({ color: 0x5b4a45, roughness: 0.95 }), NR);
  rocas.castShadow = true;
  rocas.receiveShadow = true;
  rocas.frustumCulled = false;
  const dr = Array.from({ length: NR }, (_, i) => {
    const lado = i % 2 ? 1 : -1;
    return { x: lado * (380 + az() * 420), y: (az() - 0.4) * 1700, z: -600 + az() * 650, s: 18 + az() * 62, a: az() * 6, g: az() - 0.5 };
  });
  objeto.add(rocas);

  const NF = 170;
  const fuego = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: luz, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    NF,
  );
  fuego.frustumCulled = false;
  const df = Array.from({ length: NF }, () => ({ atras: az() ** 1.4 * 0.34, x: az() - 0.5, y: az() - 0.5, z: az() - 0.5, s: 0.6 + az() * 0.8 }));
  objeto.add(fuego);
  const o = new THREE.Object3D();
  const col = new THREE.Color();
  return {
    objeto,
    ambiente: 0.55,
    paso(t, d) {
      u.t!.value = t;
      dr.forEach((r, i) => {
        const empuje = d > 0 ? frena(limitar(d / 1.4)) * 170 : 0;
        o.position.set(r.x + Math.sign(r.x) * empuje, r.y + t * 12, r.z);
        o.rotation.set(r.a + t * r.g * (d > 0 ? 2 : 1), r.a * 2 + t * 0.4, 0);
        o.scale.setScalar(r.s);
        o.updateMatrix();
        rocas.setMatrixAt(i, o.matrix);
      });
      rocas.instanceMatrix.needsUpdate = true;
      const vivo = d < 0 ? 1 : limitar(1 - d / 0.45);
      fuego.visible = vivo > 0;
      if (!fuego.visible) return;
      o.rotation.set(0, 0, 0);
      df.forEach((f, i) => {
        const p = poseDe('meteoro', Math.min(t, CHOQUE_S.meteoro) - f.atras, SIN_ORIGEN);
        const k = f.atras / 0.34;
        const ancho = (120 + k * 230) * p.s;
        o.position.set(p.x + f.x * ancho + Math.sin(t * 30 + i) * 8, p.y + f.y * ancho, p.z - 40 + f.z * ancho);
        o.scale.setScalar((330 - k * 190) * f.s * p.s * vivo);
        o.updateMatrix();
        fuego.setMatrixAt(i, o.matrix);
        fuego.setColorAt(i, col.setRGB(1.1, mezcla(0.62, 0.1, k), mezcla(0.26, 0.02, k)).multiplyScalar((1 - k * 0.75) * 0.17));
      });
      fuego.instanceMatrix.needsUpdate = true;
      if (fuego.instanceColor) fuego.instanceColor.needsUpdate = true;
    },
  };
}

/** Carta: cuero acolchado con botones de oro y una carta con canto dorado que se voltea. */
function escenarioCarta({ tinte }: Taller): Escenario {
  const objeto = new THREE.Group();
  const P = 170;
  const cuero = tenir(tinte, new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35 }), 0.62);
  const pared = relieve(1900, 2700, 300, 430, 70, (x, y) => (Math.abs(Math.sin((Math.PI * (x + y)) / P)) * Math.abs(Math.sin((Math.PI * (x - y)) / P))) ** 0.42, cuero);
  pared.position.z = PARED - 30;
  objeto.add(pared);
  const sitios: [number, number][] = [];
  for (let i = -16; i <= 16; i++) for (let k = -16; k <= 16; k++) {
    const x = ((i + k) * P) / 2;
    const y = ((i - k) * P) / 2;
    if (Math.abs(x) < 900 && Math.abs(y) < 1300) sitios.push([x, y]);
  }
  const botones = new THREE.InstancedMesh(new THREE.SphereGeometry(13, 20, 14), oro(), sitios.length);
  const m = new THREE.Matrix4();
  sitios.forEach(([x, y], i) => botones.setMatrixAt(i, m.makeTranslation(x, y, PARED - 20)));
  botones.castShadow = true;
  objeto.add(botones);

  const carta = new THREE.Group();
  const cuerpo = new THREE.Mesh(new RoundedBoxGeometry(400, 580, 20, 6, 10), oro({ roughness: 0.24 }));
  const cara = new THREE.Mesh(new THREE.PlaneGeometry(372, 552), new THREE.MeshPhysicalMaterial({ roughness: 0.35, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.06 }));
  cara.position.z = 10.6;
  cara.receiveShadow = true;
  cuerpo.castShadow = true;
  carta.add(cuerpo, cara);
  objeto.add(carta);
  return {
    objeto,
    poner(d) {
      cara.material.map?.dispose();
      cara.material.map = lienzo(744, 1104, (g) => {
        g.fillStyle = d.color;
        g.fillRect(0, 0, 744, 1104);
        const s = g.createRadialGradient(372, 520, 80, 372, 552, 720);
        s.addColorStop(0, 'rgba(255,255,255,0.28)');
        s.addColorStop(0.45, 'rgba(0,0,0,0)');
        s.addColorStop(1, 'rgba(10,0,20,0.75)');
        g.fillStyle = s;
        g.fillRect(0, 0, 744, 1104);
        g.strokeStyle = 'rgba(255,220,140,0.3)';
        g.lineWidth = 3;
        for (let i = -1200; i < 1900; i += 62) {
          g.beginPath();
          g.moveTo(i, 0);
          g.lineTo(i + 1104, 1104);
          g.moveTo(i, 0);
          g.lineTo(i - 1104, 1104);
          g.stroke();
        }
        g.strokeStyle = '#ffd67a';
        g.lineWidth = 9;
        g.strokeRect(34, 34, 676, 1036);
        g.lineWidth = 3;
        g.strokeRect(54, 54, 636, 996);
        g.fillStyle = 'rgba(15,3,25,0.55)';
        g.beginPath();
        g.arc(372, 500, 262, 0, Math.PI * 2);
        g.fill();
        g.lineWidth = 9;
        g.stroke();
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.shadowColor = 'rgba(0,0,0,0.7)';
        g.shadowBlur = 24;
        g.shadowOffsetY = 12;
        g.fillStyle = '#ffe9ad';
        g.font = `400 ${d.numero > 99 ? 250 : 370}px Anton, Impact, sans-serif`;
        g.fillText(String(d.numero), 372, 515);
        g.font = '800 88px Inter, Montserrat, sans-serif';
        g.fillStyle = '#fff';
        g.fillText(d.nombre, 372, 905, 590);
      });
      cara.material.needsUpdate = true;
    },
    paso(t, d) {
      carta.visible = t < 1.12;
      const tiembla = t > 0.5 && t < 0.92 ? Math.sin(t * 62) * mezcla(0.012, 0.05, (t - 0.5) / 0.42) : 0;
      carta.position.set(pista(t, [[0, -300], [0.5, 0, frena]]), pista(t, [[0, -1700], [0.5, Y0, frena]]), pista(t, [[0, 500], [0.5, 60, frena], [0.92, 190], [1.12, 260]]));
      carta.rotation.set(pista(t, [[0, -0.9], [0.5, 0, frena]]), pista(t, [[0, -Math.PI * 2.2], [0.5, 0, frena], [0.92, 0], [1.0, -0.22], [1.12, Math.PI / 2, entra]]), pista(t, [[0, 0.8], [0.5, 0, frena]]) + tiembla);
      const s = d > 0 ? 1 + Math.exp(-d * 6) * 0.01 : 1;
      pared.scale.setScalar(s);
    },
  };
}

/** Ruleta: máquina de feria con columnas de metal, bombillas que corren y barras de oro que se abren. */
function escenarioRuleta({ tinte }: Taller): Escenario {
  const objeto = new THREE.Group();
  const pared = relieve(1900, 2700, 420, 2, 80, (x) => Math.abs(Math.cos((Math.PI * x) / 135)) ** 0.55, tenir(tinte, new THREE.MeshPhysicalMaterial({ roughness: 0.3, metalness: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.2 }), 0.7));
  pared.position.z = PARED - 60;
  objeto.add(pared);
  // Bombillas en tres marcos que siguen la forma de la pantalla.
  const sitios: [number, number, number][] = [];
  for (const [w, h, z] of [[1010, 1800, 0], [800, 1560, -40]] as const) {
    const largo = 2 * (w + h);
    const n = Math.round(largo / 92);
    for (let i = 0; i < n; i++) {
      let s = (i / n) * largo;
      if (s < w) sitios.push([s - w / 2, h / 2, z]);
      else if ((s -= w) < h) sitios.push([w / 2, h / 2 - s, z]);
      else if ((s -= h) < w) sitios.push([w / 2 - s, -h / 2, z]);
      else sitios.push([-w / 2, -h / 2 + (s - w), z]);
    }
  }
  const N = sitios.length;
  const focos = new THREE.InstancedMesh(new THREE.SphereGeometry(15, 18, 14), new THREE.MeshBasicMaterial(), N);
  const bases = new THREE.InstancedMesh(new THREE.TorusGeometry(18, 6, 12, 28), oro({ roughness: 0.25 }), N);
  const m = new THREE.Matrix4();
  sitios.forEach(([x, y, z], i) => {
    focos.setMatrixAt(i, m.makeTranslation(x, y, PARED + 62 + z));
    bases.setMatrixAt(i, m.makeTranslation(x, y, PARED + 54 + z));
  });
  objeto.add(focos, bases);
  const barras = [1, -1].map((lado) => {
    const b = new THREE.Mesh(new RoundedBoxGeometry(1240, 44, 60, 6, 18), oro({ roughness: 0.16 }));
    b.castShadow = true;
    b.receiveShadow = true;
    b.userData.lado = lado;
    objeto.add(b);
    return b;
  });
  const col = new THREE.Color();
  return {
    objeto,
    paso(t, d) {
      const rapidez = d < 0 ? 26 : 9;
      for (let i = 0; i < N; i++) {
        const onda = d > 0 && d < 0.5 ? 1 : ((i - t * rapidez) % 4 + 4) % 4 < 1.4 ? 1 : 0.12;
        focos.setColorAt(i, col.setRGB(2.4 * onda, 1.25 * onda, 0.36 * onda));
      }
      focos.instanceColor!.needsUpdate = true;
      for (const b of barras) {
        const abre = d < -0.06 ? 0 : entra(limitar((d + 0.06) / 0.45));
        b.position.set(0, Y0 + b.userData.lado * (172 * frena(limitar(t / 0.18)) + abre * 1300), 40);
      }
    },
  };
}

/** Focos: telón de terciopelo, piso de madera y dos reflectores de verdad que buscan la medalla. */
function escenarioFocos({ tinte }: Taller): Escenario {
  const objeto = new THREE.Group();
  const PISO = -640;
  const telon = relieve(2300, 1900, 520, 60, 100, (x, y) => {
    const k = x / 36 + 0.7 * Math.sin(y / 420 + x / 300);
    return 0.5 + 0.38 * Math.sin(k) + 0.12 * Math.sin(k * 2.3 + 1);
  }, tenir(tinte, new THREE.MeshPhysicalMaterial({ roughness: 0.8, sheen: 1, sheenRoughness: 0.35, sheenColor: 0xffffff }), 0.62));
  telon.position.set(0, PISO + 940, PARED - 90);
  telon.castShadow = true;
  objeto.add(telon);
  const madera = lienzo(1024, 1024, (g) => {
    const az = azarDe(33);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = `hsl(${20 + az() * 8} ${40 + az() * 12}% ${17 + az() * 9}%)`;
      g.fillRect(i * 128, 0, 128, 1024);
      for (let k = 0; k < 40; k++) {
        g.fillStyle = `rgba(0,0,0,${az() * 0.2})`;
        g.fillRect(i * 128 + az() * 126, 0, 1 + az() * 2, 1024);
      }
      g.fillStyle = 'rgba(0,0,0,0.85)';
      g.fillRect(i * 128, 0, 5, 1024);
    }
  });
  madera.wrapS = madera.wrapT = THREE.RepeatWrapping;
  madera.repeat.set(2.4, 1);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(2600, 1700), new THREE.MeshPhysicalMaterial({ map: madera, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.25 }));
  piso.rotation.x = -Math.PI / 2;
  piso.position.set(0, PISO, PARED + 700);
  piso.receiveShadow = true;
  objeto.add(piso);

  const LARGO = 2100;
  const luces = [-1, 1].map((lado) => {
    const s = new THREE.SpotLight(0xfff0cc, 5, 0, 0.17, 0.45, 0);
    s.position.set(lado * 620, 1010, 520);
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.camera.near = 300;
    s.shadow.camera.far = 3600;
    s.shadow.bias = -0.0006;
    s.shadow.normalBias = 2;
    // El haz: un cono con luz más fuerte por el centro y que se pierde al final.
    const g = new THREE.CylinderGeometry(16, LARGO * Math.tan(0.15), LARGO, 64, 1, true);
    g.translate(0, -LARGO / 2, 0);
    g.rotateX(-Math.PI / 2);
    const haz = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: /* glsl */ `varying vec3 vN, vV; varying vec2 vUv; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
        fragmentShader: /* glsl */ `varying vec3 vN, vV; varying vec2 vUv; void main(){
          float k = pow(abs(dot(normalize(vN), normalize(vV))), 2.6) * pow(vUv.y, 1.5);
          gl_FragColor = vec4(vec3(1.0, 0.9, 0.68) * k * 0.26, 1.0); }`,
      }),
    );
    haz.position.copy(s.position);
    objeto.add(s, s.target, haz);
    return { s, haz, lado };
  });
  return {
    objeto,
    ambiente: 0.6,
    principal: 0.6,
    paso(t, d) {
      for (const { s, haz, lado } of luces) {
        const x = pista(t, [[0, lado * 900], [0.45, -lado * 520], [0.85, lado * 330], [1.2, 0, entra]]);
        const y = pista(t, [[0, -500], [0.45, 260], [0.85, -420], [1.2, Y0, entra]]);
        const sigue = d > 0 ? Math.sin(d * 1.6) * 26 * lado : 0;
        s.target.position.set(x + sigue, y, 0);
        s.intensity = 5 * limitar(t / 0.12) * (d > 0 ? 0.62 + 0.9 * Math.exp(-d * 5) : 1);
        haz.lookAt(s.target.position);
      }
    },
  };
}

/** Rompecabezas: muro de bloques a distinta profundidad; el choque los empuja en oleada. */
function escenarioRompecabezas({ tinte }: Taller): Escenario {
  const objeto = new THREE.Group();
  const L = 132;
  const COL = 13;
  const FIL = 20;
  const N = COL * FIL;
  const az = azarDe(52);
  const bloques = new THREE.InstancedMesh(
    new RoundedBoxGeometry(L - 5, L - 5, 150, 4, 13),
    tenir(tinte, new THREE.MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.18 }), 0.8),
    N,
  );
  bloques.castShadow = true;
  bloques.receiveShadow = true;
  bloques.frustumCulled = false;
  const ds = Array.from({ length: N }, (_, i) => {
    const x = ((i % COL) - (COL - 1) / 2) * L;
    const y = (Math.floor(i / COL) - (FIL - 1) / 2) * L;
    const tono = 0.45 + az() * 0.55;
    bloques.setColorAt(i, new THREE.Color(tono, tono, tono));
    return { x, y, z: PARED - 110 + az() * 62, r: Math.hypot(x, y - Y0), f: az() * 6.3 };
  });
  objeto.add(bloques);
  const o = new THREE.Object3D();
  return {
    objeto,
    paso(t, d) {
      ds.forEach((b, i) => {
        const e = d - b.r / 2100;
        const ola = e > 0 ? Math.exp(-e * 3.4) * Math.sin(e * 13) * 125 : 0;
        const nace = frena(limitar((t - b.r / 5000) / 0.5));
        o.position.set(b.x, b.y, b.z + ola + Math.sin(t * 1.3 + b.f) * 12 - (1 - nace) * 260);
        o.rotation.set(ola * 0.0018, ola * 0.0014, 0);
        o.updateMatrix();
        bloques.setMatrixAt(i, o.matrix);
      });
      bloques.instanceMatrix.needsUpdate = true;
    },
  };
}

export const ESCENARIOS: Record<AnimacionCss, (t: Taller) => Escenario> = {
  vuelo: escenarioVuelo,
  meteoro: escenarioMeteoro,
  carta: escenarioCarta,
  ruleta: escenarioRuleta,
  focos: escenarioFocos,
  rompecabezas: escenarioRompecabezas,
};


// -----------------------------------------------------------------------------
// 2. Entradas de la medalla
// -----------------------------------------------------------------------------

export const SIN_ORIGEN: Datos3D['origen'] = { x: 0, y: 500, e: 0.25 };

/** Dónde está la medalla en el segundo `t` (s = 0: todavía no se ve). */
export function poseDe(anim: AnimacionMvp, t: number, origen: Datos3D['origen']): Pose {
  const T = CHOQUE_S[anim];
  const d = t - T;
  const p: Pose = { x: 0, y: Y0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 };
  if (anim === 'vuelo') {
    const k = limitar(t / T);
    p.x = mezcla(origen.x, 0, suave(k));
    p.y = mezcla(origen.y, Y0, k * k) + Math.sin(k * Math.PI) * 120;
    p.z = pista(t, [[0, 0], [T * 0.72, 620, suave], [T, 0, entra]]);
    p.ry = -Math.PI * 4 * (1 - frena(k));
    p.rx = Math.sin(k * Math.PI) * 0.5;
    p.s = mezcla(origen.e, 1, suave(k));
  } else if (anim === 'meteoro') {
    const k = limitar(t / T, -1) ;
    const q = k < 0 ? k * 0.4 : k ** 1.7;
    p.x = mezcla(950, 0, q);
    p.y = mezcla(1750, Y0, q);
    p.z = mezcla(-1500, 0, q);
    p.rz = -(1 - q) * 2.2;
    p.rx = (1 - q) * 0.9;
    if (d > 0) {
      p.y += Math.abs(Math.sin(Math.min(d, 0.62) * (Math.PI / 0.31))) * 105 * Math.exp(-d * 4);
      p.rx = -0.3 * Math.exp(-d * 5) * Math.sin(d * 14);
    }
  } else if (anim === 'carta') {
    p.s = t < 1.12 ? 0 : 1;
    p.ry = pista(t, [[1.12, -Math.PI / 2], [1.5, 0, rebota]]);
    p.z = pista(t, [[1.12, 260], [1.4, 0]]);
  } else if (anim === 'ruleta') {
    p.s = t < T - 0.1 ? 0 : pista(t, [[T - 0.1, 0.5], [T + 0.32, 1, rebota]]);
    p.z = pista(t, [[T - 0.1, 0], [T + 0.08, 330, frena], [T + 0.4, 0]]);
    p.ry = pista(t, [[T, 0], [T + 0.75, Math.PI * 2, suave]]);
  } else if (anim === 'focos') {
    p.s = mezcla(0.86, 1, d < 0 ? 0 : rebota(limitar(d / 0.4)));
    p.y = Y0 + (1 - frena(limitar(t / 0.55))) * 1300;
    p.ry = d < 0 ? Math.sin(t * 4.2) * 0.42 * limitar(1 - (t - 0.95) / 0.25) : 0;
  } else {
    p.s = t < T - 0.05 ? 0 : 1;
    p.z = pista(t, [[T - 0.05, 0], [T + 0.16, 330, frena], [T + 0.46, 0]]);
    p.ry = pista(t, [[T, 0], [T + 0.7, Math.PI * 2, suave]]);
  }
  // Ya en su sitio, se mece despacio: el oro va cogiendo la luz.
  const calma = limitar((d - 0.5) / 0.8);
  p.ry += Math.sin((d - 0.5) * 1.5) * 0.26 * calma;
  p.rx += Math.sin((d - 0.5) * 1.1 + 1) * 0.08 * calma;
  p.y += Math.sin((d - 0.5) * 1.8) * 6 * calma;
  return p;
}
