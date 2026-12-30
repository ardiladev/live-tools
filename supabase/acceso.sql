-- =============================================================================
-- acceso.sql — Código de acceso de cada widget (para pedir permisos temporales de Euler)
--
-- Se ejecuta UNA vez, después de esquema.sql: Dashboard → SQL Editor → pegar → Run.
-- Se puede volver a ejecutar sin problema (no borra datos).
--
-- Idea: la URL del widget ya no lleva la clave de Euler Stream, sino un código propio (`x`). Con él,
-- la función `permiso` (supabase/functions/permiso) le entrega un permiso de 60 s para conectarse.
-- Cambiar el código anula la URL anterior sin tocar la clave ni los demás widgets.
--
-- Seguridad:
--   - Del código solo se guarda su huella (SHA-256): ni leyendo la tabla se puede recuperar.
--   - guardar_acceso pide el secreto del panel, como guardar_widget.
--   - validar_acceso solo la puede llamar la función `permiso` (rol service_role).
--   - La clave de Euler NO está en la base de datos: es un secreto de la función.
--
-- Secciones: 1. Columna · 2. Guardar o anular · 3. Validar · 4. Permisos
-- =============================================================================


-- 1. Columna: huella del código (null = el widget no puede pedir permisos)
alter table public.widgets add column if not exists acceso text
  check (acceso is null or acceso ~ '^[0-9a-f]{64}$');


-- 2. Guardar el código del widget (reemplaza el anterior) o anularlo (p_codigo = null)
create or replace function public.guardar_acceso(p_id text, p_secreto text, p_codigo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_codigo is not null and char_length(p_codigo) not between 20 and 64 then
    raise exception 'Código de acceso inválido' using errcode = '22023';
  end if;

  update public.widgets
  set acceso = case when p_codigo is null then null
                    else encode(sha256(convert_to(p_codigo, 'UTF8')), 'hex') end
  where id = p_id and secreto = p_secreto;

  if not found then
    raise exception 'El secreto no corresponde a este widget' using errcode = '42501';
  end if;
end;
$$;


-- 3. Validar: { usuario, panel } si la huella es la del código vigente del widget; si no, null.
--    `usuario` es la cuenta de TikTok que guardó el panel y `panel` la huella de su secreto: la función
--    solo atiende a los paneles autorizados (cualquiera puede crear widgets con la clave pública).
create or replace function public.validar_acceso(p_id text, p_huella text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'usuario', coalesce(config ->> 'u', ''),
    'panel', encode(sha256(convert_to(secreto, 'UTF8')), 'hex')
  )
  from public.widgets
  where id = p_id and acceso = p_huella;
$$;


-- 4. Permisos. Supabase da EXECUTE a anon y authenticated en cada función nueva: hay que quitarlo a mano.
revoke all on function public.guardar_acceso(text, text, text) from public, anon, authenticated;
revoke all on function public.validar_acceso(text, text) from public, anon, authenticated;
grant execute on function public.guardar_acceso(text, text, text) to anon, authenticated;
grant execute on function public.validar_acceso(text, text) to service_role;
