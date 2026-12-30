-- =============================================================================
-- cuentas.sql — Cuentas de Live Tools: entrar con correo y contraseña
--
-- Se ejecuta UNA vez, después de esquema.sql y acceso.sql: Dashboard → SQL Editor → pegar → Run.
-- Se puede volver a ejecutar sin problema (no borra datos).
--
-- Idea: quien entra (Supabase Auth guarda la contraseña, cifrada) tiene UNA fila con todo lo de su
-- panel: usuario de TikTok, bailarinas, ajustes de cada widget e identificadores de sus URLs. Así el
-- panel es el mismo en cualquier ordenador.
--
-- Seguridad:
--   - Nadie toca la tabla directamente (RLS activo y sin políticas): cada persona llega solo a SU fila,
--     con leer_cuenta y guardar_cuenta, que miran quién inició sesión (auth.uid()).
--   - La clave de Euler Stream NO se guarda aquí (el panel la quita antes de subir).
--   - `autorizada`: ¿puede usar la clave de Euler del proyecto (función `permiso`)? La primera cuenta que
--     se crea, la del dueño, queda autorizada sola. Las demás se marcan a mano en Table Editor → cuentas:
--     cualquiera puede registrarse, y sin esto gastaría los límites de Euler del dueño.
--   - `version`: si dos ordenadores guardan a la vez, el segundo se entera y une los cambios.
--
-- Secciones: 1. Tabla · 2. Leer · 3. Guardar y avisar · 4. Autorización · 5. Permisos
-- =============================================================================


-- 1. Tabla
create table if not exists public.cuentas (
  id          uuid primary key references auth.users (id) on delete cascade,
  correo      text not null default '',
  autorizada  boolean not null default false,
  datos       jsonb not null check (jsonb_typeof(datos) = 'object' and octet_length(datos::text) <= 4000000),
  huella      text not null default '',   -- SHA-256 del secreto del panel: la reconoce la función `permiso`
  version     bigint not null default 1,
  canal       text not null default replace(gen_random_uuid()::text, '-', ''), -- canal de avisos, imposible de adivinar
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

comment on table public.cuentas is 'Cuentas de Live Tools: el panel completo de cada persona.';

create index if not exists cuentas_huella on public.cuentas (huella) where autorizada;

alter table public.cuentas enable row level security;
-- Sin políticas: solo se toca con las funciones de abajo.


-- 2. Leer la cuenta de quien inició sesión (null si todavía no ha guardado nada)
create or replace function public.leer_cuenta()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('datos', datos, 'version', version, 'canal', canal, 'autorizada', autorizada)
  from public.cuentas
  where id = auth.uid();
$$;


-- 3. Guardar. p_version = la que se leyó (0 = crear la cuenta). Si ya hay otra más nueva no guarda nada y
--    devuelve ok = false. Al guardar avisa por Realtime a los demás paneles de la cuenta (el aviso solo
--    dice «hay algo nuevo»: los datos se leen siempre con leer_cuenta).
create or replace function public.guardar_cuenta(p_datos jsonb, p_version bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := auth.uid();
  fila public.cuentas;
  la_huella text := '';
begin
  if yo is null then
    raise exception 'Inicia sesión para guardar' using errcode = '42501';
  end if;
  if coalesce(p_datos #>> '{nube,secreto}', '') <> '' then
    la_huella := encode(sha256(convert_to(p_datos #>> '{nube,secreto}', 'UTF8')), 'hex');
  end if;

  if p_version = 0 then
    perform pg_advisory_xact_lock(hashtext('live-tools:cuentas')); -- una a la vez: solo una puede ser la primera
    insert into public.cuentas (id, correo, datos, huella, autorizada)
    values (yo, coalesce((select email from auth.users where id = yo), ''), p_datos, la_huella,
            not exists (select 1 from public.cuentas))
    on conflict (id) do nothing
    returning * into fila;
  else
    update public.cuentas
    set datos = p_datos, huella = la_huella, version = version + 1, actualizado = now()
    where id = yo and version = p_version
    returning * into fila;
  end if;

  if fila.id is null then
    return jsonb_build_object('ok', false);
  end if;
  perform realtime.send(jsonb_build_object('version', fila.version), 'cuenta', 'cuenta-' || fila.canal, false);
  return jsonb_build_object('ok', true, 'version', fila.version, 'canal', fila.canal, 'autorizada', fila.autorizada);
end;
$$;


-- 4. ¿El panel con esta huella es de una cuenta autorizada? Solo la llama la función `permiso`.
create or replace function public.cuenta_autorizada(p_huella text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.cuentas where autorizada and huella = p_huella and p_huella <> '');
$$;


-- 5. Permisos. Supabase da EXECUTE a anon y authenticated en cada función nueva: hay que quitarlo a mano.
revoke all on table public.cuentas from anon, authenticated;
revoke all on function public.leer_cuenta() from public, anon, authenticated;
revoke all on function public.guardar_cuenta(jsonb, bigint) from public, anon, authenticated;
revoke all on function public.cuenta_autorizada(text) from public, anon, authenticated;
grant execute on function public.leer_cuenta() to authenticated;
grant execute on function public.guardar_cuenta(jsonb, bigint) to authenticated;
grant execute on function public.cuenta_autorizada(text) to service_role;
