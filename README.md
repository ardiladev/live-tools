# Live Tools

Herramientas para transmisiones de TikTok LIVE, al estilo de TikFinity, organizadas en el panel así:

- **Juegos** — *Sorteos*: ruleta de regalos (normal y premium) y tragamonedas · *Competencias*: carrera de regalos, activador, batalla de regalos y barra de activación · *Retos del público*: jefe del LIVE, bóveda dorada, subathon, subathon extensible y repertorio.
- **Bailarinas** — *Equipo*: registro de bailarinas (con su widget invisible que anota los regalos), historial, resumen del LIVE y **Liga de la semana** · *En pantalla*: tarjetas de las bailarinas y créditos finales.
- **Superposiciones** — *Metas* con barra de progreso · *Alertas* animadas y *Acciones* por regalo o comando · *Reconocimiento*: mensaje VIP destacado y trono (el rey del LIVE).
- **Actividad** — eventos del LIVE en vivo y un **catálogo con el ID de cada regalo**.

Los widgets se pegan como **URL** en OBS o en TikTok LIVE Studio y funcionan solos: no hay que dejar
ningún programa abierto en el computador. Todo funciona desde **GitHub Pages** + **Euler Stream**,
con **Supabase** para los cambios en vivo: no hay servidor propio ni nada que instalar para usarlo.

**Código:** React 19 + Vite + TypeScript (estricto) + Tailwind CSS. Para usar el panel no hace falta nada de eso: GitHub Actions arma la versión publicada. Para desarrollar, ver la [sección 11](#11-cómo-probar-los-cambios).

**Cambios en vivo:** la URL de cada widget se copia **una sola vez**. Lo que edites después en el panel (premios, metas, colores, alertas…) llega solo al widget en OBS en uno o dos segundos, sin recargarlo.

- Panel publicado: `https://ardiladev.github.io/live-tools/`
- Repositorio: `https://github.com/ardiladev/live-tools`
- Documentación técnica completa (Word): [`Documentacion-Live-Tools.docx`](Documentacion-Live-Tools.docx)


---

## Índice

1. [Qué se necesita](#1-qué-se-necesita)
2. [Guía rápida](#2-guía-rápida)
3. [Qué hace cada sección del panel](#3-qué-hace-cada-sección-del-panel)
4. [Cómo funciona por dentro](#4-cómo-funciona-por-dentro) (bailarinas: [4.10](#410-bailarinas-registro-palomitas-y-registro-de-regalos) · módulos y Hora feliz: [4.11](#411-módulos-de-los-juegos-y-hora-feliz) · al terminar y torneo: [4.12](#412-al-terminar-corona-castigo-y-torneo-por-llaves) · bailarinas en pantalla y resumen: [4.13](#413-bailarinas-en-pantalla-créditos-y-resumen-del-live) · variantes de los juegos: [4.14](#414-variantes-bomba-mascota-dado-subasta-y-mapa) · fase 5: [4.15](#415-fase-5-encuesta-trivia-sorteo-bingo-pausa-y-lluvia) · cada modo en su vista: [4.16](#416-cada-modo-es-su-propia-vista) · competencias con números: [4.17](#417-competencias-con-números) · liga: [4.18](#418-liga-de-la-semana) · escena única: [4.19](#419-escena-única-varias-dinámicas-en-una-sola-url) · show por rondas: [4.20](#420-show-por-rondas) · puente local: [4.21](#421-puente-local-eventos-desde-tu-pc))
5. [Estructura de archivos](#5-estructura-de-archivos)
6. [Agregar una función nueva](#6-agregar-una-función-nueva)
7. [Publicación en GitHub Pages](#7-publicación-en-github-pages)
8. [Supabase (cambios en vivo)](#8-supabase-cambios-en-vivo)
9. [Límites y cosas que conviene saber](#9-límites-y-cosas-que-conviene-saber)
10. [Seguridad y privacidad](#10-seguridad-y-privacidad)
11. [Cómo probar los cambios](#11-cómo-probar-los-cambios)
12. [Solución de problemas](#12-solución-de-problemas)

---

## 1. Qué se necesita

| Pieza | Para qué |
|---|---|
| **GitHub Pages** | Publica el panel y los widgets (la carpeta `dist/` que arma `npm run build`). Es solo una web estática: no ejecuta código en el servidor. |
| **Euler Stream** (plan gratuito) | Lee el LIVE de TikTok y entrega los eventos por WebSocket. Hace falta una **API key**. |
| **Supabase** (plan gratuito) | Guarda la configuración de cada widget y se la avisa al instante (Realtime). Ya está configurado: proyecto `live-tools`. |
| **OBS** o **TikTok LIVE Studio** | Muestra los widgets como fuente de navegador / enlace. |
| Un navegador | Para abrir el panel y configurar. |

| Pregunta | Respuesta |
|---|---|
| ¿Hay que dejar algo abierto? | No: solo la URL en OBS / LIVE Studio. |
| ¿Dónde se configura? | En el panel (`index.html`, publicado en GitHub Pages). |
| ¿Quién se conecta a TikTok? | Cada widget, desde el navegador, vía Euler Stream. |
| ¿Cómo se cambia la configuración? | Se ajusta en el panel y el widget en OBS cambia solo. La URL no cambia. |
| ¿Cuándo hay que volver a copiar la URL? | Si cambias la API key de Euler y va dentro de la URL (con la clave en Supabase, no), o si anulas la URL de un widget ([8.4](#84-sacar-la-clave-de-euler-de-las-urls-permisos-temporales)). Si cambias el usuario de TikTok, los widgets se pasan solos a la cuenta nueva. |

---

## 2. Guía rápida

1. Crea una cuenta gratuita en [Euler Stream](https://www.eulerstream.com) y, en el panel de Euler,
   crea una **API key** (sección *API Keys → Create your first key*).
2. Abre el panel y ve a **Ajustes → Cuenta → Conexión**. Escribe tu usuario de TikTok (sin @)
   y pega la API key.
3. Elige un widget, por ejemplo **Juegos → Sorteos → Ruleta de regalos**. Ajusta
   premios y regalo y prueba con el botón **Test**.
4. Pulsa **Copy URL** y, en OBS, agrega una **Fuente de navegador** con esa URL
   (en TikTok LIVE Studio: fuente **Enlace**). Tamaños recomendados:
   ruleta 1080 × 1920 · meta 1200 × 400 · alertas 1280 × 720 · acciones 1080 × 1920 · carrera 1920 × 400 · batalla 1600 × 300 · barra de activación 1600 × 400 · jefe 1920 × 300 (franja, arriba de la escena) o 1280 × 720 / 1080 × 1080 (monstruo en grande) · subathon 900 × 300 · subathon extensible 900 × 400 · bóveda 1200 × 400 · trono 700 × 320 · activador (`marcador.html`) 1920 × 400 ·
   repertorio 600 × 900 · mensaje VIP 900 × 300 · tragamonedas 1200 × 500.
5. Listo. Cuando la cuenta esté en vivo, el widget se conecta solo. Si el LIVE todavía no empieza
   o se corta, reintenta cada minuto.

> Después de copiar la URL, **todo lo que cambies en el panel llega solo al widget**. Debajo de la URL
> verás el estado: “☁ Cambios en vivo: el widget en OBS ya tiene esta configuración”.
> Eso incluye el usuario de TikTok: si lo cambias, los widgets en OBS se conectan solos a la cuenta nueva.
> Solo hay que volver a copiarla si cambias la API key.

---

## 3. Qué hace cada sección del panel

El panel se organiza como TikFinity: **categorías** (íconos de la izquierda) → **grupos
desplegables** (menú) → **vistas** (contenido). Desde el 2026-10-13 se ordena por propósito:
**Juegos** (la persona en vivo y el público juegan), **Bailarinas** (desde el 2026-11-24: registro de
bailarinas, el historial y el resumen de sus regalos, y lo que se muestra de ellas en pantalla), **Superposiciones** (lo que acompaña el LIVE sin ser un juego),
**Actividad** y **Ajustes**. Los ids de las vistas (`#/ruleta`, `#/carrera`…) no cambiaron, así que
las URLs de OBS y lo guardado siguen igual.

| Categoría | Grupo | Vista | Qué hace |
|---|---|---|---|
| Juegos | Sorteos | Ruleta de regalos | Gira y sortea un premio cada vez que llega el regalo configurado. Premios con peso (probabilidad), giros por regalo, tope por combo, ocultar en reposo y sonido. Muestra la **miniatura del regalo** que la activa (del Buscador de regalos) y, en reposo, un **letrero** «Envía … para girar» que sigue a la vista aunque la ruleta se oculte. |
|  |  | Ruleta premium | Una segunda ruleta independiente (mismo `ruleta.html`, otra URL y otra fuente en OBS) para un regalo más caro y premios más grandes. Tiene su propio regalo, premios y opciones, y **otro diseño**: rueda de casino amatista y metal, aro con bombillas que corren al girar, corona en el centro y rayos con el premio. |
|  |  | Tragamonedas | Como la ruleta, pero con **tres rodillos** (por ejemplo Quién · Qué · Cómo): con el regalo configurado giran y frenan uno tras otro. Textos de cada rodillo, tope por combo, ocultar en reposo y **Probar en OBS**. |
|  |  | Dado del reto | (`tragamonedas.html`, su propia URL) Un **dado 3D** que rueda con el regalo y elige una de hasta seis opciones (estilo, canción o dificultad del siguiente baile). Título, seis caras (una vacía no sale), regalo, tope por combo, Cola de retos y **Probar en OBS**. Ver [4.14](#414-variantes-bomba-mascota-dado-subasta-y-mapa). |
|  | Competencias | Carrera de regalos | Franja horizontal con 1 a 6 integrantes (bailarinas registradas), cada una con su meta. **Desde el 2026-12-14 se juega con números** ([4.17](#417-competencias-con-números)): el público escribe en el chat el número de su bailarina y desde ahí cada regalo suyo suma monedas (precio × cantidad) a su barra. Reloj por rondas en el centro que se **inicia, pausa y reinicia desde el panel** y llega a OBS al instante. Al terminar, muestra quién ganó. |
|  |  | Activador (antes «Marcador») | De 1 a 6 integrantes (bailarinas registradas). Cada una es una **burbuja grande con su foto de perfil** (sin foto, su inicial), con el puntaje sobre el borde y el nombre debajo. Quienes donan aparecen debajo de ella en burbujas pequeñas (**solo su foto**, sin nombre) **el mismo tiempo que aportaron** (mínimo 3 s). **Con números** ([4.17](#417-competencias-con-números)): quien escribe el número de una en el chat queda con ella, y cada regalo suyo la **enciende** durante los segundos que elijas («Segundos que queda activa con su regalo», 30 por defecto) con una cuenta y un anillo que se vacía, y luego **se apaga sola**; otro regalo suyo mientras sigue encendida vuelve a empezar la cuenta. Cada regalo suma además a su **puntaje** (sin barras ni metas), que se puede **mostrar u ocultar** («Mostrar el puntaje de cada bailarina»; oculto sigue sumando). Arriba, aparte, el reloj en una píldora pequeña (**Iniciar / Pausar / Reiniciar** en vivo). Color propio opcional por integrante. Por defecto los regalos suman también antes de iniciar el reloj y en pausa; **cuando se acaba el tiempo ya no suman** (solo los combos que cierran en los 3 s de gracia), hasta reiniciar. **Cómo se encienden**: *todas a la vez* (como siempre) o *una a la vez*: con una encendida, los regalos de las demás suman puntos pero su tiempo queda en espera y entran a una **fila** («En espera · 1.ª»); la encendida puede seguir sumando tiempo y, al apagarse, sale sola la siguiente con todo su tiempo. **Opacidad de las inactivas** (10–100 %, 70 % por defecto) y si van en blanco y negro. |
|  |  | Batalla de regalos | Tira y afloja entre dos equipos de bailarinas. **Con números** ([4.17](#417-competencias-con-números)): el público se une a un equipo escribiendo el número de una de sus bailarinas y desde ahí sus regalos le suman; siempre con cronómetro. La barra central empieza en 50 % y se corre hacia el equipo que lleva más monedas. Botón **Reiniciar batalla** que pone los puntos en 0 en OBS al instante. **Con cronómetro** (opción en *Personalizar*, encendida por defecto): los regalos solo suman con el reloj en marcha (Iniciar / Pausar / Nueva ronda, duración en segundos) y, al llegar a 0, el equipo con más monedas gana la ronda; arriba se ven las victorias de cada equipo y la racha («🔥 2 seguidas») cuando uno gana 2 o más rondas seguidas. Botón **Reiniciar victorias**. |
|  |  | Barra de activación | Una sola barra repartida en 2, 3 o 4 cuadrantes (selector *Equipos*), uno por equipo de bailarinas. **Con números** ([4.17](#417-competencias-con-números)): quien escribe en el chat el número de una bailarina del equipo **se une** a él y desde ahí **cualquier** regalo suyo le suma; si escribe el de otro, se cambia (lo sumado se queda donde estaba). Los regalos de quien no se ha unido no suman. Cada cuadrante ocupa de la barra el **porcentaje de monedas** de su equipo (al empezar, todos miden lo mismo). Reloj de la ronda (Iniciar / Pausar / Nueva ronda / **Reiniciar ronda**): unirse se puede solo con la ronda en curso, y las monedas solo suman con el reloj en marcha; al llegar a 0 gana el equipo con más monedas. Debajo de la barra, cada equipo muestra sus monedas, cuántas personas tiene (👥) y quién aportó más (⭐). |
|  |  | Subasta de canciones | La Barra de activación vista como **tablero de subasta** (`activacion.html`, su propia URL): cada equipo es una canción, el público puja con regalos (o escribiendo su nombre), se ordenan por lo que llevan y al cerrar «¡Se baila!» la que más juntó. Título del tablero, reloj y equipos como en la barra. Ver [4.14](#414-variantes-bomba-mascota-dado-subasta-y-mapa). |
|  |  | Duelo VS | Para dos bailarinas en **pantalla completa**: cada una en su mitad, con una **línea divisoria** de oro en el centro. Arriba, el reloj, una **barra de activación de 2 cuadrantes** con el puntaje de cada una adentro (quien va ganando **empuja** la barra de la otra, y cada una conserva siempre un pedazo de su color aunque no tenga puntos) y la burbuja de su foto a un lado, con su nombre encima y su número debajo (las mismas reglas de la Barra de activación: quien escribe el número de una se une a su equipo y desde ahí todos sus regalos le suman) y, debajo, **quienes apoyan a cada una como burbujas en fila** (su foto de TikTok; si no caben, pasan de derecha a izquierda; hasta 60 por lado). **Durante todo el duelo, la mitad de quien va perdiendo se ve atrapada** con el efecto elegido (si la pasa, se libera y el efecto cae sobre la otra); al acabarse el tiempo (o con **Terminar ahora**) se cuentan los últimos regalos 3 s y quien perdió se queda así con su cartel. Efectos: **Celda** (bajan barrotes, travesaños y un candado), **Invierno** (escarcha, carámbanos, nieve y un bloque de hielo), **Telaraña** (telarañas y una araña que baja) o **Tormenta** (nube negra, lluvia, rayos, gotas en el cristal y charco), **iluminados por pases** (luz directa y rebotada, brillo, sombras, reflejos, refracción, profundidad y resplandor) y más fuertes cuanta más ventaja le llevan; o **Al azar** (uno distinto cada ronda; el panel dice cuál tocará). La mitad de quien ganó se ilumina con destellos. Carteles editables («¡Atrapada!», «¡Ganadora!»; salen al final), opción de que el efecto caiga solo al final y sonido para cada efecto. Queda así hasta **Nueva ronda** o **Reiniciar duelo**; si empatan, nadie queda atrapada. **Rondas que se disputan**: una, mejor de 3 o mejor de 5; el marcador de rondas se ve en el centro de la pantalla, sobre la línea divisoria, y **Repetir esta ronda** la vuelve a jugar sin perder las otras. |
|  |  | Zukaa | Tres momentos con las mismas bailarinas (de 2 a 8; sin elegir, todas las activas) en **un solo widget** a pantalla completa (`zukaa.html`). **Batalla PK**: quien escribe el número de una se une a ella y sus regalos empujan su color en el medidor, con chispas, «Toma la delantera», temblor con los regalos grandes, últimos 10 s en rojo y confeti para la ganadora. **Rotación en solitario**: una al frente por turno, con su cuenta atrás; todos los regalos son para ella y el público **vota** escribiendo su número o «voto» (un voto por persona y turno). Pasa sola a la siguiente o a mano, con pausa, +30 s, orden al azar y «Pasar al frente». **Clasificación** de la noche: puntos de batallas y rotaciones, batallas ganadas y quienes más apoyan; sale sola al terminar. Ver [4.23](#423-zukaa-batalla-pk-rotación-y-clasificación). |
|  |  | Show por rondas | Un **show completo de varias rondas** entre 2 y 8 bailarinas (palomitas; sin marcar, todas las activas), a **pantalla completa** (`show.html`, 1080 × 1920). El público se une escribiendo el **número** de su bailarina; cada ronda (pausa → prepárate → ronda → validación → MVP) reparte la barra según los **puntos** (1 moneda = 1 punto; los taps, 1 punto cada 10), con **burbujas** de quienes apoyan, el **MVP** de cada bailarina, multiplicador **×3** al final de la FINAL y **asientos** (×3 si se llenan), **comodines** por regalo (turbo, escudo, congelar), **pronóstico** del público en las pausas («P3»), **ronda relámpago de taps** y formato **eliminación** con remontada y repechaje. Al final, **podio** con la campeona y los **wins de la semana**. El motor corre en el widget; el panel lo maneja con **Iniciar / Pausar / Saltar fase / Terminar ronda / Abrir asientos / Eliminar…** y **ve en vivo** lo que pasa en OBS (Realtime). URLs extra: **pantalla de retorno** para la TV del estudio y **tabla de la serie**. Anota en la Liga de la semana con wins configurables (ronda +1, FINAL +2, campeona +3…). Port del proyecto de pruebas aurea-tools. Ver [4.20](#420-show-por-rondas). |
|  |  | Torneo por llaves | De 2 a 8 bailarinas (con palomitas) en un cuadro de eliminación: **Armar el cuadro** (en el orden marcado o al azar; si no son 2, 4 u 8, las primeras pasan directo). **Jugar este duelo** pone a las dos en el Duelo VS con una ronda nueva y desde la misma vista se maneja su reloj; al terminar, la ganadora **pasa sola** al cruce siguiente (el widget del duelo anota el resultado en Supabase y la vista lo lee) o se elige a mano. Su widget (`torneo.html`, 1920 × 1080) muestra el cuadro, el cruce en juego y la campeona con corona. |
|  | Retos del público | Cola de retos | Fila de retos pendientes para hacerlos con calma cuando llegan muchos regalos seguidos. En OBS se ve el reto de **Ahora** y los siguientes («+N más en espera»). Los retos llegan de la **ruleta** y el **tragamonedas** (casilla *Mandar a la Cola de retos* en su *Personalizar*; en la ruleta se elige qué premios van), de los **retos por regalo** (regalo → reto fijo; un combo es un solo reto «×5») y **a mano**. El panel muestra la cola real: **Hecho**, **Deshacer**, **Vaciar la cola** (pide un segundo clic). Necesita Supabase. |
|  |  | Jefe del LIVE | Reto cooperativo (boss raid): el chat le quita vida a un jefe con likes y regalos antes de que se acabe el tiempo. Un **monstruo** se va rompiendo a medida que baja la barra (grietas, cuernos rotos, ojo morado, ojos en espiral), retrocede con cada golpe y, al vencerlo, cae noqueado y su núcleo estalla en monedas; si se acaba el tiempo se burla y en pausa se duerme. Nombre, vida total, tiempo límite, texto de victoria y daño por like y por moneda. Raid con **Iniciar / Pausar / Reiniciar** que llegan a OBS al instante. En 0 muestra «Reto desbloqueado» con brillo dorado; si se acaba el tiempo, «Tiempo agotado». Se acomoda solo a la forma de la fuente: franja (monstruo a un lado) o escenario (monstruo en grande). **Cinco monstruos para elegir**, del menos al más amenazante: Gelatón (travieso), Bestia de obsidiana (gruñón, el de siempre), Gólem de piedra (peligroso), Dragón de brasas (temible) y Rey del abismo (legendario); cada uno se rompe a su manera. |
|  |  | Mascota del LIVE | Una criatura fantástica (`jefe.html`, su propia URL) que **crece** con los regalos (le dan de comer), se alegra con los likes y se duerme si nadie escribe en el chat. Nombre, especie, colores y detalles (como en [4.24](#424-mascotas-de-bailarinas)), puntos por nivel, por like y por moneda; 5 niveles, uno por cada forma de su especie; **Volver a empezar**. Ver [4.14](#414-variantes-bomba-mascota-dado-subasta-y-mapa). |
|  |  | Bóveda dorada | Caja sorpresa: los regalos llenan una barra hacia una meta de monedas; el premio queda oculto hasta llegar. Entonces el candado se abre y aparece el **texto secreto** en letras de oro. Meta, texto secreto, título y pista. **Cerrar y reiniciar** y **Abrir ahora** llegan a OBS al instante. |
|  |  | Mapa de aventura | (`boveda.html`, su propia URL) Los regalos mueven la ficha del público por un **camino de casillas** (premio, reto o trampa) hasta el tesoro. Monedas por casilla, casillas, premio del tesoro y **Volver a la salida** / **Abrir el tesoro**. Ver [4.14](#414-variantes-bomba-mascota-dado-subasta-y-mapa). |
|  |  | Bingo de regalos | (`boveda.html`, su propia URL) Un **cartón de 3 × 3** con un regalo por casilla (o «Llenar con el Buscador»): cada regalo sella la suya, cada línea tiene premio y el cartón lleno abre el premio mayor. **Cartón nuevo** / **Abrir el premio mayor**. Ver [4.15](#415-fase-5-encuesta-trivia-sorteo-bingo-pausa-y-lluvia). |
|  |  | Subathon | Reloj hacia atrás al que el público le suma tiempo: segundos por cada 100 likes y por cada moneda de regalo, con un **tope**. Tiempo inicial y tope en minutos. **Iniciar / Pausar / +5 min / Reiniciar** llegan a OBS al instante. Pulso dorado al sumarse tiempo y color de alerta con menos de 1 minuto. |
|  |  | Bomba de tiempo | (`subathon.html`, su propia URL) Una bomba con la mecha encendida: los regalos le **quitan** tiempo, los likes la enfrían y en 0 explota con un reto (que puede ir a la Cola de retos). Mecha en segundos, cuánto quita cada moneda y enfrían los likes, lista de retos. Ver [4.14](#414-variantes-bomba-mascota-dado-subasta-y-mapa). |
|  |  | Repertorio | Playlist o menú de bailes: lista de canciones, cada una con meta de monedas. Los regalos llenan la **activa**; al llegar a su meta queda «Desbloqueada · Sonando». **Activar**, **Hecha y siguiente**, **Deshacer**, ordenar y **Reiniciar repertorio** en vivo. |
| Bailarinas | Equipo | Registro de bailarinas | Cada bailarina con **nombre, color**, **foto** (se sube y se encuadra: arrastrar, acercar, girar y brillo) y si está **activa**. Las activas aparecen con una **palomita** en la Barra de activación, el Duelo VS, la Batalla, la Carrera y el Activador. **Números de las competencias**: los de la semana, según el puesto de cada una en la Liga de la semana pasada ([4.17](#417-competencias-con-números)). Aquí va también la URL del widget **invisible** «Registro de bailarinas» (`registro.html`), que anota en Supabase los regalos de cada una: quien escribe su **número** en el chat con una competencia en curso **queda con ella** y todos sus regalos siguientes se le anotan, hasta que escriba otro o termine la competencia. Desde el 2026-12-14 las bailarinas **ya no tienen regalo activador** (con los números quedó obsoleto); la Subasta usa el regalo de cada canción. **Anotar / pausa** y **Empezar un LIVE nuevo**. Ver [4.10](#410-bailarinas-registro-palomitas-y-registro-de-regalos). |
|  |  | Historial de regalos | Los LIVE anotados (uno por fila, con su total). Se marcan uno o varios con una palomita y se ve el **total de cada bailarina** (monedas, regalos, personas, activaciones), **quién la apoyó** y el **detalle** de cada regalo. **Exportar a Excel** (.xlsx con 4 hojas: Resumen, Por LIVE, Apoyos, Detalle) y **Borrar** un LIVE (por ejemplo, el de las pruebas). Solo desde el navegador del panel (pide su secreto). |
|  |  | Resumen del LIVE | El tablero de un LIVE comparado con el anterior: **monedas, monedas por hora, personas, personas nuevas** (las que no regalaron en el LIVE anterior), **regalos y duración**, cada una con su ▲/▼; **gráfico de monedas** cada 15 min, 30 min o 1 hora (con tooltip y «Ver como tabla»), **momentos pico** (los 5 minutos con más monedas, con quién más regaló y el regalo más grande), **mejores regalos**, **mejores apoyos** y **cada bailarina** frente al LIVE anterior. Ver [4.13](#413-bailarinas-en-pantalla-créditos-y-resumen-del-live). |
|  |  | Liga de la semana | Las competencias ya no son enfrentamientos sueltos: **cada ronda que termina** (con el reloj o «Terminar ahora») en la Carrera, el Activador, la Batalla, la Barra de activación o el Duelo VS le da **1 victoria** a la bailarina que más monedas juntó (empate arriba o sin regalos: nadie) y las victorias se suman **toda la semana**; desempate, las monedas. La vista muestra la tabla, las rondas de la semana (con **Anular** para una prueba o un error), **Nueva semana** (pide un segundo clic: guarda la tabla en el historial, corona a la campeona y empieza de cero), **Mostrar la campeona otra vez**, las semanas anteriores y **Exportar a Excel**. Su widget (`liga.html`, vertical) muestra la tabla con fotos, la corona de la primera y, al cerrar la semana, el **cartel de la campeona**. En las competencias, la líder lleva una coronita en su foto. Ver [4.18](#418-liga-de-la-semana). Necesita `supabase/liga.sql`. |
|  |  | Mascotas de bailarinas | (`mascotas.html`) La criatura fantástica de **cada bailarina**: un huevo hasta los 100.000 diamantes de todos sus LIVE; ahí nace y **evoluciona cada 100.000**. Siete especies, colores, piel, ojos, accesorio y magia a elección. Ver [4.24](#424-mascotas-de-bailarinas). |
|  | En pantalla | Bailarinas en pantalla | Widget (`pantalla.html`) con una **tarjeta por bailarina**: su foto, lo que lleva en el LIVE, la **barra de su meta de la noche** (una meta para todas o una propia por bailarina; opción de que al cumplirla **suba otro tanto**) y sus **top fans** (de 1 a 5, con o sin monedas). Cada parte se enciende o apaga; **en columna o en fila**; la que más lleva primero (opcional); al cumplir la meta brilla con «¡Meta cumplida!» y una campanita. Se llena solo con lo que anota el Registro de bailarinas. |
|  |  | Créditos finales | El mismo widget en modo créditos (otra URL): al cerrar el LIVE ruedan **como en una película** el título, cada bailarina con su foto y los nombres de quienes la apoyaron (de mayor a menor, hasta 300), y el texto de despedida. Velocidad, en bucle o detenerse en la despedida, con o sin monedas y **Volver a pasar**. |
|  | Potenciadores | Hora feliz y racha | **Hora feliz**: durante los minutos elegidos, los regalos valen ×2, ×3 o ×5 en **todos** los juegos que cuentan regalos a la vez (Empezar / Terminar ahora). Su widget (`hora-feliz.html`) la anuncia con cuenta regresiva y muestra la **racha** de regalos seguidos («×40», con un anillo que se vacía si no llega otro; al terminar, «¡Racha de N!» y el récord del LIVE). |
|  | Con el chat | Encuesta | (`encuesta.html`) El chat vota escribiendo A, B, C… (o el número o la opción); las barras crecen en vivo. Reloj de la votación, pregunta, 2 a 6 opciones, cambiar el voto y, opcional, votos extra por regalos. Ver [4.15](#415-fase-5-encuesta-trivia-sorteo-bingo-pausa-y-lluvia). |
|  |  | Trivia | (`encuesta.html`, su propia URL) Como la encuesta, con una **respuesta correcta** que se revela al cerrar y quién acertó primero (vale la primera respuesta). Ver [4.15](#415-fase-5-encuesta-trivia-sorteo-bingo-pausa-y-lluvia). |
|  |  | Sorteo | (`encuesta.html`, su propia URL) Entra quien escribe la **palabra clave** o envía el regalo elegido; opcional, boletos extra por regalos. **Sortear** elige al ganador con una animación; **Cerrar/Abrir inscripciones** y **Nuevo sorteo**. Ver [4.15](#415-fase-5-encuesta-trivia-sorteo-bingo-pausa-y-lluvia). |
| Superposiciones | Metas | Likes · Seguidores · Compartidos · Monedas | Barra de progreso con meta, título, color propio opcional (si no, el acento del estilo) y acción al alcanzarla (duplicar, volver a empezar o dejarla llena). El progreso sobrevive a las recargas de OBS; **Empezar de cero** lo pone en 0. |
|  | Alertas | Alertas de eventos | Aviso animado por regalos, seguidores y compartidos, en fila, con sonido y mínimo de monedas. **Lluvia de regalos** (Personalizar): con un regalo grande caen confeti y monedas a pantalla completa, del color de la bailarina. **Sonidos propios** (uno por tipo de alerta) y **voz del chat** (también en Personalizar): ver [4.22](#422-sonidos-propios-y-voz-del-chat). Lluvia: ver [4.15](#415-fase-5-encuesta-trivia-sorteo-bingo-pausa-y-lluvia). |
|  |  | Acciones por regalo o comando | Reglas «si llega este regalo o escriben este comando, haz esto»: mensaje, imagen o GIF, confeti, sonido o un reto a la Cola. Hasta 30, con cantidad mínima y descanso entre disparos. |
|  | Reconocimiento | Mensaje VIP destacado | Cuando alguien envía regalos por encima del **umbral**, fija en pantalla su último mensaje del chat por unos segundos (si no escribió, un agradecimiento con su nombre). Los VIP hacen fila. **Quitar el mensaje actual** y **Probar en OBS** en vivo. |
|  |  | Trono | El rey del LIVE: muestra a quien más ha dado, en uno de dos modos: **combo más grande** (de una vez) o **más acumulado en la sesión**. Corona dorada, título («Áurea VIP»), nombre y monedas; transición al cambiar de rey y aviso «Fulano desafía el trono…». Monedas mínimas para reinar y **Reiniciar trono** en vivo. |
|  | Escena | Escena única | **Una sola URL** (`escena.html`, a pantalla completa) para **varias dinámicas a la vez**: se encienden con palomitas (agrupadas como en el menú) y se acomodan **arrastrando** sobre la vista previa real de la escena: mover, estirar por las 8 asas, bordes que se pegan al centro, a las orillas y a las otras dinámicas (con Alt, no), flechas del teclado, posición exacta en %, capa (al frente / subir / bajar / al fondo), **Ocultar** (no se ve pero sigue contando) y **Quitar de la escena**. Apagada, una dinámica **recuerda dónde estaba**. Usa **una sola conexión** con el LIVE para todas. Cada dinámica se configura en su vista de siempre. Consola de pruebas para toda la escena. Ver [4.19](#419-escena-única-varias-dinámicas-en-una-sola-url). |
|  |  | Pantalla de pausa | Para los descansos (`pantalla.html` en modo pausa): «Volvemos en…» con cuenta regresiva en un anillo, lo que viene después, los mejores apoyos del LIVE y un mensaje. **Empezar pausa**, **+1 min**, **Terminar ahora**. Ver [4.15](#415-fase-5-encuesta-trivia-sorteo-bingo-pausa-y-lluvia). |
| Actividad | En vivo | Eventos en vivo | Conecta el panel al LIVE: contadores (espectadores, likes, seguidores, compartidos, monedas, regalos, mensajes), lista de eventos con filtros y regalos de la sesión. |
|  | Regalos | Buscador de regalos | Catálogo permanente con el ID de cada regalo recibido. Nombres propios, búsqueda, “Copiar ID”, “Usar en ruleta” / “Usar en premium”, agregar a mano, conexión automática y seguimiento de regalos que cambian de código. |
| Ajustes | Cuenta | Mi cuenta | Entrar, crear cuenta y salir. Con la misma cuenta, el panel es igual en cualquier ordenador ([8.5](#85-cuentas-entrar-con-correo-y-contraseña)). |
|  |  | Conexión con TikTok | Usuario de TikTok y API key de Euler Stream, compartidos por todos los widgets. |
|  |  | Copia de seguridad | Exporta todo lo del panel a un archivo `.json` y lo restaura aquí o en otro navegador, sin volver a copiar las URLs. **El archivo contiene la API key y el secreto de Supabase: es privado.** |

Cada widget tiene una tarjeta con:

- **Copy URL**: copia la URL para OBS (avisa si falta el usuario, la clave o algún dato). Se copia una vez.
- **Estado de los cambios en vivo** (☁): si la configuración ya está en Supabase, si se está enviando o si
  hubo un error (por ejemplo, una ruleta con menos de 2 premios no se envía hasta corregirla).
- **Test**: lanza una prueba en la vista previa.
- **Personalizar**: opciones adicionales y el **estilo visual** de ese widget: 4 estilos predefinidos, cristal
  (obsidiana o perla, opacidad, desenfoque), bordes (grosor, metálico o liso), resplandor, esquinas, colores
  (acento con degradado, texto, bordes, activo, insignias) y tipografía (fuente, espaciado, mayúsculas). La vista
  previa cambia al instante y, con cambios en vivo, OBS también. «Aplicar este estilo a todos los widgets» lo copia
  en las ruletas, las metas, las alertas y en cada juego.
- **Vista previa**: el widget real en modo prueba; **nunca** se conecta al LIVE.

---

## 4. Cómo funciona por dentro

### 4.1 Vista general

```mermaid
flowchart LR
  TT[TikTok LIVE] --> EU[Euler Stream<br/>wss://ws.eulerstream.com]
  EU -->|eventos JSON| W1[ruleta.html]
  EU -->|eventos JSON| W2[meta.html]
  EU -->|eventos JSON| W3[alertas.html]
  EU -->|eventos JSON| W4[carrera.html]
  EU -->|eventos JSON| W5[batalla.html]
  EU -->|eventos JSON| W5b[activacion.html]
  EU -->|eventos JSON| W5c[duelo.html]
  EU -->|eventos JSON| W6[jefe.html]
  EU -->|eventos JSON| W7[subathon.html]
  EU -->|eventos JSON| W7b[extensible.html]
  EU -->|eventos JSON| W8[boveda.html]
  EU -->|eventos JSON| W9[trono.html]
  EU -->|eventos JSON| W10[marcador.html]
  EU -->|eventos JSON| W11[repertorio · destacado · tragamonedas]
  EU -->|eventos JSON| P[Panel index.html<br/>Actividad / Buscador]
  P -->|genera la URL fija #c=u,k,w| W1
  P -->|guardar_widget| SB[Supabase<br/>tabla widgets + Realtime]
  SB -->|configuración al instante| W1
  SB -->|configuración al instante| W2
  SB -->|configuración al instante| W3
  SB -->|configuración y reloj al instante| W4
  SB -->|configuración y reinicio al instante| W5
  SB -->|configuración y reloj al instante| W6
  SB -->|reloj y +5 min al instante| W7
  SB -->|cerrar / abrir al instante| W8
  SB -->|modo y reinicio al instante| W9
  SB -->|configuración y reloj al instante| W10
  SB -->|configuración y órdenes al instante| W11
  P -->|eventos de prueba postMessage| W1
  W1 --> OBS[OBS / LIVE Studio]
  W2 --> OBS
  W3 --> OBS
  W4 --> OBS
  W5 --> OBS
  W6 --> OBS
  W7 --> OBS
  W8 --> OBS
  W9 --> OBS
  W10 --> OBS
  W11 --> OBS
```

- **El panel no es un servidor.** Es una página estática que genera URLs. GitHub Pages solo sirve
  archivos; no ejecuta código.
- **Supabase guarda la configuración** de cada widget. El panel la escribe y el widget la recibe al instante.
  Ver la [sección 8](#8-supabase-cambios-en-vivo).
- **Cada widget se conecta por su cuenta** a Euler Stream con el usuario de su URL y un permiso temporal
  ([8.4](#84-sacar-la-clave-de-euler-de-las-urls-permisos-temporales)) o, si no se activó, con la clave que lleva en su URL.
- **El panel también puede conectarse** (sección Actividad) para ver eventos y llenar el catálogo de regalos.
  Esa conexión es independiente de la de los widgets.

### 4.2 La URL del widget y su configuración

La URL lleva los datos en el **fragmento** (lo que está después de `#`), como `#c=…`:
un JSON → UTF-8 → base64 "url-safe" (`codificar` / `decodificar` en `src/nucleo/configUrl.ts`). El navegador
**nunca envía el fragmento a ningún servidor**: ni GitHub ni nadie ve la clave al cargar la página.

Hay dos formas de URL, y el widget entiende las dos:

| Forma | Qué lleva `#c=` | De dónde sale la configuración |
|---|---|---|
| **Con cambios en vivo** (la que genera el panel) | `u` usuario · `k` API key · `w` identificador del widget | De Supabase, al abrir el widget y cada vez que cambia. Incluye `u`, que gana sobre el de la URL |
| **Completa** (sin Supabase, o URLs viejas) | `u` · `k` · y toda la configuración (tabla de abajo) | De la propia URL; cambiarla = copiar otra URL |

La configuración de cada widget (en Supabase o en la URL completa) usa estas claves cortas (cada widget las
documenta, con su interfaz TypeScript, en `src/widgets/<widget>/config.ts`):

| Widget | Claves de configuración |
|---|---|
| `ruleta.html` | `g` id del regalo · `r` texto en pantalla · `gpr` giros por regalo · `max` tope por combo · `p` premios `[[texto, peso], …]` · `oc` ocultar sin giros (1/0) · `so` sonido (1/0) · `in` letrero «Envía … para girar» en reposo (1/0) · `img` miniatura del regalo (del Buscador de regalos) · `pm` 1 = ruleta premium (su propio estilo) |
| `meta.html` | `t` tipo (`likes`/`follows`/`shares`/`monedas`) · `o` objetivo · `ti` título · `col` color · `al` al alcanzar (`duplicar`/`reiniciar`/`nada`) · `s` sonido · `cf` confeti al alcanzarla (1 = sí) · `cd` segundos que sigue saliendo (0 = mientras la meta esté llena; sin clave = 5) · `ro` ronda (una nueva = conteo en 0; sin clave = 0) |
| `alertas.html` | `ev` eventos `{regalo, follow, share}` · `min` monedas mínimas · `d` segundos · `s` sonido · `ll` Lluvia de regalos `{m monedas mínimas, d segundos, b [{nu número, c color, n nombre}]}` (URLs viejas: `g` activador) y `pr` precios (solo encendida) · `sp` sonidos propios `{regalo, follow, share: id}` y `sv` su volumen (solo si hay) · `vz` voz del chat `{v voz, r velocidad, vo volumen, n decir el nombre, p prefijo, mx máximo de letras, bl palabras bloqueadas}` (solo encendida) |
| `acciones.html` | `rg` reglas `[{i id, t r/c (regalo o comando), g id del regalo, gn su nombre, gi su imagen, n cantidad mínima, c comando, x mensaje, im imagen (URL), cf confeti (1/0), s sonido, rt reto, d segundos en pantalla, e segundos de descanso}]` · `rc` Cola de retos |
| `batalla.html` | `a`, `b` equipos `{n nombre, g id del regalo, v monedas por regalo, c color, av foto (URL https), img imagen del regalo}` · `ro` ronda (al cambiar, puntos a 0) · `s` sonido · `cr` con cronómetro (1/0) · `t` reloj `{e, d, fin, r}` · `rv` ronda de victorias (al cambiar, victorias a 0) |
| `activacion.html` | `eq` equipos (2 a 4) `[{n nombre, g id del regalo activador, v monedas del activador, c color, img imagen del regalo}]` · `pr` precios del Buscador `{giftId: monedas}` · `ro` ronda (al cambiar, monedas y equipos a 0) · `s` sonido · `t` reloj `{e, d, fin, r}` · `md` `subasta` = Subasta de canciones y `ti` su título |
| `duelo.html` | Las mismas de `activacion.html` con 2 equipos (el 1 = mitad izquierda, el 2 = derecha) · `ef` efecto sobre quien pierde (`celda`, `hielo`, `telarana`, `tormenta` o `azar`) · `am` quien va perdiendo se ve atrapada durante todo el duelo (1/0; en 0, solo al final) · `tp` cartel de quien pierde · `tg` cartel de quien gana (vacíos = los de siempre) · `mj` rondas que se disputan (1, 3 o 5; sin clave no se muestran) · `se` cuándo empezó la serie · `an` ronda mandada a repetir |
| `zukaa.html` | `ti` título · `vi` lo que se ve (`pk`, `solo` o `tabla`) · `at` pasar sola a la clasificación (1/0) · `b` bailarinas `[{i id, n nombre, c color, nu número, f foto}]` · `t`, `ro` reloj y ronda de la batalla · `so` rotación `{o orden, i turno, t reloj, d segundos por turno, p segundos entre turnos, au automático, ro rotación}` · `pv` puntos por voto · `no` noche (al cambiar, clasificación a 0) · `tf` mostrar a quienes más apoyan · `pr` precios · `s` sonido · `fu`, `lx`, `hf`, `co`, `cs`, `rc`, `lg`, `sm` como en las demás |
| `show.html` | `b` bailarinas `[{i id, n nombre, c color, nu número, f foto}]` · `cf` reglas (formato, rondas, tiempos, wins, multiplicadores, comodines, pronóstico, repechaje, burbujas, ocultos…; ver `src/widgets/show/motor/config.ts`) · `sh` hora de inicio del show (0 = sin show) · `o` órdenes `[[hora, orden, id?]]` · `pr` precios del Buscador · `si` simulador de público (solo vista previa) · `lg`, `sm` liga. Con `?vista=retorno` o `?vista=serie`, solo mira el show de OBS |
| `jefe.html` | `ti` nombre del jefe · `hp` vida total · `t` reloj (como en la carrera) · `ro` ronda (al cambiar, vida llena) · `dl` vida por like · `dr` vida por moneda de regalo · `v` monedas de un regalo sin precio · `tv` texto de victoria · `sr` solo con el reloj en marcha · `s` sonido · `mo` monstruo (`gelaton`, `golem`, `dragon` o `rey`; sin `mo` = la bestia) · `md` `mascota` = Mascota del LIVE (con ella: `hp` puntos por nivel, `dl`/`dr` puntos por like y por moneda, `as` aspecto de la criatura, `mc` color, `zz` segundos sin chat para dormirse) |
| `subathon.html` | `ti` título · `t` reloj base (como en la carrera) · `ro` ronda (al cambiar, se borra lo sumado) · `ex` ms agregados con «+5 min» · `cap` tope en segundos · `sl` segundos por 100 likes · `sd` segundos por moneda · `v` monedas de un regalo sin precio · `s` sonido · `md` `bomba` = Bomba de tiempo (con ella, `sd` RESTA, `cap` = la mecha completa, `rt` retos y `rc` Cola de retos) |
| `extensible.html` | Las mismas claves del subathon (usa el mismo componente, `src/widgets/subathon/`) más `mt` = monedas de la meta: hasta juntarlas, ni regalos ni likes suman tiempo; del regalo que la cruza cuenta solo lo que sobra |
| `boveda.html` | `ti` título · `pi` pista (se ve con la bóveda cerrada) · `sec` texto secreto · `o` meta en monedas · `v` monedas de un regalo sin precio · `ro` ronda (al cambiar, se cierra y vuelve a 0) · `ab` 1 = abrir ahora · `s` sonido · `md` `mapa` = Mapa de aventura (`cs` casillas `[{t, k p/r/t}]`, `pc` monedas por casilla, `rc` Cola de retos) · `md` `bingo` = Bingo de regalos (`bg` 9 casillas `[{g, n, i}]`, `bn` regalos por casilla, `bp` premio de línea, `sec` premio mayor) |
| `trono.html` | `ti` título · `m` modo (`combo`/`total`) · `min` monedas mínimas para reinar · `v` monedas de un regalo sin precio · `ro` ronda (al cambiar, trono libre) · `s` sonido |
| `marcador.html` | `ti` título junto al reloj · `j` integrantes `[{i id, n nombre, c color (vacío = acento del estilo), g id del regalo, gn nombre del regalo, v monedas por regalo, img imagen}]` · `t` reloj (como en la carrera) · `ro` ronda (al cambiar, puntos a 0) · `sr` solo con el reloj en marcha (por defecto 0; con el tiempo terminado nunca suma) · `s` sonido · `ta` segundos que queda activa una integrante con su regalo (1–3600; sin `ta` = marcador de siempre, sin activación) · `ps` 0 = oculta el puntaje · `ut` 1 = una a la vez (las demás esperan en fila; guardado `{…, c fila, e ms en espera}`) · `oi` opacidad de las inactivas (0.1–1; sin `oi` = 0.45) · `gi` 0 = inactivas sin gris |
| `cola.html` | `ti` título · `mx` retos a la vista (3 a 8) · `us` mostrar quién lo pidió · `oc` ocultar sin retos · `s` sonido · `rg` retos por regalo `[{g id del regalo, gn nombre, t reto, img imagen}]` · `cl` id de la cola (el mismo `w`; lo usa la vista previa). La ruleta lleva además `rc` (id de la cola, vacío = no manda), `rcn` (origen), `uc` (1 = un solo giro por combo: el premio sale «×N» en pantalla y en la cola) y cada premio un tercer valor `0` si no va a la cola; el tragamonedas lleva `rc`. |
| `repertorio.html` | `ti` título · `c` canciones `[{i id, n nombre, m meta}]` · `a` id de la activa · `h` ids hechas · `mx` cuántas se ven (3 a 5) · `v` monedas de un regalo sin precio · `ro` ronda (al cambiar, todo a 0) · `s` sonido |
| `destacado.html` | `um` umbral VIP en monedas · `d` segundos en pantalla · `ti` etiqueta · `tx` agradecimiento si no escribió · `v` monedas de un regalo sin precio · `lp` quitar el mensaje actual · `pr` probar en OBS · `s` sonido |
| `tragamonedas.html` | `g` id del regalo · `r` texto en pantalla · `rd` rodillos `[{t título, i [textos]}]` (3) · `max` tope por combo · `oc` ocultar sin giros · `pr` probar en OBS · `s` sonido · `md` `dado` = Dado del reto (`dd` `{t título, i [6 caras]}`) |
| `torneo.html` | `ti` título · `r` rondas `[[{a, b, g}]]` con cada lugar `{n nombre, c color, f fotos}` (o null) y `g` 0/1 = quién ganó · `ac` `[ronda, cruce]` en juego |
| `liga.html` | `ti` título · `sn` número de la semana · `lg` id de la liga (el mismo `w`; lo usa la vista previa) · `sm` la semana (ms) · `bl` bailarinas `[{i, n, c, f}]` · `mx` cuántas se ven (3 a 12) · `mo` 0 = sin monedas · `ca` campeona `{n, c, f, v victorias, m monedas, s semana}` · `ch` cartel hasta (ms). Las victorias no van en la config: las lee de Supabase (`leer_tabla_liga`) cada 15 s |
| `mascotas.html` | `rg` id del Registro · `ud` diamantes para desbloquear · `pe` por evolución · `mo` `to` todas / `tu` por turnos · `sg` segundos · `ho` ocultar huevos · `nd` cifras · `s` sonido · `b` `[{i, n, c, nm mascota, x diamantes de antes, a aspecto}]` |
| `pantalla.html` | `mo` `ta` tarjetas · `cr` créditos · `rg` id del registro · `dsd` hora del último «LIVE nuevo» · `b` bailarinas `[{i, n, c, f, g, m meta propia}]` · tarjetas: `me` meta 1/0, `mt` meta, `ms` escalonada, `tf` top fans (0–5), `mf` con monedas, `om` ordenar, `di` `v`/`h`, `s` sonido · créditos: `ti` título, `fi` texto final, `vc` velocidad 1–3, `bu` bucle, `ro` volver a pasar · pausa (`mo` `pa`): `hp` hasta (ms), `pi` desde, `tx` título, `pd` lo que viene, `mx` mensaje, `tf`/`mf` mejores apoyos |
| `encuesta.html` | `mo` `en` encuesta · `tr` trivia · `so` sorteo · `ro` ronda · `ti` título · `s` sonido · `pr` precios · encuesta y trivia: `t` reloj, `pq` pregunta, `op` opciones (2–6), `ok` correcta, `cv` cambiar el voto, `vr` monedas por voto extra · sorteo: `ab` abierto, `pc` palabra clave, `pg` regalo (`*` = cualquiera), `tb` monedas por boleto, `sr` sortear |
| `hora-feliz.html` | `hf` Hora feliz `{x, h}` · `mr` mostrar la racha (1/0) · `rs` segundos máximos entre regalos · `rm` regalos para que aparezca · `s` sonido |
| `registro.html` | `bl` bailarinas `[{i id, n nombre, g id del activador, v monedas del activador}]` · `eq` equipos de VARIAS bailarinas en los juegos `[{g id del regalo del equipo, v monedas, b [ids], t reloj del juego, sr 1 = deja de unir gente cuando el juego termina}]` · `pr` precios del Buscador · `ac` anotando (1/0) · `ro` LIVE nuevo (al cambiar, nadie sigue con nadie) · `nm`, `cp`, `so`, `sw` modo número ([4.17](#417-competencias-con-números)) |
| `carrera.html` | `ti` título · `j` integrantes `[{i id, n nombre, c color, g id del regalo, gn nombre del regalo, v monedas por regalo, m meta, img imagen}]` · `t` reloj `{e listo/corre/pausa, d segundos, fin hora de término, r ms restantes}` · `ro` ronda (al cambiar, puntos a 0) · `sr` solo cuenta con el reloj en marcha · `s` sonido |

Además, el panel agrega `_v` (hora de guardado) a lo que sube a Supabase: si llegara tarde una versión
vieja, el widget la ignora.

**Módulos de los juegos (2026-11-24, ver 4.11).** `batalla.html`, `activacion.html` y `duelo.html` aceptan además `fu`
qué suma (`regalos`, `mixto` o `likes`) · `lx` likes que valen 1 moneda · `ch` unirse escribiendo en el chat (1) y, por
equipo, `k` (sus palabras para el chat); la batalla, `un` (`regalo` o `activador`) y `pr`. Todos los juegos que cuentan
regalos aceptan `hf` (Hora feliz `{x, h}`). Al terminar (ver 4.12), los tres aceptan `co` (corona), `cs` (castigos) y `rc`
(Cola de retos). Sin estas claves, todo funciona como antes.

**Fotos de las bailarinas (`f`).** Cada equipo de `activacion.html`, `duelo.html` y `batalla.html` (`eq`, `a`, `b`) y
cada integrante de `carrera.html` y `marcador.html` (`j`) puede llevar `f`: los **ids** de las fotos de sus
bailarinas (la foto no cabe en la configuración: está en Supabase, ver 4.10). Sin `f`, todo se ve como siempre.

Parámetros visibles (`?…`): `fondo=1` (fondo gris y píldora de estado) y `prueba=1` (no se conecta a TikTok),
que usa la vista previa del panel. Por compatibilidad, la ruleta acepta también `?ocultar=1` y `?sonido=0`.

### 4.3 Cómo aplica un widget los cambios en vivo

El hook `useWidget({ alConfig, alEvento })` (`src/hooks/useWidget.ts`) llama `alConfig(config)` al arrancar y,
si la URL tiene `w`, cada vez que llega una configuración nueva (`useConfigEnVivo`: Supabase Realtime). Cada widget
la aplica **sin recargarse**. Las reglas de cada uno viven en su `motor.ts` (TypeScript sin React, port línea a línea
del original); el componente solo pinta lo que el motor publica:

- **Ruleta:** si está girando, los premios nuevos esperan a que se vacíe la cola, para que el premio
  anunciado sea el mismo sobre el que se detuvo la rueda. El resto (regalo, giros, sonido…) cambia al instante.
  Sin giros en cola, el aviso se vuelve **letrero** («Envía una rosa 🌹 para girar», con `in`): con `oc` la ruleta
  se desvanece, pero el letrero queda visible. Si llega la misma configuración, el letrero no repite su animación.
  La **miniatura** (`img`) sale del Buscador de regalos; si el panel no la tiene, el widget usa la que manda TikTok
  con el primer regalo que llegue.
  **Dos estilos independientes:** `ruleta.css` (normal) y `ruleta-premium.css` (premium, con `pm: 1`); `Ruleta.tsx` pone
  en la página solo el que toca, así un cambio en uno no afecta al otro. La rueda premium se dibuja en `ruedaPremium.ts`.
  La amatista es fija; los metales, la letra y el resplandor salen de *Personalizar*.
- **Meta:** conserva el conteo. Si cambias la meta, manda la tuya; si no, se respeta la que se duplicó
  durante el LIVE. Solo vuelve a 0 si cambia el tipo de meta.
- **Alertas:** cambian al instante; las alertas que ya estaban en fila se muestran igual.
- **Acciones:** las reglas cambian al instante; lo que ya estaba en fila se muestra igual.
- **Carrera de regalos:** conserva los puntos (también si OBS recarga la fuente: se guardan en
  `live-tools:carrera:<w>`). Solo vuelven a 0 cuando cambia `ro` (botón *Reiniciar* o *Nueva ronda*).
  El reloj viaja como la **hora en que termina** (`src/nucleo/reloj.ts`, hook `useRondaReloj`), así el panel y OBS
  marcan lo mismo aunque el cambio tarde un momento o la fuente se recargue; *Iniciar/Pausar/Reiniciar* se suben a
  Supabase sin la espera habitual. En la vista previa, el reloj y la ronda llegan por mensaje (prop `sinRecargar` de
  `<TarjetaWidget>`) sin reiniciarla.
  Los regalos se asignan por ID; si ninguno coincide, por el nombre que manda TikTok. Si TikTok no manda el
  precio, vale lo puesto en «Monedas c/u». Con el reloj detenido no suman (opción en *Personalizar*); los
  combos que terminan hasta 3 s después del final sí cuentan.
- **Activador** (antes Marcador; mismo `marcador.html`, id `marcador` y guardado): misma lógica de la carrera (regalo por ID o, si no coincide, por nombre; precio × cantidad; reloj de
  `src/nucleo/reloj.ts`; tarjetas reusadas por id; puntos en `live-tools:marcador:<w>`), pero sin metas ni barras y con el
  reloj en una sección aparte arriba. A diferencia de la carrera, `sr` viene apagado: los regalos suman también antes de
  iniciar el reloj y en pausa. Pero **con el tiempo terminado no suma nada**, con o sin `sr` y también en la vista
  previa (solo los combos que cierran en los 3 s de gracia, como en la carrera), hasta reiniciar la ronda; es la única
  diferencia de reglas con la versión vieja (prueba en `src/widgets/activador/motor.test.ts`). Al terminar el tiempo,
  quien va primero queda destacado y los demás atenuados. Medidas con
  `--u: min(1vw, 4.5vh)`, así cabe en cualquier tamaño de fuente. Con `ta` (el panel siempre lo manda), cada regalo
  que cuenta deja a su integrante **activa** hasta `ahora + ta` (otro regalo vuelve a empezar la cuenta); las tarjetas
  van `.apagada` (gris) o `.activa` (brillo que late, «Activa · N s» y barra). Las horas de término se guardan con los
  puntos (`{ ro, p, a }`), así que si OBS recarga la fuente siguen activas; Reiniciar (`ro`) las apaga. Con `ps` = 0 no
  se ven los puntajes (ni el brillo de quien va primero), pero siguen sumando.
- **Cola de retos:** es el único caso en que los widgets **escriben** en Supabase (tabla `retos`): la ruleta y el
  tragamonedas llaman `agregar_reto` cuando ya se vio el resultado en pantalla (con reintentos, `mandarReto` en
  `src/nucleo/juego.ts`; nunca desde la vista previa), y `cola.html` lo hace con los retos por regalo (junta un combo hasta
  3 s de silencio). La cola se lee con `leer_retos` y Realtime (canal `retos-<cola>`), y además cada 30 s. El panel
  marca con `marcar_reto` / `vaciar_retos`, que piden el secreto. Pon la fuente una sola vez: abierta en dos
  programas, los retos por regalo entrarían dos veces.
- **Repertorio:** el widget cuenta las monedas de cada canción (en `live-tools:repertorio:<w>`); el panel manda cuál es
  la activa (`a`), cuáles están hechas (`h`) y el reinicio (`ro`). Los regalos solo van a la activa; al llegar a su
  meta queda «Sonando» y siguen sumando hasta que la persona pase a la siguiente. Se ven `mx` canciones a partir de la
  activa (cerca del final, también las anteriores).
- **Mensaje VIP destacado:** recuerda el último mensaje de cada una de las últimas 300 personas que escribieron (no solo
  los últimos 10: en un chat rápido, el de la persona VIP ya no estaría). Junta los regalos de cada persona hasta 2,5 s
  de silencio y recién entonces compara con `um`. Si llega otro VIP mientras se muestra uno, espera en fila (máximo 5).
  `lp` y `pr` son órdenes: cuentan cuando cambian, así que al abrir la fuente no se repiten.
- **Tragamonedas:** cada rodillo es una tira de celdas que se desplaza con `translateY` en porcentaje de la propia tira;
  al girar se arma [vecinos del actual, textos al azar, vecinos del resultado] y frenan a los 1,8 s, 2,5 s y 3,2 s.
  Los giros hacen fila como en la ruleta; `pr` (Probar en OBS) también cuenta solo cuando cambia.
- **Batalla de regalos:** conserva los puntos (también al recargar OBS: clave `live-tools:batalla:<w>`) y solo
  los pone en 0 cuando cambia `ro` (botón *Reiniciar batalla*, que se sube a Supabase sin espera). La parte del
  equipo A es A / (A + B); en pantalla la barra queda entre 4 % y 96 % para que siempre se vean los dos lados.
  Con cronómetro (`cr` = 1) solo cuentan los regalos con el reloj en marcha, más 3 s de gracia al final (los combos se
  cuentan ~2 s tarde). Pasada la gracia, el widget guarda el resultado de esa ronda (`[ro, ganador]`, -1 = empate) en
  `live-tools:batalla-victorias:<w>`: una recarga no lo cuenta dos veces. Victorias = rondas ganadas; racha = rondas
  seguidas del último ganador (un empate no suma ni la corta). Solo el widget ve los puntos, así que el panel no muestra
  las victorias: solo las pone en 0 cambiando `rv` (si la ronda ya terminó, también empieza otra, para que el widget no
  vuelva a contarla). Sin `cr` (URLs viejas) la batalla funciona como antes.
  Un regalo cuenta para el equipo cuyo ID coincide; si TikTok no manda el precio, vale «Monedas por regalo».
- **Barra de activación:** a cada persona se la reconoce por el id de su cuenta (`uid` del evento de regalo; las
  pruebas del panel no lo traen y se usa el nombre). La ronda se guarda en `live-tools:activacion:<w>`: monedas de los
  4 equipos y, por persona, `[clave, nombre, equipo, aportes por equipo]` (máx. 5.000 personas). Se llevan siempre los 4
  equipos: si el panel quita uno a mitad de ronda, sus monedas y su gente vuelven al ponerlo otra vez (mientras tanto,
  quien estaba en él no suma hasta unirse a otro). Precio de un regalo: el que manda TikTok, si no las «Monedas del
  activador» (solo para el activador), si no el del Buscador de regalos (`pr`), si no 1. Las monedas cuentan con el
  reloj en marcha y 3 s de gracia; pasada la gracia nadie se une ni suma hasta la ronda siguiente. Ancho de cada
  cuadrante = monedas del equipo / total (mínimo 3 % si tiene monedas; sin monedas en total, todos iguales).
- **Duelo VS:** usa el MISMO motor de la Barra de activación (`crearMotorBarraActivacion('live-tools:duelo:')`), con su
  propia clave de guardado y solo 2 equipos. Lo propio está en `faseDuelo` (src/widgets/duelo/motor.ts): `juego` (con
  `am`, en marcha o en pausa, `perdedor` = quien va perdiendo y su mitad ya lleva el efecto; empatadas, nadie) →
  `conteo` (los 3 s de gracia; sigue atrapada quien va perdiendo) → `atrapada` (final: quien perdió se queda con el
  efecto y su cartel; la otra, la luz de victoria) o `empate`. Al liberarse, el efecto se va en 0,7 s (`SALIDA_MS`) y,
  al volver a quedar atrapada, entra otra vez desde el principio. Con `azar`, el efecto sale de la ronda (`ro`): el mismo en el
  panel y en OBS, y una recarga no lo cambia. El efecto suena solo si el widget vio el paso de `conteo` a `atrapada`
  (al recargar OBS con la ronda ya terminada, aparece sin sonar). Los efectos de respaldo son SVG y CSS (Efectos.tsx, efectos.css),
  sin imágenes ni `color-mix` (los colores de cada equipo se calculan en TypeScript).
- **Duelo VS, efectos con luz** (2026-12-30, `src/widgets/duelo/luz/`): un lienzo WebGL2 sin librerías pinta las dos
  mitades. Cada efecto describe su superficie (color base, normal, oclusión, sombra, grosor, profundidad, objeto) e
  `iluminar()` (comun.ts) suma los pases de luz. Lo fijo (cristales, hilos, normales) se calcula una vez por tamaño. El
  widget es una capa transparente y no puede leer la cámara: los reflejos y la refracción son de un estudio inventado. Si
  va lento, baja la resolución (864 → 648 → 486 → 360 px de lado corto); sin gráfica, si se pierde el contexto o si ni así
  alcanza, vuelve a Efectos.tsx. Capturas, un pase suelto o un segundo concreto: `node pruebas/herramientas/duelo.mjs`.
- **Duelo VS, rondas** (2026-12-30, `serie.ts`, con pruebas): solo el widget sabe quién gana cada ronda, así que lleva la
  cuenta y la guarda en su navegador (`live-tools:duelo-serie:<w>`). Empieza de cero con «Reiniciar duelo», al cambiar la
  cantidad de rondas o las bailarinas, y en la ronda que sigue a una serie ganada. Un empate se vuelve a jugar. El
  resultado de cada ronda lleva además `sg` (quién ganó la serie, -1 = nadie aún): el Torneo espera a que haya ganadora
  de la serie. En la Liga de la semana cada ronda sigue contando por separado.
- **Jefe del LIVE:** usa el mismo reloj que la carrera (`src/nucleo/reloj.ts`) y el mismo reinicio por `ro`. Cada like
  quita `dl` de vida y cada regalo `(precio × cantidad) × dr` (sin precio, el precio es `v`). La vida no baja de 0:
  al llegar a 0 el jefe queda vencido, el reloj del widget se congela en lo que sobró y los ataques siguientes no
  cuentan. El daño se guarda en `live-tools:jefe:<w>` (una recarga de OBS no cura al jefe). El panel no ve la
  vida: si el chat gana antes, OBS muestra la victoria aunque en el panel el reloj siga.
  **El monstruo** (SVG de diseño propio, sin texto) solo dibuja: no cambia ninguna regla. Hay cinco
  (`src/widgets/jefe/monstruos/catalogo.ts`, clave `mo`; sin `mo` sale la bestia, así la configuración de quien no
  elige queda igual que antes): `Monstruo.tsx` + `monstruo.css` son el marco común (capas de movimiento, destello,
  chispa, humo, zetas, monedas y estrellas) y cada monstruo es un `DibujoMonstruo` en `monstruos/<Nombre>.tsx`
  (cuerpo con sus caras y su daño, piezas que caen, silueta y puntos de referencia; ver `monstruos/comun.tsx`) con
  sus estilos en `monstruos.css` bajo `[data-tipo]`. Reglas de dibujo: cuerpo centrado en x = 100, suelo en
  y ≈ 190 y el núcleo dorado siempre en (100, 140), de donde salen las monedas. Todos comparten etapas y caras.
  Etapa según la vida que queda: 1 (> 75 %) confiado, 2 (> 50 %) molesto con grietas, 3 (> 25 %) herido,
  4 mareado (ojos en espiral, humo); vencido = K.O. Lo propio: **Gelatón** se aplasta y deja un charco; **bestia**
  pierde los cuernos (ojo morado, curita); **gólem** se parte el hombro y le caen piedritas, con runas en el color
  del estilo; **dragón** echa humo y brasas, se le rasga el ala y se le parte un cuerno, y se ríe con fuego en la
  garganta; **rey del abismo** flota con un aura de fuego oscuro, se le apaga un orbe, se le parte un cuerno y al
  vencerlo se le cae la corona. La cara la manda la fase (pausa = dormido, escapó = risa); peleando, cada golpe le
  pone cara de **dolor** durante `DOLOR_MS` (0,6 s) y luego vuelve la de su etapa, así se nota aunque el golpe sea
  pequeño (la etapa solo cambia cada 25 % de vida). Cada golpe reinicia su animación con
  `sacudidas`; `golpeFuerte` (regalo) la hace más grande. El oro sigue al estilo del widget (`--activo`,
  `--borde-color`). La escena se acomoda a la forma de la fuente con `@media (max-aspect-ratio: 5/2)`: franja con
  `--u: 1vw` (la placa igual que antes) o escenario con `--u` = el menor entre ancho y alto. «Forma de la fuente
  en OBS» del panel (ajuste `forma`, no va al widget) solo cambia la vista previa y el tamaño sugerido. La tarjeta
  «Monstruo» del panel (ajuste `monstruo`) muestra los cinco con su dibujo real en el color del estilo.
- **Subathon:** el panel lleva el **reloj base** `t` y `ex`, el total que agregó con «+5 min»; el widget lleva lo que
  suma el público y aplica cada «+5 min» nuevo (la diferencia entre `ex` y lo ya visto). Tiempo que queda = reloj
  base + lo sumado, sin pasar nunca de `cap`. El reloj base puede quedar negativo (lo sostiene lo sumado), por eso
  el subathon no usa `leerReloj`. El público suma con el reloj en marcha o en pausa; «+5 min» suma siempre (incluso
  revive un reloj en 0). Lo sumado se guarda en `live-tools:subathon:<w>`. El panel no ve lo que suma el chat: su
  reloj marca igual o menos que el de OBS.
  El **subathon extensible** (`extensible.html`, vista `extensible`) es el mismo widget con meta (`mt`): las monedas
  de regalos (con el reloj en marcha o en pausa) llenan una barra y, hasta cumplirla, nada suma tiempo; desde ahí,
  regalos y likes suman como en el subathon. Las monedas juntadas se guardan con lo sumado (`m`) y vuelven a 0 al
  reiniciar. Las dos vistas del panel salen de la misma fábrica (`crearVista` en `src/panel/vistas/subathon/index.ts`).
- **Bóveda dorada:** el progreso lo cuenta el widget (precio × cantidad de cada regalo; sin precio, `v`) y se guarda en
  `live-tools:boveda:<w>` junto con si está abierta. El panel manda órdenes: `ro` nueva = cerrar y volver a 0;
  `ab = 1` = abrir aunque no se llegue a la meta. El texto secreto **no se escribe en la página** hasta que se abre.
  Ojo: viaja en la configuración (Supabase y URL), así que quien tenga la URL del widget podría leerlo; no es un
  secreto criptográfico, solo está oculto en pantalla. El panel no ve el progreso.
- **Trono:** cada persona tiene una «jugada» abierta que se cierra tras **3 s sin regalos suyos**; recién entonces se
  compara con el rey. Así se cuenta el combo completo aunque el rastreador lo entregue en dos partes (lo que llevaba a
  los 2 s y lo que faltaba al final). Modo `combo`: vale la jugada; modo `total`: lo acumulado por esa persona en la
  sesión. Hay que **superar** al rey (empatar no basta) y llegar a `min`. Mientras una jugada abierta ya supera al
  rey, se ve «Fulano desafía el trono…». Si dos jugadas se cierran casi juntas, hay un solo cambio de rey. Las personas
  se distinguen por su nombre visible. Rey y totales en `live-tools:trono:<w>`; cambiar de modo deja el trono libre.
  Las medidas del CSS usan `--u` = el menor entre 1 % del ancho y 2,2 % del alto, así la insignia cabe en cualquier
  tamaño de fuente.

- **Registro de bailarinas** (`registro.html`, invisible): reglas en `src/widgets/registro/motor.ts` (con pruebas en
  `motor.test.ts`). Ver [4.10](#410-bailarinas-registro-palomitas-y-registro-de-regalos).

El widget guarda una copia de la última configuración en su navegador (`localStorage`, clave
`live-tools:widget:<w>`): si al abrir OBS Supabase no responde, arranca con esa copia.

### 4.4 Eventos normalizados

Euler Stream entrega los mensajes de TikTok (`WebcastGiftMessage`, `WebcastLikeMessage`…).
`src/nucleo/eventos.ts` los convierte en objetos simples (sus interfaces están en `src/tipos/eventos.ts`), y
**los widgets y el panel solo conocen esta forma**:

```js
{ tipo: 'regalo', usuario, uid, giftId, nombre, cantidad, diamantes, imagen }   // uid = id de la cuenta de TikTok
{ tipo: 'like', usuario, cantidad, total, propios }
{ tipo: 'follow', usuario }
{ tipo: 'share', usuario }
{ tipo: 'chat', usuario, texto }
{ tipo: 'espectadores', cantidad }
```

Si algún día cambia la fuente de datos, solo hay que tocar `normalizar` y `crearRastreadorRegalos`.

> **TikTok no siempre manda los detalles del regalo** (`giftDetails`). Cuando los manda, `nombre` llega
> en inglés (“Rose”); cuando no, `nombre` llega vacío y `diamantes` en 0. **El `giftId` sí llega siempre**,
> y por eso todo se identifica por ID.

> **TikTok tampoco entrega todos los mensajes de likes**: cuando llegan muchos, manda solo una parte, y sumar
> `likeCount` se quedaba corto (una meta de 5.000 se llenaba con 13.000 likes en TikTok). Cada mensaje trae
> `totalLikeCount`, el contador que se ve en TikTok, así que `crearContadorLikes` (en `src/nucleo/contadorLikes.ts`) pone en
> `cantidad` lo que subió ese total desde el mensaje anterior. Así se cuentan también los likes que no llegaron
> y los de un corte de conexión. El primer mensaje solo cuenta su `likeCount` (el total incluye los likes de
> antes de abrir el widget); tras reconectar, un total menor = LIVE nuevo. `propios` es lo que dio esa persona
> (lo muestra la lista de Actividad). Metas, jefe, subathon y el contador del panel usan `cantidad`.

### 4.5 Regalos en combo y regalos sueltos

- Un regalo **en combo** (la rosa) llega muchas veces mientras dura la racha (`repeatEnd = 0`) y una
  última vez al terminar (`repeatEnd = 1`), con la cantidad total.
- Un regalo **suelto** (el capibara) llega **una sola vez**, con `repeatEnd = 0`.

Como TikTok no siempre dice de qué tipo es, `crearRastreadorRegalos` (en `src/nucleo/rastreadorRegalos.ts`) hace esto:

1. Cada mensaje de un mismo usuario + regalo + grupo reinicia una espera de **2 segundos** (`ESPERA_RACHA_MS`).
2. Si la espera se cumple sin mensajes nuevos, **cuenta lo acumulado** (así un regalo suelto se cuenta a los ~2 s).
3. Si después llega el fin de racha, **solo suma lo que faltaba**: un combo nunca se cuenta doble.
4. En una racha la cantidad solo crece. Si el mismo regalo vuelve a llegar con una cantidad que **ya se contó**
   (por ejemplo, la misma persona envía dos capibaras seguidos), es un **regalo nuevo** y se cuenta aparte.

El mismo rastreador lo usan los widgets y el panel.

### 4.6 Conexión y reintentos

`conectarTikTok` (en `src/nucleo/euler.ts`; los widgets lo usan con el hook `useTikTokLive` y el panel desde
`src/panel/estado/envivo.ts`) abre el WebSocket de Euler Stream y decide qué hacer cuando se cierra, según el
código de cierre (tabla `CIERRES`):

| Código | Significado | Qué hace |
|---|---|---|
| 4401 | Clave inválida | Se detiene y avisa (con un permiso temporal, pide otro con la espera de 4404) |
| 4400 / 4403 | Usuario inválido / sin permiso | Se detiene y avisa |
| 4404 | La cuenta no está en vivo | Reintenta cada **1 min** los 10 primeros intentos, cada 2 min los 10 siguientes y luego cada **5 min** (`esperaSinLive`) |
| 4005 | Terminó el LIVE | Igual que 4404, empezando de nuevo en 1 min |
| 4429 | Límite de conexiones o solicitudes | Igual que 4404 |
| 4555 | Se cumplieron 8 h de conexión | Reconecta en 2 s |
| 4006 | No llegó ningún evento en 5 min | Reconecta en 5 s |
| 4500 | TikTok cerró la conexión | Reconecta en 5 s |
| 4556 / 4557 | No se pudieron leer los eventos / los datos de la sala (lo típico cuando TikTok oculta el LIVE en la región del servidor) | Reintenta en 30 s. Si se repite, usa el [puente local](#421-puente-local-eventos-desde-tu-pc) |
| 4410 | El puente local no acepta la página (origen) | Se detiene y avisa |
| 1006 con el puente | No responde el puente local (ventana cerrada) | Lo dice claro y reintenta con espera creciente |
| Otro | Corte inesperado | Reintenta con espera creciente (3 s → 1 min); el mensaje muestra el motivo si viene |

La espera creciente cuida el límite del plan gratuito (1.500 solicitudes al día): cada widget abierto en OBS y el
panel reintentan por separado, y a uno por minuto un solo widget olvidado hacía 1.440 intentos al día; ahora, unos 300.
A cambio, si OBS llevaba más de media hora abierto sin LIVE, un widget puede tardar hasta 5 min en conectarse: **recarga
la fuente** (o abre OBS poco antes de empezar) y se conecta enseguida. Con el puente local sigue en 1 min.

### 4.7 Vista previa y pruebas

La vista previa de cada tarjeta es un `<iframe>` con el widget real en modo `prueba=1`. Los botones de prueba
le mandan **eventos normalizados** por `postMessage` (`{ tipo: 'simular', evento }`), y el widget los procesa igual
que uno real. Los cambios de estilo llegan con `{ tipo: 'tema', est }` y las órdenes de juego con
`{ tipo: 'config', config }`, sin recargar la vista previa. El widget
responde con su estado (por ejemplo, “Modo prueba”), que el panel muestra junto al punto verde o naranja.
Los mensajes solo se aceptan si vienen del mismo origen.

> **Ojo: la vista previa es más permisiva que el LIVE.** En modo prueba, el subathon, la carrera, el marcador, la
> batalla, la barra de activación y el jefe cuentan los eventos aunque el reloj esté detenido (el marcador, no con el
> tiempo terminado), y la vista previa nunca
> se conecta a TikTok. Que una prueba funcione confirma la lógica del widget, pero no la conexión de la fuente en
> OBS / LIVE Studio (cuenta, clave, versión cargada). Para eso, ver la [sección 12](#12-solución-de-problemas).

### 4.8 El panel por dentro

| Archivo | Responsabilidad |
|---|---|
| `src/panel/main.tsx` | Arranque: carga lo guardado, importa URLs viejas de la ruleta, inicia los cambios en vivo y la conexión automática, y monta `<App>` |
| `src/panel/App.tsx`, `src/panel/layout/` | Riel, menú desplegable (en celular, cajón con las categorías arriba), barra superior (con la textura estática) y la vista actual con su cabecera |
| `src/panel/rutas.ts` + `useRuta.ts` | **Mapa del panel** (categorías → grupos → vistas) y navegación por `#/id-de-vista`. Agregar una función empieza aquí |
| `src/panel/estado/almacen.ts` | El estado del panel (Zustand + Immer), guardado en el navegador con **la misma clave y la misma forma de antes** (`localStorage`, `panel-live`): conexión, ajustes de cada widget, catálogo de regalos, estilos, identificadores y secreto de Supabase. Une lo que guardan otras pestañas |
| `src/panel/estado/copia.ts` | Copia de seguridad (Ajustes → Copia de seguridad): arma, revisa y restaura el archivo `.json` con todo el estado del panel, claves incluidas |
| `src/panel/estado/cuenta.ts`, `fusionar.ts` | La cuenta: sesión, guardado automático de todo el panel y unión de los cambios de dos ordenadores (ver 8.5) |
| `src/panel/estado/sincronizar.ts` | Cambios en vivo: cada vista registra al cargarse la configuración de su widget (una función **pura** del estado); al cambiar algo, la sube a Supabase 0,6 s después del último cambio; las órdenes de juego (`subir`) van de inmediato; si falla, reintenta (5 s → 1 min) |
| `src/panel/estado/envivo.ts` | Conexión del panel al LIVE (un servicio fuera de React) y sus hooks: `useEnVivo`, `useEnVivoAcompasado` (repinta como mucho cada N ms) y `useConexionEnVivo` |
| `src/panel/componentes/` | `ui.tsx` (`Tarjeta`, `Campo`, `Casilla`, `Deslizador`, `Segmentado`, `Nota`, `Aviso`…), `TarjetaWidget.tsx` (URL, estado de los cambios en vivo, pruebas y vista previa), `EditorEstilo.tsx` y `piezasJuego.tsx` (reloj de la ronda, duración, lista de regalos) |
| `src/panel/vistas/<vista>/` | Una carpeta por vista: `config.ts` (valores por defecto, configuración del widget y validación), `Vista*.tsx` (la interfaz) e `index.ts` (id, título y descripción) |
| `src/nucleo/tema.ts` | **Estilo de los widgets** (compartido con los widgets): presets, `normalizarTema`, `aplicarTema` (variables CSS) y `paletaRuleta` (colores del canvas) |

**Ciclo de vida de una vista.** React monta la vista al entrar y la desmonta al salir. Las suscripciones
(almacén, conexión, temporizadores) viven en hooks con su limpieza, así que al salir no queda nada colgado.

**Estilo de los widgets.** Cada widget tiene el suyo y se edita en su desplegable *Personalizar*
(`<EditorEstilo id>`, al final de `personalizar` de cada vista). Se guarda en `temasPropios[id]`; un widget que
nunca se personalizó usa el estilo base (`tema`). `temaDe(estado, id)` da el que corresponde y `sincronizar`
lo agrega a la configuración del widget con la clave `est`, así que viaja igual que el resto (en la URL o por
Supabase). En el widget, `useWidget` llama `aplicarTema(est)` antes de entregar la configuración: escribe las
variables CSS (`--cristal-oscuro`, `--filo-oro`, `--borde-ancho`, `--resplandor`, `--fuente`, `--mayus`…) y avisa
con el evento `tema-aplicado`, que la ruleta usa para redibujar el canvas. La vista previa de la tarjeta recibe
cada cambio de estilo con `postMessage({ tipo: 'tema', est })`, sin recargarse. Para agregar un preset: una
entrada en `PRESETS` de `src/nucleo/tema.ts` y su muestra `.muestra-<id>` en `src/estilos/panel.css`.

**Diseño ÁUREA NETWORK en Tailwind.** Los tokens del sistema de diseño (carbón `#0F0F12`, oro `#D4AF37`, cristal
obsidiana, escala φ, tipografía) están en `src/estilos/aurea.css` como variables CSS y como tema de Tailwind
(`@theme`: `bg-carbon`, `text-oro`, `bg-cristal-obsidiana`, `rounded-aurea`…). El CSS propio de cada widget se
conservó tal cual, junto a su componente.

**Diseño del panel: «Estudio Áureo».** El panel (solo el panel: los widgets conservan su CSS) es una consola
de transmisión de lujo con aire Art Déco, hecha con los mismos tokens ÁUREA:
- **Fondo:** un enrejado dorado fijo (la textura estática, ver abajo) con luz cálida desde arriba; la barra, el
  riel y el menú muestran el mismo enrejado con más velo (clases `marco` / `marco-hondo`), como vidrios ahumados.
- **Tarjetas** de cristal oscuro con un filo de oro que se desvanece; títulos con rombo y línea fina.
- **Cabecera de cada vista:** ceja «Categoría · Grupo», título en oro claro y un sol naciente Art Déco.
- **Tarjeta de widget:** la URL en una bandeja tipo barra de direcciones (Copy URL en oro), la vista previa en un
  **monitor** con esquinas de visor de cámara y su proporción (9 : 16, 16 : 5, 16 : 9), y la consola de pruebas.
- **Controles:** casillas como interruptores dorados, deslizadores con perilla de oro, segmentados en bandeja,
  campos hundidos con anillo dorado al enfocar; URLs e IDs en JetBrains Mono.
- **Movimiento** discreto (entrada de las tarjetas, latido del punto LIVE), apagado si el sistema pide reducirlo.

Todo vive en `src/estilos/panel.css` con **las mismas clases de siempre** (las vistas no cambiaron). Regla: el
texto que se agrega solo por diseño va en `content` de CSS (la ceja sale de `data-ceja`; «Vista previa» y
«Consola de pruebas», del CSS), así el texto de las vistas sigue siendo el mismo.

**Textura estática.** Un patrón que **no se mueve** aunque el contenido se desplace (`background-attachment:
fixed`; utilidades `textura-estatica` y `textura-ventana` en `src/estilos/textura.css`). El panel la usa en el
riel, el menú, la barra superior y el fondo de detrás de las tarjetas, con su propio dibujo: el enrejado Art Déco
(variables `--textura-*` en la sección 2 de `panel.css`; si se borran, vuelven los cuadros de prueba). En cada
widget se activa con la casilla «Textura estática» de *Personalizar* (clave `est.tx`, apagada por defecto): las
placas de cristal se vuelven ventanas a un patrón de cuadros morados y rosados (de prueba).

**Textos seguros.** React inserta los textos como texto (no se usa `dangerouslySetInnerHTML` en ningún lado):
es seguro mostrar nombres y mensajes del chat que vienen de TikTok.

### 4.9 Catálogo de regalos y cambios de código

- Cada regalo que llega mientras el panel está conectado se anota en el catálogo (`regalos` en
  `src/panel/estado/almacen.ts`): ID, nombre de TikTok,
  nombre propio, precio, veces, primera y última vez.
- **Nombre:** si TikTok manda el nombre del regalo (en inglés, por ejemplo “Rose”), queda puesto en el campo
  desde que llega. Puedes escribir otro (se guarda como nombre propio y debajo se recuerda el de TikTok);
  si borras el campo, vuelve el de TikTok. Si TikTok no manda el nombre, el campo queda vacío para escribirlo.
- **Eventos en vivo** muestra los regalos con este mismo nombre (el tuyo, si le pusiste uno).
- La lista se guarda en el navegador y **continúa en cada LIVE**. Con **Conectar automáticamente**, el panel
  se conecta solo al abrirse.
- **Si un regalo cambia de código:**
  - si TikTok manda el mismo **nombre y precio** que un regalo guardado, el código se reescribe solo
    (el nombre se compara con el de TikTok y con el que le hayas puesto, así que renombrar no lo impide);
  - si coincide el nombre pero el precio es desconocido o distinto, el panel **pregunta**. Hay regalos distintos
    con el mismo nombre (por ejemplo, dos “Candy Bouquet” de 249 y 349 monedas);
  - si la persona le pone a un código nuevo un nombre que ya existe, el panel ofrece unirlos;
  - al unir, se suman las veces, se guarda el código anterior (`antes: …`) y, si alguna ruleta (normal o premium)
    usaba el código viejo, se actualiza y el cambio llega solo a esa ruleta en OBS.

---

### 4.10 Bailarinas: registro, palomitas y registro de regalos

Pedido del 2026-11-24: registrar a las bailarinas una sola vez, elegirlas en los juegos con una palomita y llevar la
cuenta de los regalos que recibe cada una.

**Dónde se guardan.** En los ajustes del widget `registro` (`widgets.registro.bailarinas` en el `localStorage` del
panel): `id`, `nombre`, `color`, `foto` (la imagen ya recortada, para el panel), `fotoId` (su id en Supabase),
`fotoSubida` y `activa`. Hasta el 2026-12-14 cada una tenía además su regalo activador (`giftId`, `regalo`, `valor`):
con los números de las competencias quedó obsoleto y se quitó (en datos viejos esas claves se ignoran). Las funciones comunes están en `src/panel/datos/bailarinas.ts`.

**Fotos.** `src/panel/componentes/EditorFoto.tsx` recorta en el navegador a 320 × 320 (WebP, o JPEG) con arrastrar,
acercar, girar y brillo; la original nunca sale del navegador. La foto recortada se sube a Supabase (`guardar_foto`,
con el secreto) con un id nuevo cada vez (así ninguna copia queda vieja) y la anterior se borra. Los widgets solo reciben
los ids (`f`) y la buscan con `src/nucleo/fotos.ts`: primero en su `localStorage` (`live-tools:foto:<id>`, donde el panel
la deja: la vista previa la ve al instante) y si no, en Supabase (`leer_fotos`); `src/componentes/Fotos.tsx` la pinta
dentro del círculo de cada equipo (con varias bailarinas, una franja por cada una). Si una foto no se pudo subir,
el panel la vuelve a subir al abrir *Bailarinas → Registro* (un punto rojo en la foto avisa).

**Palomitas en los juegos** (`SelectorBailarinas` en `src/panel/componentes/Bailarinas.tsx`; si no hay bailarinas, no se
muestra y los juegos quedan como antes). El equipo o integrante guarda solo los ids (`bailarinas` o `bailarina`); al
armar la configuración, `completarParticipante` pone sus datos:

- **Con una bailarina**, el equipo ES ella: nombre, color y foto (se editan en *Bailarinas*, y un cambio ahí cambia en
  todos los juegos). En la Subasta, la canción conserva **su propio regalo**.
- **Con varias** (batalla por equipos, por ejemplo), el equipo toma como nombre los de todas («Ana y Bea») y el color de
  la primera, y conserva su propio regalo (solo cuenta en la Subasta).
- **Carrera y activador**: una columna «En la carrera» / «En el activador». Marcar a una bailarina ocupa el primer
  integrante que siga con su nombre de fábrica («Integrante 3») o agrega uno (hasta 6); la meta se sigue poniendo en la
  fila. Desde el 2026-12-14 la fila muestra su **número** ([4.17](#417-competencias-con-números)) y un integrante sin
  bailarina no juega.

**El registro de regalos** (`registro.html`, invisible; reglas en `src/widgets/registro/motor.ts`, elegidas por el
usuario: «activación de todo el LIVE»). **Desde el 2026-12-14 se une por número** (ver [4.17](#417-competencias-con-números)):
quien escribe el número de una con una competencia en curso queda con ella y todos sus regalos se le anotan. Las
bailarinas ya no tienen activador; lo que sigue vale para los equipos de la Subasta de canciones.

- Quien envía el **regalo de una canción de la Subasta** queda con todas, y cada regalo suyo se **reparte en partes iguales**
  (una fila por bailarina con su parte, 4 decimales). Ese regalo solo une gente mientras el juego no haya terminado
  (`sr`; en «Listo», en marcha y en pausa sí). Lo que ya estaba unido sigue repartiendo.
- Quien no ha activado a ninguna no se anota. A la persona se la reconoce por su cuenta (`uid`) y, si no viene, por el apodo.
- Precio: el de TikTok; si no, el del equipo cuando es ese regalo; si no, el del Buscador (`pr`); si no, 1.
- **Un LIVE = una sesión**: tras 2 horas sin regalos (o con **Empezar un LIVE nuevo**, `ro`) empieza otra y nadie sigue
  con nadie. En pausa (`ac` = 0) no se anota nada.
- Lo anotado espera en una fila guardada en el navegador de OBS (`live-tools:registro:<w>`, máx. 5.000) y se manda en
  tandas de hasta 200 cada 1,5 s (`anotar_regalos`); si falla, reintenta (2 s → 1 min). Cada fila tiene su id: un
  reintento nunca la repite. **Va una sola vez**: abierta en dos lugares, cada regalo se anotaría dos veces. En la vista
  previa (`?prueba=1`) se ve lo que anotaría, pero no manda nada.

**Historial** (`src/panel/vistas/historial/`): `leer_sesiones` (los LIVE con su total) y `leer_registro` (las filas de
los LIVE marcados, hasta 31 a la vez). Las cuentas están en `datos.ts` (con pruebas) y el Excel lo arma
`src/panel/utiles/xlsx.ts` sin librerías (un ZIP sin comprimir con los XML de Office; fechas de verdad, títulos fijos con
filtro). Probado en Excel y con openpyxl.

### 4.11 Módulos de los juegos y Hora feliz

Pedido del 2026-11-24: en vez de un widget nuevo por cada idea, los juegos que ya existen ganan opciones («sistema
modular»). Las reglas comunes están en `src/nucleo/conteo.ts` (con pruebas en `conteo.test.ts`) y lo del panel en
`src/panel/datos/modulos.ts` y `src/panel/componentes/Modulos.tsx` («Cómo se juega», dentro del *Personalizar* de cada juego).
Los ajustes nuevos son opcionales: sin tocarlos, la configuración y lo guardado quedan igual que antes (la paridad con
la versión vieja sigue pasando).

- **Qué suma** (Batalla, Barra de activación, Duelo VS): *Solo regalos* (como siempre) · *Regalos + tap tap* (los likes
  de quien ya está en un equipo también suman: cada `lx` likes = 1 moneda; los sueltos se juntan) · *Solo tap tap*
  (1 like = 1 punto; los regalos no suman, el activador sí une). Los likes de un mensaje se le anotan completos a quien lo
  mandó: TikTok no entrega todos los mensajes de likes, pero cada uno trae lo que subió el total, así que repartirlo así
  queda proporcional a lo que da cada equipo.
- **Unirse escribiendo en el chat**: con likes es obligatorio (quien solo da tap tap no tiene otra forma de elegir).
  Cada equipo tiene sus palabras (`k`): su letra, su número, su nombre y el de sus bailarinas; vale el mensaje exacto o
  que empiece con la palabra, sin importar mayúsculas, tildes ni emojis («ana 💖»). Se reconoce a la persona por su
  cuenta (`uid`): desde este día los eventos de chat y de likes también lo traen.
- **Batalla: cómo suma un regalo**: *Al equipo de ese regalo* (como siempre) o *Activador y luego cualquier regalo*
  (como la Barra de activación; los regalos sin precio valen el del Buscador). Quién está en cada equipo se guarda con
  los puntos (`per`).
- **Hora feliz** (Juegos → Potenciadores): `hf = {x, h}` se agrega a TODOS los juegos que cuentan regalos (carrera,
  marcador, batalla, activación, duelo, jefe, bóveda, subathon y extensible, repertorio) y cada uno multiplica lo que
  suma mientras `ahora < h`. Al empezarla o terminarla se sube ya a los widgets que tienen su URL copiada (no se crean
  identificadores nuevos). El Registro de bailarinas sigue anotando las monedas reales.
- **Racha** (`hora-feliz.html`, reglas en `src/widgets/horafeliz/motor.ts`): cuenta regalos seguidos (por cantidad)
  mientras no pasen más de `rs` segundos sin ninguno; se ve desde `rm`; al terminar anuncia «¡Racha de N!» y guarda el
  récord en el navegador de OBS (`live-tools:hora-feliz:<w>`).

### 4.12 Al terminar: corona, castigo y Torneo por llaves

Fase 2 del plan del 2026-11-24. Reglas en `src/nucleo/final.ts` (con pruebas) y el componente común
`src/componentes/FinalJuego.tsx` (+ `finalJuego.css`); en el panel, «Al terminar» dentro del *Personalizar* de la Batalla
(solo con cronómetro), la Barra de activación y el Duelo VS (`panel/componentes/OpcionesFinal.tsx`, claves en
`panel/datos/modulos.ts` → `claveFinal`).

- **Corona** (`co`): al terminar, la ganadora lleva una corona sobre su círculo (mide con unidades de contenedor, `cqw`).
- **Ruleta de castigos** (`cs`, hasta 8): cuando la ronda termina del todo (pasada la gracia), gira sola para el último
  lugar (con empate abajo, nadie) y muestra el castigo 12 s. El castigo sale de la ronda (`castigoDeRonda`): el mismo en la
  vista previa y en OBS. Solo gira si se VIO terminar la ronda (al recargar OBS después, no vuelve a salir). Con `rc`
  (id de la Cola de retos), se manda allá una vez por ronda (`unaVezPorRonda`, guardado en el navegador de OBS).
- **Resultado de cada ronda**: todo widget con `w` anota quién ganó en Supabase (`anotar_resultado`, tabla `resultados`,
  `supabase/resultados.sql`), una vez por ronda y con reintentos. Nunca desde la vista previa.
- **Torneo por llaves** (`src/panel/vistas/torneo/`, cuadro en `cuadro.ts` con pruebas): el cruce i de la primera ronda
  enfrenta al lugar i con el lugar tamaño − 1 − i (los pases libres nunca quedan juntos); `propagar` lleva a cada ganadora
  al cruce siguiente y borra lo que dependía de una ganadora corregida. «Jugar este duelo» escribe las dos bailarinas en
  los equipos del Duelo VS, le da una ronda nueva y guarda esa ronda en el cruce; mientras hay un cruce en juego, la vista
  lee `leer_resultados` cada 4 s y toma el primer resultado con ronda ≥ la del cruce (sirve aunque se haya pulsado «Nueva
  ronda»). Empate: hay que repetir o elegir a mano.

### 4.13 Bailarinas en pantalla, créditos y resumen del LIVE

Fase 3 del plan del 2026-11-24. Las tres usan lo que ya anota el widget invisible `registro.html` (ver 4.10): no
cuentan nada por su cuenta, así que siempre coinciden con el historial y el Excel.

- **Un solo widget, dos modos** (`src/widgets/pantalla/`, página `pantalla.html`): `mo = 'ta'` tarjetas
  (`Tarjetas.tsx`) o `mo = 'cr'` créditos (`Creditos.tsx`). En el panel son dos vistas de la misma fábrica
  (`src/panel/vistas/pantalla/`, ids `pantalla` y `creditos`), cada una con su URL y sus ajustes. Claves en
  `src/widgets/pantalla/config.ts`; cuentas puras en `motor.ts` (con pruebas).
- **De dónde salen los datos**: el widget **no se conecta al LIVE** (`useWidget({ conLive: false })`, así no gasta el
  límite de conexiones de Euler). Lee cada 4 s (tarjetas) o 30 s (créditos) `leer_pantalla(registro, personas)`
  (`supabase/pantalla.sql`): el LIVE del último regalo anotado, con el total, las personas y los mayores apoyos de cada
  bailarina. **No pide el secreto** (es lo mismo que se ve en pantalla; no devuelve horas, regalos ni ids de cuentas), solo
  el id del registro (`rg` en la configuración). Si Supabase falla, se queda con lo último que leyó.
- **Cuándo vuelve a 0**: con «Empezar un LIVE nuevo» (el registro guarda la hora, `rondaHora`, y estos widgets la
  reciben como `dsd`: un LIVE cuyo último regalo es anterior no cuenta) o tras 2 horas sin regalos (los créditos lo
  aceptan hasta 12 horas, porque se pasan al cerrar).
- **Meta** (`progresoMeta`): sin escalonar, la barra se llena y se queda llena; escalonada, al cumplirla la meta sube otro
  tanto (1.000 → 2.000…). La celebración solo sale cuando la meta se cumple **mientras el widget está abierto** (al abrirlo a
  mitad del LIVE, o al cambiar de LIVE, solo se anota).
- **Créditos**: los datos se congelan al empezar cada pasada (si cambiaran a mitad, el texto daría saltos); el rollo se
  mueve con `requestAnimationFrame` y `translateY`. Con más de 12 nombres, la lista va en varias columnas.
- **Vista previa**: sin un LIVE anotado, muestra datos de ejemplo (`liveDeEjemplo`); los botones de prueba («+100 a Ana»)
  suman encima, solo ahí.
- **Resumen del LIVE** (`src/panel/vistas/resumen/`, cuentas en `datos.ts` con pruebas): lee el LIVE elegido y el anterior
  con `leer_registro` (pide el secreto, como el historial). Un regalo de equipo está anotado una vez por bailarina: para
  contar regalos se vuelve a juntar (misma persona, regalo, hora y total). Los tramos del gráfico van alineados al reloj e
  incluyen los vacíos; los picos son los tramos de 5 minutos con más monedas. Los seguidores nuevos no se anotan, así que
  «personas nuevas» = las que regalaron en este LIVE y no en el anterior.

### 4.14 Variantes: bomba, mascota, dado, subasta y mapa

Fase 4 del plan del 2026-11-24 («sistema modular»): en vez de widgets nuevos, cinco juegos ganan un **modo**: el mismo
widget con otra clave `md`. Pruebas junto a cada modo (`subathon/motor.test.ts`, `jefe/mascota/`, `tragamonedas/Dado.test.ts`…). Al principio el modo se elegía en *Personalizar*
(«Modo de juego»); desde el 2026-11-29 cada modo es **su propia vista** en el menú (ver [4.16](#416-cada-modo-es-su-propia-vista)).

| Juego → modo | Clave | Qué cambia |
|---|---|---|
| Subathon → **Bomba de tiempo** | `md: 'bomba'` | La mecha es el reloj (la completa = el tiempo inicial y el tope). Cada moneda de regalo le **quita** `sd` segundos y cada 100 likes la enfrían `sl` (motor.ts: `restar`). En 0 explota (`Bomba.tsx`: destello, rayos, humo, «¡BOOM!») y sale un reto de `rt`, el mismo para la misma ronda (`castigoDeRonda`); con `rc` va a la Cola de retos una vez por ronda. Con menos de 10 s tiembla. Solo el Subathon (no el extensible). |
| Jefe → **Mascota del LIVE** | `md: 'mascota'` | `motorMascota.ts` + `Mascota.tsx`: crece con los regalos (le dan de comer) y los likes (corazones), 5 niveles = las 5 formas de su especie (`componentes/criatura/`, aspecto en `as`), se duerme tras `zz` s sin chat y la despierta un mensaje o un regalo. Puntos en `live-tools:mascota:<w>`. `Jefe.tsx` tiene los dos motores y la configuración decide cuál recibe los eventos. |
| Tragamonedas → **Dado del reto** | `md: 'dado'` | `Dado.tsx`: cubo 3D con CSS (la transición suma vueltas en cada tiro), hasta 6 opciones (una cara vacía no sale) con la lista al lado; mismas reglas de fila, tope, `pr`, `oc` y `rc`. |
| Barra de activación → **Subasta de canciones** | `md: 'subasta'` | Mismo motor; `Subasta.tsx` lo pinta como tablero: canciones ordenadas por lo que llevan (se deslizan al pasarse), «Puja más alta» y al cerrar «¡Se baila!» con el mejor postor. Sin ruleta de castigos. |
| Bóveda → **Mapa de aventura** | `md: 'mapa'` | Las monedas mueven una ficha por un camino de hasta 12 casillas (`cs`: premio, reto o trampa) cada `pc` monedas; al caer en una sale su cartel (y los retos y trampas van a la Cola con `rc`, una vez por casilla y ronda). Después de la última, el tesoro: el texto secreto. La meta del motor pasa a ser (casillas + 1) × `pc`. |

### 4.15 Fase 5: encuesta, trivia, sorteo, bingo, pausa y lluvia

Última fase del plan del 2026-11-24. Siguiendo el sistema modular, solo hay un widget nuevo; lo demás son modos u
opciones de los que ya existían. Pruebas junto a cada uno (`encuesta/`, `boveda/`, `alertas/` y `pantalla/`).

- **Encuesta, trivia y sorteo** (`encuesta.html`, `src/widgets/encuesta/`, vistas `#/encuesta`, `#/trivia` y `#/sorteo` en Juegos → Con el chat):
  - *Encuesta*: se vota escribiendo la letra, el número o la opción (`equipoPorChat` de `conteo.ts`: sin importar
    mayúsculas, tildes ni emojis). Una persona = un voto (con `cv`, vale el último); con `vr`, cada `vr` monedas en
    regalos de quien ya votó suman un voto a su opción. Los votos cuentan con el reloj de la votación en marcha.
  - *Trivia*: vale la primera respuesta; al cerrar se revela la correcta (`ok`) y quién acertó primero.
  - *Sorteo*: con las inscripciones abiertas entra quien escribe la palabra clave (`pc`) o envía el regalo (`pg`);
    con `tb`, más boletos por regalos. Cada «Sortear» (`sr`) elige al ganador con una semilla sacada de `sr`
    (`azarCon`): la vista previa y OBS eligen al mismo. Después ya no entra nadie hasta «Nuevo sorteo».
  - Todo se guarda en `live-tools:encuesta:<w>` (una recarga de OBS no pierde votos ni inscritos).
- **Bingo de regalos** (`boveda.html` con `md: 'bingo'`, vista `#/bingo`, `Bingo.tsx`): cada regalo sella su casilla (`bn` de ese
  regalo; lo que sobra pasa a otra casilla del mismo regalo). Líneas: 3 filas, 3 columnas y 2 diagonales; cada línea
  nueva muestra `bp` (y va a la Cola con `rc`, una vez por línea y ronda); el cartón lleno abre `sec`. Una casilla sin
  regalo es libre (ya viene sellada). Nombre e imagen de cada regalo salen del Buscador. Las marcas se guardan con la
  bóveda (`b`).
- **Pantalla de pausa** (`pantalla.html` en modo `pa`, vista `#/pausa` en Superposiciones → Escena): la pausa viaja como
  la hora en que termina (`hp`), así OBS marca lo mismo aunque recargue. Los mejores apoyos salen del Registro de
  bailarinas (`leer_pantalla`, sumando a la misma persona entre bailarinas: `mejoresApoyos`).
- **Lluvia de regalos** (opción de las Alertas, `reglasLluvia.ts` + `Lluvia.tsx`): desde `m` monedas, confeti y monedas a
  pantalla completa con quién lo envió; el color es el de la bailarina a la que va: desde el 2026-12-14, la última cuyo
  **número** escribió en el chat quien regala (el widget lo cuenta mientras está abierto; prueba «Escribir el número 1»). Independiente de qué eventos alertan las
  placas. Solo con la lluvia encendida viajan `ll` y `pr` (la configuración de siempre no cambia).

### 4.16 Cada modo es su propia vista

Pedido del usuario (2026-11-29): separar en el menú los juegos que estaban juntos como «Modo de juego». Cada modo es
ahora una vista con **su id, sus ajustes, su estilo y su URL de OBS**, que usa el MISMO widget con su clave `md` (o `mo`
en la encuesta). El modo sale del id de la vista, no de lo guardado; el juego de siempre queda solo en su modo clásico
(su configuración no cambia: la paridad e2e sigue igual).

| Grupo | Vista (id) | Widget |
|---|---|---|
| Sorteos | Tragamonedas (`tragamonedas`) · **Dado del reto** (`dado`) | `tragamonedas.html` |
| Competencias | Barra de activación (`activacion`) · **Subasta de canciones** (`subasta`) | `activacion.html` |
| Retos del público | Jefe del LIVE (`jefe`) · **Mascota del LIVE** (`mascota`) | `jefe.html` |
| Retos del público | Bóveda dorada (`boveda`) · **Mapa de aventura** (`mapa`) · **Bingo de regalos** (`bingo`) | `boveda.html` |
| Retos del público | Subathon (`subathon`) · Subathon extensible (`extensible`) · **Bomba de tiempo** (`bomba`) | `subathon.html` / `extensible.html` |
| Con el chat | **Encuesta** (`encuesta`) · **Trivia** (`trivia`) · **Sorteo** (`sorteo`) | `encuesta.html` |

Cada carpeta (`vistas/tragamonedas`, `activacion`, `jefe`, `boveda`, `subathon`, `encuesta`) arma sus vistas con una fábrica o un
componente que recibe el `id`; `config.ts` registra una configuración por id (`POR_DEFECTO_DE[id]` cambia títulos y
ejemplos). La Hora feliz llega a todas (`JUEGOS_HORA_FELIZ`) y el Registro de bailarinas también cuenta los equipos
de la Subasta.

**Lo ya guardado** (`src/panel/estado/separarModos.ts`, con pruebas): al cargar el panel, si un juego estaba guardado en
otro modo, sus ajustes, su estilo y **su identificador de Supabase** pasan a la vista nueva (la fuente que ya estaba en
OBS sigue mostrando lo mismo, ahora manejada desde la vista nueva) y el juego de siempre vuelve a su modo clásico
(en 0, con su título de fábrica) con un identificador nuevo cuando se copie su URL. También corre al recibir el estado
de otra pestaña: dos vistas nunca comparten un identificador.

### 4.17 Competencias con números

Pedido del usuario (2026-12-14): en las competencias, la **única** forma de unirse a una bailarina es escribir en el chat
**su número**, que se ve **encima de su foto** en todas las competencias. Reglas que eligió:

- **Un número por semana, según la Liga** (pedido del usuario, 2026-12-22; antes se sorteaban al iniciar cada
  competencia). El número de cada bailarina es su **puesto en la última semana cerrada** de la
  [Liga](#418-liga-de-la-semana): la primera lleva el 1, la segunda el 2… Son los mismos en todas las competencias y toda
  la semana, y cambian con **Nueva semana**. Las que no estuvieron en esa tabla siguen después, en el orden del registro;
  quien se activa a mitad de semana recibe el siguiente libre y nadie más cambia. Una semana cerrada sin rondas se salta
  (valen los puestos de la anterior) y, sin ninguna semana cerrada, se usa el orden del registro. Si al pulsar «Nueva
  semana» hay una competencia o un show **en curso**, los números de la pantalla no cambian hasta iniciar la siguiente.
- **Unirse escribiendo el número**, solo con la ronda en curso (en marcha o en pausa): la primera palabra del mensaje
  tiene que ser el número («3», «3 vamos»). Desde ahí **cualquier regalo** de esa persona le suma a esa bailarina (o a su
  equipo); escribir otro número la cambia. Los regalos **no unen a nadie**, ni el activador. Al terminar el tiempo
  (o en una ronda nueva) nadie sigue con nadie: hay que volver a escribirlo.
- **Solo bailarinas.** Un participante sin bailarina no tiene número: nadie se puede unir (el panel lo avisa; en la
  Carrera y el Activador ni siquiera sale en OBS). Con varias bailarinas en un equipo, sirve el número de cualquiera.
- **Precio** de cada regalo: el de TikTok; si no, el del Buscador de regalos (`pr`); si no, 1.
- **La Subasta de canciones no cambia**: sigue con el regalo de cada canción.
- **El Registro de bailarinas** también anota por número, solo con una competencia en curso: al terminar la competencia
  nadie queda con nadie, y los regalos entre competencias no se anotan a ninguna. El primer regalo tras escribir el
  número se anota como `activador` (cuenta en «activaciones» del historial) y los demás como `apoyo`. Con el **Show por
  rondas** (desde el 2026-12-30) anota desde «Iniciar show» hasta «Terminar show», a la bailarina cuyo número escribió la
  persona; como en el show, el número vale para todos los shows hasta «borrar uniones». En la remontada y el repechaje el
  show le suma a la que baila los regalos de todos; el registro los sigue anotando a la que eligió cada quien.

**Claves nuevas** (sin ellas, cada widget funciona como antes: las URLs viejas y la paridad no cambian):

| Clave | Dónde | Qué es |
|---|---|---|
| `nm: 1` | Carrera, Activador, Batalla, Barra, Duelo, Registro | modo número |
| `nu: [3, 5]` | cada integrante / equipo (`j[]`, `a`/`b`, `eq[]`) | los números de sus bailarinas (enteros 1–999, máx. 8) |
| `nu: 3` | cada bailarina del Registro (`bl[]`) | su número |
| `cp: [reloj…]` | Registro | los relojes de las competencias (con la batalla PK de Zukaa) (para saber si hay una en curso) |
| `so` | Registro | la hora de la última ronda (si cambia, nadie sigue con nadie) |
| `zk` | Registro | la rotación en solitario de Zukaa: mientras una está al frente, todos los regalos se le anotan a ella |
| `sw: {sh, b, bu}` | Registro | el Show por rondas: hora de inicio (0 = sin show), ids de sus bailarinas y último «borrar uniones» |

En la Batalla, el panel manda además `cr: 1` (siempre con cronómetro) y `un: 'activador'`.

**Dónde está.** Reglas comunes en `src/nucleo/numeros.ts` (reparto, número en el chat, cuándo se ven); el círculo dorado
en `src/componentes/Numeros.tsx` (estilos en `widget.css`, sección 6, con unidades del contenedor: se ve igual en cualquier
tamaño; se esconde cuando sale la corona). En el panel, `src/panel/datos/numeros.ts` (números vigentes, reparto semanal, se fijan al iniciar desde
`useRelojDeRonda` y envío inmediato a Supabase de todas las competencias y del registro), `componentes/NumerosBailarinas.tsx`
(los números en cada vista y en *Bailarinas*) y `pruebasNumero.ts` (botones de prueba: «Escribir el número de…»). En la
vista previa del panel se puede escribir el número aunque el reloj no esté en marcha. Pruebas: `src/nucleo/competencias.test.ts` y
`src/panel/datos/numeros.test.ts`.

### 4.18 Liga de la semana

Pedido del usuario (2026-12-14): que cada dinámica no sea un enfrentamiento suelto sino una **competencia que suma
victorias en la semana**. Reglas que eligió:

- **1 victoria a la ganadora.** Cada ronda que termina en la Carrera, el Activador, la Batalla, la Barra de activación o
  el Duelo VS le da 1 victoria a la bailarina (o al equipo) con más monedas; si las de arriba empatan, o nadie mandó
  regalos, nadie gana (la ronda se anota igual: cuenta como jugada y suma monedas). En un equipo, **todas** suman la
  victoria y las monedas se reparten en partes iguales. Un lado sin bailarinas no se anota; si gana él, nadie de la liga suma.
- **Tabla:** victorias y, en empate, monedas de la semana. Con victorias y monedas iguales, comparten puesto.
- **Semana manual:** la vista está en *Bailarinas → Equipo → Liga de la semana* (`#/liga`; al principio estuvo en
  Competencias y el usuario prefirió tenerla con lo de las bailarinas). La primera semana empieza sola al abrir la vista; **Nueva semana** la cierra (guarda la tabla final en el
  historial —hasta 52—, corona a la primera si no está empatada y saca su cartel los segundos elegidos) y empieza otra.
- **Cruces a mano**, como siempre: cada vista elige quién juega; la liga solo suma lo que pasa.
- **Qué cuenta:** solo rondas que terminan por el reloj (también «Terminar ahora»), pasados los 3 s de gracia, y solo en
  el widget de OBS (la vista previa del panel no anota). La Subasta de canciones no suma.
- **Show por rondas (2026-12-18, «una sola liga con wins»):** anota cada competencia del show con su **peso** `p`
  (wins configurables: ronda +1, FINAL +2, ronda de taps +1, remontada +2, repechaje +1) y, al final, el **premio de la
  campeona** (`x: 1`, +3; no cuenta como ronda jugada). Las demás competencias siguen valiendo 1. `leer_tabla_liga` suma
  `p` (0 a 10; sin `p`, 1): hay que volver a ejecutar `supabase/liga.sql` (no toca las rondas guardadas). Con el SQL
  viejo, cada ronda del show valdría 1.

**Cómo viaja.** El panel manda a las cinco competencias `lg` (id de la liga = el `w` de `liga.html`), `sm` (la semana:
la hora en que empezó) y, por integrante o equipo, `bi` (ids de sus bailarinas). Al cerrarse la ronda, el widget llama una
vez a `anotar_liga(liga, widget, ronda, semana, {c, g, e})` (con reintentos; `c` = competencia, `g` = lado ganador o -1,
`e` = `[[ids], monedas]` por lado). Si la misma ronda se vuelve a mandar, se reemplaza. La liga y las competencias leen
`leer_tabla_liga(liga, semana)` (ya sumada en SQL): el widget de la liga cada 15 s y las competencias cada 30 s para la
**coronita de la líder** (abajo a la derecha de su foto; arriba va el número). El panel lee además `leer_liga` (las rondas)
cada 10 s y anula con `borrar_ronda_liga` (pide el secreto).

**Dónde está.** Reglas en `src/nucleo/liga.ts` (quién gana, qué se anota, la líder, la tabla) y `src/hooks/useLiga.ts`
(`useRondaCerrada`, `useAnotarLiga`, `useTablaLiga`, `useLiderLiga`); Batalla, Barra y Duelo anotan desde `FinalJuego`;
Carrera y Activador, con los mismos hooks. Panel: `src/panel/datos/liga.ts` (ajustes, `claveLiga`, `claveBailarinas`, cerrar la
semana, puestos) y `src/panel/vistas/liga/`. Widget: `src/widgets/liga/` (`liga.html`; en la vista previa, sin rondas,
muestra datos de ejemplo y tiene pruebas «Sumar una victoria» y «Ver el cartel de la campeona»). Supabase:
`supabase/liga.sql`. Pruebas: `src/nucleo/liga.test.ts` (las cifras de la tabla son las mismas que dio el SQL en PGlite).

### 4.19 Escena única: varias dinámicas en una sola URL

Pedido del usuario (2026-12-17): manejar todas las dinámicas con **una sola URL**, con **varias visibles a la vez**,
acomodándolas **arrastrando y estirando**, y que al apagar una **se guarde su posición** para la próxima vez.

**Cómo es.** `escena.html` va en LIVE Studio / OBS como una fuente de navegador del tamaño de la pantalla (1080 × 1920 o
1920 × 1080), transparente. Adentro, cada dinámica encendida es un `<iframe>` con su **página de siempre** (`batalla.html`,
`meta.html`…) en la posición y el tamaño elegidos (en % del lienzo: sirven en cualquier resolución). Por ser la misma
página, cada una conserva su CSS, su estilo, su configuración (el **mismo `w`** de su fuente suelta) y su progreso guardado
(`live-tools:<juego>:<w>`). Se eligió así —y no juntar todos los widgets en un solo programa— porque casi todos ponen
estilos globales (`:root { --u }`, el tema en `<html>`, clases en `<body>`) que se pisarían entre sí.

**Una sola conexión.** La escena es la única que se conecta a Euler Stream (con `useWidget`, como cualquier widget) y le
pasa cada evento a cada recuadro con `postMessage({ tipo: 'live', evento })`. Los recuadros se abren con `?escena=1`:
`useWidget` no los conecta por su cuenta y acepta los eventos `live` solo de la página que los contiene. Los eventos llegan
ya normalizados (combos y likes resueltos por `euler.ts`), así que cada juego cuenta exactamente igual que suelto. Un
recuadro que todavía carga guarda lo que llega en un **buzón** (hasta 400 eventos de los últimos 30 s) y lo recibe en
cuanto avisa que está listo (`{ tipo: 'estado' }`): no se pierde ningún regalo al encender una dinámica.

**Ocultar, apagar y capas.** *Ocultar* deja el recuadro cargado con `visibility: hidden` (sigue contando). *Apagar*
(quitar la palomita) lo saca de la escena, pero su caja queda guardada en los ajustes del panel y vuelve ahí al
encenderla; lo que estaba en el aire (una ruleta girando, un combo a medias) se pierde. La capa es el `z-index`: los
recuadros se pintan siempre en el mismo orden (por id), porque mover un `<iframe>` dentro de la página lo recargaría.
Encender, apagar, ocultar y mostrar se ven con un **desvanecido de 300 ms** (`DESVANECIDO_MS`, 2026-12-22): al encender,
empieza cuando el widget ya cargó; al apagar, el recuadro se quita de la página cuando termina.
La primera vez, una dinámica aparece con la proporción de su vista previa, en el primer lugar libre de arriba hacia abajo.

**Configuración** (`escena`, por Supabase como todas): `c` = lista de capas `{ i: id de la dinámica, a: página, w (o cf:
toda su configuración, sin Supabase), x, y, an, al (%), z, h: 1 si está oculta }`. Solo se aceptan páginas
`nombre.html` de este mismo sitio. Al recuadro le va `#c=` con `u` y `w` (nunca la clave de Euler).

**El editor** (*Superposiciones → Escena → Escena única*, `#/escena`): detrás, la escena real en modo prueba
(`?prueba=1&fondo=1`: sus recuadros tampoco guardan nada); encima, un marco por dinámica. Mientras se arrastra, la caja
vive en el editor y se le manda a la vista previa por mensaje (`{ tipo: 'config' }`, sin recargar); al soltar se guarda y
se sube al instante (con las flechas o los números, 0,6 s después de la última tecla). Al encender una dinámica se le crea
su identificador y se sube primero su configuración y luego la de la escena. La consola de pruebas le manda cada evento a
la escena de la vista previa, que lo reparte como uno real.

**Dónde está.** `src/nucleo/escena.ts` (capas válidas, URL de cada recuadro, buzón), `src/widgets/escena/` (la escena),
`useWidget` (modo `?escena=1`) y `src/panel/vistas/escena/` (`catalogo.ts` = qué dinámicas pueden ir y con qué página;
`geometria.ts` = tamaño inicial, mover, redimensionar e imanes; `config.ts` = ajustes y órdenes; `Lienzo.tsx` = el editor).
Pruebas: `src/nucleo/escena.test.ts`, `src/panel/vistas/escena/{geometria,config}.test.ts` y la prueba visual
`pruebas/salida/escena.mjs` (comprueba, entre otras cosas, que con dos dinámicas se abre **una** conexión a Euler).
Para sumar un widget nuevo a la escena, basta agregarlo en `catalogo.ts`.

**Ojo.** Si una dinámica está en la escena **y** como fuente suelta, corre dos veces (y el Registro anotaría dos veces
cada regalo): quita la fuente suelta. Muchas dinámicas pesadas a la vez cargan más el computador (cada una es una página).

### 4.20 Show por rondas

Pedido del usuario (2026-12-18): integrar en Live Tools las dinámicas que se probaron en el proyecto aparte
**aurea-tools** (un show de rondas con servidor propio). Decisiones: **un juego nuevo completo** (sin tocar los demás),
**una sola liga** (la Liga de la semana, con wins ponderados) y que **el panel vea el show en vivo**.

**Dónde corre.** En aurea-tools el motor vivía en un servidor local; aquí **corre dentro del widget** (`show.html`), como
los demás juegos. El panel no le manda el estado sino **órdenes**: `sh` = la hora en que se pulsó «Iniciar show» (el
programa de fases sale de esa hora, así OBS y la vista previa van iguales) y `o` = las últimas 12 órdenes
`[hora, orden, id?]` (pausar, reanudar, saltar, terminarRonda, asientos, eliminar, deshacer, repechaje, borrarUniones).
El widget aplica cada orden **una sola vez**, a su hora, y recuerda la última aplicada. Cada 2 s guarda el show en
`live-tools:show:<w>`: si OBS se recarga, sigue donde iba. Si abre tarde (o en otro computador), **se pone al día**: empieza
el show a la hora `sh` y aplica las órdenes en orden; lo que pasó hace más de un minuto no se anota en la liga (ya lo anotó
el OBS que estaba abierto).

**Del LIVE al motor** (`controlador.ts`). Chat → unirse por número (acepta «3», «#3», «3 💖»; los números son los
de la semana, los mismos de las competencias) o pronóstico («P3»). Regalos: llegan **una vez, al terminar el combo** (así es Live
Tools; en aurea llegaban por partes), con su precio o el del Buscador de regalos; los que llegan en la **validación**
valen para la ronda que acaba de terminar, con el multiplicador de su último momento. Taps: los de **esa persona**
(`likeCount`), corregidos al final con el total de likes del LIVE (factor de entrega). Desde este cambio, los eventos
traen también la **foto de perfil** y la **cuenta** de quien los manda (`euler.ts`, `crearPerfiles`): salen en las
burbujas y en el MVP; la paridad con la versión anterior no cambia (las pruebas viejas no traen foto).

**Animaciones del MVP.** El MVP de la ganadora sale con una de 21 animaciones, al azar en cada ronda y sin repetir hasta que
salgan todas (`mvp/repertorio.ts`, `mvp/RevelacionMvp.tsx`, `mvp/mvp.css`). Se dibujan en 3D con three.js (`mvp/tresD/`; se carga aparte y se
prepara mientras se valida la ronda). Seis son cortas: `vuelo`, `meteoro`, `carta`, `ruleta`, `focos` y `rompecabezas`. Quince
cuentan una historia: `volcan`, `bombardeo`, `cofre`, `boveda`, `dragon`, `cohete`, `rayo`, `hielo`, `forja`, `ovni`, `templo`,
`kraken`, `agujero`, `geoda` y `demolicion`; la medalla llega a los 2–2,6 s, así que conviene dejar la fase del MVP en 10 s
(valor inicial) y con menos de 8 s solo salen las cortas. Para verlas todas sin jugar una ronda: `show.html?vista=galeria`
(`mvp/galeria/`; también hay un enlace en el panel). Para ver siempre la misma en el show: `show.html?mvp=volcan`. Sin WebGL, o con `?mvp3d=0`, salen las seis cortas en su
versión de CSS.

**El panel lo ve en vivo.** El widget de OBS manda cada segundo lo que se ve (fase, puntos, MVP, avisos…) por Realtime
Broadcast, canal `show-<w>` (`abrirCanalShow` / `escucharShow` en `nube.ts`; no se guarda nada). Lo escuchan la tarjeta
*Show en vivo* del panel y dos URLs extra: `show.html?vista=retorno` (pantalla de retorno para la TV del estudio, letra
grande) y `show.html?vista=serie` (tabla de la serie de la noche, 600 × 1000). Sin OBS abierto, la tarjeta muestra lo de
la vista previa (que se lo manda al panel con `postMessage`). La vista previa tiene además un **simulador de público**
(Calmado… Locura) para ensayar; OBS nunca lo usa.

**Liga.** Cada competencia del show que se cierra se anota con `anotar_liga` (ronda = id del show + bloque; la campeona,
id del show + 999) con `p` = wins de esa competencia y `n` = su nombre («Ronda 2», «FINAL»…), y la campeona con `x: 1`
(ver 4.18). El podio muestra la tabla de la semana (`useTablaLiga`) con lo que sumó cada una en este show.

**Qué no se trajo de aurea-tools:** el podio de la semana «en vivo» (ya lo hace el widget de la liga con el cartel de la
campeona), el MVP de la semana (la liga no guarda quién regaló) y el fondo de prueba propio (la vista previa usa el de
siempre). La librería de animaciones `motion` se cambió por animaciones de CSS (sin dependencias nuevas).

**Dónde está.** `src/widgets/show/`, una carpeta por tema (`Show.tsx`, `show.css` y `main.tsx` en la raíz):

| Carpeta | Qué tiene |
|---|---|
| `motor/` | Sin React: `motor.ts` (las reglas), `programa.ts` (las fases y el reloj), `config.ts` (claves de la URL y órdenes), `controlador.ts` (motor + órdenes + guardado + liga + Realtime), `simulador.ts`, `tipos.ts`, `formato.ts` |
| `piezas/` | `piezas.tsx` (burbujas, placas, tablas…) y `Avatar.tsx` |
| `vistas/` | Las que miran el show de OBS: `EnVivo.tsx` (retorno y serie), `Retorno.tsx`, `serie.css` |
| `mvp/` | La animación del MVP: `RevelacionMvp.tsx`, `mvp.css`, `repertorio.ts` (cuál toca) y `galeria/` |
| `mvp/tresD/` | three.js: `motor3d.ts`, `atmosfera.ts` (oclusión, tinta, niebla), `base.ts` y `taller.ts` (herramientas), `cortas.ts` (las 6 cortas) |
| `mvp/tresD/historias/` | Una historia por archivo; la lista en `index.ts` y lo compartido en `comun.ts` |

Panel: `src/panel/vistas/show/` (`config.ts` = ajustes, configuración y órdenes; `VistaShow.tsx`). Los
números: `panel/datos/numeros.ts` (`showEnCurso`: mientras hay un show, no se reparten números nuevos).
Pruebas: junto a lo que comprueban (`motor/`, `vistas/` y `mvp/`; las de aurea-tools, adaptadas).

### 4.21 Puente local: eventos desde tu PC

**Para qué.** Con Euler Stream, quien se conecta a TikTok son los servidores de Euler (su IP y su región). Si
TikTok oculta el LIVE en esa región (las «bajas de visibilidad por región»), Euler deja de recibir eventos y Live
Tools no registra nada. Euler no permite elegir servidor, región ni proxy. El **puente local** (`puente/`) es un
programa pequeño que corre en el PC de la transmisión y se conecta a TikTok **desde ahí** (tu internet, tu región),
con la librería [tiktok-live-connector](https://www.npmjs.com/package/tiktok-live-connector). Euler solo firma la
conexión (por eso se sigue usando la clave).

**Cómo se usa.**
1. Requiere [Node.js](https://nodejs.org) (versión LTS). En `live-tools\puente`, doble clic en **Iniciar puente.bat**
   (la primera vez instala lo necesario con `npm ci`). Deja esa ventana abierta mientras transmites.
2. En el panel: **Ajustes → Conexión → De dónde salen los eventos → Puente local** y pulsa **Probar puente**.
3. Los widgets con cambios en vivo (`w`) se pasan solos al puente en ~2 s; al volver a **Euler Stream** regresan
   solos. Los widgets sin cambios en vivo necesitan su URL copiada de nuevo.

**Cómo funciona.** El puente escucha en `ws://127.0.0.1:21300` (solo este PC) y habla igual que Euler: los mismos
parámetros (`?uniqueId=…&apiKey=…`), los mensajes agrupados en `{ messages: [{ type, data }] }`, `roomInfo` al
conectar y los mismos códigos de cierre (4404 no está en vivo, 4005 terminó, 4401 clave inválida, 4429 límite…).
Por eso `conectarTikTok` solo cambia la dirección (`servidor`). Una sola conexión con TikTok por cuenta, compartida
por todos los widgets y el panel; se suelta 15 s después de que se va el último. Si la cuenta no está en vivo, lo
recuerda 30 s para no preguntarle a TikTok por cada widget.

- `puente/adaptar.mjs`: la librería decodifica con el esquema nuevo de TikTok (`id`, `displayId`, `avatarThumb`,
  `gift`, `count`/`total`…); aquí se traduce a la forma de Euler que lee `src/nucleo/eventos.ts` y el rastreador
  de regalos (`userId`, `uniqueId`, `profilePicture`, `giftDetails`, `likeCount`/`totalLikeCount`, `viewerCount`).
  `giftType` solo va si TikTok lo dice (> 0): con 0, una rosa en racha se contaría varias veces. Pruebas:
  `cd puente && npm test`.
- `puente/puente.mjs`: el servidor (salas por cuenta, códigos de cierre, prueba `?estado=1` que usa «Probar puente»).
  Solo acepta páginas de `https://ardiladev.github.io` y de `localhost` (más las de `origenes` en `ajustes.json`).
  Sin el historial inicial (`processInitialData: false`): al reconectar no se cuentan dos veces regalos viejos.
- `puente/ajustes.json` (opcional, copia de `ajustes.ejemplo.json`, ignorado por git): `puerto`, `origenes`, `clave` (la de
  Euler, si el panel usa permisos temporales) y, si se quiere, la sesión de una cuenta de TikTok (`sessionId` y `ttTargetIdc`, las cookies `sessionid` y `tt-target-idc`)
  para LIVEs que solo se ven con sesión. La sesión solo se usa en las consultas a TikTok desde este PC: nunca se envía
  a Euler (`authenticateWs: false`). Es como una contraseña: no la compartas.
- La fuente viaja a los widgets como `pl` (dirección del puente): en la URL y en lo que el panel sube a Supabase. La de
  Supabase gana si la configuración ya viene del panel (`_v`); sin `pl` = Euler. En el panel, `servidorDe(conexion)`
  (`src/nucleo/euler.ts`) da la dirección o `''`.
- Limitación: el puente tiene que estar en **el mismo PC** que TikTok LIVE Studio (los widgets se conectan a
  `127.0.0.1`). Si se cierra la ventana, los widgets dicen «No responde el puente local» y reintentan solos.

### 4.22 Sonidos propios y voz del chat

Dos opciones de las Alertas (*Personalizar*). Apagadas, la configuración del widget es la de siempre.

- **Sonidos propios** (`nucleo/sonidosPropios.ts`, `vistas/alertas/subirSonidos.ts`): uno para regalos, otro para seguidores
  y otro para compartidos; MP3, WAV, OGG o M4A de hasta 300 KB. La configuración lleva solo el id; el archivo se guarda en
  este navegador (vista previa) y en Supabase (`supabase/sonidos.sql`, **hay que ejecutarlo una vez**) para OBS. Si el sonido
  no está o no se puede tocar, suena el de siempre.
- **Voz del chat** (`nucleo/voz.ts`, `widgets/alertas/reglasVoz.ts`): lee los mensajes con las voces instaladas en el PC
  (`speechSynthesis`: gratis, sin claves). No lee números sueltos (son los votos de las competencias), emojis ni enlaces, ni
  mensajes con palabras bloqueadas. La fila guarda 5: si el chat va más rápido, se descartan los más viejos.
- **En OBS** la voz sale por el **audio del escritorio**, no por la fuente: hay que dejar sin marcar «Controlar audio a través de
  OBS» (marcado, la voz no suena: [obs-studio#8424](https://github.com/obsproject/obs-studio/issues/8424)). Los sonidos propios
  sí funcionan de las dos formas.
- La **copia de seguridad** del panel lleva qué sonido usa cada alerta, no el archivo: al restaurarla, se lee de Supabase.

### 4.23 Zukaa: batalla PK, rotación y clasificación

Pedido del usuario (2026-12-30). Un widget (`src/widgets/zukaa/`) y una vista (`src/panel/vistas/zukaa/`):

- **Turnos** (`src/nucleo/turnos.ts`): como el reloj de las rondas, se guarda el turno y la **hora** en que termina; con el
  avance automático, los siguientes se calculan desde ahí. El panel, OBS y el Registro coinciden aunque se cierre el panel.
  Antes de cambiar la duración se «ancla» el turno de ahora, para no mover los que ya pasaron.
- **A quién le suma**: con una rotación en marcha, todo es de quien está al frente (los regalos del cambio, de quien acaba de
  bailar; en pausa, de nadie). Si no, de la bailarina cuyo número escribió la persona. Iniciar una batalla pausa la rotación
  y al revés. El **Registro** anota igual (`zk`).
- **Votos**: uno por persona y turno; valen `pv` puntos (5) y no los multiplica la Hora feliz.
- **Clasificación**: vive en el navegador de OBS (`live-tools:zukaa:<w>`) hasta «Noche nueva»; el panel no recibe los puntos.
- La batalla PK anota su victoria en la **Liga**; la rotación, no. Los números no se reparten de nuevo a mitad de una rotación.
- Pruebas: `src/nucleo/turnos.test.ts`, `src/widgets/zukaa/motor.test.ts` y `src/panel/vistas/zukaa/config.test.ts`.

---

### 4.24 Mascotas de bailarinas

Pedido del usuario (2026-12-30): que la bailarina que pase de 100.000 diamantes desbloquee su mascota, que evolucione cada
100.000 más, que se pueda personalizar y que las evoluciones respondan a la especie elegida.

- **Dibujo** (`src/componentes/criatura/`): SVG hecho por piezas, sin imágenes, así acepta cualquier color. La especie
  decide qué crece: dragón (cuernos y alas), fénix (cresta, alas y cola), unicornio (cuerno, crin y alas), zorro (1, 3, 5,
  7 y 9 colas), gato lunar (luna y alas de noche), ajolote (branquias, aletas y coral) y ciervo (cornamenta que florece).
  Para sumar una especie: `especies.ts` (datos) y sus piezas en `Atras`, `DetrasCabeza` y `Frente` de `Criatura.tsx`.
- **Niveles** (`nivelCriatura`): 0 = huevo que se va rajando; 1 a 5 = sus formas (100.000 … 500.000); después, una estrella
  de ascensión por cada 100.000. Las dos cifras se cambian en el panel.
- **Diamantes**: los de TODOS los LIVE anotados por `registro.html`, más «Diamantes que ya tenía antes» de cada una. El widget
  los lee cada 8 s con `leer_mascotas` (`supabase/mascotas.sql`, hay que ejecutarlo una vez). Valen las reglas del
  Registro: solo cuentan los regalos de quien se unió con su número en una competencia o un show (y todos, en la rotación de Zukaa), y un regalo sin precio
  de TikTok vale lo que diga el Buscador (o 1).
- **Evolución**: se celebra solo si ocurre con el widget abierto; cambiar las cifras del panel no la dispara.
- La **Mascota del LIVE** (`jefe.html`) usa las mismas criaturas y el mismo editor (`EditorCriatura.tsx`).


## 5. Estructura de archivos

```
live-tools/
├── index.html                       panel (lo monta src/panel/main.tsx)
├── ruleta.html, meta.html, …        los 23 widgets: una página cada uno, con los MISMOS nombres de antes
│                                    (las URLs ya pegadas en OBS siguen sirviendo). Cada una solo carga
│                                    src/widgets/<widget>/main.tsx
├── escena.html                      la escena única: varias dinámicas (los widgets de arriba) en una sola URL
├── src/
│   ├── tipos/                       interfaces estrictas: eventos del LIVE (y mensajes crudos de Euler),
│   │                                reloj, estilo, configuración de los widgets y estado del panel
│   ├── nucleo/                      reglas compartidas, sin React (port 1:1 de la versión original)
│   │   ├── configUrl.ts             URL ↔ configuración (#c=…)
│   │   ├── eventos.ts               mensajes de Euler Stream → eventos normalizados
│   │   ├── rastreadorRegalos.ts     combos y regalos sueltos (espera de 2 s, sin duplicados)
│   │   ├── contadorLikes.ts         likes según el total de TikTok
│   │   ├── euler.ts                 conexión con Euler Stream: códigos de cierre y reintentos
│   │   ├── nube.ts                  Supabase: leer/guardar configuración, Realtime, cola de retos,
│   │   │                            fotos y registro de las bailarinas
│   │   ├── fotos.ts                 fotos de las bailarinas en los widgets (copia local + Supabase)
│   │   ├── conteo.ts                módulos de los juegos: qué suma, unirse por el chat, likes y Hora feliz
│   │   ├── numeros.ts               competencias con números: reparto, número en el chat, cuándo se ven
│   │   ├── final.ts                 al terminar: corona, castigos y resultado de cada ronda
│   │   ├── reloj.ts                 reloj por rondas (guarda la hora de término)
│   │   ├── juego.ts                 piezas de los juegos: modo prueba, guardado de la ronda, gracia del
│   │   │                            reloj, cifras animadas, regalo → integrante, mandar retos
│   │   ├── escena.ts                escena única: capas válidas, URL de cada recuadro, buzón de eventos
│   │   ├── tema.ts                  estilo de los widgets: presets, variables CSS, colores de la ruleta
│   │   ├── sonido.ts                sonidos (Web Audio)
│   │   └── mensajes.ts              mensajes widget → panel (vista previa)
│   ├── hooks/                       useWidget (arranque de un widget), useTikTokLive, useConfigEnVivo,
│   │                                useRondaReloj, useMotor, useCifraAnimada, useReiniciarAnimacion,
│   │                                useRetos, useIntervalo, useAcompasado, useFotos, useLiga (Liga de la semana)
│   ├── componentes/                 lo común de los widgets: montarWidget, PildoraEstado, Cristal, Fotos,
│   │                                Numeros (el número encima de la foto y la coronita de la líder de la semana)
│   ├── estilos/
│   │   ├── aurea.css                sistema de diseño ÁUREA NETWORK: variables + tema de Tailwind (@theme)
│   │   ├── textura.css              textura estática (utilidades textura-estatica / textura-ventana)
│   │   ├── widget.css               base de los widgets (transparencia, .cristal, .filo-oro, píldora de estado)
│   │   └── panel.css                estilos del panel: diseño «Estudio Áureo» (Tailwind + las clases del panel)
│   ├── widgets/<widget>/            uno por widget (ruleta, meta, alertas, acciones, carrera, batalla, barraActivacion, duelo,
│   │   │                            jefe, subathon (+ extensible), boveda, trono, activador, repertorio,
│   │   │                            cola, destacado, tragamonedas, registro, horafeliz, torneo, zukaa, liga,
│   │   │                            pantalla = bailarinas en pantalla, créditos y pausa, encuesta,
│   │   │                            escena = la escena única, que contiene a los demás,
│   │   │                            show = el Show por rondas: motor, programa, controlador, simulador):
│   │   ├── main.tsx                 entrada de su .html (monta el componente)
│   │   ├── <Widget>.tsx             lo que se ve
│   │   ├── motor.ts                 sus reglas (sin React)
│   │   ├── config.ts                sus claves de configuración, con tipos
│   │   └── <widget>.css             su diseño (el original, tal cual)
│   │                                (con más de unos 10 archivos, subcarpetas por tema: show/ y jefe/)
│   └── panel/
│       ├── main.tsx, App.tsx, rutas.ts, useRuta.ts
│       ├── datos/                   lo que comparten las vistas:
│       │   ├── bailarinas.ts        las bailarinas registradas y cómo completan equipos e integrantes
│       │   ├── liga.ts              la Liga de la semana: ajustes, claves y cierre
│       │   ├── modulos.ts           módulos de los juegos y Hora feliz (lo que guarda el panel)
│       │   ├── numeros.ts           números de las competencias: vigentes, reparto semanal y envío
│       │   └── pruebasNumero.ts     botones de prueba de las competencias con números
│       ├── utiles/                  piezas.ts (textos y duraciones) · xlsx.ts (Excel sin librerías, para el
│       │                            historial) · importarUrlVieja.ts
│       ├── layout/                  barra superior, riel y menú
│       ├── estado/                  almacen.ts (Zustand + Immer) · sincronizar.ts · envivo.ts
│       ├── componentes/             ui.tsx · TarjetaWidget.tsx · EditorEstilo.tsx · piezasJuego.tsx ·
│       │                            Bailarinas.tsx (palomitas) · EditorFoto.tsx (recorte de fotos) ·
│       │                            NumerosBailarinas.tsx (los números de las competencias)
│       └── vistas/<vista>/          las 28 vistas: config.ts · Vista*.tsx · index.ts
├── pruebas/
│   ├── unidad/                      pruebas diferenciales contra la versión original (Vitest)
│   ├── paridad/                     escenarios de los widgets (JSON) para compararlos con la versión original
│   ├── panel/estado.json            estado de prueba del panel (cuenta y clave falsas)
│   ├── herramientas/                paridad.mjs (widgets) · panel.mjs (vistas) · servir.mjs · legado.mjs
│   └── e2e/todas.mjs                todas las comparaciones juntas (npm run e2e)
├── puente/                          puente local (Node): puente.mjs · adaptar.mjs (+ pruebas) · Iniciar puente.bat
├── supabase/esquema.sql             tabla, funciones y permisos de Supabase (se ejecuta una vez)
├── supabase/bailarinas.sql          fotos y registro de regalos de las bailarinas (se ejecuta después)
├── supabase/sonidos.sql             sonidos propios de las alertas (se ejecuta una vez, después de esquema.sql)
├── supabase/resultados.sql          resultado de cada ronda de los juegos (para el Torneo por llaves)
├── supabase/pantalla.sql            lo que leen las tarjetas y los créditos de las bailarinas (después de bailarinas.sql)
├── supabase/liga.sql                las rondas de la Liga de la semana y su tabla
├── supabase/mascotas.sql            los diamantes de siempre de cada bailarina
├── vite.config.ts                   build de varias páginas (una por widget + el panel)
├── tsconfig*.json, package.json     TypeScript estricto y dependencias con versión exacta
└── .github/workflows/pages.yml      arma (npm ci + pruebas + build) y publica dist/
```

**Reglas de orden.** Cada prueba va junto al archivo que comprueba y se llama igual (`motor.ts` → `motor.test.ts`); en
`pruebas/unidad/` solo quedan las que comparan con la versión original o usan Node. Una carpeta con más de unos 10 archivos
se divide por tema. Lo que usan varios widgets va en `src/nucleo/` o `src/componentes/`. Cada archivo empieza con
un encabezado que explica qué hace y lista sus secciones; cada sección está marcada con un separador.

La versión original (HTML/CSS/JS sin compilar) ya no está en la carpeta, pero sigue en el historial de git.
Los comentarios «Port de `legado/js/…`» señalan de qué archivo original sale cada pieza:
`npm run legado:extraer` la copia a `pruebas/salida/legado` (ignorada por git) para consultarla o compararla.

---

## 6. Agregar una función nueva

Ejemplo: un widget **“Último seguidor”**.

1. **El widget** (si va en OBS):
   - `ultimo.html` en la raíz: copia `alertas.html` y cambia el título y la entrada
     (`<script type="module" src="/src/widgets/ultimo/main.tsx">`). Agrega `'ultimo'` a `PAGINAS` en
     `vite.config.ts`.
   - `src/widgets/ultimo/config.ts`: sus claves (`interface ConfigUltimo extends ConfigBase { col?: string }`).
   - `src/widgets/ultimo/motor.ts`: sus reglas, sin React (`crearEstadoObservable` de `hooks/useMotor`).
   - `src/widgets/ultimo/Ultimo.tsx` y `main.tsx`:
     ```tsx
     export function Ultimo() {
       const [estado, motor] = useMotor(crearMotorUltimo);
       const widget = useWidget<ConfigUltimo>({ alConfig: motor.aplicarConfig, alEvento: motor.alEvento });
       return (
         <>
           <main className="escena"><div className="cristal">{estado.nombre}</div></main>
           <PildoraEstado widget={widget} />
         </>
       );
     }
     // main.tsx
     montarWidget(<Ultimo />);
     ```
     `alEvento` recibe los eventos reales del LIVE **y** los de prueba del panel. `alConfig` debe poder
     llamarse muchas veces: aplica la configuración nueva sin perder el estado del widget. Si es un juego que
     guarda su ronda o anima cifras, usa `src/nucleo/juego.ts` (`leerGuardado` / `escribirGuardado`,
     `relojCuenta`, `buscarPorRegalo`) y los hooks `useRondaReloj`, `useCifraAnimada` y `useReiniciarAnimacion`.
2. **La vista del panel**: `src/panel/vistas/ultimo/`. Copia `vistas/alertas/`:
   - `config.ts`: `POR_DEFECTO`, la configuración del widget como función **pura** del estado y, al cargar el
     módulo, `registrar('ultimo', { config, validar })` (así los cambios en vivo funcionan aunque la vista no esté
     abierta);
   - `VistaUltimo.tsx`: `useAjustesWidget('ultimo', POR_DEFECTO)` para leer y cambiar los ajustes, y
     `<TarjetaWidget id="ultimo" archivo="ultimo.html" pruebas={…} personalizar={<EditorEstilo id="ultimo" />}>`,
     que da la URL, el estado de los cambios en vivo, los botones y la vista previa. Las órdenes de juego se
     mandan con `subir('ultimo')` (sin la espera de 0,6 s);
   - si es un juego con reloj por rondas o pide IDs de regalos, usa `componentes/piezasJuego.tsx`
     (`useRelojDeRonda`, `PanelReloj`, `BotonesReloj`, `CampoDuracion`, `ListaRegalos`).
3. **El menú**: agrégala a un grupo en `src/panel/rutas.ts` (o crea un grupo o una categoría nueva). El menú y
   la navegación se arman solos. Para que también se pueda poner en la **escena única**, agrégala en
   `src/panel/vistas/escena/catalogo.ts` (id, título, página y forma).
4. **Pruebas**: un escenario en `pruebas/paridad/` si reemplaza algo que ya existía, y pruebas en Vitest
   para sus reglas.

---

## 7. Publicación en GitHub Pages

- Cada `git push` a `main` ejecuta `.github/workflows/pages.yml`: instala las dependencias (`npm ci`, versiones
  exactas), corre las pruebas (`npm test`), arma el proyecto (`npm run build`) y publica **solo la carpeta
  `dist/`**. Si las pruebas o el build fallan, no se publica nada y queda la versión anterior.
- Las páginas conservan sus nombres (`index.html`, `ruleta.html`, `carrera.html`…) y usan rutas relativas
  (`base: './'`), así que las URLs ya pegadas en OBS / TikTok LIVE Studio siguen funcionando.
- En el repositorio: **Settings → Pages → Source: GitHub Actions** (ya configurado).
- La dirección publicada sale del nombre del repositorio: `https://ardiladev.github.io/live-tools/`.
  Si algún día se renombra el repositorio, la dirección cambia y hay que volver a copiar las URLs de
  los widgets. Lo guardado en el panel (`localStorage`) se conserva, porque el dominio
  `ardiladev.github.io` es el mismo.
- La publicación tarda uno o dos minutos. GitHub puede servir la versión anterior hasta unos 10 minutos
  por caché: en OBS, usa **“Actualizar la caché de la página actual”** en las propiedades de la fuente.
- **Una fuente abierta sigue con el código viejo** hasta que se recarga, aunque ya se haya publicado el nuevo: una
  fuente que lleva horas abierta en OBS o en TikTok LIVE Studio no se entera sola de una corrección. En OBS, actualiza
  la caché de la fuente; en LIVE Studio, edita la fuente de enlace y vuelve a pegar la URL (o bórrala y créala de nuevo).

---

## 8. Supabase (cambios en vivo)

**Supabase** es una base de datos PostgreSQL en la nube, con API y **Realtime** (avisos al instante por
WebSocket). Aquí se usa solo para guardar la configuración de cada widget y avisarle cuando cambia.

- Proyecto: `live-tools` (organización `ardiladev`, región East US, plan gratuito).
- Dashboard: `https://supabase.com/dashboard/project/sjiptivsxisnyleyanxk`
- URL y clave pública: en `src/nucleo/nube.ts` (`SUPABASE_URL`, `SUPABASE_CLAVE`). Si se dejan vacías,
  el proyecto vuelve a funcionar sin Supabase (configuración completa en la URL).

### 8.1 Cómo viaja un cambio

```mermaid
sequenceDiagram
  participant P as Panel (navegador)
  participant S as Supabase
  participant W as Widget (OBS)
  W->>S: al abrir: se suscribe al canal "widget-<w>" y lee leer_widget(w)
  P->>S: editas algo → guardar_widget(w, secreto, config) (0,6 s después de la última tecla)
  S->>S: guarda en la tabla widgets y llama realtime.send(...)
  S-->>W: Broadcast "config" (aviso de que hay cambios)
  W->>S: leer_widget(w): la configuración nueva, desde la tabla
  W->>W: alConfig(config): se aplica sin recargar
```

El widget no usa lo que trae el aviso: el canal es público y cualquiera que conozca el `w` podría mandar
mensajes por él. Lee siempre la tabla, que solo cambia quien tiene el secreto.

Si una subida falla (corte de red), el panel la reintenta solo a los 5 s, luego 10, 20… hasta cada minuto,
y la tarjeta del widget lo muestra. Con varias pestañas del panel abiertas, cada una toma lo que guardan
las otras, así ninguna borra lo de las demás.

### 8.2 Base de datos (`supabase/esquema.sql`)

| Pieza | Qué es |
|---|---|
| Tabla `widgets` | `id` (el `w` de la URL) · `secreto` · `config` (JSON, máx. 20 KB) · `actualizado` |
| `leer_widget(id)` | Devuelve la configuración. Hay que conocer el `id`. |
| `guardar_widget(id, secreto, config)` | La primera vez crea la fila con ese secreto; después solo deja cambiarla con el mismo secreto. Al guardar, avisa por Realtime. |
| Tabla `retos` | Cola de retos: `cola` (id del widget cola.html) · `texto` · `usuario` · `origen` · `imagen` · `cantidad` · `hecho` (vacío = pendiente) · `creado` |
| `agregar_reto(cola, texto, …)` | Agrega un reto. **Sin secreto** (lo llaman los widgets), pero solo a una cola que exista y con tope de 500 pendientes. Borra los hechos de hace más de 2 días. |
| `leer_retos(cola)` | Pendientes (hasta 200, del más viejo al más nuevo), total y los 10 últimos hechos. |
| `marcar_reto(cola, secreto, id, hecho)` · `vaciar_retos(cola, secreto)` | Marcar / deshacer y vaciar. Piden el secreto del panel. |
| Tabla `fotos` (`supabase/bailarinas.sql`) | Fotos de las bailarinas: `id` · `registro` (id del widget registro.html) · `datos` (`data:image/…;base64,…` en WebP, JPEG o PNG, máx. 200.000 caracteres) |
| `guardar_foto(registro, secreto, id, datos)` · `borrar_foto(registro, secreto, id)` | Las sube y las borra el panel (piden el secreto; tope de 300 fotos). |
| `leer_fotos(ids)` | Las fotos pedidas `{id: datos}` (hasta 24). Hay que conocer el id de cada una. |
| Tabla `sonidos` (`supabase/sonidos.sql`) | Sonidos propios de las alertas: `id` · `widget` (id del widget alertas.html) · `datos` (`data:audio/…;base64,…`, máx. 450.000 caracteres) |
| `guardar_sonido(widget, secreto, id, datos)` · `borrar_sonido(widget, secreto, id)` · `leer_sonido(id)` | Guardar y borrar piden el secreto (tope de 20 por widget); para leer hay que conocer el id. |
| Tabla `regalos_bailarinas` | Una fila por regalo y por bailarina: `id` (lo pone el widget) · `registro` · `sesion` (el LIVE) · `bailarina` · `nombre` · `usuario` · `uid` · `gift_id` · `regalo` · `cantidad` · `monedas` (su parte) · `total` · `partes` · `origen` (`activador`, `equipo` o `apoyo`) · `hora` |
| `anotar_regalos(registro, filas)` | **Sin secreto** (lo llama el widget en OBS), solo a un registro que exista, hasta 200 filas; una fila con un id ya guardado no se repite; la hora no puede ser del futuro ni de hace más de 2 días. |
| `leer_sesiones(registro, secreto)` · `leer_registro(registro, secreto, sesiones)` · `borrar_sesion(registro, secreto, sesion)` | Los LIVE (hasta 300), sus filas (hasta 31 LIVE y 60.000 filas) y borrar un LIVE. Piden el secreto. |
| `leer_pantalla(registro, personas)` (`supabase/pantalla.sql`) | El LIVE del último regalo anotado: por bailarina, sus monedas, cuántas personas y sus mayores apoyos `[apodo, monedas]` (0 a 300). **Sin secreto** (es lo que se ve en pantalla). Lo leen las tarjetas y los créditos. |
| Tabla `liga_rondas` (`supabase/liga.sql`) | Una fila por ronda de la liga: `liga` · `semana` · `widget` · `ronda` · `datos` `{c, g, e}` (y en el Show por rondas `p`, `x`, `n`; máx. 2000 bytes) · `creado`. Se borran solas a los 400 días. |
| `anotar_liga(liga, widget, ronda, semana, datos)` | **Sin secreto** (lo llama el widget de la competencia), solo a una liga y un widget que existan, hasta 5000 rondas por semana; la misma ronda se reemplaza. |
| `leer_tabla_liga(liga, semana)` · `leer_liga(liga, semana)` · `borrar_ronda_liga(liga, secreto, widget, ronda)` | La tabla sumada `[{b, v, m, j}]`, las rondas `[{w, r, d, t}]` y anular una ronda (pide el secreto). |

- **RLS activo y sin políticas**, y sin permisos sobre la tabla: con la clave pública **no se puede leer ni
  listar la tabla**, solo usar las dos funciones (`security definer`).
- El **secreto** lo crea el panel la primera vez y se queda en su navegador. Quien vea la URL de un widget
  puede leer su configuración (premios, colores), pero **no cambiarla**.
- La **API key de Euler nunca se guarda en la base de datos** (con permisos temporales es un secreto de la función, ver 8.4). El usuario de TikTok sí (`u`, es público): así un cambio de cuenta
  en *Ajustes → Conexión* llega solo a los widgets. El widget espera 2 s sin cambios y se reconecta con la cuenta nueva;
  la conexión del panel (Actividad) hace lo mismo a los 1,5 s y pone en 0 los contadores de la sesión.

Si algún día hay que rehacer la base (otro proyecto, por ejemplo): Dashboard → **SQL Editor** → pegar
`supabase/esquema.sql` → **Run**, luego lo mismo con `supabase/bailarinas.sql`, `supabase/sonidos.sql`, `supabase/resultados.sql`, `supabase/pantalla.sql`, `supabase/mascotas.sql` y `supabase/liga.sql`, y poner la URL y la clave pública del proyecto nuevo en `src/nucleo/nube.ts`.

### 8.3 Lo que conviene saber

- **El panel y sus widgets van juntos.** Los identificadores y el secreto viven en el navegador donde abres
  el panel. Si abres el panel en otro navegador (o en un dock de OBS), tendrá identificadores nuevos: copia
  desde ahí las URLs de los widgets que quieras controlar desde ese navegador.
- **Si borras los datos del navegador** del panel, se pierden el secreto y los identificadores: vuelve a
  copiar las URLs (los widgets viejos dejarán de recibir cambios).
- **Plan gratuito de Supabase:** de sobra para esto (unas cuantas filas pequeñas y pocos mensajes). Un proyecto
  gratuito se **pausa tras una semana sin actividad**; se reactiva desde el dashboard. Mientras esté pausado,
  los widgets usan la última configuración que recibieron.
- La librería `@supabase/supabase-js` (versión exacta `2.117.2`, instalada con npm) se descarga aparte
  (import dinámico) solo en las páginas que escuchan Realtime: los widgets con cambios en vivo y, en el panel,
  la vista de la cola de retos. Para leer y guardar, el panel usa `fetch` directo a la API.

### 8.4 Sacar la clave de Euler de las URLs (permisos temporales)

Con esto la clave vive solo en Supabase. La URL de cada widget lleva un **código propio** (`x`) y, antes de cada conexión, el
widget pide con él un permiso (JWT de Euler) que dura 60 s y vale para una conexión y solo para tu cuenta de TikTok.
Mientras no se active en el panel, todo funciona como antes.

| Pieza | Qué es |
|---|---|
| `supabase/acceso.sql` | Columna `widgets.acceso` (huella SHA-256 del código) · `guardar_acceso(id, secreto, codigo)` · `validar_acceso(id, huella)`, que solo puede llamar la función |
| `supabase/functions/permiso/index.ts` | La función que comprueba el código (o el secreto del panel) y pide el permiso a Euler |
| `src/nucleo/permiso.ts` · `src/panel/estado/acceso.ts` | Pedir el permiso · códigos de cada widget y qué va en la URL |

**Con cuentas ([8.5](#85-cuentas-entrar-con-correo-y-contraseña)) los pasos 5 y la huella del 4 sobran:** al entrar con una cuenta
autorizada se activa solo. `PANEL_AUTORIZADO` queda para paneles usados sin cuenta.

**Activarlo (una vez):**
1. En Euler Stream crea una **clave nueva** (la actual está escrita en las URLs viejas) y anota tu número de cuenta.
2. Supabase → **SQL Editor** → pegar `supabase/acceso.sql` → **Run**.
3. Supabase → **Edge Functions → Deploy a new function → Via Editor**: nombre `permiso`, pegar
   `supabase/functions/permiso/index.ts` y desplegar. En los detalles de la función, **desactiva la verificación de JWT** (la
   función comprueba ella misma quién pide). Con la CLI: `supabase functions deploy permiso` (ya lo trae `config.toml`).
4. Supabase → **Edge Functions → Secrets**: `EULER_API_KEY` (la clave nueva), `EULER_ACCOUNT_ID` y `PANEL_AUTORIZADO` (la
   huella que muestra el panel en *Ajustes → Conexión*; si usas el panel en varios navegadores, varias separadas por comas).
5. Panel → *Ajustes → Conexión → Dónde se guarda la clave* → **Comprobar y activar**. Pide un permiso real: si algo falta, lo dice.
6. Copia de nuevo la URL de cada widget en OBS. Cuando todas funcionen, **borra la clave antigua en Euler Stream**.

**Si se filtra una URL:** «Anular URL» en la tarjeta de ese widget y copiar la nueva. La anterior ya no puede conectarse; una
conexión que ya estuviera abierta sigue hasta que se corte. Los demás widgets no cambian.

**Puente local:** los widgets ya no le mandan la clave. Escríbela como `clave` en `puente/ajustes.json`.

### 8.5 Cuentas: entrar con correo y contraseña

Al abrir el panel sale la pantalla de entrada. Con la cuenta quedan guardados el usuario de TikTok, las bailarinas, los ajustes y
el estilo de cada widget, el catálogo de regalos y los identificadores de las URLs. **Seguir sin cuenta** lo deja como antes:
todo en ese navegador.

| Pieza | Qué es |
|---|---|
| Supabase Auth | Guarda el correo, la contraseña (cifrada) y la sesión |
| `supabase/cuentas.sql` | Tabla `cuentas` (una fila por persona) · `leer_cuenta()` · `guardar_cuenta(datos, version)` · `cuenta_autorizada(huella)`, que solo puede llamar la función `permiso` |
| `src/panel/estado/cuenta.ts` · `fusionar.ts` | Sesión, guardado automático y unión de cambios |
| `src/panel/layout/Entrada.tsx` · `src/panel/vistas/cuenta/` | Pantalla de entrada · Ajustes → Mi cuenta |

**Activarlo (una vez):**
1. Supabase → **SQL Editor** → pegar `supabase/cuentas.sql` → **Run**.
2. Supabase → **Edge Functions → permiso → Code**: reemplazar por `supabase/functions/permiso/index.ts` y desplegar.
3. Supabase → **Authentication → URL Configuration → Site URL**: `https://ardiladev.github.io/live-tools/` (a donde vuelven los
   enlaces de los correos).
4. Supabase → **Authentication → Sign In / Providers → Email**: apagar **Confirm email**. El correo incluido en Supabase envía
   solo 2 mensajes por hora; para confirmar correos de verdad hay que configurar un servidor propio (SMTP).
5. Abrir el panel y **Crear una cuenta**. La primera que se crea queda autorizada para usar la clave de Euler: que sea la del
   dueño. Hazlo desde el ordenador que ya tiene los widgets de OBS, o elige «Los de este navegador» al entrar en él.

**Otros streamers** crean su cuenta igual y solo ven lo suyo. Para que usen la clave de Euler del proyecto, marca `autorizada` en
su fila (Table Editor → `cuentas`); sin eso, escriben la suya en *Conexión con TikTok*. Todas comparten los límites de Euler.

**Cómo se guarda:** 2,5 s después del último cambio (los regalos del LIVE, como mucho cada minuto). Los otros ordenadores con el
panel abierto lo reciben solos. Si dos cambian cosas distintas, se conservan las dos; si cambian lo mismo, gana el que guarda
después. Al abrir, primero se lee la cuenta y solo entonces se manda algo a OBS.

**Qué no va en la cuenta:** la clave de Euler Stream (se queda en el navegador; con la cuenta autorizada no hace falta) y el progreso
de metas y juegos, que vive en OBS. **Salir** guarda, y después deja ese navegador vacío.

---

## 9. Límites y cosas que conviene saber

- **No es una API oficial de TikTok.** Euler Stream lee el servicio interno de
  TikTok. Funciona, pero puede fallar cuando TikTok cambia algo.
- **Plan gratuito de Euler Stream:** 60 solicitudes por minuto, 500 por hora y 2500 por día, y conexiones
  limitadas. Cada widget en OBS y el panel conectado gastan conexiones por separado; la **escena única**
  ([4.19](#419-escena-única-varias-dinámicas-en-una-sola-url)) usa una sola para todas sus dinámicas.
- **Nombre y precio de los regalos no siempre llegan.** Consecuencias: la meta de **monedas** solo suma los
  regalos que traen precio; las **alertas** muestran “un regalo” si no llega el nombre (y no aplican el mínimo
  de monedas a los regalos sin precio); en el buscador, los regalos que llegan sin nombre lo esperan de ti (los que sí lo traen quedan con el
  nombre en inglés de TikTok, que puedes cambiar).
- **El catálogo de regalos vive en un solo navegador** y solo anota mientras el panel está abierto y conectado.
  Puedes poner el panel en OBS como **dock de navegador** para que esté abierto siempre que transmites.
  Ese dock tendrá su propia lista, separada de la de Chrome.
- **Las metas y los juegos** (carrera, marcador, batalla, barra de activación, jefe, subathon y subathon extensible,
  bóveda, trono y repertorio) guardan su progreso en el navegador de OBS
  (`live-tools:<juego>:<w>`) y lo conservan al recargar, hasta que el panel los reinicia. Una meta también sigue en el
  LIVE siguiente: pulsa **Empezar de cero** si quieres contar desde 0. Lo que pasa con la fuente cerrada no se cuenta.
- **El reloj de la carrera usa la hora del computador.** El panel guarda la hora en que termina la ronda; si el
  panel y OBS están en computadores distintos con la hora desajustada, los relojes no coinciden.
- **Carrera:** cada integrante necesita un regalo distinto (si dos tienen el mismo, solo suma el primero). Como
  TikTok casi nunca manda el precio, cada regalo vale lo puesto en «Monedas c/u».
- **No hay una lista oficial de IDs de regalos.** Usa el Buscador de regalos (lo más fiable, porque son los
  regalos que llegan a tu cuenta) o el navegador de regalos de TikFinity.
- **Premios:** que sean cosas que se puedan cumplir en el LIVE y que respeten las normas comunitarias de TikTok.

---

## 10. Seguridad y privacidad

- La **API key va dentro de las URLs** de los widgets (en el fragmento `#`, que no se envía a ningún servidor).
  Cualquiera que vea la URL completa puede usar tu clave: **no la muestres en pantalla ni la compartas**.
  Si se filtra, bórrala en el panel de Euler Stream y crea otra.
- Sin cuenta, el panel guarda usuario, clave, catálogo y el secreto de Supabase **solo en tu navegador** (`localStorage`)
  y en las copias de seguridad que exportes: guarda esos archivos en un lugar privado.
  En Supabase solo queda la configuración de los widgets (premios, títulos, colores…). Con cuenta, también queda todo el
  panel menos la clave de Euler; solo lo puede leer quien entra con esa cuenta (y el dueño del proyecto de Supabase).
- El repositorio no guarda claves privadas: la API key de Euler solo vive en el navegador y en las URLs que
  copias. La clave de Supabase que está en `src/nucleo/nube.ts` es la **pública** (hecha para ir en páginas web); la tabla
  está protegida como se explica en la sección 8.2. **Nunca** pongas en el código la clave secreta de Supabase.
- Los datos que vienen de TikTok (nombres, chat) se muestran siempre como texto, nunca como HTML.
- La comunicación panel ↔ vista previa usa `postMessage` restringido al mismo origen.

---

## 11. Cómo probar los cambios

Hace falta **Node.js 24** (con npm). Una vez: `npm ci`.

> **En Windows, cierra antes cualquier `npm run dev` (o `vite`) abierto.** Un programa en ejecución bloquea
> sus archivos y `npm ci` deja `node_modules` a medias; VS Code lo muestra como decenas de errores
> («Cannot find module 'react'», «JSX.IntrinsicElements»…). Arreglo: cerrar esos procesos, `npm ci` otra vez y,
> en VS Code, *TypeScript: Restart TS Server*. VS Code revisa con su propio TypeScript (6.x); el proyecto usa
> TypeScript 7 para `npm run typecheck` / `npm run build`, y el código pasa limpio con los dos.

1. **Sin conexión:** `npm run dev` y abre `http://localhost:5173` (el panel; los widgets están en
   `http://localhost:5173/ruleta.html`, etc.). Usa los botones de prueba de cada tarjeta. Los cambios en el
   código se ven al instante.
   Ojo: en local el panel **también usa el Supabase real** y crea filas de prueba en la tabla `widgets`
   (cada navegador u origen crea las suyas). Se pueden borrar desde el dashboard (Table Editor → widgets).
   Para ver la versión armada como en GitHub Pages: `npm run build && npm run preview`.
2. **Pruebas automáticas** (ninguna toca Supabase ni Euler Stream: los dos se simulan):
   - `npm run typecheck` (TypeScript estricto) y `npm test` (Vitest): las pruebas del núcleo y las
     **diferenciales**, que pasan miles de casos al azar por la versión original y por la nueva y exigen el mismo
     resultado (regalos en combo y sueltos con su espera de 2 s, likes, reloj, URL, conexión y reintentos, estilo,
     catálogo de regalos y cambios en vivo con sus 0,6 s y reintentos). Las diferenciales necesitan la versión
     original: `npm run legado:extraer` la saca del historial de git (si no está, se saltan solas).
   - **Paridad de punta a punta:** en una terminal `npm run legado` (la versión original en
     `http://localhost:8080`), en otra `npm run dev`, y `npm run e2e`: abre los 16 widgets y las 23 vistas que vienen de la versión original en las
     dos versiones con Chrome, hace lo mismo en ambas (eventos, órdenes, recargas, con un reloj simulado) y compara
     textos, clases, lo guardado en el navegador y lo que se subiría a Supabase. En las vistas del panel el texto
     se compara sin mayúsculas ni espacios (el diseño nuevo cambió el `text-transform`): mismas palabras, mismo
     orden. Para probar el build:
     `npm run build`, `node pruebas/herramientas/servir.mjs dist 4173` y `E2E_NUEVO=http://localhost:4173 npm run e2e`.
3. **Eventos simulados en Actividad:** en la consola del navegador del panel:
   ```js
   liveTools.simular({ tipo: 'regalo', usuario: 'Ana', giftId: '5655', nombre: '', cantidad: 3, diamantes: 0, imagen: '' });
   ```
4. **Con el LIVE real:** Actividad → Eventos en vivo → **Conectar al LIVE**, y pide que te envíen regalos,
   likes y follows.
5. **Cambios en vivo:** abre la URL de un widget (la de **Copy URL**) en otra pestaña, cambia algo en el
   panel y mira que el widget cambie en uno o dos segundos. Ojo: Chrome frena las animaciones en pestañas
   de fondo, así que la ruleta solo gira con su pestaña visible (en OBS siempre gira).
   Para la **carrera**, pulsa *Iniciar*, *Pausar* y *Reiniciar* en el panel y mira que el reloj del widget
   cambie (tarda menos de un segundo). En la vista previa, los botones de prueba suman aunque el reloj
   esté detenido. Para la **batalla**, suma puntos con las pruebas y pulsa *Reiniciar batalla*: los dos
   equipos vuelven a 0 sin que se recargue la vista previa. Para el **jefe**, usa «Golpe final» en la vista
   previa para ver la victoria, e *Iniciar raid* / *Reiniciar* para el reloj y la vida; elige otro monstruo en la
   tarjeta *Monstruo* y la vista previa lo cambia sin perder el daño. Para el **subathon**,
   inicia el reloj y usa las pruebas y *+5 min*: en la vista previa el tiempo sube sin recargarse. Para la
   **bóveda**, usa «Regalo de 1.000» o *Abrir ahora* para ver la apertura y *Cerrar y reiniciar* para volver a 0.
   Para el **trono**, usa «Otro espectador: 250» y «…: 1.000» para ver el cambio de rey (tarda 3 s, la espera
   del combo) y *Reiniciar trono* para dejarlo libre. El **marcador** se prueba igual que la carrera.
   **Repertorio**: «Regalo de 500» desbloquea la activa; luego *Hecha y siguiente*. **Mensaje VIP**: «1. Escribir en el
   chat» y «2. Regalo VIP» (aparece a los ~2,5 s). **Tragamonedas**: «Probar giro» o *Probar en OBS*.
   **Cola de retos**: «Reto de prueba» y «Combo ×5» muestran retos de mentira en la vista previa (se van a los 15 s;
   la cola real no se toca). Para probar la cola real, usa *+ Agregar a la cola* y luego *Hecho* / *Deshacer*.
   **Barra de activación**: «Unirme al siguiente equipo» une a la persona de prueba al primer equipo (al repetirlo, la
   cambia al siguiente), «Mi regalo de 25» le suma a su equipo y «Otra persona se une» agrega gente; *Reiniciar ronda*
   pone todo en 0. **Duelo VS**: *Iniciar* y «Unirme a Bailarina 2»: la mitad de la bailarina 1 ya se ve atrapada;
   «Mi regalo de 25», «Unirme a Bailarina 1» y *Terminar ahora*: a los 3 s la bailarina 1 se queda atrapada con su cartel (cambia el efecto en la tarjeta *Efecto para
   quien pierde*: la vista previa no se recarga ni pierde los regalos de prueba); *Reiniciar duelo* la libera. **Subathon extensible**: con la meta de 1.000, «Regalo de 500» dos veces la cumple; desde ahí,
   «+100 likes» y los regalos suman tiempo. **Show por rondas**: en *Personalizar* elige el público simulado (por ejemplo
   *Movido*) y pulsa *Iniciar show*: la vista previa juega sola y la tarjeta *Show en vivo* muestra la fase, los puntos y
   el MVP; prueba *Saltar fase*, *Pausar* y, en eliminación, *Eliminar*. También «Escribir un número (unirse)» y los
   regalos de prueba.
6. **Publicado:** después del `git push`, espera la publicación (pestaña *Actions* del repositorio) y
   recarga el panel en `https://ardiladev.github.io/live-tools/`.

---

## 12. Solución de problemas

**Primer paso para cualquier widget que no reacciona en el LIVE:** agrega `?fondo=1` justo antes del `#` de su URL
en OBS / LIVE Studio (`…/subathon.html?fondo=1#c=…`). Aparece una píldora abajo a la izquierda con el estado de la
conexión: «Conectado al LIVE de @cuenta», «@cuenta no está en vivo…», «Demasiadas conexiones…» o «La clave… no es
válida». Quítalo al terminar (con `fondo=1` el fondo deja de ser transparente).

| Síntoma | Causa probable | Solución |
|---|---|---|
| El reloj de un juego corre (Iniciar / Pausar funcionan) pero los regalos y likes no suman | La fuente está conectada a **otra cuenta**: su URL se copió con el usuario anterior y la fuente sigue abierta con código de antes del 2026-10-17 | Copia de nuevo la URL (**Copy URL**) y reemplázala en la fuente. El reloj llega por Supabase y los eventos por Euler: por eso uno funciona y el otro no |
| El subathon no suma y bajo el reloj dice «Listo para empezar» o «Terminó» | El público solo suma con el reloj en marcha o en pausa (en la vista previa suma siempre) | Pulsa **Iniciar**; si llegó a 0, **+5 min** lo revive |
| El subathon extensible no suma tiempo | Todavía no se cumple la meta (su barra no está llena) o el reloj no está iniciado | Es lo esperado: hasta cumplir la meta, ni regalos ni likes suman. Revisa la meta y pulsa **Iniciar** |
| Un regalo no suma en la barra de activación | Quien lo envió no se ha unido a ningún equipo (primero hay que enviar un activador), el reloj no está en marcha o la ronda ya terminó | Envía el regalo activador de un equipo y pulsa **Iniciar** (o **Nueva ronda**) |
| Pulso Iniciar y el widget no cambia | La URL se copió desde el panel de **otro navegador** (cada navegador tiene sus identificadores) | Copia la URL desde el panel que usas y reemplázala en la fuente |
| Un widget cuenta los likes y otro no, en el mismo LIVE | Las dos fuentes no están conectadas igual (cuenta, clave o versión) | Revisa las dos con `?fondo=1` y vuelve a copiar la URL de la que falla |
| La meta de likes va por detrás del contador de TikTok | La meta no cuenta lo que pasa con la fuente cerrada (o la fuente tiene código de antes de la corrección de likes) | Abre la fuente al empezar el LIVE y pulsa **Empezar de cero** en la meta |
| Cambié de cuenta en Ajustes y todo sigue con la anterior | Panel o fuentes con código viejo | Recarga el panel y las fuentes; desde entonces el usuario llega solo a los widgets (la clave no: si la cambias, copia de nuevo las URLs) |
| «Se alcanzó un límite de Euler Stream» o deja de conectar al final del día | Límites del plan gratuito de Euler (1.500 solicitudes al día): cada fuente abierta reintenta por su cuenta mientras no estás en vivo (unas 300 veces al día) | Cierra o desactiva las fuentes que no usas, o pasa las dinámicas a la **escena única** (una sola conexión para todas) |
| En la escena única una dinámica no aparece o sale con sus ajustes por defecto | Su configuración tiene un problema (la vista de la escena lo muestra en rojo) o la fuente de LIVE Studio se cargó antes de publicar | Corrige el aviso en su vista; en LIVE Studio, «Actualizar» la fuente de la escena |
| En la escena una dinámica cuenta doble | La misma dinámica está también como fuente suelta | Quita la fuente suelta: en la escena ya recibe el LIVE |
| El LIVE sigue, pero dejan de llegar regalos, likes y chats (a veces tras una baja de visibilidad), o la píldora dice «¿restringido en la región del servidor?» | TikTok oculta el LIVE en la región de los servidores de Euler | Abre **Iniciar puente.bat** y elige **Puente local** en Ajustes → Conexión ([4.21](#421-puente-local-eventos-desde-tu-pc)). Para confirmar la causa: si TikFinity (que se conecta desde tu PC) sí recibe eventos y Euler no, es esto |
| «No responde el puente local» | La ventana del puente está cerrada, o el puerto cambió | Abre **Iniciar puente.bat**; si cambiaste `puerto` en `ajustes.json`, pon la misma dirección en el panel |
| Publiqué un cambio y no se ve | Caché de GitHub Pages o fuente abierta desde antes | Ver la [sección 7](#7-publicación-en-github-pages) |

**Ver qué cuenta usa cada fuente de TikTok LIVE Studio** sin abrirlas: los registros de LIVE Studio
(`%APPDATA%\TikTok LIVE Studio\logs\LS-main.<fecha>*.log`) guardan la URL de cada fuente. En `#c=` va un JSON en
base64 url-safe con `u` (cuenta), `k` (API key) y `w` (identificador). Al revisarlos, **no compartas ni muestres `k`**.

