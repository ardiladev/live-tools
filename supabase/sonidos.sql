-- =============================================================================
-- sonidos.sql — Base de datos de Supabase para los SONIDOS PROPIOS de las alertas
--
-- Continúa supabase/esquema.sql (necesita su tabla `widgets`). Se ejecuta UNA vez en el
-- proyecto de Supabase: Dashboard → SQL Editor → pegar → Run. Se puede volver a ejecutar sin
-- problema (no borra datos).
--
-- El panel sube los sonidos que elige la persona para sus alertas y el widget en OBS los lee: no
-- caben en la configuración del widget (máximo 20.000 bytes). Funciona como las fotos de
-- bailarinas.sql: para leer un sonido hay que conocer su id; guardar y borrar piden el secreto.
-- =============================================================================

create table if not exists public.sonidos (
  id          text primary key check (char_length(id) between 8 and 64),
  widget      text not null references public.widgets (id) on delete cascade,
  datos       text not null check (char_length(datos) <= 450000 and datos ~ '^data:audio/[a-z0-9.+-]+;base64,'),
  actualizado timestamptz not null default now()
);

comment on table public.sonidos is 'Sonidos propios de las alertas de Live Tools (los sube el panel, los leen los widgets).';

create index if not exists sonidos_widget on public.sonidos (widget);

alter table public.sonidos enable row level security;
-- Sin políticas: solo se toca con las funciones de abajo.

create or replace function public.guardar_sonido(p_widget text, p_secreto text, p_id text, p_datos text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.widgets where id = p_widget and secreto = p_secreto) then
    raise exception 'El secreto no corresponde a este widget' using errcode = '42501';
  end if;
  -- Tope: 20 sonidos por widget (protege la base de datos).
  if (select count(*) from public.sonidos where widget = p_widget and id <> p_id) >= 20 then
    raise exception 'Hay demasiados sonidos guardados (20)' using errcode = '54000';
  end if;
  insert into public.sonidos (id, widget, datos)
  values (p_id, p_widget, p_datos)
  on conflict (id) do update
    set datos = excluded.datos, actualizado = now()
    where public.sonidos.widget = excluded.widget;
end;
$$;

create or replace function public.borrar_sonido(p_widget text, p_secreto text, p_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.widgets where id = p_widget and secreto = p_secreto) then
    raise exception 'El secreto no corresponde a este widget' using errcode = '42501';
  end if;
  delete from public.sonidos where id = p_id and widget = p_widget;
end;
$$;

-- Un sonido (data:audio/…;base64,…), o null si no existe. Hay que conocer su id.
create or replace function public.leer_sonido(p_id text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select datos from public.sonidos where id = p_id;
$$;

revoke all on table public.sonidos from anon, authenticated;
revoke all on function public.guardar_sonido(text, text, text, text) from public;
revoke all on function public.borrar_sonido(text, text, text) from public;
revoke all on function public.leer_sonido(text) from public;
grant execute on function public.guardar_sonido(text, text, text, text) to anon, authenticated;
grant execute on function public.borrar_sonido(text, text, text) to anon, authenticated;
grant execute on function public.leer_sonido(text) to anon, authenticated;
