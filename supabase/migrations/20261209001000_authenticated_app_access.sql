begin;

grant usage on schema public to authenticated;

-- Keep existing policies, but block anonymous requests even if a policy grants access.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'locomotives',
    'locomotive_tasks',
    'locomotive_note_history',
    'locomotive_train_departures',
    'locomotive_logs'
  ] loop
    -- The legacy detail screen is not mounted by App and its table may not exist.
    if table_name = 'locomotive_logs' and to_regclass('public.locomotive_logs') is null then
      continue;
    end if;

    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all privileges on table public.%I from public, anon, authenticated', table_name);
    execute format(
      'create policy "LokoTakip: block anonymous access" on public.%I
       as restrictive for all to anon using (false) with check (false)',
      table_name
    );
  end loop;
end;
$$;

grant select, insert, delete on public.locomotives to authenticated;
grant update (status, kb_type, faal_sub_status, train, notes) on public.locomotives to authenticated;
create policy "LokoTakip: manage locomotives"
  on public.locomotives for all to authenticated using (true) with check (true);

-- Both archive tables receive inserts from the train departure RPC.
grant select, insert, delete on public.locomotive_note_history, public.locomotive_train_departures
  to authenticated;
create policy "LokoTakip: manage note history"
  on public.locomotive_note_history for all to authenticated using (true) with check (true);
create policy "LokoTakip: manage train departures"
  on public.locomotive_train_departures for all to authenticated using (true) with check (true);

-- Earlier migrations granted column-level UPDATE, independently of table grants.
revoke update (status, description) on public.locomotive_tasks from public, anon;
do $$
begin
  if exists (
    select 1 from pg_catalog.pg_attribute
    where attrelid = 'public.locomotive_tasks'::regclass
      and attname = 'reminder_dates' and not attisdropped
  ) then
    revoke update (reminder_dates) on public.locomotive_tasks from public, anon, authenticated;
  end if;
end;
$$;
grant select, insert, delete on public.locomotive_tasks to authenticated;
grant update (status, description) on public.locomotive_tasks to authenticated;

alter policy "Read tasks for visible locomotives" on public.locomotive_tasks to authenticated;
alter policy "Add tasks to visible locomotives" on public.locomotive_tasks to authenticated;
alter policy "Change task status for visible locomotives" on public.locomotive_tasks to authenticated;
alter policy "Remove tasks for visible locomotives" on public.locomotive_tasks to authenticated;

do $$
declare
  sequence_name regclass;
begin
  if to_regclass('public.locomotive_logs') is not null then
    grant select, insert on public.locomotive_logs to authenticated;
    create policy "LokoTakip: read locomotive logs"
      on public.locomotive_logs for select to authenticated using (true);
    create policy "LokoTakip: add locomotive logs"
      on public.locomotive_logs for insert to authenticated with check (true);
  end if;

  -- Older deployments can use serial columns. Identity columns need no sequence grant.
  for sequence_name in
    select pg_get_serial_sequence(format('%I.%I', table_schema, table_name), column_name)::regclass
    from information_schema.columns
    where table_schema = 'public'
      and table_name in ('locomotives', 'locomotive_tasks', 'locomotive_note_history',
                         'locomotive_train_departures', 'locomotive_logs')
      and is_identity = 'NO'
      and column_default like 'nextval(%'
  loop
    if sequence_name is not null then
      execute format('revoke all privileges on sequence %s from public, anon', sequence_name);
      execute format('grant usage on sequence %s to authenticated', sequence_name);
    end if;
  end loop;
end;
$$;

revoke execute on function public.record_locomotive_train_departure(uuid),
  public.remove_locomotive_task(uuid, boolean) from public, anon;
grant execute on function public.record_locomotive_train_departure(uuid),
  public.remove_locomotive_task(uuid, boolean) to authenticated;

commit;
