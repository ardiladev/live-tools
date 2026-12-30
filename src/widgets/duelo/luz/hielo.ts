// =============================================================================
// widgets/duelo/luz/hielo.ts — Invierno: su mitad queda dentro de un bloque de hielo
//
// Horneado (una vez por tamaño): cristales con caras inclinadas, helechos de escarcha (dibujados en un
// canvas 2D, ver dibujos.ts) y grietas; de ahí salen las normales, la oclusión y CUÁNDO se congela cada
// punto (de los bordes hacia adentro). Cada cuadro: la luz se pasea, crecen los carámbanos, gotean, y
// nieva en cuatro profundidades (las de cerca, desenfocadas). Cuanta más ventaja le llevan, más hielo.
// Al liberarse, el hielo estalla en esquirlas.
// =============================================================================

export const HORNO_HIELO = `
layout(location = 0) out vec4 ga; // normal.xy · altura · nacimiento
layout(location = 1) out vec4 gb; // oclusión · esquirla · helecho · grieta

// Voronoi: distancia al borde de la celda y azar de la celda.
vec3 celdas(vec2 p) {
  vec2 i = floor(p), f = p - i, mejor = vec2(0.), idm = vec2(0.); float d = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), r = g + h22(i + g) - f; float q = dot(r, r);
    if (q < d) { d = q; mejor = r; idm = i + g; }
  }
  float e = 9.;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 g = vec2(x, y), r = g + h22(i + g) - f, v = r - mejor;
    if (dot(v, v) > 1e-4) e = min(e, dot(.5 * (mejor + r), normalize(v)));
  }
  return vec3(e, h22(idm + 3.7));
}
float nace(vec2 p) {
  float d = min(min(p.x, uTam.x - p.x), min(p.y * .8, uTam.y - p.y));
  return d / 25. + (fbm(p * .085) - .5) * .62 + (ruido(p * .6) - .5) * .07;
}
vec4 cuerpo(vec2 p) { // altura · esquirla · helecho · grieta
  float n = nace(p);
  vec2 q = p + (vec2(ruido(p * .16), ruido(p * .16 + 40.)) - .5) * 7.;
  vec3 g = celdas(q * vec2(.13, .1)), c = celdas(q * .34 + 9.);
  vec2 lg = fract(q * vec2(.13, .1)) - .5, lc = fract(q * .34) - .5;
  float masa = 1. - smoothstep(-.1, .75, n);
  float cara = (g.y - .5) * dot(lg, vec2(1.)) * 0. + g.z * .5 + c.z * .28;
  float bisel = smoothstep(0., .13, g.x) * .55 + smoothstep(0., .16, c.x) * .3 * masa;
  float hel = textureLod(uDibujo, uvDe(p), 0.).r;
  float alt = masa * (.7 + bisel + cara * .8) + hel * .4 + (fbm3(p * .8) - .5) * .22 * masa;
  float grieta = smoothstep(.05, .0, celdas(q * .045 + 3.).x) * smoothstep(.25, .6, ruido(p * .07 + 8.));
  return vec4(alt - grieta * .25, g.y, hel, grieta);
}
void main() {
  vec2 p = aqui(); const float e = .16;
  vec4 c = cuerpo(p); float dx = cuerpo(p + vec2(e, 0.)).x - c.x, dy = cuerpo(p + vec2(0., e)).x - c.x;
  // Cada cristal, además, es una cara plana inclinada hacia un lado distinto.
  vec2 q = p + (vec2(ruido(p * .16), ruido(p * .16 + 40.)) - .5) * 7.;
  vec3 k = celdas(q * vec2(.13, .1)), m = celdas(q * .34 + 9.);
  float n = nace(p), masa = 1. - smoothstep(-.1, .75, n);
  vec2 cara = (k.yz - .5) * 1.1 + (m.yz - .5) * .7 * masa;
  vec2 N = clamp(-vec2(dx, dy) / e * .55 + cara, -1.6, 1.6);
  N /= sqrt(1. + dot(N, N));
  float media = 0.;
  for (int i = 0; i < 4; i++) { float a = float(i) * 1.571; media += cuerpo(p + vec2(cos(a), sin(a)) * 1.3).x; }
  float ao = sat(1. - (media / 4. - c.x) * 1.5) * mix(1., smoothstep(-.02, .1, k.x) * .4 + .6, masa);
  ga = vec4(N * .5 + .5, sat(c.x * .4), sat(n * .5 + .25));
  gb = vec4(ao, c.y, c.z, c.w);
}`;

export const HIELO = `
Luces LUCES;
// Un carámbano por columna: cono redondo que crece hacia abajo. Devuelve (nx, ny, grosor, cobertura).
vec4 carambanos(vec2 p, float ancho, float largo, float semilla, float crece, out float punta) {
  vec4 r = vec4(0.); punta = 0.;
  float col = floor(p.x / ancho);
  for (int i = -1; i <= 1; i++) {
    float k = col + float(i), a = h11(k * 1.7 + semilla), b = h11(k * 3.1 + semilla + 5.);
    float L = largo * (.25 + .75 * a * a) * smoothstep(b * .5, .5 + b * .5, crece), R = ancho * (.34 + .3 * b);
    float cx = (k + .5 + (h11(k * 5.3 + semilla) - .5) * .6) * ancho + sin(p.y * .35 + k) * .12;
    float v = p.y / max(L, .01);
    float w = R * pow(sat(1. - v), .75) * (1. + .07 * sin(p.y * 1.1 + k * 4.)) + .12 * step(v, 1.);
    float x = (p.x - cx) / max(w, .001);
    float c = smoothstep(1., 1. - 2.4 / (w * uPx + 1.), abs(x)) * step(v, 1.);
    if (c > r.w) { r = vec4(x * .93, .16 + .05 * cos(p.y * 1.1 + k * 4.), sqrt(max(0., 1. - x * x)) * w, c); }
    // La gota que se forma en la punta y cae.
    float t = fract(uT * .22 + a * 7.), cae = max(0., t - .6);
    vec2 g = vec2(p.x - cx, p.y - L - .2 - cae * cae * 1500.); float rg = .5 * smoothstep(0., .5, t);
    if (L > largo * .3) punta = max(punta, smoothstep(rg, rg * .5, length(g * vec2(1., .75))));
  }
  return r;
}
// Nieve de una capa: celdas que caen; con más desenfoque, copos más grandes y más tenues.
float nieve(vec2 p, float celda, float vel, float radio, float foco, float s) {
  p.y -= uT * vel; p.x += sin(p.y * .05 + s) * 3. + uT * vel * .12;
  vec2 i = floor(p / celda), f = p - i * celda; vec2 h = h22(i + s);
  if (h21(i + s * 2.) > .62) return 0.;
  vec2 c = (.25 + .5 * h) * celda; float r = radio * (.6 + .8 * h.x), d = length(f - c);
  return smoothstep(r, r * (1. - foco), d) * (.55 + .45 * h.y);
}
void main() {
  vec2 p = aqui();
  float ang = uT * .55;
  LUCES = Luces(LUZ + vec3(sin(ang) * .55, cos(ang * .7) * .2, 0.), vec3(1.25, 1.42, 1.6), vec3(.34, .55, .9), .8);
  float entra = smoothstep(0., 2.6, uT), crece = entra * mix(.5, .74, uFuerza);

  // Al liberarse, cada esquirla se suelta a su hora y cae.
  vec4 gb0 = textureLod(uGB, uvDe(p), 0.);
  vec2 q = p; q.y -= uSal * uSal * (8. + 26. * gb0.y); q.x += (gb0.y - .5) * uSal * 10.;
  vec4 a = textureLod(uGA, uvDe(q), 0.), b = textureLod(uGB, uvDe(q), 0.);
  vec2 nn = a.xy * 2. - 1.; float n = (a.w - .25) * 2.;
  float queda = 1. - smoothstep(b.y * .7, b.y * .7 + .3, uSal);
  // Los helechos se adelantan al resto del hielo.
  float cub = smoothstep(crece + .03, crece - .12, n), hel = b.z * smoothstep(crece + .42, crece + .3, n) * entra;
  float masa = sat((crece - n) * 1.5);

  vec4 acc = vec4(0.);
  // 1. Aire helado: azula y aclara un poco la mitad entera (más abajo y en los bordes).
  float niebla = fbm3(p * vec2(.045, .07) + vec2(uT * .16, -uT * .05));
  float velo = entra * (1. - uSal) * (.1 + .16 * niebla * smoothstep(.2, 1., p.y / uTam.y) + .1 * smoothstep(.7, .1, n));
  if (uPase == 0) acc = vec4(vec3(.3, .55, .85) * velo, velo);

  // 2. Sombra de contacto del hielo sobre la bailarina.
  float ns = (textureLod(uGA, uvDe(p - vec2(-1.2, 2.2)), 0.).w - .25) * 2.;
  float sc = smoothstep(crece + .16, crece - .1, ns) * (1. - uSal) * .4;
  acc = sobre(sombraSobre(sc), acc);

  // 3. El hielo.
  Sup s = superficie();
  float escarcha = sat(hel * .9 + masa * masa * .75);
  s.n = vec3(nn * (.6 + .5 * masa), 1.); s.n.z = sqrt(max(.05, 1. - min(.95, dot(s.n.xy, s.n.xy))));
  s.albedo = mix(vec3(.36, .66, .92), vec3(.8, .91, 1.), escarcha * .85);
  s.alfa = sat(cub * (.2 + .75 * masa) + hel * .75 + b.w * cub * .35) * queda;
  s.rug = mix(.12, .5, escarcha);
  s.ao = b.x; s.grosor = sat(.15 + masa * 1.1); s.refr = (1. - escarcha) * .85;
  s.sss = .6; s.tinteSss = vec3(.25, .68, 1.); s.z = .35 - .2 * masa; s.id = 1. + floor(b.y * 6.);
  s.sombra = mix(1., smoothstep(-.3, .35, a.z - textureLod(uGA, uvDe(q + vec2(1.2, -1.8)), 0.).z + .28), .8);
  // Filo que se está congelando y chispas de cristal (emisión).
  float filo = smoothstep(.09, 0., abs(crece - n)) * (1. - smoothstep(2.2, 3.4, uT)) + smoothstep(.0, .25, uSal) * queda * b.x * .8 * cub;
  vec2 ci = floor(p * 1.5); float h = h21(ci), destello = pow(sat(sin(uT * (1. + h * 2.2) + h * 60.)), 24.) * step(.9, h);
  vec2 cf = fract(p * 1.5) - .5; float cruz = exp(-abs(cf.x) * 9. - abs(cf.y) * 30.) + exp(-abs(cf.y) * 9. - abs(cf.x) * 30.) + exp(-dot(cf, cf) * 60.);
  s.emision = vec3(.6, .88, 1.) * (filo * .9 + destello * cruz * 2.4 * sat(cub + hel));
  acc = sobre(iluminar(s, p, LUCES), acc);

  // 4. Nieve amontonada abajo: blanda, casi todo luz bajo la superficie.
  float monte = uTam.y - (2.5 + 7. * uFuerza * smoothstep(2., 14., uT) + 5. * fbm3(vec2(p.x * .09, 4.))) * entra * (1. - uSal) + (1. - entra) * 12.;
  float dn = p.y - monte;
  if (dn > -.6) {
    Sup k = superficie(); k.alfa = smoothstep(-.3, .3, dn);
    float g = ruido(p * 2.6) - .5, g2 = fbm3(p * .5) - fbm3(p * .5 + vec2(.2, 0.));
    k.n = vec3(g * .25 + g2 * 2.5, -.8 * exp(-max(dn, 0.) * .35) + g * .2, .8); k.albedo = vec3(.72, .84, .98); k.rug = .9;
    k.ao = sat(.55 + .45 * exp(-dn * .1)); k.sss = .4; k.tinteSss = vec3(.35, .68, 1.); k.grosor = .25; k.z = .1; k.id = 9.;
    k.emision = vec3(.8, .95, 1.) * step(.985, h21(floor(p * 5.))) * pow(sat(sin(uT * 2. + h21(floor(p * 5.)) * 900.)), 12.) * 1.5;
    acc = sobre(iluminar(k, p, LUCES), acc);
  }

  // 5. Carámbanos: dos filas, la de atrás más pequeña y apagada.
  float g1, g2; float alto = min(uTam.y * .12, 20.) * (.75 + .45 * uFuerza);
  float sube = uSal * uSal * -30.;
  for (int f = 0; f < 2; f++) {
    float ancho = f == 0 ? 2.4 : 4.2, gg;
    vec2 pc = p + vec2(f == 0 ? 1.3 : 0., sube);
    vec4 so = carambanos(pc - vec2(-.7, 1.2), ancho, f == 0 ? alto * .7 : alto, float(f) * 31. + 2., smoothstep(.5, 3., uT), gg);
    acc = sobre(sombraSobre(so.w * .35), acc);
    vec4 c = carambanos(pc, ancho, f == 0 ? alto * .7 : alto, float(f) * 31. + 2., smoothstep(.5, 3., uT), gg);
    Sup k = superficie(); k.alfa = max(c.w * (f == 0 ? .7 : .86), gg * .8);
    k.n = gg > c.w ? vec3(.2, .3, .9) : vec3(c.xy, sqrt(max(.03, 1. - min(.97, dot(c.xy, c.xy)))));
    k.albedo = f == 0 ? vec3(.55, .78, .95) : vec3(.82, .94, 1.); k.rug = .1; k.refr = .8; k.grosor = sat(c.z * .35);
    k.sss = .5; k.tinteSss = vec3(.3, .72, 1.); k.ao = sat(.35 + p.y * .09); k.z = f == 0 ? .3 : .05; k.id = 10. + float(f);
    acc = sobre(iluminar(k, p, LUCES), acc);
  }

  // 6. Nieve que cae: de lejos (nítida) a cerca (desenfocada).
  float v = entra * (1. - uSal), m = .6 + .5 * uFuerza;
  float n1 = nieve(p, 5., 11., .28, .5, 1.), n2 = nieve(p, 9., 18., .55, .55, 2.), n3 = nieve(p, 17., 27., 1.15, .7, 3.), n4 = nieve(p, 34., 40., 3.4, .95, 4.);
  acc = luzSuelta(vec3(.75, .88, 1.) * n1 * .7 * v * m, .9) + luzSuelta(vec3(.85, .94, 1.) * n2 * v * m, .6) + acc;
  acc += luzSuelta(vec3(.9, .96, 1.) * n3 * .8 * v * m, .3) + luzSuelta(vec3(.8, .92, 1.) * n4 * .22 * v * m, 0.);
  entregar(acc);
}`;
