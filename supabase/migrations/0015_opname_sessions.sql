-- Stock Opname sessions you can follow and finish.
--
-- opname_session has had a status (in_progress / completed) since 0001, but
-- nothing ever changed it, so every session stayed "in progress" forever.
-- This adds:
--   - who completed a session and when (stamped by a trigger, not trusted from the client)
--   - a lock: a completed session takes no new counts until it is reopened
--   - two views for the Stock Opname page: one row of totals per session, and
--     the items a session has not counted yet
--
-- Who may finish or reopen a session is already settled by the "update opname
-- sessions" policy (0005): a master, or staff of that inventory.

-- 1. Who completed it and when --------------------------------------------------

alter table stock_rsbb.opname_session
  add column completed_at timestamptz,
  add column completed_by uuid references auth.users (id);

create function stock_rsbb.stamp_opname_session_status() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    new.completed_at := now();
    new.completed_by := auth.uid();
  elsif new.status = 'in_progress' and old.status = 'completed' then
    new.completed_at := null;
    new.completed_by := null;
  else
    -- Not a status change: these two only ever move with the status.
    new.completed_at := old.completed_at;
    new.completed_by := old.completed_by;
  end if;
  return new;
end;
$$;

create trigger trg_stamp_opname_session_status
  before update on stock_rsbb.opname_session
  for each row execute function stock_rsbb.stamp_opname_session_status();

-- 2. A completed session is closed ----------------------------------------------
-- Runs before the unit snapshot/apply triggers (0010), so a refused count
-- never moves a unit's stock.

create function stock_rsbb.guard_completed_opname_session() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_status text;
  v_date date;
  v_nama text;
begin
  select s.status, s.opname_date, u.nama_gudang into v_status, v_date, v_nama
  from stock_rsbb.opname_session s join stock_rsbb.unit u on u.id_gudang = s.id_gudang
  where s.id_opname_session = new.id_opname_session;

  if v_status = 'completed' then
    raise exception 'Sesi stock opname % di % sudah selesai. Buka kembali sesinya di halaman Stock Opname untuk menambah hitungan.',
      to_char(v_date, 'DD/MM/YYYY'), v_nama;
  end if;
  return new;
end;
$$;

create trigger trg_guard_completed_opname_session
  before insert on stock_rsbb.opname_count
  for each row execute function stock_rsbb.guard_completed_opname_session();

revoke execute on function stock_rsbb.guard_completed_opname_session() from public, anon, authenticated;

create index opname_count_session_idx on stock_rsbb.opname_count (id_opname_session, id_inventory);

-- 3. One row of totals per session -----------------------------------------------
-- An item counted twice in a session counts once, by its latest count.
-- items_total is what the inventory holds now (a unit that has not been
-- counted much yet holds little, so its total is small too).
--
-- security_invoker: the sessions' and counts' RLS still decides who sees what.

create view stock_rsbb.opname_session_summary with (security_invoker = true) as
select
  s.id_opname_session,
  s.id_gudang,
  u.nama_gudang,
  u.kind,
  s.opname_date,
  s.status,
  s.created_by,
  s.created_at,
  s.completed_at,
  s.completed_by,
  c.counts,
  c.items_counted,
  c.items_with_selisih,
  c.net_selisih,
  (select count(*) from stock_rsbb.inventory inv where inv.id_gudang = s.id_gudang)::integer as items_total
from stock_rsbb.opname_session s
join stock_rsbb.unit u on u.id_gudang = s.id_gudang
cross join lateral (
  select
    (select count(*) from stock_rsbb.opname_count x where x.id_opname_session = s.id_opname_session)::integer as counts,
    count(*)::integer as items_counted,
    (count(*) filter (where l.selisih <> 0))::integer as items_with_selisih,
    coalesce(sum(l.selisih), 0)::integer as net_selisih
  from (
    select distinct on (id_inventory) id_inventory, selisih
    from stock_rsbb.opname_count
    where id_opname_session = s.id_opname_session
    order by id_inventory, created_at desc
  ) l
) c;

-- 4. Items a session has not counted yet -------------------------------------------

create view stock_rsbb.opname_uncounted with (security_invoker = true) as
select
  s.id_opname_session,
  inv.id_inventory,
  i.nama as item_nama,
  i.satuan_jual,
  l.nama_lokasi,
  inv.current_qty
from stock_rsbb.opname_session s
join stock_rsbb.inventory inv on inv.id_gudang = s.id_gudang
join stock_rsbb.item i on i.id_barang = inv.id_barang
left join stock_rsbb.location l on l.id_lokasi = inv.id_lokasi
where not exists (
  select 1 from stock_rsbb.opname_count c
  where c.id_opname_session = s.id_opname_session and c.id_inventory = inv.id_inventory
);

grant select on stock_rsbb.opname_session_summary, stock_rsbb.opname_uncounted to authenticated, service_role;

notify pgrst, 'reload schema';
