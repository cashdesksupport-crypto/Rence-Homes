-- Payments are never hard-deleted any more: a reversed or mistaken payment is set to status 'voided'
-- (reason appended to notes + full details in audit_logs). Run this once on the production database
-- if payments.status has a CHECK constraint that does not yet allow 'voided'.
do $$
declare c record;
begin
  for c in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    where rel.relname = 'payments' and con.contype = 'c' and pg_get_constraintdef(con.oid) ilike '%status%'
  loop
    execute format('alter table public.payments drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.payments
  add constraint payments_status_check check (status in ('pending', 'received', 'voided'));

-- Audit entries are append-only. The API refuses every non-GET request on /api/audit. If the browser
-- ever talks to Supabase directly with the anon key, also add RLS on audit_logs without UPDATE/DELETE policies.
