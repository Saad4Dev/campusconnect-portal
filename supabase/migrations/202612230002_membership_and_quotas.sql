create table public.membership_requests(id bigint generated always as identity primary key,profile_id bigint not null unique references public.profiles on delete cascade,department_id bigint not null references public.departments,created_at timestamptz not null default now());
alter table public.membership_requests enable row level security;
create policy membership_read on public.membership_requests for select to authenticated using(profile_id=public.current_profile_id() or public.current_role()='ADMIN');
create policy membership_insert on public.membership_requests for insert to authenticated with check(profile_id=public.current_profile_id() and public.current_department_id() is null);
grant select,insert on public.membership_requests to authenticated;
grant usage on sequence public.membership_requests_id_seq to authenticated;
create function public.approve_membership(request_id bigint) returns void language plpgsql security definer set search_path='' as $$ begin if public.current_role() is distinct from 'ADMIN' then raise exception 'Administrator access required'; end if; update public.profiles p set department_id=r.department_id from public.membership_requests r where r.id=request_id and p.id=r.profile_id; delete from public.membership_requests where id=request_id; end $$;
revoke execute on function public.approve_membership(bigint) from public,anon;
grant execute on function public.approve_membership(bigint) to authenticated;
-- Prevent unbounded per-account growth on every database entry point.
create function public.enforce_owner_quota() returns trigger language plpgsql security definer set search_path='' as $$ declare count_rows integer; begin execute format('select count(*) from public.%I where owner_id=$1',tg_table_name) into count_rows using new.owner_id; if count_rows>=500 then raise exception 'Account limit reached. Remove older records before adding more.'; end if; return new; end $$;
create trigger tasks_quota before insert on public.tasks for each row execute function public.enforce_owner_quota();
create trigger conversations_quota before insert on public.conversations for each row execute function public.enforce_owner_quota();
create trigger interactions_quota before insert on public.interactions for each row execute function public.enforce_owner_quota();
revoke execute on function public.enforce_owner_quota() from public,anon,authenticated;
