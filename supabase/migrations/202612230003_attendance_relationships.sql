alter table public.attendance add constraint attendance_subject_fk foreign key(subject_id) references public.subjects(id);
alter table public.attendance add constraint attendance_student_fk foreign key(student_id) references public.profiles(id);
notify pgrst, 'reload schema';
