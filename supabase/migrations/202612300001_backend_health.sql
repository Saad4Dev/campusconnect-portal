-- Read-only database probe: executes SQL without exposing campus records or privileges.
create or replace function public.backend_health()
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'database', true,
    'schema', pg_catalog.to_regclass('public.profiles') is not null
      and pg_catalog.to_regclass('public.departments') is not null,
    'checkedAt', pg_catalog.clock_timestamp()
  );
$$;
revoke all on function public.backend_health() from public;
grant execute on function public.backend_health() to anon, authenticated, service_role;
comment on function public.backend_health() is 'Read-only availability probe. Returns no institutional records or credentials.';
