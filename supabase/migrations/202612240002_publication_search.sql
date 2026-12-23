alter table public.publications add column search_text text generated always as (title || ' ' || content) stored;
create extension if not exists pg_trgm with schema extensions;
create index publications_search_trgm on public.publications using gin(search_text extensions.gin_trgm_ops);
notify pgrst,'reload schema';
