-- Preserve the latest read boundary for users of the previous notification implementation.
insert into public.notice_reads(profile_id,read_through)
select i.owner_id,max(p.created_at) from public.interactions i join public.publications p on p.id=i.publication_id
where i.kind='notification_read' and p.kind='notice' group by i.owner_id
on conflict(profile_id) do nothing;
