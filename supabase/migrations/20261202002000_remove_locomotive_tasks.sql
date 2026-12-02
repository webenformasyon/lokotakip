begin;

grant delete on public.locomotive_tasks to anon, authenticated;

create policy "Remove tasks for visible locomotives"
  on public.locomotive_tasks for delete to anon, authenticated
  using (exists (select 1 from public.locomotives where id = locomotive_id));

create function public.remove_locomotive_task(p_task_id uuid, p_save_to_history boolean)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  removed_task record;
begin
  delete from public.locomotive_tasks as task
  using public.locomotives as loco
  where task.id = p_task_id and loco.id = task.locomotive_id
  returning loco.name, task.description into removed_task;

  if not found then
    return false;
  end if;

  if p_save_to_history then
    insert into public.locomotive_note_history (locomotive_name, note_text)
    values (removed_task.name, removed_task.description);
  end if;

  return true;
end;
$$;

revoke execute on function public.remove_locomotive_task(uuid, boolean) from public;
grant execute on function public.remove_locomotive_task(uuid, boolean) to anon, authenticated;

commit;
