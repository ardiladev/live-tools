// =============================================================================
// widgets/duelo/luz/comun.ts — GLSL que comparten todos los efectos del Duelo VS
//
// Cada efecto se ilumina «por pases», como en una composición de cine: primero se describe la
// superficie (struct Sup: los pases de datos) y luego iluminar() calcula cada pase de luz por
// separado y los suma. Los pases, en el orden de iluminar():
//   color base (albedo) · oclusión (ao) · sombra · luz directa · luz indirecta (rebotes: cielo, suelo
//   con el color de la bailarina y el oro de la línea divisoria) · brillo especular · reflejo ·
//   refracción (con dispersión: el rojo y el azul se doblan distinto) · luz bajo la superficie (sss) ·
//   emisión. La profundidad (z) y el objeto (id) no dan luz: sirven para la niebla, el desenfoque y
//   para que cada pieza reciba lo suyo.
// Con ?prueba=1&pase=<nombre> se ve un solo pase (los nombres, en PASES de motorLuz.ts).
//
// Unidades: todo va en «u» (1 % del lado más corto, como --u en el CSS), con la y hacia abajo.
// La mitad derecha se dibuja en espejo: en estas fórmulas la línea divisoria está siempre en x = uTam.x.
// El widget es una capa transparente: NO puede leer la cámara. Los reflejos y la refracción son de un
// estudio inventado (entorno()), no de la bailarina.
// =============================================================================

export const VERTICE = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0., 1.); }`;

export const CABECERA = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 uOrigen;   // esquina de la mitad, en píxeles del lienzo
uniform vec2 uTam;      // tamaño de la mitad, en u
uniform float uPx;      // píxeles por u
uniform float uEspejo;  // 1 = mitad derecha
uniform float uT;       // segundos desde que cayó el efecto
uniform float uSal;     // 0 → 1 mientras se libera
uniform float uFuerza;  // 0 → 1: cuánta ventaja le llevan (1 también al final)
uniform vec3 uColor;    // color de su equipo (lineal)
uniform sampler2D uRuido, uDibujo, uGA, uGB;
uniform int uPase;

#define PI 3.14159265
float sat(float x) { return clamp(x, 0., 1.); }
float max3(vec3 c) { return max(c.r, max(c.g, c.b)); }
float h11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
// (Siempre textureLod: en Windows, texture() dentro de bucles o condiciones puede no compilar.)
// Ruido suave: una textura de 256 × 256 hecha una sola vez (mucho más barato que calcularlo).
float ruido(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return textureLod(uRuido, (i + f + .5) / 256., 0.).r; }
const mat2 GIRO = mat2(.8, .6, -.6, .8);
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * ruido(p); p = GIRO * p * 2.03 + 17.3; a *= .5; } return s / .969; }
float fbm3(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 3; i++) { s += a * ruido(p); p = GIRO * p * 2.03 + 17.3; a *= .5; } return s / .875; }
float rebote(float x) { x = sat(x); return x < .55 ? (x / .55) * (x / .55) : 1. - .12 * sin((x - .55) / .45 * PI) * (1. - x) * 2.; }

vec2 aqui() { vec2 q = (gl_FragCoord.xy - uOrigen) / uPx; q.y = uTam.y - q.y; if (uEspejo > .5) q.x = uTam.x - q.x; return q; }
vec2 uvDe(vec2 p) { return vec2(p.x / uTam.x, 1. - p.y / uTam.y); }

const vec3 ORO = vec3(1., .66, .2);
const vec3 LUZ = vec3(.42, -.62, .66); // desde arriba y desde el centro de la pantalla (y hacia abajo)

// Lo que se ve reflejado: un estudio con una ventana de luz arriba, una tira de oro (la línea
// divisoria) y el suelo teñido con el color de su equipo. b = 0 nítido … 1 borroso.
vec3 entorno(vec3 d, float b, vec3 cielo) {
  float arriba = -d.y;
  vec3 c = mix(uColor * .08 + .015, cielo * .55, smoothstep(-.7 - b, .8 + b, arriba));
  float v = smoothstep(.34 + b * .4, .1 - b * .1, abs(d.x - .28)) * smoothstep(.3 + b * .4, .1 - b * .1, abs(arriba - .55));
  c += cielo * v * (2.6 - 1.7 * b);
  c += cielo * .9 * smoothstep(.1 + b * .3, 0., abs(d.x + .62)) * (1. - b * .5);
  c += ORO * 1.5 * smoothstep(.16 + b * .35, 0., abs(d.x - .86)) * (1. - b * .5);
  return c;
}

struct Sup {
  vec3 albedo; float alfa;
  vec3 n;
  float rug;      // rugosidad
  float metal;
  float ao;
  float sombra;   // 1 = sin sombra
  float z;        // profundidad: 0 cerca … 1 lejos
  float grosor;   // para la refracción y la luz bajo la superficie
  float refr;     // cuánto refracta
  float sss;
  vec3 tinteSss;
  vec3 emision;
  float id;
};
Sup superficie() { return Sup(vec3(.8), 0., vec3(0., 0., 1.), .5, 0., 1., 1., 0., .5, 0., 0., vec3(1.), vec3(0.), 0.); }

vec3 paleta(float x) { return .5 + .5 * cos(6.2832 * (x + vec3(0., .33, .67))); }

// Color de la luz principal y del cielo: cada efecto pone los suyos.
struct Luces { vec3 dir; vec3 clave; vec3 cielo; float oro; };

// Suma de los pases. Devuelve color premultiplicado (lineal).
vec4 iluminar(Sup s, vec2 p, Luces l) {
  vec3 n = normalize(s.n), L = normalize(l.dir), V = vec3(0., 0., 1.);
  vec3 H = normalize(L + V);
  float nl = sat(dot(n, L)), nh = sat(dot(n, H)), nv = sat(n.z), r2 = max(s.rug * s.rug, .003);
  vec3 f0 = mix(vec3(.045), s.albedo, s.metal);
  vec3 F = f0 + (max(vec3(1. - s.rug), f0) - f0) * pow(1. - nv, 5.);
  float mate = (1. - s.metal) * (1. - s.refr);

  vec3 directa = s.albedo * mate * nl * l.clave * s.sombra;
  float cerca = exp(-(uTam.x - p.x) / 14.) * l.oro;
  vec3 amb = mix(uColor * .12 + .02, l.cielo * .55, .5 - .5 * n.y) + ORO * cerca * sat(.35 + n.x);
  vec3 indirecta = s.albedo * mate * amb * s.ao;
  float a2 = r2 * r2, dd = nh * nh * (a2 - 1.) + 1.;
  float espec = min(a2 / (PI * dd * dd) * .25 / max(nl * nv, .25), 60.) * nl;
  vec3 brillo = F * espec * l.clave * s.sombra * PI;
  vec3 reflejo = F * entorno(reflect(-V, n), s.rug, l.cielo) * mix(.3, 1., s.ao);
  vec3 refraccion = vec3(0.);
  if (s.refr > 0.) {
    float k = .55 + s.grosor * .9;
    refraccion = vec3(entorno(vec3(-n.xy * k * .93, .6), s.rug, l.cielo).r,
                      entorno(vec3(-n.xy * k, .6), s.rug, l.cielo).g,
                      entorno(vec3(-n.xy * k * 1.08, .6), s.rug, l.cielo).b)
               * s.refr * s.albedo * exp(-s.grosor * (1. - s.tinteSss) * 1.1);
  }
  vec3 sss = s.sss * s.tinteSss * s.albedo * (l.clave * (.18 + .5 * pow(sat(dot(V, -normalize(L * vec3(1., 1., -1.) + n * .5)) * .5 + .5), 2.)) + ORO * cerca * .5)
           * exp(-s.grosor * 1.3) * mix(.6, 1., s.ao);

  float cubre = s.alfa;
  if (uPase == 1) return vec4(s.albedo, 1.) * cubre;
  if (uPase == 2) return vec4(directa, 1.) * cubre;
  if (uPase == 3) return vec4(indirecta, 1.) * cubre;
  if (uPase == 4) return vec4(brillo, 1.) * cubre;
  if (uPase == 5) return vec4(vec3(s.ao * s.ao), 1.) * cubre;
  if (uPase == 6) return vec4(vec3(s.sombra), 1.) * cubre;
  if (uPase == 7) return vec4(reflejo, 1.) * cubre;
  if (uPase == 8) return vec4(refraccion, 1.) * cubre;
  if (uPase == 9) return vec4(sss, 1.) * cubre;
  if (uPase == 10) return vec4(vec3(pow(1. - s.z, 2.)), 1.) * cubre;
  if (uPase == 11) return vec4(s.emision, 1.) * cubre;
  if (uPase == 12) return vec4(.15 + .85 * pow(paleta(s.id * .381), vec3(2.)), 1.) * cubre;
  if (uPase == 13) return vec4(pow(n * vec3(.5, -.5, .5) + .5, vec3(2.2)), 1.) * cubre;
  // El brillo y el resplandor no dependen de lo transparente que sea la pieza (el cristal brilla igual).
  return vec4((directa + indirecta + refraccion + sss) * cubre + (brillo + reflejo) * mix(cubre, sqrt(cubre), .7) + s.emision * sqrt(cubre), cubre);
}

vec4 sobre(vec4 arriba, vec4 abajo) { return arriba + abajo * (1. - sat(arriba.a)); }
// Una sombra sobre la bailarina: negro azulado. En la vista de un solo pase, solo sale en «sombras».
vec4 sombraSobre(float a) { return uPase == 0 ? vec4(vec3(.004, .006, .014) * a, a) : uPase == 6 ? vec4(0., 0., 0., a) : vec4(0.); }
// Luz suelta (resplandor, copos, gotas): en la vista de un pase sale en «resplandor» y, si se pide, en profundidad.
vec4 luzSuelta(vec3 c, float z) {
  if (uPase == 0 || uPase == 11) return vec4(c, 0.);
  if (uPase == 10) { float m = sat(max3(c)); return vec4(vec3(pow(1. - z, 2.)) * m, m); }
  return vec4(0.);
}

out vec4 sale;
void entregar(vec4 c) {
  // El navegador de OBS mezcla con alfa normal: la luz que se suma necesita su propio alfa.
  float a = sat(max(c.a, 1. - exp(-max3(c.rgb) * 1.15)));
  vec3 x = c.rgb / max(a, 1e-4);
  if (uPase == 0) x = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14) * 1.06;
  x = pow(clamp(x, 0., 1.), vec3(1. / 2.2));
  float g = (h21(gl_FragCoord.xy + fract(uT) * 91.) - .5) / 255.; // sin bandas en los degradados
  sale = vec4(clamp(x + g, 0., 1.) * a, a);
}
`;
