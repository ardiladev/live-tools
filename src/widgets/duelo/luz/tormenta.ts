// =============================================================================
// widgets/duelo/luz/tormenta.ts — Tormenta: nube negra, lluvia, rayos, gotas en el cristal y charco
//
// Todo en una pasada por cuadro. El rayo es la luz de la escena: cuando cae, ilumina la nube por
// dentro (luz bajo la superficie), la lluvia, las gotas del cristal y el charco, que lo refleja.
// La lluvia va en cuatro profundidades: la de lejos es fina y nítida; la de cerca, ancha y borrosa.
// =============================================================================

export const TORMENTA = `
// Rayo de ahora: x intensidad · y semilla · z dónde cae (u) · w segundos desde que cayó
vec4 rayoDe(float t) {
  if (t < 1.1) return vec4(0., 0., uTam.x * .5, 9.);
  float T = mix(3.3, 2.1, uFuerza), k = floor((t - 1.1) / T), e = (t - 1.1) - k * T - h11(k + 2.) * T * .35;
  if (k < .5) e = t - 1.1;
  if (e < 0.) return vec4(0., k, uTam.x * .5, 9.);
  float i = exp(-e * 9.) + .8 * exp(-max(e - .13, 0.) * 8.) * step(.13, e) + .45 * exp(-max(e - .3, 0.) * 6.) * step(.3, e);
  return vec4(i, k, uTam.x * (.24 + .52 * h11(k * 7.1 + 1.)), e);
}
float caminoRayo(float y, float s) { return (ruido(vec2(y * .085, s * 13.)) - .5) * 20. + (ruido(vec2(y * .32, s * 7. + 50.)) - .5) * 6. + (ruido(vec2(y * 1.3, s * 3. + 90.)) - .5) * 1.7; }

float YN; // borde de abajo de la nube
float densidad(vec2 p, out float alt) {
  vec2 q = p * vec2(.034, .05) + vec2(uT * .035, uT * .006);
  float a = 0., am = .5; vec2 r = q;
  for (int i = 0; i < 5; i++) { a += am * abs(2. * ruido(r) - 1.); r = GIRO * r * 2.05 + 9.; am *= .42; } // bultos redondos
  alt = 1. - a;
  float borde = YN + (fbm3(vec2(p.x * .07 - uT * .05, 3.)) - .5) * 16.;
  return smoothstep(-.12, .5, (borde - p.y) / 13. + (.62 - a) * .95);
}
float lluvia(vec2 p, float ancho, float largo, float vel, float grueso, float s) {
  p.x += p.y * .16; float k = floor(p.x / ancho), h = h11(k + s * 17.);
  float x = p.x - (k + .3 + .4 * h11(k * 2.3 + s)) * ancho;
  float y = p.y / largo - uT * vel * (.8 + .4 * h) + h * 40., j = floor(y), f = y - j;
  if (h21(vec2(k, j) + s) > .35 + .4 * uFuerza) return 0.;
  return exp(-x * x / (grueso * grueso)) * smoothstep(.35, .95, f) * smoothstep(1., .96, f);
}
// Gotas quietas y gotas que resbalan por el cristal: normal.xy y cobertura.
vec3 gotas(vec2 p) {
  vec3 r = vec3(0.);
  for (int c = 0; c < 2; c++) {
    float t = c == 0 ? 3.4 : 1.7; vec2 q = p + float(c) * 7.7, i = floor(q / t), h = h22(i + float(c) * 9.);
    float vida = fract(uT * .09 * (1. + h.x) + h.y), rad = t * (.12 + .26 * h.x * h.x) * smoothstep(0., .1, vida) * smoothstep(1., .75, vida);
    vec2 d = q - (i + .3 + .4 * h) * t; d *= 1. + .16 * vec2(sin(h.x * 50.), cos(h.y * 50.));
    float l = length(d) / max(rad, .001);
    if (l < 1. && h21(i + 4.) < (c == 0 ? .42 : .2)) r = vec3(d / max(rad, .001), smoothstep(1., .82, l));
  }
  float an = 8.5, k = floor(p.x / an), h = h11(k + 3.), tt = uT * (.05 + .05 * h) + h * 9.;
  float v = fract(tt), yy = (v + .06 * sin(v * 40.) * (1. - v)) * (uTam.y + 20.) - 10.;
  float cx = (k + .3 + .4 * h11(k * 9. + floor(tt))) * an + sin(p.y * .35 + h * 9.) * .7;
  vec2 d = vec2(p.x - cx, (p.y - yy) * (p.y < yy ? .55 : 1.)); float rad = .95 + .35 * h, l = length(d) / rad;
  if (l < 1.) r = vec3(d / rad, smoothstep(1., .85, l));
  else if (p.y < yy) { // el rastro: gotitas que se quedan atrás
    float j = floor(p.y / 1.6); vec2 g = vec2(p.x - cx, p.y - (j + .5) * 1.6); float rg = .42 * h21(vec2(k, j)) * smoothstep(30., 4., yy - p.y), m = length(g) / max(rg, .001);
    if (m < 1.) r = vec3(g / max(rg, .001), smoothstep(1., .8, m));
  }
  return r;
}
vec2 ondas(vec2 w) {
  vec2 n = vec2(0.);
  for (int c = 0; c < 3; c++) {
    vec2 q = w * (.8 + .35 * float(c)) + float(c) * 5.3, i = floor(q); float h = h21(i + float(c) * 11.), t = uT * 1.3 + h * 5.;
    vec2 d = q - i - .3 - .4 * h22(i + floor(t)); float l = length(d), f = fract(t), r = f * .55;
    n += d / max(l, .01) * sin((l - r) * 46.) * exp(-abs(l - r) * 22.) * (1. - f) * smoothstep(.55, .3, l);
  }
  return n;
}
void main() {
  vec2 p = aqui();
  float entra = smoothstep(0., 1.3, uT) , vivo = entra * (1. - uSal);
  vec4 ry = rayoDe(uT); float luz = ry.x * vivo;
  vec3 azul = vec3(.62, .78, 1.);
  YN = uTam.y * mix(.215, .25, uFuerza) - (1. - entra) * uTam.y * .4 - uSal * uSal * uTam.y * .4;
  vec4 acc = vec4(0.);

  // 1. Sombra de la nube: oscurece la escena; con el relámpago se aclara de golpe.
  float osc = vivo * mix(.62, .3, smoothstep(YN, uTam.y * .75, p.y)) * (1. - .75 * sat(luz)) + vivo * .16 * smoothstep(.75, 1., p.y / uTam.y);
  acc = sobre(sombraSobre(osc), acc);
  acc += luzSuelta(azul * luz * .16 * (.5 + .5 * exp(-abs(p.x - ry.z) / 22.)), .95);

  // 2. Bruma de lluvia al fondo, más densa abajo.
  float br = fbm3(p * vec2(.03, .05) + vec2(uT * .5, uT * .15)) * smoothstep(.35, 1., p.y / uTam.y) * vivo * .3;
  if (uPase == 0) acc = sobre(vec4((vec3(.1, .15, .25) + azul * luz * .7) * br, br), acc);

  // 3. Lluvia de lejos y rayo.
  float n1 = lluvia(p, 1.15, 9., 9., .07, 1.), n2 = lluvia(p, 2.3, 14., 7.5, .11, 2.);
  vec3 tl = vec3(.42, .56, .78) + azul * luz * 2.2 + ORO * exp(-(uTam.x - p.x) / 7.) * .8;
  acc += luzSuelta(tl * (n1 * .34 + n2 * .55) * vivo, .85);
  float suelo = uTam.y - 9., d = 1e3, dr = 1e3;
  if (ry.x > .01 && p.y > YN * .55 && p.y < suelo) {
    float baja = YN * .55 + smoothstep(0., .07, ry.w) * uTam.y;
    if (p.y < baja) {
      d = abs(p.x - ry.z - caminoRayo(p.y, ry.y) + caminoRayo(suelo, ry.y)) * .8;
      for (int i = 0; i < 3; i++) {
        float f = float(i), yb = mix(YN, suelo, .12 + .24 * f + .1 * h11(ry.y + f)), lar = 22. + 16. * h11(ry.y * 3. + f), v = (p.y - yb) / lar;
        if (v > 0. && v < 1.) {
          float lado = h11(ry.y * 5. + f * 2.) > .5 ? 1. : -1., s2 = ry.y + 9. + f;
          float x = ry.z + caminoRayo(yb, ry.y) - caminoRayo(suelo, ry.y) + lado * (p.y - yb) * .55 + (caminoRayo(p.y, s2) - caminoRayo(yb, s2)) * .5;
          dr = min(dr, abs(p.x - x) + v * .3);
        }
      }
    }
    float an = mix(.26, .1, sat(ry.w * 4.));
    vec3 e = vec3(1., .98, 1.) * 6. * smoothstep(an + .14, an * .4, d) + azul * (.5 / (d + .28) + 1.3 * exp(-d * .22)) * .55;
    e += vec3(1.) * 2.6 * smoothstep(.2, .04, dr) + azul * .14 / (dr + .25);
    acc += luzSuelta(e * luz * smoothstep(suelo, suelo - 3., p.y), .7);
  }

  // 4. Charco: un plano en perspectiva que refleja el cielo, la línea de oro y el rayo.
  float yh = uTam.y - 17., v = (p.y - yh) / 17.;
  if (v > 0.) {
    vec2 w = vec2((p.x - uTam.x * .5) / (5. + 6. * v), 4. / (.22 + v));
    float lleno = smoothstep(1., 7., uT) * vivo, forma = length(vec2((p.x - uTam.x * .5) / (uTam.x * .56), (v - .56) * 2.05)) + (fbm3(vec2(p.x * .1, v * 3.)) - .5) * .5;
    float c = smoothstep(lleno, lleno - .1, forma) * step(.01, lleno);
    vec2 n = ondas(w) * (.5 + .5 * uFuerza);
    Sup s = superficie(); s.alfa = c * mix(.82, .5, v); s.n = normalize(vec3(n.x * .8, -.55 + n.y * .5, .62)); s.albedo = vec3(.03, .05, .08); s.rug = .07; s.id = 3.; s.z = .5 - .4 * v;
    s.ao = smoothstep(lleno, lleno - .3, forma) * .6 + .4;
    float rx = exp(-abs(p.x - ry.z + n.x * 16.) / 2.6) * luz;
    s.emision = azul * (rx * 2.6 + luz * .22) + vec3(.2, .3, .46) * pow(ruido(vec2(p.x * .16 + n.x * 2.5, v * 1.2 + uT * .12 + n.y * 2.)), 3.) * 1.1 + ORO * exp(-(uTam.x - p.x + n.x * 9.) / 4.) * .5 + azul * pow(sat(length(n)), 2.) * .35;
    s.emision += vec3(.5, .65, .9) * smoothstep(.1, 0., abs(forma - lleno + .05)) * .05; // el filo del agua
    acc = sobre(iluminar(s, p, Luces(vec3(.3, -.8, .5), vec3(.8, .95, 1.3) + azul * luz * 5., vec3(.22, .3, .46) + azul * luz * 1.6, 1.)), acc);
    // Salpicaduras.
    vec2 q = vec2(p.x / 3.2, v * 4.), i = floor(q); float h = h21(i), t = fract(uT * 2.2 + h * 7.);
    vec2 g = (q - i - vec2(.3 + .4 * h, .55)) * vec2(3.2, 4.25); float sal = 0.;
    for (int k = -1; k <= 1; k++) { vec2 z = g - vec2(float(k) * t * 1.5, -(3.4 * t - 3.6 * t * t) * (1.2 + .4 * float(k * k))); sal += smoothstep(.2, .05, length(z)); }
    acc += luzSuelta((tl + .2) * sal * (1. - t) * c * .8, .2);
  }

  // 5. La nube: bultos con volumen, se hace sombra a sí misma y el rayo la enciende por dentro.
  if (p.y < YN + 24.) {
    float alt, ax, ay, as; float de = densidad(p, alt);
    if (de > .003) {
      densidad(p + vec2(.7, 0.), ax); densidad(p + vec2(0., .7), ay);
      float des = densidad(p + vec2(3., -4.5), as);
      float masa = .25 + 1.5 * smoothstep(.3, .75, fbm3(p * vec2(.05, .075) + vec2(uT * .05, 20.))); // claros y oscuros grandes
      Sup s = superficie(); s.alfa = de * .97 * (1. - uSal);
      s.n = vec3(-(ax - alt) * 9., -(ay - alt) * 9. - .1, 1.); s.albedo = mix(vec3(.012, .015, .025), vec3(.15, .175, .235), smoothstep(.45, .95, alt)) * masa * .65;
      s.rug = .95; s.ao = sat(alt * 1.7 - .45) * mix(.55, 1., sat((YN - p.y) / 20. + .4)); s.sombra = sat(.95 - (as - alt) * 5.5);
      s.grosor = de * .7; s.z = .4; s.id = 5.; s.sss = .5; s.tinteSss = vec3(.4, .55, .85);
      float foco = exp(-length((p - vec2(ry.z, YN - 6.)) * vec2(.8, 1.)) / 11.);
      float sordo = pow(sat(sin(uT * 1.7) * sin(uT * 2.9 + 1.) * 1.4 - .45), 2.) * exp(-length(p - vec2(uTam.x * (.5 + .35 * sin(uT * .6)), YN - 12.)) / 9.);
      s.emision = azul * (luz * foco * 3.6 + sordo * 1.6 * vivo) * (.25 + alt * alt);
      acc = sobre(iluminar(s, p, Luces(LUZ, vec3(1.25, 1.35, 1.6) + azul * luz * 1.5, vec3(.3, .36, .5), 1.2)), acc);
    }
  }

  // 6. Lluvia de cerca (desenfocada) y gotas en el cristal.
  float n3 = lluvia(p, 6.5, 26., 5.6, .22, 3.), n4 = lluvia(p, 19., 46., 4.6, .75, 4.);
  acc += luzSuelta(tl * (n3 * .45 + n4 * .13) * vivo * smoothstep(YN - 20., YN, p.y), .1);
  vec3 g = gotas(p);
  if (g.z > 0.) {
    float m = g.z * smoothstep(1.5, 4., uT) * (1. - uSal);
    Sup s = superficie(); float z = sqrt(max(.04, 1. - dot(g.xy, g.xy)));
    s.n = vec3(g.xy, z); s.alfa = m * mix(.62, .22, z); s.albedo = vec3(.75, .87, 1.); s.rug = .05; s.refr = .9; s.grosor = z * .5; s.ao = .4 + .6 * z; s.z = 0.; s.id = 7.;
    s.emision = azul * luz * .5 * (1. - z);
    acc = sobre(sombraSobre(m * .3 * smoothstep(-.2, 1., -g.y)), acc);
    acc = sobre(iluminar(s, p, Luces(LUZ, vec3(2.4) + azul * luz * 5., vec3(.55, .7, .95) + azul * luz, 1.)), acc);
  }
  entregar(acc);
}`;
