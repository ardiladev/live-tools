// =============================================================================
// widgets/duelo/luz/telarana.ts — Telaraña: seda con rocío y una araña que baja por su hilo
//
// Los hilos y las gotas de rocío se dibujan una vez en un canvas 2D (dibujos.ts): R = hilo,
// G = cuándo se teje, B = altura de la gota (de ahí sale su normal). Cada cuadro: el aire mece la
// tela, la luz recorre la seda (irisada), cada gota refracta el estudio y la araña es un cuerpo con
// volumen, pelo, ocho patas articuladas y ojos encendidos. Todo proyecta sombra sobre la bailarina.
// =============================================================================

export const TELARANA = `
float seg(vec2 p, vec2 a, vec2 b, out float h) { vec2 q = p - a, c = b - a; h = sat(dot(q, c) / dot(c, c)); return length(q - c * h); }
vec2 mece(vec2 p) {
  float m = sin(p.x / uTam.x * PI) * sin(p.y / uTam.y * PI);
  return p + vec2(sin(uT * 1.1 + p.y * .05), cos(uT * .9 + p.x * .07)) * .55 * m + vec2(0., -uSal * uSal * 6.);
}
// Altura del cuerpo de la araña (elipsoides) en su espacio: x a los lados, y hacia la cabeza.
float elip(vec2 q, vec2 c, vec2 r) { vec2 d = (q - c) / r; return sqrt(max(0., 1. - dot(d, d))) * min(r.x, r.y); }
float cuerpo(vec2 q) { return max(elip(q, vec2(0., -3.4), vec2(3.5, 4.2)), max(elip(q, vec2(0., 1.9), vec2(2.2, 2.5)), elip(q, vec2(0., 4.1), vec2(1.45, 1.2)) * 1.1)); }
// Las patas: distancia, grosor, y normal de la más cercana.
vec4 patas(vec2 q, float ag) {
  vec4 r = vec4(9., .3, 0., 0.);
  for (int i = 0; i < 4; i++) for (int s = 0; s < 2; s++) {
    float f = float(i), l = s == 0 ? -1. : 1., m = sin(uT * (2.2 + ag * 9.) + f * 1.9 + l) * (.35 + ag * .9);
    vec2 a = vec2(l * 1.5, .6 + f * .75), co = vec2(l * (6.1 + .5 * sin(f * 2.)), -5.6 + f * 3.7 + m), pie = vec2(l * (7. + (f == 0. || f == 3. ? -1.6 : 1.4)), -11.5 + f * 7.7 + m * 1.6), pu = pie + vec2(-l * .9, sign(f - 1.5) * 1.9);
    float h, d = seg(q, a, co, h), g = mix(.58, .4, h); if (d - g < r.x - r.y) r = vec4(d, g, normalize(q - mix(a, co, h)));
    d = seg(q, co, pie, h); g = mix(.42, .26, h); if (d - g < r.x - r.y) r = vec4(d, g, normalize(q - mix(co, pie, h)));
    d = seg(q, pie, pu, h); g = mix(.25, .1, h); if (d - g < r.x - r.y) r = vec4(d, g, normalize(q - mix(pie, pu, h)));
  }
  return r;
}
void main() {
  vec2 p = aqui(); vec4 acc = vec4(0.);
  float vivo = smoothstep(0., .9, uT) * (1. - uSal), teje = uT / 3.2, ang = uT * .5;
  vec3 luna = vec3(1.7, 1.85, 2.5); Luces L = Luces(LUZ + vec3(sin(ang) * .6, 0., 0.), luna, vec3(.5, .5, .85), 1.4);

  // 1. Penumbra violeta y seda vieja en las esquinas.
  float orilla = smoothstep(.3, 1., length((p / uTam - .5) * vec2(1.15, 1.3)) * 1.4);
  acc = sobre(sombraSobre(vivo * (.2 + .38 * orilla)), acc);
  float nb = fbm3(p * vec2(.04, .06) + vec2(uT * .1, -uT * .04)); acc += luzSuelta(vec3(.32, .2, .75) * nb * nb * vivo * .22 * (.3 + orilla), .95);

  // 2. La tela: su sombra, los hilos y el rocío.
  vec2 q = mece(p); vec4 d = textureLod(uDibujo, uvDe(q), 0.);
  float nac = d.g, listo = smoothstep(nac - .02, nac + .05, teje) * (1. - smoothstep(1. - nac * .8, 1.1 - nac * .8, uSal * 1.1));
  vec4 ds = textureLod(uDibujo, uvDe(q + vec2(1.6, -2.2)), 0.);
  acc = sobre(sombraSobre(max(ds.r * .6, ds.b * .5) * step(ds.g, teje) * vivo * .65), acc);
  if (d.r > .01) {
    Sup s = superficie(); vec2 e = vec2(.12, 0.);
    float gx = textureLod(uDibujo, uvDe(q + e.xy), 0.).r - textureLod(uDibujo, uvDe(q - e.xy), 0.).r, gy = textureLod(uDibujo, uvDe(q + e.yx), 0.).r - textureLod(uDibujo, uvDe(q - e.yx), 0.).r;
    s.n = normalize(vec3(-gx * 1.6, -gy * 1.6, .7)); s.alfa = d.r * listo * .88; s.albedo = vec3(.8, .82, .95); s.rug = .35; s.sss = 1.; s.tinteSss = vec3(.8, .8, 1.); s.grosor = .05; s.z = .4; s.id = 1.;
    // El brillo que corre por la seda, irisado según el ángulo.
    float corre = pow(sat(sin(q.x * .11 + q.y * .08 - uT * 1.3)), 10.);
    s.emision = mix(vec3(.8, .85, 1.), paleta(q.x * .035 + q.y * .02 + uT * .06), .55) * corre * .85 + vec3(.7, .75, 1.) * smoothstep(.07, 0., abs(teje - nac)) * 1.4 + vec3(1., .5, .9) * smoothstep(.0, .3, uSal) * .5;
    acc = sobre(iluminar(s, p, L), acc);
  }
  if (d.b > .02) {
    Sup s = superficie(); const float e = .14;
    vec2 g = vec2(textureLod(uDibujo, uvDe(q + vec2(e, 0.)), 0.).b - textureLod(uDibujo, uvDe(q - vec2(e, 0.)), 0.).b, textureLod(uDibujo, uvDe(q + vec2(0., e)), 0.).b - textureLod(uDibujo, uvDe(q - vec2(0., e)), 0.).b);
    vec2 nn = clamp(-g * 1.7, -.93, .93); nn /= max(1., length(nn) / .96); float z = sqrt(max(.05, 1. - dot(nn, nn)));
    s.n = vec3(nn, z); s.alfa = smoothstep(.02, .3, d.b) * mix(.85, .5, z) * listo; s.albedo = vec3(.85, .9, 1.); s.rug = .05; s.refr = .95; s.grosor = z * .4; s.z = .3; s.id = 2.; s.ao = .5 + .5 * z;
    s.emision = vec3(.75, .85, 1.) * pow(sat(sin(uT * 1.6 + q.x * 2.1 + q.y * 1.3)), 30.) * z * 1.6;
    L.clave *= 2.2; acc = sobre(iluminar(s, p, L), acc); L.clave = luna;
  }

  // 3. La araña: baja, se queda colgando y a veces patalea.
  float baja = rebote((uT - 1.6) / 1.5), ag = smoothstep(.75, 1., sin(uT * .9 + 1.)) + smoothstep(2.6, 1.8, uT);
  float osc = sin(uT * 1.05) * .07 + sin(uT * 13.) * .012 * ag;
  vec2 ancla = vec2(uTam.x * .7, -4.); float largo = (uTam.y * .345 + 4.) * baja + sin(uT * .7) * 1.5 * step(3., uT) - uSal * uSal * uTam.y * .8;
  if (uT > 1.6 && largo > 0.) {
    vec2 cen = ancla + vec2(sin(osc), cos(osc)) * largo, u; float h, dh = seg(p, ancla, cen, h);
    float dhs = seg(p, ancla + vec2(-2.5, 0.), cen + vec2(-2.5, 3.), h); acc = sobre(sombraSobre(smoothstep(.5, 0., dhs) * .3), acc);
    acc += luzSuelta(vec3(.8, .85, 1.) * smoothstep(.2, .05, dh) * (.35 + .9 * pow(sat(sin(p.y * .12 - uT * 2.)), 6.)), .2);
    float giro = osc * 1.6 + sin(uT * .5) * .16, c = cos(giro), sn = sin(giro);
    u = p - cen - vec2(0., 7.2); u = vec2(c * u.x + sn * u.y, -sn * u.x + c * u.y);
    if (length(u) < 18.) {
      vec2 us = u + vec2(2.8, -3.4); vec4 ps = patas(us, ag); float ss = max(smoothstep(1.3, -.4, ps.x - ps.y), smoothstep(1.35, .75, min(length((us - vec2(0., -3.4)) / vec2(3.5, 4.2)), length((us - vec2(0., 2.2)) / vec2(2.3, 3.)))));
      acc = sobre(sombraSobre(ss * .55), acc);
      vec4 pt = patas(u, ag); float cp = pt.x - pt.y, pelo = ruido(u * vec2(9., 5.));
      if (cp < .22) {
        Sup s = superficie(); float x = sat(pt.x / pt.y); s.n = normalize(vec3(pt.zw * x + (h22(floor(u * 9.)) - .5) * .35, sqrt(max(.04, 1. - x * x))));
        s.albedo = mix(vec3(.035, .025, .045), vec3(.2, .06, .05), smoothstep(.5, .9, sin(length(u) * 2.2) * .5 + .5) * .7); s.rug = .32; s.alfa = max(smoothstep(.05, -.06, cp), smoothstep(.22, 0., cp) * step(.62, pelo) * .7);
        s.ao = smoothstep(1., 4., length(u - vec2(0., 1.7))) * .7 + .3; s.z = .12; s.id = 4.; acc = sobre(iluminar(s, p, Luces(L.dir, luna * 1.4, vec3(.5, .47, .85), 2.)), acc);
      }
      const float e = .1; float hc = cuerpo(u), borde = min(length((u - vec2(0., -3.4)) / vec2(3.5, 4.2)), min(length((u - vec2(0., 1.9)) / vec2(2.2, 2.5)), length((u - vec2(0., 4.1)) / vec2(1.45, 1.2))));
      float ha = atan(u.x, u.y + (u.y < 0. ? 3.4 : -1.9)), pel = .05 + .11 * ruido(vec2(ha * 26., 3.));
      if (borde < 1. + pel) {
        Sup s = superficie(); vec2 g = vec2(cuerpo(u + vec2(e, 0.)) - hc, cuerpo(u + vec2(0., e)) - hc) / e; float ru = ruido(vec2(ha * 30., length(u) * 5.)) - .5;
        s.n = normalize(vec3(-g + vec2(ru, -ru) * .5, 1.)); s.albedo = mix(vec3(.03, .022, .04), vec3(.13, .09, .12), pelo * .5); s.rug = .28 + .25 * pelo; s.alfa = smoothstep(1. + pel, .97, borde); s.ao = sat(.35 + hc * .3) * smoothstep(.0, .9, abs(u.y + .1) + .25); s.z = .06; s.id = 5.; s.sss = .25; s.tinteSss = vec3(.9, .15, .1);
        vec2 m = u - vec2(0., -3.6); float reloj = abs(m.x) - .25 - abs(m.y) * .62; float marca = smoothstep(.12, -.12, reloj) * smoothstep(1.9, 1.7, abs(m.y));
        s.albedo = mix(s.albedo, vec3(.75, .03, .03), marca); s.emision = vec3(1., .06, .04) * marca * (.45 + .3 * sin(uT * 2.4));
        for (int i = 0; i < 6; i++) { float f = float(i), l = mod(f, 2.) * 2. - 1.; vec2 o = u - (f < 2. ? vec2(l * .5, 4.75) : f < 4. ? vec2(l * .98, 4.35) : vec2(l * .42, 4.1)); float r = f < 2. ? .36 : .2, le = length(o); s.emision += vec3(1., .1, .06) * (smoothstep(r, r * .5, le) * 2.6 + exp(-le * 3.2) * .3); s.albedo *= smoothstep(r * .7, r, le) * .6 + .4; }
        acc = sobre(iluminar(s, p, Luces(L.dir, luna * 1.5, vec3(.5, .47, .85), 2.)), acc);
      }
      acc += luzSuelta(vec3(1., .07, .05) * exp(-length(u - vec2(0., 4.7)) * .85) * .4, .05);
    }
  }

  // 4. Un hilo muy cerca de la cámara, desenfocado, y polvo.
  float hf, dc = seg(p, vec2(-4., uTam.y * (.74 + .01 * sin(uT))), vec2(uTam.x + 4., uTam.y * .93), hf);
  acc += luzSuelta(vec3(.6, .62, .85) * exp(-dc * dc / 1.1) * .13 * vivo * smoothstep(.8, 1.4, teje), 0.);
  vec2 qp = p + vec2(sin(uT * .4 + p.y * .1) * 2., -uT * 1.2), ip = floor(qp / 6.), hp = h22(ip); float dp = length(qp - (ip + .2 + .6 * hp) * 6.);
  acc += luzSuelta(vec3(.75, .75, 1.) * smoothstep(.12 + .3 * hp.x * hp.x, 0., dp) * .4 * vivo * step(.5, hp.y) * (.5 + .5 * sin(uT + hp.x * 40.)), .5);
  entregar(acc);
}`;
