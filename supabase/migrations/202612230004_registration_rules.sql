create function public.record_interaction(publication_id bigint,interaction_kind text,reply_content text default null) returns public.interactions language plpgsql security definer set search_path='' as $$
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
revoke execute on function public.record_interaction(bigint,text,text) from public,anon;
grant execute on function public.record_interaction(bigint,text,text) to authenticated;
-- Writes go through the validated function; direct arbitrary interaction inserts are denied.
revoke insert,update on public.interactions from authenticated;
create policy discussion_reply_read on public.interactions for select to authenticated using(kind='reply' and exists(select 1 from public.publications p where p.id=publication_id and p.kind='discussion'));
