create policy participation_review on public.interactions for select to authenticated using(kind in ('application','registration') and exists(select 1 from public.publications p where p.id=publication_id and (p.author_id=public.current_profile_id() or public.current_role() in ('ADMIN','HOD'))));
notify pgrst, 'reload schema';
