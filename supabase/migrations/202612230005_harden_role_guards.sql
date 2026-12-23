create or replace function public.assign_role(target_id bigint,new_role text) returns void language plpgsql security definer set search_path='' as $$ declare old text; begin if public.current_role() is distinct from 'ADMIN' then raise exception 'Administrator access required'; end if; if new_role not in ('STUDENT','FACULTY','HOD','ADMIN') then raise exception 'Invalid role'; end if; if target_id=public.current_profile_id() then raise exception 'Cannot change your own role'; end if; select role into strict old from public.profiles where id=target_id for update; update public.profiles set role=new_role where id=target_id; insert into public.role_audit(actor_id,target_id,old_role,new_role) values(public.current_profile_id(),target_id,old,new_role); end $$;
create or replace function public.approve_membership(request_id bigint) returns void language plpgsql security definer set search_path='' as $$ begin if public.current_role() is distinct from 'ADMIN' then raise exception 'Administrator access required'; end if; update public.profiles p set department_id=r.department_id from public.membership_requests r where r.id=request_id and p.id=r.profile_id; delete from public.membership_requests where id=request_id; end $$;
create or replace function public.record_interaction(publication_id bigint,interaction_kind text,reply_content text default null) returns public.interactions language plpgsql security definer set search_path='' as $$
declare p public.publications; result public.interactions; n integer;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select * into strict p from public.publications where id=publication_id for update;
 if p.department_id is distinct from public.current_department_id() and public.current_role() is distinct from 'ADMIN' then raise exception 'Department access required'; end if;
 if interaction_kind not in ('application','registration','saved','reply','notification_read') then raise exception 'Invalid interaction'; end if;
 if interaction_kind='application' then
  if p.kind<>'opportunity' then raise exception 'Choose a career opportunity'; end if;
  if nullif(p.details->>'deadline','') is not null and (p.details->>'deadline')::date<current_date then raise exception 'Applications have closed'; end if;
 end if;
 if interaction_kind='registration' then
  if p.kind<>'event' then raise exception 'Choose a campus event'; end if;
  if exists(select 1 from public.interactions i where i.owner_id=public.current_profile_id() and i.publication_id=p.id and i.kind=interaction_kind) then select * into result from public.interactions i where i.owner_id=public.current_profile_id() and i.publication_id=p.id and i.kind=interaction_kind; return result; end if;
  if nullif(p.details->>'date','') is not null and (p.details->>'date')::date<current_date then raise exception 'This event has ended'; end if;
  if coalesce(nullif(p.details->>'capacity',''),'0')::integer>0 then
   select count(*) into n from public.interactions i where i.publication_id=p.id and i.kind='registration';
   if n>=(p.details->>'capacity')::integer then raise exception 'This event is full'; end if;
  end if;
 end if;
 if interaction_kind='reply' and (p.kind<>'discussion' or length(coalesce(trim(reply_content),'')) not between 1 and 4000) then raise exception 'Enter a discussion reply'; end if;
 insert into public.interactions(owner_id,publication_id,kind,content) values(public.current_profile_id(),p.id,interaction_kind,reply_content) on conflict on constraint interactions_owner_id_publication_id_kind_key do update set content=excluded.content returning * into result;
 return result;
end $$;
revoke execute on function public.handle_new_user() from public,anon,authenticated;
notify pgrst, 'reload schema';
