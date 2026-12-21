-- v1.0.270 — Learning hub: Admin can create, edit, hide and delete chapters.
-- Owner-only SECURITY DEFINER RPCs (the chapters table keeps read-only RLS).

create or replace function public.owner_save_chapter_v270(
  p_id bigint, p_title text, p_description text, p_year_from int, p_year_to int,
  p_sort_order int default null, p_is_active boolean default true
) returns jsonb
language plpgsql security definer set search_path to 'public'
as $$
declare
  v_title text := nullif(btrim(coalesce(p_title, '')), '');
  v_base text; v_slug text; v_n int := 1; v_row public.chapters;
begin
  if not exists (select 1 from public.profiles me where me.id = auth.uid() and me.role::text = 'owner' and me.is_active = true)
    then raise exception 'Owner access required'; end if;
  if v_title is null then raise exception 'Chapter title is required'; end if;
  if length(v_title) > 180 then raise exception 'Chapter title is too long'; end if;
  if p_year_from not between 1 and 5 or p_year_to not between 1 and 5 then raise exception 'Years must be between 1 and 5'; end if;
  if p_year_to < p_year_from then raise exception 'The last year cannot be before the first year'; end if;

  if p_id is null then
    v_base := coalesce(nullif(trim(both '-' from regexp_replace(lower(v_title), '[^a-z0-9]+', '-', 'g')), ''), 'chapter');
    v_slug := v_base;
    while exists (select 1 from public.chapters c where c.slug = v_slug) loop
      v_n := v_n + 1; v_slug := v_base || '-' || v_n;
    end loop;
    insert into public.chapters(slug, title, description, year_from, year_to, sort_order, is_active)
    values (v_slug, v_title, nullif(btrim(coalesce(p_description, '')), ''), p_year_from, p_year_to,
            coalesce(p_sort_order, (select coalesce(max(sort_order), 0) + 1 from public.chapters)), coalesce(p_is_active, true))
    returning * into v_row;
  else
    update public.chapters set
      title = v_title,
      description = nullif(btrim(coalesce(p_description, '')), ''),
      year_from = p_year_from, year_to = p_year_to,
      sort_order = coalesce(p_sort_order, sort_order),
      is_active = coalesce(p_is_active, is_active)
    where id = p_id returning * into v_row;
    if not found then raise exception 'Chapter not found'; end if;
  end if;
  return to_jsonb(v_row);
end;
$$;

-- Deletes a chapter and its items only when no resident evidence or assessment
-- history points at it; otherwise it is archived (hidden) and history is kept.
create or replace function public.owner_delete_chapter_v270(p_id bigint)
returns text
language plpgsql security definer set search_path to 'public'
as $$
declare v_history boolean;
begin
  if not exists (select 1 from public.profiles me where me.id = auth.uid() and me.role::text = 'owner' and me.is_active = true)
    then raise exception 'Owner access required'; end if;
  if not exists (select 1 from public.chapters where id = p_id) then raise exception 'Chapter not found'; end if;
  select exists (select 1 from public.knowledge_progress kp join public.knowledge_items k on k.id = kp.knowledge_item_id where k.chapter_id = p_id)
      or exists (select 1 from public.skill_levels sl join public.skills s on s.id = sl.skill_id where s.chapter_id = p_id)
      or exists (select 1 from public.skill_logs lg join public.skills s on s.id = lg.skill_id where s.chapter_id = p_id)
      or exists (select 1 from public.observer_reviews where chapter_id = p_id)
      or exists (select 1 from public.assessments where chapter_id = p_id)
      or exists (select 1 from public.assessor_assignments where chapter_id = p_id)
      or exists (select 1 from public.assessment_schedules where chapter_id = p_id)
      or exists (select 1 from public.assessment_schedule_chapters where chapter_id = p_id)
    into v_history;
  if v_history then
    update public.chapters set is_active = false where id = p_id;
    return 'archived';
  end if;
  delete from public.chapters where id = p_id;
  return 'deleted';
end;
$$;

revoke all on function public.owner_save_chapter_v270(bigint, text, text, int, int, int, boolean) from public, anon;
revoke all on function public.owner_delete_chapter_v270(bigint) from public, anon;
grant execute on function public.owner_save_chapter_v270(bigint, text, text, int, int, int, boolean) to authenticated;
grant execute on function public.owner_delete_chapter_v270(bigint) to authenticated;
