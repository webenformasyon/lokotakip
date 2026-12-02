begin;

create table public.locomotive_tasks (
  id uuid primary key default gen_random_uuid(),
  locomotive_id uuid not null references public.locomotives (id) on delete cascade,
  description text not null check (char_length(btrim(description)) between 1 and 350),
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'done')),
  created_at timestamptz not null default now()
);

create index locomotive_tasks_locomotive_created_idx
  on public.locomotive_tasks (locomotive_id, created_at, id);

alter table public.locomotive_tasks enable row level security;

grant select, insert, update on public.locomotive_tasks to anon, authenticated;

-- Use the same locomotive visibility as the client making the request.
create policy "Read tasks for visible locomotives"
  on public.locomotive_tasks for select to anon, authenticated
  using (exists (select 1 from public.locomotives where id = locomotive_id));

create policy "Add tasks to visible locomotives"
  on public.locomotive_tasks for insert to anon, authenticated
  with check (exists (select 1 from public.locomotives where id = locomotive_id));

revoke update on public.locomotive_tasks from anon, authenticated;
grant update (status) on public.locomotive_tasks to anon, authenticated;

create policy "Change task status for visible locomotives"
  on public.locomotive_tasks for update to anon, authenticated
  using (exists (select 1 from public.locomotives where id = locomotive_id));

alter publication supabase_realtime add table public.locomotive_tasks;

commit;
