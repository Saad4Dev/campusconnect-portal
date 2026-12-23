-- All report queries run as the caller. RLS remains authoritative for rows and totals.
create view public.attendance_reporting with (security_invoker=true) as
select a.*, s.name as subject_name, p.full_name as student_name,
 concat_ws(' ',s.name,p.full_name,a.attendance_date::text,a.status) as search_text
from public.attendance a join public.subjects s on s.id=a.subject_id
left join public.profiles p on p.id=a.student_id;
revoke all on public.attendance_reporting from public,anon;
grant select on public.attendance_reporting to authenticated;
create index attendance_student_date_id on public.attendance(student_id,attendance_date desc,id desc);
create index attendance_subject_date_id on public.attendance(subject_id,attendance_date desc,id desc);
create index publications_kind_created_id on public.publications(kind,created_at desc,id desc);
create index publications_department_kind_id on public.publications(department_id,kind,id);
create or replace function public.attendance_report(search_query text default '', subject_filter bigint default null,status_filter text default null,date_from date default null,date_to date default null)
returns jsonb language sql stable security invoker set search_path='' as $$
with filtered as (
 select * from public.attendance_reporting a
 where (coalesce(search_query,'')='' or strpos(lower(a.search_text),lower(search_query))>0)
 and (subject_filter is null or a.subject_id=subject_filter)
 and (status_filter is null or a.status=status_filter)
 and (date_from is null or a.attendance_date>=date_from)
 and (date_to is null or a.attendance_date<=date_to)
), totals as (select count(*) as total,count(*) filter(where status<>'ABSENT') as present from filtered),
subjects as (select subject_id,subject_name as name,count(*) as total,count(*) filter(where status<>'ABSENT') as present from filtered group by subject_id,subject_name)
select jsonb_build_object('total',t.total,'present',t.present,'percentage',case when t.total=0 then 0 else round(100.0*t.present/t.total) end,
 'subjects',coalesce((select jsonb_agg(jsonb_build_object('subjectId',subject_id,'name',name,'total',total,'present',present,'percentage',round(100.0*present/total)) order by name,subject_id) from subjects),'[]'::jsonb)) from totals t;
$$;
revoke execute on function public.attendance_report(text,bigint,text,date,date) from public,anon;
grant execute on function public.attendance_report(text,bigint,text,date,date) to authenticated;
create or replace function public.campus_dashboard() returns jsonb language sql stable security invoker set search_path='' as $$
select jsonb_build_object('attendance',r->'percentage','classes',r->'total','subjects',(select count(*) from public.subjects),
 'resources',(select count(*) from public.publications where kind='resource'),
 'opportunities',(select count(*) from public.publications where kind='opportunity'),
 'recent',coalesce((select jsonb_agg(x order by x.created_at desc,x.id desc) from (select id,title,kind,created_at from public.publications order by created_at desc,id desc limit 4) x),'[]'::jsonb),
 'schedule',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'start_time',t.start_time,'end_time',t.end_time,'room',t.room,'subjects',jsonb_build_object('name',s.name)) order by t.start_time,t.id) from public.timetable t join public.subjects s on s.id=t.subject_id where t.day_of_week=upper(trim(to_char(now() at time zone 'Asia/Kolkata','DAY')))),'[]'::jsonb),
 'analytics',r->'subjects') from public.attendance_report() r;
$$;
revoke execute on function public.campus_dashboard() from public,anon;
grant execute on function public.campus_dashboard() to authenticated;
create table public.notice_reads(profile_id bigint primary key references public.profiles on delete cascade,read_through timestamptz not null default now());
alter table public.notice_reads enable row level security;
create policy notice_reads_owner on public.notice_reads for all to authenticated using(profile_id=public.current_profile_id()) with check(profile_id=public.current_profile_id());
revoke all on public.notice_reads from anon,public;
grant select,insert,update on public.notice_reads to authenticated;
create function public.campus_notifications(mark_read boolean default false) returns jsonb language plpgsql security invoker set search_path='' as $$
declare n bigint;
begin
 if mark_read then insert into public.notice_reads(profile_id,read_through) values(public.current_profile_id(),statement_timestamp()) on conflict(profile_id) do update set read_through=excluded.read_through; end if;
 select count(*) into n from public.publications p where p.kind='notice' and p.created_at>coalesce((select read_through from public.notice_reads where profile_id=public.current_profile_id()),'-infinity'::timestamptz);
 return jsonb_build_object('unread',n);
end $$;
revoke execute on function public.campus_notifications(boolean) from public,anon;
grant execute on function public.campus_notifications(boolean) to authenticated;
notify pgrst,'reload schema';
