-- Saving a profile only over the copy this device last saw (final review, Critical 1).
-- p_base is the online updated_at the device last pulled or saved (null: it never saw one). If the stored row has
-- another time, someone else wrote since: nothing changes and the answer is false, so the device pulls instead.
-- With no row at all (never saved, or removed online), the device's copy is saved.
-- Runs as the caller (security invoker), so the row-level security policies on profiles still decide everything.
create function public.save_profile(p_id text, p_nickname text, p_avatar jsonb, p_state jsonb, p_updated_at timestamptz, p_base timestamptz)
returns boolean
language plpgsql volatile security invoker set search_path = '' as $$
declare cur timestamptz;
begin
  select updated_at into cur from public.profiles where id = p_id for update;
  if found then
    if cur is distinct from p_base then return false; end if;
    update public.profiles set nickname = p_nickname, avatar = p_avatar, state = p_state, updated_at = p_updated_at where id = p_id;
    return true;
  end if;
  -- A row of this id owned by someone else is invisible here, so this insert fails on the key: never taken over.
  insert into public.profiles (id, owner, nickname, avatar, state, updated_at)
    values (p_id, (select auth.uid()), p_nickname, p_avatar, p_state, p_updated_at);
  return true;
end $$;
revoke all on function public.save_profile(text, text, jsonb, jsonb, timestamptz, timestamptz) from public, anon;
grant execute on function public.save_profile(text, text, jsonb, jsonb, timestamptz, timestamptz) to authenticated;
