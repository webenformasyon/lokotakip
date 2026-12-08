begin;

alter table public.locomotive_tasks
  add column reminder_dates date[] not null default '{}';

grant update (reminder_dates) on public.locomotive_tasks to anon, authenticated;

commit;
