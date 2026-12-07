-- Stock Opname sessions are created on purpose, one running at a time.
--
-- Until now a session appeared by itself with the first count of the day, and
-- 0001's unique (id_gudang, opname_date) allowed only one per inventory per
-- day, so a finished session blocked counting for the rest of that day.
--
-- Now a person starts a session (the Stock Opname page), counts go into the
-- inventory's running session, and finishing it lets the next one be started,
-- even on the same day. The rule becomes: at most one session in progress per
-- inventory.
--
-- If this fails with a duplicate key error, an inventory has two sessions in
-- progress from different days: finish the older one on the Stock Opname page
-- (or set its status to 'completed') and run this again. Safe to run twice.

alter table stock_rsbb.opname_session
  drop constraint if exists opname_session_id_gudang_opname_date_key;

create unique index if not exists opname_session_one_open_idx
  on stock_rsbb.opname_session (id_gudang)
  where status = 'in_progress';

notify pgrst, 'reload schema';
