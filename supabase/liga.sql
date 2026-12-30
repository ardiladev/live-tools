-- =============================================================================
-- liga.sql — Liga de la semana: las victorias de cada bailarina en las competencias
--
-- Continúa supabase/esquema.sql (necesita su tabla `widgets`). Se ejecuta UNA vez en el
-- proyecto de Supabase: Dashboard → SQL Editor → pegar → Run. Se puede volver a ejecutar
-- sin problema (no borra datos).
--
-- Pedido del usuario (2026-12-14): las competencias (Carrera, Activador, Batalla, Barra de
-- activación y Duelo VS) ya no son enfrentamientos sueltos: cada ronda que termina le da una
-- victoria a la ganadora, y las victorias se suman durante la semana (que se cierra a mano desde
-- el panel con «Nueva semana»).
--
-- Cada widget de competencia, al terminar una ronda, anota aquí quién jugó, cuántas monedas
-- juntó cada lado y quién ganó (una fila por ronda; si la vuelve a mandar, se reemplaza). La
-- liga es el widget liga.html: su id (`liga`) agrupa las rondas de todas las competencias y la
-- semana (`semana`, la hora en que empezó, ms) separa una semana de otra. Leer la tabla solo pide
-- conocer el id de la liga (no hay nada privado: es lo mismo que se ve en pantalla); anular una
-- ronda pide el secreto del panel.
--
-- datos = { c: competencia ('carrera', 'marcador', 'batalla', 'activacion', 'duelo', 'zukaa', 'show'),
--           g: lado ganador (0, 1… o -1 = empate / sin regalos),
--           e: [[[ids de sus bailarinas], monedas], …] (un elemento por lado),
--           y, solo el Show por rondas (2026-12-18):
--           p: cuántas victorias vale (0 a 10; sin `p`, 1): ronda +1, FINAL +2, campeona +3…,
--           x: 1 = premio y no ronda jugada (la campeona del show: no suma a «rondas jugadas»),
--           n: qué fue («Ronda 2», «FINAL», «Remontada»…), para el detalle del panel }
--
-- Actualización del 2026-12-18 (Show por rondas): solo cambia leer_tabla_liga (cuenta `p` y `x`).
-- Volver a ejecutar este archivo completo la aplica sin tocar las rondas guardadas.
--
-- Secciones: 1. Tabla · 2. Anotar una ronda · 3. Leer · 4. Anular una ronda · 5. Permisos
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Tabla
-- -----------------------------------------------------------------------------

create table if not exists public.liga_rondas (
  liga    text not null references public.widgets (id) on delete cascade,
  semana  bigint not null,
  widget  text not null,
  ronda   bigint not null,
  datos   jsonb not null check (octet_length(datos::text) <= 2000),
  creado  timestamptz not null default now(),
  primary key (liga, widget, ronda)
);

create index if not exists liga_rondas_semana on public.liga_rondas (liga, semana, creado);

comment on table public.liga_rondas is 'Rondas de las competencias de Live Tools para la Liga de la semana (las anota el widget en OBS al terminar).';

alter table public.liga_rondas enable row level security;
-- Sin políticas: solo se toca con las funciones de abajo.


-- -----------------------------------------------------------------------------
-- 2. Anotar una ronda (lo llama el widget de la competencia al terminar)
-- -----------------------------------------------------------------------------
-- Límites: la liga y el widget tienen que existir; hasta 5.000 rondas por semana; las rondas de
-- más de un año se borran solas.

create or replace function public.anotar_liga(p_liga text, p_widget text, p_ronda bigint, p_semana bigint, p_datos jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.widgets where id = p_liga) then
    raise exception 'Esa liga no existe' using errcode = '42501';
  end if;
  if not exists (select 1 from public.widgets where id = p_widget) then
    raise exception 'Ese widget no existe' using errcode = '42501';
  end if;
  if p_semana is null or p_semana <= 0 or jsonb_typeof(p_datos -> 'e') is distinct from 'array' then
    raise exception 'Ronda inválida' using errcode = '22023';
  end if;
  if (select count(*) from public.liga_rondas where liga = p_liga and semana = p_semana) >= 5000
     and not exists (select 1 from public.liga_rondas where liga = p_liga and widget = p_widget and ronda = p_ronda) then
    raise exception 'La semana ya tiene demasiadas rondas' using errcode = '54000';
  end if;
  insert into public.liga_rondas (liga, semana, widget, ronda, datos)
  values (p_liga, p_semana, p_widget, p_ronda, p_datos)
  on conflict (liga, widget, ronda) do update set semana = excluded.semana, datos = excluded.datos, creado = now();
  delete from public.liga_rondas where liga = p_liga and creado < now() - interval '400 days';
end;
$$;


-- -----------------------------------------------------------------------------
-- 3. Leer
-- -----------------------------------------------------------------------------

-- Las rondas de una semana, de la más vieja a la más nueva (para el panel: detalle y Excel):
--   [{ w: widget, r: ronda, d: datos, t: hora (ms) }]
create or replace function public.leer_liga(p_liga text, p_semana bigint)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'w', r.widget, 'r', r.ronda, 'd', r.datos,
    't', floor(extract(epoch from r.creado) * 1000)::bigint
  ) order by r.creado, r.widget, r.ronda), '[]'::jsonb)
  from (
    select * from public.liga_rondas
    where liga = p_liga and semana = p_semana
    order by creado
    limit 5000
  ) r;
$$;

-- La tabla de la semana ya sumada (para los widgets, que la leen seguido):
--   [{ b: bailarina, v: victorias (cada ronda ganada vale su `p`, o 1), m: monedas (las de un equipo
--      se reparten en partes iguales), j: rondas jugadas (sin los premios `x`) }]
-- de la que va primera a la última (victorias, luego monedas).
create or replace function public.leer_tabla_liga(p_liga text, p_semana bigint)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with lados as (
    select
      (r.datos ->> 'g')::integer as ganador,
      (l.orden - 1)::integer as lado,
      l.equipo -> 0 as ids,
      coalesce((l.equipo ->> 1)::numeric, 0) as monedas,
      -- Cuántas victorias vale (Show por rondas); cualquier otra cosa que no sea un número, 1.
      case when jsonb_typeof(r.datos -> 'p') = 'number'
        then least(10, greatest(0, round((r.datos ->> 'p')::numeric)))::integer
        else 1 end as peso,
      coalesce(r.datos ->> 'x', '') = '1' as premio
    from public.liga_rondas r
    cross join lateral jsonb_array_elements(r.datos -> 'e') with ordinality as l(equipo, orden)
    where r.liga = p_liga and r.semana = p_semana
      and jsonb_typeof(l.equipo -> 0) = 'array'
  ),
  por_bailarina as (
    select
      b.id as bailarina,
      case when lados.ganador = lados.lado then lados.peso else 0 end as victoria,
      lados.monedas / greatest(jsonb_array_length(lados.ids), 1) as monedas,
      lados.premio
    from lados
    cross join lateral jsonb_array_elements_text(lados.ids) as b(id)
  ),
  tabla as (
    select bailarina, sum(victoria)::integer as v, round(sum(monedas), 2) as m, (count(*) filter (where not premio))::integer as j
    from por_bailarina
    group by bailarina
  )
  select coalesce(jsonb_agg(jsonb_build_object('b', bailarina, 'v', v, 'm', m, 'j', j) order by v desc, m desc, bailarina), '[]'::jsonb)
  from tabla;
$$;


-- -----------------------------------------------------------------------------
-- 4. Anular una ronda (desde el panel, con el secreto: p. ej. una ronda de prueba)
-- -----------------------------------------------------------------------------

create or replace function public.borrar_ronda_liga(p_liga text, p_secreto text, p_widget text, p_ronda bigint)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  borradas integer;
begin
  if not exists (select 1 from public.widgets where id = p_liga and secreto = p_secreto) then
    raise exception 'El secreto no corresponde a esta liga' using errcode = '42501';
  end if;
  delete from public.liga_rondas where liga = p_liga and widget = p_widget and ronda = p_ronda;
  get diagnostics borradas = row_count;
  return borradas;
end;
$$;


-- -----------------------------------------------------------------------------
-- 5. Permisos: solo las funciones
-- -----------------------------------------------------------------------------

revoke all on table public.liga_rondas from anon, authenticated;
revoke all on function public.anotar_liga(text, text, bigint, bigint, jsonb) from public;
revoke all on function public.leer_liga(text, bigint) from public;
revoke all on function public.leer_tabla_liga(text, bigint) from public;
revoke all on function public.borrar_ronda_liga(text, text, text, bigint) from public;
grant execute on function public.anotar_liga(text, text, bigint, bigint, jsonb) to anon, authenticated;
grant execute on function public.leer_liga(text, bigint) to anon, authenticated;
grant execute on function public.leer_tabla_liga(text, bigint) to anon, authenticated;
grant execute on function public.borrar_ronda_liga(text, text, text, bigint) to anon, authenticated;
