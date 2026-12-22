// =============================================================================
// widgets/barraActivacion/motor.ts — Reglas de la "Barra de activación" (sin React)
//
// Una sola barra repartida en 2 a 4 cuadrantes, uno por equipo. Cada equipo tiene su regalo
// activador. Las reglas (las mismas del widget original, legado/js/widgets/activacion.js):
//   - Quien envía el activador de un equipo queda unido a él (ese regalo ya le suma).
//   - Desde ahí, CUALQUIER regalo de esa persona suma sus monedas a su equipo.
//   - Si envía el activador de otro equipo, se cambia: lo que ya sumó se queda donde estaba.
//   - Los regalos de quien no se ha unido a ningún equipo no suman.
// Cada cuadrante ocupa de la barra la parte del total de monedas que lleva su equipo (sin
// monedas, todos miden lo mismo). Las monedas solo suman con el reloj en marcha (y unos segundos
// de gracia al final, por los combos que se cuentan tarde); unirse sí se puede antes de iniciar.
// Al terminar, gana el equipo con más monedas.
//
// Módulos (2026-11-24, src/nucleo/conteo.ts): con `fu` = 'mixto' también suman los likes (tap tap)
// de quien ya está en un equipo (cada `lx` likes = 1 moneda) y con 'likes' SOLO suman los likes
// (1 like = 1 punto). Con `ch` (obligatorio con likes) también se une quien escribe en el chat
// una de las palabras del equipo. Con Hora feliz (`hf`), todo lo que suma vale x veces.
// Los likes de un mensaje se le anotan completos a quien lo mandó: TikTok no entrega todos los
// mensajes de likes, pero cada uno trae lo que subió el total (ver contadorLikes), así que
// repartirlo así sale proporcional a lo que da cada equipo.
//
// Modo número (`nm`, 2026-12-14, ver src/nucleo/numeros.ts): el público se une SOLO escribiendo en
// el chat el número de una bailarina del equipo (`nu`), y solo con la ronda en curso (en marcha o
// en pausa); el activador ya no une a nadie. Desde ahí, cualquier regalo suyo suma, como siempre.
//
// A cada persona se la reconoce por el id de su cuenta (`uid`); los regalos de prueba del panel
// no lo traen y se reconocen por el nombre. La ronda (monedas, quién está en cada equipo y quién
// aportó más) se guarda en este navegador (live-tools:activacion:<w>, o …:url sin `w`) como
// { ro, p: [monedas × 4], per: [[clave, nombre, equipo, aportes × 4], …] }: si OBS recarga la
// fuente, se conserva.
//
// El motor lleva la ronda como el original (mutable, por dentro) y publica una foto inmutable
// para pintar cada vez que el original pintaba.
// =============================================================================

import { normalizarLiga, SIN_LIGA, type Liga } from '../../nucleo/liga';
import { crearEstadoObservable, type Observable } from '../../hooks/useMotor';
import {
  cuentanLikes, cuentanRegalos, equipoPorChat, multiplicador, normalizarConteo, puntosDeLikes, unidadDe,
  type Conteo, type HoraFeliz,
} from '../../nucleo/conteo';
import { normalizarFinal, type Final } from '../../nucleo/final';
import {
  enGracia, escribirGuardado, leerGuardado, prueba, relojCuenta, urlSegura,
} from '../../nucleo/juego';
import {
  equipoPorNumero, ESPERA_NUMERO, INVITACION_NUMERO, modoNumero, rondaEnCurso,
} from '../../nucleo/numeros';
import { leerReloj } from '../../nucleo/reloj';
import { sonar } from '../../nucleo/sonido';
import type { EventoChat, EventoLike, EventoLive, EventoRegalo } from '../../tipos/eventos';
import type { LecturaReloj, RelojRonda } from '../../tipos/reloj';
import {
  MAX_EQUIPOS, MIN_EQUIPOS, normalizarEquipo,
  type ConfigBarraActivacion, type EquipoBarraActivacion, type EquipoConfigBarraActivacion,
} from './config';

export const CLAVE_RONDA = 'live-tools:activacion:';
export const CUADRANTE_MIN = 3;     // % mínimo de un cuadrante con monedas (para que siempre se vea)
export const ANCHO_ETIQUETA = 8;    // % mínimo de un cuadrante para mostrar su imagen y porcentaje
export const AVISO_UNION_MS = 3500; // cuánto se ve "Fulano se unió a…"
export const AVISO_FINAL_S = 5;     // segundos finales con "tic" de aviso
export const MAX_PERSONAS = 5000;   // personas que se recuerdan por ronda (el guardado no crece sin fin)
export const MAX_APOYOS = 60;       // personas de cada equipo que se muestran como burbuja (Duelo VS)

const formato = new Intl.NumberFormat('es-CO');

export const INVITACION_REGALO = 'Envía un regalo activador para unirte a un equipo';

/** Cómo unirse, para el aviso de abajo (cambia con los módulos: chat, tap tap, números). */
export function invitacionDe(c: Conteo, numero = false): string {
  if (numero) return INVITACION_NUMERO;
  if (c.fuente === 'likes') return 'Escribe el nombre de un equipo y dale tap tap';
  if (c.chat) return 'Escribe el nombre de un equipo (o envía su activador) para unirte';
  return INVITACION_REGALO;
}

/** "+25" flotante que sube desde la ficha de un equipo. */
export interface SumaFlotante {
  id: number;
  equipo: number;
  suma: number;
}

/** Alguien del público unido a un equipo, para pintarlo como burbuja (Duelo VS). */
export interface Apoyo {
  clave: string;
  nombre: string;
  /** Su foto de TikTok, o '' si no llegó. */
  foto: string;
}

export interface EstadoBarraActivacion {
  equipos: EquipoBarraActivacion[];
  reloj: RelojRonda;
  /** Monedas de los equipos en juego. */
  puntos: number[];
  /** Personas unidas a cada equipo. */
  miembros: number[];
  /** Quiénes son, en el orden en que se unieron (solo con `conApoyos`; si no, vacío). Si pasan de
      MAX_APOYOS, quedan los que más aportaron y, entre iguales, los últimos en llegar. */
  apoyos: Apoyo[][];
  /** Quién aportó más a cada equipo (null = nadie). */
  mejores: (string | null)[];
  avisoUnion: { texto: string; hasta: number } | null;
  /** false = el último repintado vino de la configuración o del reloj (las cifras saltan). */
  animarCifras: boolean;
  /** Sube con cada repintado completo (corta las cuentas a medias, como animarCifra). */
  pintadas: number;
  sumas: SumaFlotante[];
  /** Por equipo: cuántas veces sumó (reinicia el "golpe" de su ícono). */
  golpes: number[];
  /** Lo que se cuenta: 'monedas', 'puntos' (regalos + likes) o 'likes'. */
  unidad: string;
  /** Cómo unirse, para el aviso de abajo cuando no pasa nada. */
  invitacion: string;
  /** La ronda (`ro`). */
  ronda: number;
  /** Al terminar: corona, castigos y Cola de retos (src/nucleo/final.ts). */
  final: Final;
  /** El `w` del widget (para anotar el resultado de cada ronda). */
  widget: string;
  /** Modo número: se unen escribiendo el número de una bailarina (se ve sobre su foto). */
  modoNumero: boolean;
  /** Liga de la semana (lg, sm). */
  liga: Liga;
}

export interface MotorBarraActivacion extends Observable<EstadoBarraActivacion> {
  aplicarConfig(cfg: ConfigBarraActivacion): void;
  alEvento(evento: EventoLive): void;
  quitarSuma(id: number): void;
  /** Sonidos del reloj y repintado al cambiar de estado (se llama cuando cambia el estado o el segundo). */
  alPintarReloj(lectura: LecturaReloj): void;
}

interface Persona {
  nombre: string;
  /** Índice del equipo (-1 = ninguno). */
  equipo: number;
  /** Monedas que aportó a cada uno de los 4 equipos. */
  aportes: number[];
  /** Su foto de TikTok (solo con `conApoyos`). */
  foto?: string;
}

/** Monedas de los 4 equipos, y lo que aportó cada persona a cada uno (lo que falte, en 0). */
const cuatro = (lista?: readonly unknown[]): number[] =>
  Array.from({ length: MAX_EQUIPOS }, (_, i) => Math.max(0, Number(lista?.[i]) || 0));


// -----------------------------------------------------------------------------
// Cálculos para pintar (puros)
// -----------------------------------------------------------------------------

/** Índice del equipo que va ganando, o `null` si no hay monedas o hay empate arriba. */
export function quienGana(lista: readonly number[]): number | null {
  const maximo = Math.max(0, ...lista);
  if (!maximo) return null;
  const primeras = lista.filter((p) => p === maximo).length;
  return primeras === 1 ? lista.indexOf(maximo) : null;
}

/**
 * Qué parte de la barra ocupa cada cuadrante (en %, suman 100): la parte del total de monedas
 * de su equipo. Un equipo con monedas nunca baja de CUADRANTE_MIN; sin monedas en total,
 * todos miden lo mismo.
 */
export function anchos(lista: readonly number[]): number[] {
  const total = lista.reduce((a, b) => a + b, 0);
  if (!total) return lista.map(() => 100 / lista.length);
  const crudos = lista.map((p) => (p ? Math.max(CUADRANTE_MIN, (p / total) * 100) : 0));
  const suma = crudos.reduce((a, b) => a + b, 0);
  return crudos.map((a) => (a / suma) * 100);
}

/** El aviso de abajo (quién se unió, quién va ganando, quién ganó) y su color. */
export function avisoDe(e: EstadoBarraActivacion, lectura: LecturaReloj, ahora: number): { texto: string; color: string } {
  const lider = quienGana(e.puntos);
  const hayMonedas = Math.max(0, ...e.puntos) > 0;
  let texto: string;
  if (e.avisoUnion && ahora < e.avisoUnion.hasta) texto = e.avisoUnion.texto;
  else if (lectura.estado === 'fin') {
    texto = lider === null
      ? (hayMonedas ? 'Terminó en empate' : 'Terminó la ronda')
      : `¡Ganó ${e.equipos[lider]?.nombre} con ${formato.format(e.puntos[lider] ?? 0)} ${e.unidad}!`;
  } else if (lider !== null) texto = `Va ganando ${e.equipos[lider]?.nombre}`;
  else if (e.modoNumero && lectura.estado === 'listo' && !prueba) texto = ESPERA_NUMERO;
  else texto = hayMonedas ? 'Empate' : e.invitacion;
  return { texto, color: lider === null ? 'transparent' : (e.equipos[lider]?.color ?? 'transparent') };
}


// -----------------------------------------------------------------------------
// Motor
// -----------------------------------------------------------------------------

/**
 * `prefijo`: dónde se guarda la ronda (el Duelo VS usa estas mismas reglas con su propia clave,
 * src/widgets/duelo). `conApoyos`: además publica quién está en cada equipo, con su foto (y guarda
 * la foto de quienes se ven como quinto dato de su fila en `per`).
 */
export function crearMotorBarraActivacion(prefijo: string = CLAVE_RONDA, { conApoyos = false }: { conApoyos?: boolean } = {}): MotorBarraActivacion {
  const estado = crearEstadoObservable<EstadoBarraActivacion>({
    equipos: [], reloj: { e: 'listo', d: 180 }, puntos: [], miembros: [], apoyos: [], mejores: [], avisoUnion: null,
    animarCifras: false, pintadas: 0, sumas: [], golpes: cuatro(),
    unidad: 'monedas', invitacion: INVITACION_REGALO, ronda: 0, final: normalizarFinal(undefined), widget: '',
    modoNumero: false,
    liga: SIN_LIGA,
  });

  let equipos: EquipoBarraActivacion[] = [];
  let precios: Record<string, unknown> = {};
  let sonido = true;
  let ronda: number | null = null;
  let reloj: RelojRonda = { e: 'listo', d: 180 };
  let conteo: Conteo = normalizarConteo(undefined);
  let numero = false; // modo número (`nm`)
  let horaFeliz: HoraFeliz | undefined;
  // Likes que todavía no alcanzan una moneda (modo mixto), por equipo. No se guardan: son sueltos.
  let restoLikes: number[] = cuatro();
  let claveGuardado = '';
  // La ronda: monedas por equipo y, por persona, su equipo y lo que aportó a cada uno. Se llevan
  // siempre los 4 equipos, aunque haya menos en juego: así no se pierde nada si el panel quita
  // uno a mitad de ronda y luego lo vuelve a poner.
  let puntos: number[] = cuatro();
  let personas = new Map<string, Persona>();
  let avisoUnion: EstadoBarraActivacion['avisoUnion'] = null;
  let siguienteSuma = 1;
  let estadoAnterior: LecturaReloj['estado'] | null = null;
  let ultimoTic: number | null = null;

  /** Las monedas de los equipos en juego. */
  const enJuego = (): number[] => puntos.slice(0, equipos.length);

  /** Equipo de una persona, o -1 si no tiene (o si su equipo no está en juego: tiene que volver a unirse). */
  const equipoDe = (persona: Persona | undefined): number =>
    (persona && persona.equipo >= 0 && persona.equipo < equipos.length ? persona.equipo : -1);

  /** Cuántas personas hay en cada equipo y quién aportó más a cada uno. */
  function resumenEquipos(): { miembros: number[]; mejores: (string | null)[] } {
    const miembros = equipos.map(() => 0);
    const mejores: ({ nombre: string; monedas: number } | null)[] = equipos.map(() => null);
    for (const persona of personas.values()) {
      const equipo = equipoDe(persona);
      if (equipo >= 0) miembros[equipo] = (miembros[equipo] ?? 0) + 1;
      mejores.forEach((mejor, i) => {
        const monedas = persona.aportes[i] ?? 0;
        if (monedas > 0 && (!mejor || monedas > mejor.monedas)) mejores[i] = { nombre: persona.nombre, monedas };
      });
    }
    return { miembros, mejores: mejores.map((m) => m?.nombre ?? null) };
  }

  /** Quiénes se ven como burbuja en cada equipo (ver EstadoBarraActivacion.apoyos). */
  function apoyosEquipos(): Apoyo[][] {
    if (!conApoyos) return [];
    const grupos: { apoyo: Apoyo; aporte: number; orden: number }[][] = equipos.map(() => []);
    let orden = 0;
    for (const [clave, p] of personas) {
      const i = equipoDe(p);
      grupos[i]?.push({ apoyo: { clave, nombre: p.nombre, foto: p.foto ?? '' }, aporte: p.aportes[i] ?? 0, orden: orden++ });
    }
    return grupos.map((grupo) => (grupo.length <= MAX_APOYOS ? grupo
      : grupo.sort((a, b) => b.aporte - a.aporte || b.orden - a.orden).slice(0, MAX_APOYOS).sort((a, b) => a.orden - b.orden)
    ).map((g) => g.apoyo));
  }

  /** Recuerda la foto de la persona. La primera que llega: la dirección cambia en cada evento. */
  function recordarFoto(persona: Persona, foto: string | undefined): void {
    if (conApoyos && !persona.foto) persona.foto = urlSegura(foto);
  }

  /** Publica lo que se pinta. `repintar`: como el pintar() del original (cifras, aviso, leyenda). */
  function publicar(cambios: Partial<EstadoBarraActivacion> = {}, { repintar = true } = {}): void {
    estado.fijar((e) => ({
      ...e,
      equipos: [...equipos],
      reloj,
      puntos: enJuego(),
      ...resumenEquipos(),
      apoyos: apoyosEquipos(),
      avisoUnion,
      pintadas: repintar ? e.pintadas + 1 : e.pintadas,
      ...cambios,
    }));
  }

  // ---------- Ronda guardada (para que una recarga de OBS no la borre) ----------

  function restaurarRonda(): void {
    const guardado = leerGuardado<{ ro: number; p: unknown[]; per: unknown[] }>(claveGuardado);
    if (guardado?.ro !== ronda) return; // la ronda empieza en 0
    if (Array.isArray(guardado.p)) puntos = cuatro(guardado.p);
    if (Array.isArray(guardado.per)) {
      for (const fila of guardado.per) {
        const [clave, nombre, equipo, aportes, foto] = Array.isArray(fila) ? fila : [];
        if (!clave || !Array.isArray(aportes)) continue;
        const persona: Persona = { nombre: String(nombre || ''), equipo: Number.isInteger(equipo) ? Number(equipo) : -1, aportes: cuatro(aportes) };
        recordarFoto(persona, foto);
        personas.set(String(clave), persona);
      }
    }
  }

  function guardarRonda(): void {
    // Las fotos, solo las de quienes se ven: sus direcciones son largas y el guardado no debe crecer.
    const conFoto = new Set(apoyosEquipos().flat().filter((a) => a.foto).map((a) => a.clave));
    const per = [...personas].map(([clave, p]) => (
      conFoto.has(clave) ? [clave, p.nombre, p.equipo, p.aportes, p.foto] : [clave, p.nombre, p.equipo, p.aportes]));
    escribirGuardado(claveGuardado, { ro: ronda, p: puntos, per });
  }

  // ---------- Configuración ----------

  function aplicarConfig(cfg: ConfigBarraActivacion): void {
    const lista: (EquipoConfigBarraActivacion | undefined)[] = Array.isArray(cfg.eq) ? cfg.eq.slice(0, MAX_EQUIPOS) : [];
    while (lista.length < MIN_EQUIPOS) lista.push({});
    const cantidadAntes = equipos.length;
    equipos = lista.map(normalizarEquipo);
    precios = cfg.pr && typeof cfg.pr === 'object' ? cfg.pr : {};
    sonido = cfg.s !== 0;
    reloj = cfg.t && typeof cfg.t === 'object' ? cfg.t : { e: 'listo', d: 180 };
    conteo = normalizarConteo(cfg);
    numero = modoNumero(cfg) && cfg.md !== 'subasta';
    horaFeliz = cfg.hf;
    claveGuardado = `${prefijo}${cfg.w || 'url'}`;

    // Ronda nueva (el panel pulsó "Reiniciar" o "Nueva ronda"): todo vuelve a 0.
    const nuevaRonda = Number(cfg.ro) || 0;
    if (nuevaRonda !== ronda) {
      ronda = nuevaRonda;
      puntos = [];
      personas = new Map();
      restoLikes = cuatro();
      restaurarRonda();
    }
    puntos = cuatro(puntos);
    for (const persona of personas.values()) persona.aportes = cuatro(persona.aportes);

    // Si cambia cuántos equipos hay, el original rehace las fichas: los "+N" que subían se van.
    const cambios: Partial<EstadoBarraActivacion> = {
      animarCifras: false, unidad: unidadDe(conteo), invitacion: invitacionDe(conteo, numero),
      ronda: ronda ?? 0, final: normalizarFinal(cfg), widget: String(cfg.w || ''), modoNumero: numero, liga: normalizarLiga(cfg),
    };
    if (equipos.length !== cantidadAntes) cambios.sumas = [];
    publicar(cambios);
  }

  // ---------- Regalos ----------

  /** ¿Suman monedas los regalos que llegan ahora? Con el reloj en marcha (y la gracia final). */
  const cuentaAhora = (): boolean => prueba || relojCuenta(reloj);

  /** ¿Terminó la ronda del todo? Entonces ni se suma ni se une nadie (hasta la próxima ronda). */
  const rondaCerrada = (): boolean => !prueba && leerReloj(reloj).estado === 'fin' && !enGracia(reloj);

  /** Monedas de un regalo: el precio que manda TikTok, el del activador, el del Buscador o 1. */
  function monedasDe(evento: EventoRegalo, activado: number): number {
    const precio = Number(evento.diamantes)
      || (activado >= 0 ? (equipos[activado]?.valor ?? 0) : 0)
      || Number(precios[String(evento.giftId ?? '')])
      || 1;
    return precio * Math.max(1, Number(evento.cantidad) || 1);
  }

  /** La persona que manda un evento (por su cuenta; las pruebas del panel, por su nombre). */
  const claveDe = (evento: { uid?: string; usuario?: string }): string => String(evento.uid || evento.usuario || '');

  /**
   * Une a la persona `clave` al equipo `i` (o la cambia). Devuelve la persona, o null si ya no
   * caben más personas en la ronda. Avisa en pantalla y suena.
   */
  function unirse(clave: string, usuario: string, i: number): Persona | null {
    let persona = personas.get(clave);
    if (equipoDe(persona) === i) return persona ?? null;
    if (!persona) {
      if (personas.size >= MAX_PERSONAS) return null;
      persona = { nombre: '', equipo: -1, aportes: cuatro() };
      personas.set(clave, persona);
    }
    const cambio = equipoDe(persona) >= 0;
    persona.equipo = i;
    avisoUnion = {
      texto: `${usuario || 'Alguien'} ${cambio ? 'se cambió a' : 'se unió a'} ${equipos[i]?.nombre}`,
      hasta: Date.now() + AVISO_UNION_MS,
    };
    if (sonido) sonar({ frecuencia: 587, duracion: 0.2, subida: 1.3 });
    return persona;
  }

  /** Suma al equipo de la persona (con la Hora feliz) y prepara el "+N" y el golpe de su ícono. */
  function sumar(persona: Persona, base: number, cambios: Partial<EstadoBarraActivacion>): void {
    const i = persona.equipo;
    const suma = Math.round(base * multiplicador(horaFeliz));
    if (suma <= 0) return;
    const liderAntes = quienGana(enJuego());
    puntos[i] = (puntos[i] ?? 0) + suma;
    persona.aportes[i] = (persona.aportes[i] ?? 0) + suma;
    // "+25" que sube desde la ficha del equipo, y un golpe en su ícono.
    const { sumas, golpes } = estado.obtener();
    cambios.sumas = [...(cambios.sumas ?? sumas), { id: siguienteSuma++, equipo: i, suma }];
    cambios.golpes = (cambios.golpes ?? golpes).map((g, j) => (j === i ? g + 1 : g));
    // Sonido solo cuando cambia quién va ganando (una lluvia de rosas no debe sonar cada vez).
    const lider = quienGana(enJuego());
    if (sonido && lider !== liderAntes && lider !== null) sonar({ frecuencia: 660, duracion: 0.35 });
  }

  function alRegalo(evento: EventoRegalo): void {
    if (rondaCerrada()) return;
    const clave = claveDe(evento);
    if (!clave) return;
    const giftId = String(evento.giftId ?? '');
    // En modo número, ningún regalo une a nadie: solo el número escrito en el chat.
    const activado = numero ? -1 : equipos.findIndex((e) => e.giftId && e.giftId === giftId);

    // Si el panel no tenía la imagen del activador y TikTok la manda, se usa desde ya.
    let imagenNueva = false;
    const equipoActivado = equipos[activado];
    if (equipoActivado && evento.imagen && !equipoActivado.imagen) {
      equipos[activado] = { ...equipoActivado, imagen: urlSegura(evento.imagen) };
      imagenNueva = true;
    }
    /** Lo que el original ya pintó antes de salir (solo la imagen aprendida). */
    const salir = (): void => { if (imagenNueva) publicar({}, { repintar: false }); };

    // Con el activador, se une (o se cambia) a ese equipo.
    const persona = activado >= 0 ? unirse(clave, evento.usuario, activado) : personas.get(clave);
    if (!persona || equipoDe(persona) < 0) { salir(); return; } // no se ha unido a ningún equipo en juego: no suma
    persona.nombre = String(evento.usuario || persona.nombre || 'Alguien').slice(0, 24);
    recordarFoto(persona, evento.foto);

    const cambios: Partial<EstadoBarraActivacion> = { animarCifras: true };
    if (cuentaAhora() && cuentanRegalos(conteo)) sumar(persona, monedasDe(evento, activado), cambios);
    guardarRonda();
    publicar(cambios);
  }

  /**
   * Unirse escribiendo una palabra del equipo (si el panel lo permite) o, en modo número, el
   * número de una de sus bailarinas (solo con la ronda en curso).
   */
  function alChat(evento: EventoChat): void {
    if (numero ? !(prueba || rondaEnCurso(reloj)) : (!conteo.chat || rondaCerrada())) return;
    const clave = claveDe(evento);
    const i = numero
      ? equipoPorNumero(evento.texto, equipos.map((e) => e.numeros))
      : equipoPorChat(evento.texto, equipos.map((e) => e.palabras));
    if (!clave || i < 0 || equipoDe(personas.get(clave)) === i) return;
    const persona = unirse(clave, evento.usuario, i);
    if (!persona) return;
    persona.nombre = String(evento.usuario || persona.nombre || 'Alguien').slice(0, 24);
    recordarFoto(persona, evento.foto);
    guardarRonda();
    publicar({ animarCifras: true });
  }

  /** Tap tap de quien ya está en un equipo (modos mixto y solo likes). */
  function alLike(evento: EventoLike): void {
    if (!cuentanLikes(conteo) || rondaCerrada() || !cuentaAhora()) return;
    const persona = personas.get(claveDe(evento));
    if (!persona || equipoDe(persona) < 0) return;
    recordarFoto(persona, evento.foto);
    const i = persona.equipo;
    const [base, resto] = puntosDeLikes(Number(evento.cantidad) || 0, restoLikes[i] ?? 0, conteo);
    restoLikes[i] = resto;
    if (base <= 0) return;
    const cambios: Partial<EstadoBarraActivacion> = { animarCifras: true };
    sumar(persona, base, cambios);
    guardarRonda();
    publicar(cambios);
  }

  return {
    obtener: estado.obtener,
    suscribir: estado.suscribir,
    aplicarConfig,
    alEvento(evento) {
      if (evento.tipo === 'regalo') alRegalo(evento);
      else if (evento.tipo === 'chat') alChat(evento);
      else if (evento.tipo === 'like') alLike(evento);
    },
    quitarSuma(id) {
      estado.fijar((e) => ({ ...e, sumas: e.sumas.filter((s) => s.id !== id) }));
    },
    alPintarReloj({ estado: estadoReloj, restanteMs }) {
      // Sonidos: "tic" en los últimos segundos y campana al terminar (solo si se vio terminar).
      const segundo = Math.ceil(restanteMs / 1000);
      if (sonido && estadoReloj === 'corre' && segundo <= AVISO_FINAL_S && segundo !== ultimoTic) {
        ultimoTic = segundo;
        sonar({ frecuencia: 990, duracion: 0.08, volumen: 0.08, subida: 1 });
      }
      if (sonido && estadoReloj === 'fin' && estadoAnterior === 'corre') sonar({ frecuencia: 523, duracion: 0.9, subida: 2 });
      // Al cambiar de estado, el original repinta todo sin animar (el aviso dice "Ganó…" al terminar).
      if (estadoReloj !== estadoAnterior && estadoAnterior !== null) publicar({ animarCifras: false });
      estadoAnterior = estadoReloj;
    },
  };
}
