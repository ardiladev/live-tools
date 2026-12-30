// =============================================================================
// pruebas/herramientas/duelo.mjs — Capturas de los efectos del Duelo VS (src/widgets/duelo/luz)
//
// Abre duelo.html en modo prueba con un duelo en marcha, manda los regalos de prueba y congela el
// efecto en el segundo pedido. Detrás pone una bailarina de mentira, para ver sombras y transparencias.
// Requisitos: Chrome y npm run dev (http://localhost:5173).
//
//   node pruebas/herramientas/duelo.mjs --efecto hielo --seg 1,3,8
//   node pruebas/herramientas/duelo.mjs --efecto tormenta --seg 6 --pase oclusion,brillo
//   node pruebas/herramientas/duelo.mjs --efecto celda --final        (con carteles y la mitad de quien gana)
//   node pruebas/herramientas/duelo.mjs --efecto hielo --serie 3 --ganadas izq,der   (rondas ya ganadas; con --final, una más)
//   … --sal 0.4   a medio irse (cuando se libera)
//   … --respaldo   sin WebGL: los efectos de siempre · --lado der · --ancho 540 --alto 960 · --parejas (poca ventaja)
//
// Capturas en pruebas/salida/duelo/. Sin gráfica (servidores) usa la CPU: tarda, pero se ve igual.
// =============================================================================

import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const opcion = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const hay = (n) => args.includes(`--${n}`);
const lista = (n, d) => String(opcion(n, d)).split(',');
const URL_BASE = process.env.URL_NUEVO || 'http://localhost:5173/';
const salida = 'pruebas/salida/duelo';
mkdirSync(salida, { recursive: true });

const FONDO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" preserveAspectRatio="none"><defs><linearGradient id="p" x2="0" y2="1"><stop offset="0" stop-color="#6b5a72"/><stop offset=".72" stop-color="#a98f8c"/><stop offset=".73" stop-color="#7a5a48"/><stop offset="1" stop-color="#4d372c"/></linearGradient></defs><rect width="1080" height="1920" fill="url(#p)"/>${[270, 810].map((x, i) => `<g transform="translate(${x} 0)"><ellipse cy="1760" rx="150" ry="26" fill="#0006"/><path d="M-60 1100L-90 1740h50L0 1200l40 540h50L60 1100z" fill="#26304a"/><path d="M-85 760Q0 720 85 760L70 1130H-70z" fill="${i ? '#3f8fc9' : '#c94f80'}"/><path d="M-85 770L-190 960-120 1080M85 770L170 620 120 480" fill="none" stroke="#d9a58a" stroke-width="42" stroke-linecap="round" stroke-linejoin="round"/><path d="M-85 640Q-95 500 0 500T85 640L95 800H-95z" fill="#2b1a14"/><ellipse cy="640" rx="66" ry="84" fill="#e0b096"/></g>`).join('')}</svg>`;

const codificar = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const opciones = { headless: true, args: hay('respaldo') ? ['--disable-gpu', '--disable-software-rasterizer'] : ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
const navegador = await chromium.launch(process.env.CHROME ? { ...opciones, executablePath: process.env.CHROME } : { ...opciones, channel: 'chrome' });
const pagina = await navegador.newPage({ viewport: { width: Number(opcion('ancho', 1080)), height: Number(opcion('alto', 1920)) } });
const fallos = [];
pagina.on('pageerror', (e) => fallos.push(String(e)));
pagina.on('console', (m) => { if (/duelo|shader|WebGL|GL_/i.test(m.text()) && !/ReadPixels/.test(m.text())) fallos.push(m.text()); });

for (const efecto of lista('efecto', 'hielo')) {
  for (const seg of hay('respaldo') ? ['vivo'] : lista('seg', '6')) {
    for (const pase of lista('pase', 'todo')) {
      const ahora = Date.now();
      const config = {
        ...(hay('serie') ? { mj: Number(opcion('serie')), se: 1 } : {}),
        u: 'prueba', ef: efecto, am: 1, s: 0, nm: 1, ro: ahora, t: { e: 'corre', fin: ahora + 120000, d: 120, r: 0 },
        eq: [{ n: 'Camila', c: '#E8508A', nu: [1] }, { n: 'Sofía', c: '#3FA9E8', nu: [2] }],
      };
      const url = (c) => `${URL_BASE}duelo.html?prueba=1${hay('respaldo') ? '' : `&luz=1&seg=${seg}&pase=${pase}${hay('sal') ? `&sal=${opcion('sal')}` : ''}`}#c=${codificar(c)}`;
      await pagina.goto('about:blank');
      await pagina.goto(url(config), { waitUntil: 'load' });
      await pagina.evaluate((svg) => { document.body.style.background = `url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0/100% 100%`; }, FONDO);
      for (const [i, lado] of (hay('ganadas') ? lista('ganadas') : []).entries()) {
        const previa = { ...config, ro: i + 2 };
        const aplicar = (c) => pagina.evaluate((x) => window.postMessage({ tipo: 'config', config: x }, location.origin), c);
        await aplicar(previa);
        await pagina.evaluate((n) => {
          window.postMessage({ tipo: 'simular', evento: { tipo: 'chat', usuario: 'Zoe', texto: n } }, location.origin);
          window.postMessage({ tipo: 'simular', evento: { tipo: 'regalo', usuario: 'Zoe', giftId: '0', nombre: 'R', cantidad: 1, diamantes: 9, imagen: '' } }, location.origin);
        }, lado === 'izq' ? '1' : '2');
        await aplicar({ ...previa, t: { e: 'corre', fin: ahora - 4000, d: 120, r: 0 } });
        await pagina.waitForTimeout(500);
      }
      if (hay('ganadas')) await pagina.evaluate((c) => window.postMessage({ tipo: 'config', config: c }, location.origin), config);
      const gana = opcion('lado', 'izq') === 'der' ? ['Ana', 'Eva'] : ['Eva', 'Ana'];
      const mandar = (evento) => pagina.evaluate((e) => window.postMessage({ tipo: 'simular', evento: e }, location.origin), evento);
      await mandar({ tipo: 'chat', usuario: gana[0], texto: '1' });
      await mandar({ tipo: 'chat', usuario: gana[1], texto: '2' });
      const regalo = (usuario, diamantes) => mandar({ tipo: 'regalo', usuario, giftId: '0', nombre: 'Regalo', cantidad: 1, diamantes, imagen: '' });
      await regalo('Ana', 500);
      await regalo('Eva', hay('parejas') ? 420 : 90);
      if (hay('final')) await pagina.evaluate((c) => window.postMessage({ tipo: 'config', config: c }, location.origin), { ...config, t: { e: 'corre', fin: ahora - 4000, d: 120, r: 0 } });
      await pagina.waitForTimeout(Number(opcion('espera', 4500)));
      const nombre = [efecto, `${seg}s`, hay('sal') && `sal${opcion('sal')}`, pase !== 'todo' && pase, hay('final') && 'final', hay('serie') && `serie${opcion('serie')}${lista('ganadas', '').join('')}`, hay('respaldo') && 'respaldo', opcion('lado', '')].filter(Boolean).join('-');
      await pagina.screenshot({ path: `${salida}/${nombre}.png`, timeout: 120000 });
      console.log(`${salida}/${nombre}.png`, await pagina.evaluate(() => (document.querySelector('.capa-luz') ? 'con luz' : 'respaldo')));
    }
  }
}
await navegador.close();
if (fallos.length) { console.error([...new Set(fallos)].slice(0, 8).join('\n').slice(0, 5000)); process.exit(1); }
