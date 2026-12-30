// =============================================================================
// widgets/duelo/luz/celda.ts — Celda: rejas de acero, travesaños con remaches y un candado de latón
//
// Barrotes y travesaños son cilindros de verdad (su normal sale de la fórmula): cada uno refleja el
// estudio, le hace sombra a los otros y a la bailarina, y se oscurece donde se tocan (oclusión).
// Una sirena roja gira detrás y tiñe el metal. Al cerrarse el candado saltan chispas.
// =============================================================================

export const CELDA = `
const float NB = 6.;
float bajada(float i) { return rebote((uT - i * .06) / .5); }
float caja(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
// Alturas de los travesaños (u) y cuánto han cerrado.
float yTrav(int i) { return uTam.y * (i == 0 ? .3 : i == 1 ? .58 : .88); }
float cierre(int i) { return rebote((uT - .55 - .13 * float(i)) / .32); }
float SUBE;
// Barrote más cercano: x local (-1 a 1), índice y si ya llegó a esta altura.
vec3 barrote(vec2 p, float r) {
  float paso = uTam.x / NB, i = clamp(floor(p.x / paso), 0., NB - 1.);
  float fin = uTam.y * 1.03 * bajada(i) - SUBE;
  return vec3((p.x - (i + .5) * paso) / r, i, smoothstep(fin, fin - .4, p.y));
}
const float RB = 1.35, RT = 1.55;
vec3 metal(vec2 p, float s, out float oxido) {
  float f = fbm(p * vec2(.5, .12) + s * 7.), veta = ruido(vec2(p.x * 9. + s * 31., p.y * .35));
  oxido = smoothstep(.64, .67, f + (ruido(p * 1.7 + s) - .5) * .22);
  return mix(vec3(.5, .53, .58) * (.75 + .4 * veta), vec3(.13, .042, .015) * (.4 + 1. * ruido(p * 3.)), oxido);
}
float candadoD(vec2 q) { return caja(q - vec2(0., 5.2), vec2(5.1, 4.5), 1.3); }
float arcoD(vec2 q, float abre) { q.y += 1.6 + abre; q.x = abs(q.x); return (q.y < -2. ? abs(length(q - vec2(0., -2.)) - 3.) : max(abs(q.x - 3.), q.y - 3.5 - abre)) - .72; }
void main() {
  vec2 p = aqui(); vec4 acc = vec4(0.);
  SUBE = uSal * uSal * uTam.y * 1.1;
  float vivo = smoothstep(0., .6, uT) * (1. - uSal);
  float golpe = exp(-max(uT - .5, 0.) * 7.) * step(.5, uT) * (1. - uSal);
  p += vec2(sin(uT * 90.), cos(uT * 77.)) * golpe * .5;

  // La sirena: un haz rojo que da vueltas detrás de la reja.
  float gira = uT * 2.4, haz = pow(sat(cos(gira)), 6.); vec3 rojo = vec3(1., .07, .04);
  float barre = exp(-pow((p.x - uTam.x * (.5 + .75 * sin(gira))) / 11., 2.));
  float alarma = (haz * .4 + barre * .8) * (.45 + .55 * uFuerza) * vivo;
  Luces L = Luces(LUZ + vec3(.15 * sin(uT * .5), 0., 0.), vec3(2.8, 2.65, 2.45), vec3(.42, .48, .58), 1.4);

  // 1. Penumbra de calabozo con un haz de luz que entra desde arriba y polvo flotando.
  float osc = vivo * (.3 + .28 * smoothstep(.25, 1., length((p / uTam - .5) * vec2(1.1, 1.35)) * 1.35));
  acc = sobre(sombraSobre(osc), acc);
  vec2 o = p - vec2(uTam.x * 1.1, -20.); float an = atan(o.x, o.y), hz = smoothstep(.42, 0., abs(an + .33)) * (.6 + .4 * ruido(vec2(an * 26., uT * .25))) * exp(-length(o) / 120.);
  acc += luzSuelta((vec3(1., .86, .62) * hz * .14 + rojo * alarma * .13) * vivo, .9);
  vec2 qp = p + vec2(sin(uT * .3 + p.y * .08) * 3., uT * 1.6), ip = floor(qp / 7.), hp = h22(ip); float dp = length(qp - (ip + .2 + .6 * hp) * 7.);
  acc += luzSuelta(vec3(1., .85, .6) * smoothstep(.16 + .4 * hp.x * hp.x, 0., dp) * (.25 + hz) * .6 * vivo * step(.4, hp.y), .6);

  // 2. Sombra de la reja sobre la bailarina: desplazada y borrosa (la reja está delante de ella).
  vec3 bs = barrote(p + vec2(2.6, -1.6), RB); float som = smoothstep(2.1, .3, abs(bs.x)) * bs.z;
  for (int i = 0; i < 3; i++) som = max(som, smoothstep(2.1, .3, abs(p.y - 2.8 - yTrav(i) + SUBE) / RT) * step(1. - cierre(i), i == 1 ? p.x / uTam.x : 1. - p.x / uTam.x));
  acc = sobre(sombraSobre(som * .5 * (1. - uSal)), acc);

  // 3. Barrotes.
  vec3 b = barrote(p, RB); float w = 1.6 / (RB * uPx);
  if (abs(b.x) < 1. + w && b.z > 0.) {
    float x = clamp(b.x, -1., 1.), ox; Sup s = superficie();
    s.albedo = metal(p + b.y * 9., b.y, ox); s.metal = 1. - ox; s.rug = mix(.2, .95, smoothstep(0., .25, ox));
    float mella = ruido(vec2(b.x * 1.5 + b.y * 9., p.y * .8)) - .5, my = ruido(p * vec2(1., 2.2) + b.y * 5.) - .5;
    s.n = normalize(vec3(x * .97 + mella * .16, my * (.1 + .35 * ox), sqrt(max(.02, 1. - x * x * .94))));
    s.alfa = smoothstep(1. + w, 1. - w, abs(b.x)) * b.z; s.z = .35; s.id = 1. + b.y;
    for (int i = 0; i < 3; i++) { // contacto y sombra de cada travesaño
      float dy = p.y - yTrav(i) + SUBE, c = cierre(i); s.ao *= 1. - .75 * c * exp(-max(abs(dy) - RT, 0.) * .9); s.sombra *= 1. - .85 * c * smoothstep(4.6, 2., abs(dy - 2.6));
    }
    s.ao *= .55 + .45 * sqrt(max(0., 1. - x * x));
    s.emision = rojo * alarma * (.12 + 1.1 * pow(sat(abs(x)), 4.)) * (.4 + s.metal * .6);
    acc = sobre(iluminar(s, p, L), acc);
  }

  // 4. Travesaños con remaches en cada cruce.
  for (int i = 0; i < 3; i++) {
    float dy = (p.y - yTrav(i) + SUBE) / RT, wt = 1.6 / (RT * uPx), llega = i == 1 ? p.x / uTam.x : 1. - p.x / uTam.x;
    if (abs(dy) < 1. + wt && llega > 1. - cierre(i)) {
      float y = clamp(dy, -1., 1.), ox; Sup s = superficie(); vec2 pm = p.yx + float(i) * 40.;
      s.albedo = metal(pm, float(i) + 11., ox) * 1.08; s.metal = 1. - ox; s.rug = mix(.18, .95, smoothstep(0., .25, ox));
      // Barra con cantos: plana al frente y biselada arriba y abajo.
      float ny = sign(y) * smoothstep(.55, .95, abs(y)) * .85 + y * .18;
      s.n = normalize(vec3((ruido(p * 2.) - .5) * .12, ny, .6)); s.alfa = smoothstep(1. + wt, 1. - wt, abs(dy)); s.z = .2; s.id = 8. + float(i);
      s.ao = 1. - .35 * smoothstep(.6, 1., y);
      float paso = uTam.x / NB, k = floor(p.x / paso); vec2 r = vec2(p.x - (k + .5) * paso, dy * RT) / .82; float l = length(r);
      s.ao *= 1. - .7 * smoothstep(1.7, .95, l) * step(1., l); s.sombra *= 1. - .6 * smoothstep(1.5, .9, length(r - vec2(-.45, .6))) * step(1., l);
      if (l < 1.) { s.n = normalize(vec3(r * .95, sqrt(max(.05, 1. - l * l * .9)))); s.albedo = vec3(.62, .6, .56); s.metal = 1.; s.rug = .2; s.ao = 1. - .5 * l * l * l; s.sombra = 1.; }
      s.emision = rojo * alarma * .16 * (.5 + sat(ny + .3));
      acc = sobre(iluminar(s, p, L), acc);
    }
  }

  // 5. Candado: cae, se cierra (chispas) y se balancea.
  float tc = uT - 1., cae = rebote(tc / .45), abre = 2.2 * (1. - smoothstep(.55, .66, tc)) + uSal * 4.;
  if (tc > 0.) {
    float osci = sin(tc * 2.5) * .1 * (.35 + exp(-tc * .7)) + golpe * .2, cs = cos(osci), sn = sin(osci);
    vec2 cen = vec2(uTam.x * .5, yTrav(1) + 1.2 - (1. - cae) * 60. - SUBE);
    vec2 q = p - cen; q = vec2(cs * q.x + sn * q.y, -sn * q.x + cs * q.y); const float e = .12;
    float sm = min(candadoD(q - vec2(-1.6, 2.2)), arcoD(q - vec2(-1.6, 2.2), abre));
    acc = sobre(sombraSobre(smoothstep(1.8, -1.2, sm) * .6 * (1. - uSal)), acc);
    float da = arcoD(q, abre), dc = candadoD(q);
    if (da < .1) {
      float h = sat(-da / .72), gx = arcoD(q + vec2(e, 0.), abre) - da, gy = arcoD(q + vec2(0., e), abre) - da; Sup s = superficie();
      s.n = normalize(vec3(vec2(gx, gy) / e * (1. - h * .98), .25 + h)); s.albedo = vec3(.72, .74, .78); s.metal = 1.; s.rug = .13; s.alfa = smoothstep(.06, -.06, da); s.id = 12.; s.z = .1;
      s.ao = sat(.3 + (.8 - q.y) * .35); s.emision = rojo * alarma * .15; acc = sobre(iluminar(s, p, L), acc);
    }
    if (dc < .1) {
      float gx = candadoD(q + vec2(e, 0.)) - dc, gy = candadoD(q + vec2(0., e)) - dc, bis = smoothstep(-.95, 0., dc); Sup s = superficie(); vec2 c = q - vec2(0., 4.6);
      s.n = normalize(vec3(vec2(gx, gy) / e * bis * 1.2 + vec2(q.x * .035, (ruido(vec2(q.x * .6, q.y * 14.)) - .5) * .1), 1.));
      s.albedo = mix(vec3(.95, .6, .17), vec3(.45, .24, .06), smoothstep(.5, .8, fbm3(q * .8 + 5.))); s.metal = 1.; s.rug = .22; s.alfa = smoothstep(.06, -.06, dc); s.id = 13.; s.z = .05;
      float placa = length(c) - 2.3, ojo = min(length(c + vec2(0., .5)) - .85, max(abs(c.x) - .3 - c.y * .1, abs(c.y - .75) - 1.15));
      if (placa < 0.) { s.albedo = vec3(.7, .68, .62); s.n = normalize(vec3(c / 2.3 * smoothstep(-.4, 0., placa) * .9, 1.)); }
      s.ao = (1. - .65 * smoothstep(.5, 0., abs(placa)) * step(0., placa)) * sat(.5 + q.y * .25) * mix(1., .1, smoothstep(.12, -.05, ojo));
      s.albedo *= mix(1., .05, smoothstep(.05, -.05, ojo)); s.sombra = 1. - .6 * smoothstep(1.4, 0., arcoD(q - vec2(-.8, 1.2), abre)) * step(q.y, 3.);
      float late = .55 + .45 * sin(uT * 4.); s.emision = rojo * (alarma * .1 + smoothstep(.9, -.1, ojo) * late * .75 * smoothstep(.6, .8, tc));
      acc = sobre(iluminar(s, p, L), acc);
    }
    float ts = tc - .56; // chispas al cerrarse
    if (ts > 0. && ts < 1.) {
      vec3 ch = vec3(0.); vec2 g = p - cen;
      for (int i = 0; i < 16; i++) { float f = float(i), a = h11(f + 1.) * 6.283, v = 14. + 26. * h11(f * 3. + 2.); vec2 V = vec2(cos(a), sin(a) - .5) * v, x = V * ts + vec2(0., 46.) * ts * ts, dir = normalize(V + vec2(0., 92.) * ts), r = g - x; float al = dot(r, dir); ch += vec3(1., .55, .16) * exp(-length(r - dir * clamp(al, -1.4, 0.)) * 7.) * 5.; }
      acc += luzSuelta(ch * (1. - ts) * (1. - ts) + vec3(1., .8, .5) * exp(-length(g) * .3 - ts * 14.) * 2.5, 0.);
    }
  }
  // 6. Polvo que levanta el golpe contra el suelo.
  float tp = uT - .5; if (tp > 0. && tp < 2.5) { float a = smoothstep(.5, .95, fbm(p * .07 + vec2(0., tp * .8)) * .75 + (p.y - uTam.y + 24. * smoothstep(0., .8, tp)) / 34.) * exp(-tp * 1.5) * .8; if (uPase == 0) acc = sobre(vec4(vec3(.34, .29, .24) * a, a), acc); }
  entregar(acc);
}`;
