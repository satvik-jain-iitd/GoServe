-- The order cap goes from 20 to 100 for one session in 24 hours (owner, 2 Jan 2027). ADR-009.
-- It changes only the number inside the live functions, so the rest of each function stays as it is.
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.prokind = 'f' and p.prosrc like '%interval ''24 hours'') >= 20 then%' loop
    execute replace(replace(pg_get_functiondef(f), 'interval ''24 hours'') >= 20 then', 'interval ''24 hours'') >= 100 then'),
                    '20 orders in the last 24 hours', '100 orders in the last 24 hours');
  end loop;
end $$;
