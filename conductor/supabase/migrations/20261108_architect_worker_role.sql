-- The Cloudflare Worker connects (through Hyperdrive) as `architect_worker`, a login that can only
-- call Conductor's own functions. Its password is set outside the repo (stored as a SCRAM hash).
-- The functions are SECURITY DEFINER, so the role needs no table rights at all.
grant usage on schema public to architect_worker;
do $$
declare f text;
begin
  foreach f in array array[
    'conductor_save_run(jsonb)', 'conductor_get_run(text)', 'conductor_list_runs(int)',
    'conductor_append_event(jsonb)', 'conductor_events(text)',
    'conductor_put_file(text, text, text)', 'conductor_get_file(text, text)'
  ] loop
    execute format('grant execute on function public.%s to architect_worker', f);
  end loop;
end $$;
