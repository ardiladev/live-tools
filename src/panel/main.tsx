// =============================================================================
// panel/main.tsx — Arranque del panel (index.html)
//
//   1. Carga lo guardado en el navegador (almacén "panel-live") y, si la URL es del generador
//      anterior (#c=…), importa su configuración.
//   2. Con la sesión iniciada, trae lo último de la cuenta (cuenta.ts). Después enciende los cambios
//      en vivo (sincronizar), para no mandar a OBS ajustes viejos de este navegador: siguen funcionando sea cual sea la vista
//      abierta. Las vistas ya registraron la configuración de sus widgets al importarse
//      (App → rutas.ts → vistas/*).
//   3. Pinta el panel y, con la conexión automática, se conecta solo al LIVE: así el catálogo
//      de regalos sigue creciendo en cada transmisión sin acordarse de pulsar nada.
// =============================================================================

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../estilos/panel.css';
import { App } from './App';
import { cargar, obtener } from './estado/almacen';
import * as cuenta from './estado/cuenta';
import * as envivo from './estado/envivo';
import { faltaConexion } from './estado/acceso';
import { importarUrlVieja } from './utiles/importarUrlVieja';

cargar();
importarUrlVieja();
const lista = cuenta.iniciar(); // abre la cuenta (si hay sesión) y enciende los cambios en vivo (sincronizar)

// Fondo detrás de las tarjetas: ventana a la textura estática (en el panel, el enrejado Art Déco
// dorado de panel.css; la barra, el riel y el menú la muestran con más velo).
document.body.classList.add('textura-estatica');

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Falta <div id="raiz"> en index.html');
createRoot(raiz).render(<StrictMode><App /></StrictMode>);

// Para probar desde la consola del navegador: liveTools.simular({ tipo: 'regalo', … })
Object.assign(globalThis, { liveTools: { simular: envivo.simular } });

// Con la conexión automática, cada vez que se abre el panel se conecta solo al LIVE.
// Si la cuenta aún no está en vivo, reintenta cada minuto hasta que lo esté.
void lista.then(() => {
  if (obtener().preferencias.autoConectar && !faltaConexion(obtener().conexion)) envivo.conectar();
});
