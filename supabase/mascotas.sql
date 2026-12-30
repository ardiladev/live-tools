-- =============================================================================
-- mascotas.sql — Los diamantes de siempre de cada bailarina (widget «Mascotas de bailarinas»)
--
-- Continúa supabase/bailarinas.sql (necesita su tabla `regalos_bailarinas`). Se ejecuta UNA vez
-- en el proyecto de Supabase: Dashboard → SQL Editor → pegar → Run. Se puede volver a ejecutar
-- sin problema (no borra ni cambia datos).
--
-- leer_pantalla solo suma el LIVE actual; las mascotas crecen con lo de TODOS los LIVE. Como
-- leer_pantalla, solo pide conocer el id del registro: devuelve un total por bailarina, que es
-- lo que se ve en pantalla (ni personas, ni regalos, ni horas).
-- =============================================================================

-- Para sumar sin leer la tabla completa.
create index if not exists regalos_bailarinas_totales on public.regalos_bailarinas (registro, bailarina) include (monedas);

-- Devuelve [{ b: id de la bailarina, m: diamantes acumulados }].
create or replace function public.leer_mascotas(p_registro text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('b', t.bailarina, 'm', t.monedas) order by t.monedas desc, t.bailarina), '[]'::jsonb)
  from (
    select bailarina, round(sum(monedas), 2) as monedas
    from public.regalos_bailarinas
    where registro = p_registro
    group by bailarina
  ) t;
$$;

revoke all on function public.leer_mascotas(text) from public;
grant execute on function public.leer_mascotas(text) to anon, authenticated;
