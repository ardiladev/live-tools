// =============================================================================
// widgets/duelo/luz/victoria.ts — La mitad de quien ganó: haces de luz de oro, destellos y confeti
//
// Los haces bajan desde arriba, el confeti dorado gira y refleja la luz (normal propia), y los
// destellos van en tres profundidades. Casi todo es luz: la bailarina se ve siempre.
// =============================================================================

export const VICTORIA = `
void main() {
  vec2 p = aqui(); vec4 acc = vec4(0.); float entra = smoothstep(0., .9, uT) * (1. - uSal), golpe = exp(-uT * 3.);
  vec3 oro = vec3(1., .62, .17), claro = vec3(1., .88, .58);
  // Haces.
  vec2 o = p - vec2(uTam.x * .5, -14.); float an = atan(o.x, o.y), l = length(o);
  float r = ruido(vec2(an * 9. + uT * .22, 1.)) * ruido(vec2(an * 21. - uT * .3, 7.)) * 2.2;
  acc += luzSuelta(mix(oro, claro, r) * r * exp(-l / (uTam.y * .42)) * (.62 + golpe) * entra, .9);
  acc += luzSuelta(mix(oro, uColor, .4) * (exp(-(uTam.y - p.y) / 16.) * .3 + exp(-min(p.x, uTam.x - p.x) / 5.) * .22) * entra * (.85 + .15 * sin(uT * 2.)) + claro * golpe * .35 * step(.001, uT), .9);
  // Destellos en tres profundidades.
  for (int c = 0; c < 3; c++) {
    float f = float(c), t = c == 0 ? 7. : c == 1 ? 12. : 24.; vec2 q = p + vec2(sin(uT * .3 + f) * 2., uT * (1.5 + 1.8 * f)), i = floor(q / t), h = h22(i + f * 13.), g = q - (i + .2 + .6 * h) * t;
    float tw = pow(sat(sin(uT * (1.2 + h.x) + h.y * 40.)), 3.), rad = c == 2 ? 2.2 : .3 + .2 * f, d = length(g);
    float b = c == 2 ? smoothstep(rad, rad * .75, d) * .13 : smoothstep(rad, 0., d) * 1.2 + (exp(-abs(g.x) * 6. - abs(g.y) * 1.3) + exp(-abs(g.y) * 6. - abs(g.x) * 1.3)) * 1.1 * step(.5, h.x);
    acc += luzSuelta(mix(oro, claro, h.x) * b * tw * entra, .7 - .35 * f);
  }
  // Confeti de lámina: cada papelito gira y destella cuando su cara mira a la luz.
  for (int c = 0; c < 2; c++) {
    float t = c == 0 ? 6.5 : 11., v = c == 0 ? 11. : 17.; vec2 q = p; q.y -= uT * v; q.x += sin(uT * 1.1 + p.y * .06 + float(c) * 2.) * 2.2;
    vec2 i = floor(q / t), h = h22(i + float(c) * 31.); if (h21(i + 5.) > .5 || p.y > uT * uTam.y * .7) continue;
    float a = uT * (1.5 + 2. * h.x) + h.y * 20., b = uT * (2.5 + 3. * h.y) + h.x * 20.; vec2 g = q - (i + .25 + .5 * h) * t; g = mat2(cos(a), sin(a), -sin(a), cos(a)) * g;
    float ca = cos(b), an2 = (c == 0 ? .42 : .75); vec2 k = abs(g) / vec2(an2 * 1.5, an2 * max(abs(ca), .08));
    float m = smoothstep(1.12, .9, max(k.x, k.y)); if (m <= 0.) continue;
    Sup s = superficie(); s.alfa = m * entra * .95; s.n = normalize(vec3(cos(a) * .3, sin(b) * .9, abs(ca) + .1)); s.albedo = h.x > .7 ? mix(uColor, vec3(1.), .15) : h.x > .35 ? vec3(1., .68, .24) : vec3(.95, .9, .8); s.metal = .85; s.rug = .25; s.z = c == 0 ? .5 : .1; s.id = floor(h.x * 6.);
    s.emision = claro * pow(sat(sin(b)), 14.) * 1.5; acc = sobre(iluminar(s, p, Luces(LUZ, vec3(3., 2.8, 2.4), vec3(.9, .85, .75), 1.5)), acc);
  }
  entregar(acc);
}`;
