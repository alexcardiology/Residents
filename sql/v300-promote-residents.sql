-- v300: Admin bulk "upgrade to next year" for residents (Residents directory).
-- p_step = 1 moves Year 1-4 residents up one year; p_step = -1 undoes it
-- (Year 2-5 down one). Visitors (6), fellows (7) and anyone outside the
-- 1-5 range are skipped. Owner only.
create or replace function public.owner_promote_residents_v300(p_resident_ids uuid[], p_step integer default 1)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_moved uuid[];
begin
  if not public.is_owner() then raise exception 'Owner only'; end if;
  if p_step not in (1, -1) then raise exception 'Step must be 1 or -1'; end if;
  if coalesce(array_length(p_resident_ids, 1), 0) = 0 then raise exception 'Choose at least one resident'; end if;

  with moved as (
    update public.profiles p
       set residency_year = p.residency_year + p_step,
           progression_status = 'in_training',
           reassessment_due = null
     where p.id = any(p_resident_ids)
       and p.role::text = 'resident'
       and p.is_active = true
       and ((p_step = 1 and p.residency_year between 1 and 4)
         or (p_step = -1 and p.residency_year between 2 and 5))
    returning p.id
  )
  select coalesce(array_agg(id), '{}') into v_moved from moved;

  return jsonb_build_object(
    'moved', coalesce(array_length(v_moved, 1), 0),
    'moved_ids', to_jsonb(v_moved),
    'skipped', coalesce(array_length(p_resident_ids, 1), 0) - coalesce(array_length(v_moved, 1), 0)
  );
end;
$$;

revoke all on function public.owner_promote_residents_v300(uuid[], integer) from public, anon;
grant execute on function public.owner_promote_residents_v300(uuid[], integer) to authenticated;
