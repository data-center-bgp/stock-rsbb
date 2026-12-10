-- An item can be switched off: "Tidak aktif" is for an item that isn't needed any more.
--
-- Only a flag. Nothing is deleted: the item keeps its inventories, stock and the whole history. The
-- app hides inactive items from Data Stok, the dashboard counts, the stock-opname lists and pickers,
-- the mutation tables and the QR labels (all of them can be shown again with a filter), and a
-- master switches an item back on whenever it is needed again. Only an item with no stock left
-- can be switched off (section 4). Scanning an inactive item's label
-- still works, so leftover stock can still be moved or disposed of.
--
-- Who may change it: the same people who may rename an item (the item table's RLS lets only a
-- master write), so there is no new policy. New items, including the ones Impor Item Unit creates,
-- start active.
--
-- The hospital's project uses the schema "stock": replace stock_rsbb with stock before running
-- this there (README, Setup step 2).

-- 1. The flag ---------------------------------------------------------------------

alter table stock_rsbb.item add column is_active boolean not null default true;
comment on column stock_rsbb.item.is_active is
  'false = no longer needed: hidden from lists and pickers in the app, history and stock kept.';

-- 2. Data Stok > Semua Stok filters on it ------------------------------------------------
-- item_stock (as in 0014) gains is_active as its last column.

create or replace view stock_rsbb.item_stock with (security_invoker = true) as
select
  i.id_barang,
  i.nama as item_nama,
  i.satuan_jual,
  coalesce(sum(inv.current_qty), 0)::integer as total_qty,
  coalesce(sum(inv.current_qty) filter (where u.kind = 'farmasi'), 0)::integer as farmasi_qty,
  coalesce(sum(inv.current_qty) filter (where u.kind = 'unit'), 0)::integer as unit_qty,
  (count(*) filter (where u.kind = 'unit'))::integer as unit_count,
  i.is_active
from stock_rsbb.item i
join stock_rsbb.inventory inv on inv.id_barang = i.id_barang
join stock_rsbb.unit u on u.id_gudang = inv.id_gudang
group by i.id_barang, i.nama, i.satuan_jual, i.is_active;

-- 3. Stock Opname leaves inactive items out -----------------------------------------------
-- A session's "not counted yet" list (opname_uncounted) skips inactive items, and so does its
-- total (items_total, as in 0015): except an inactive item that was already counted in that
-- session, so "counted" never goes above the total.

create or replace view stock_rsbb.opname_session_summary with (security_invoker = true) as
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
  (
    select count(*)
    from stock_rsbb.inventory inv
    join stock_rsbb.item it on it.id_barang = inv.id_barang
    where inv.id_gudang = s.id_gudang
      and (
        it.is_active
        or exists (
          select 1 from stock_rsbb.opname_count x
          where x.id_opname_session = s.id_opname_session and x.id_inventory = inv.id_inventory
        )
      )
  )::integer as items_total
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

create or replace view stock_rsbb.opname_uncounted with (security_invoker = true) as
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
where i.is_active
  and not exists (
    select 1 from stock_rsbb.opname_count c
    where c.id_opname_session = s.id_opname_session and c.id_inventory = inv.id_inventory
  );

-- 4. An item with stock stays active ---------------------------------------------------------
-- Only an item with no stock left in any inventory can be switched off, and stock coming back
-- to an inactive item (a delivery, a count) switches it on again. So "inactive" always means
-- "no stock and not in use", and nothing with stock can drop out of Stock Opname.

create function stock_rsbb.guard_item_deactivation() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.is_active = false and old.is_active and exists (
    select 1 from stock_rsbb.inventory inv where inv.id_barang = new.id_barang and inv.current_qty > 0
  ) then
    raise exception 'Barang masih memiliki stok. Nonaktifkan setelah stoknya habis.' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function stock_rsbb.guard_item_deactivation() from public, anon, authenticated;

create trigger trg_guard_item_deactivation before update of is_active on stock_rsbb.item
  for each row execute function stock_rsbb.guard_item_deactivation();

create function stock_rsbb.reactivate_item_with_stock() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update stock_rsbb.item it set is_active = true where it.id_barang = new.id_barang and not it.is_active;
  return new;
end;
$$;
revoke execute on function stock_rsbb.reactivate_item_with_stock() from public, anon, authenticated;

create trigger trg_reactivate_item_with_stock after insert or update of current_qty on stock_rsbb.inventory
  for each row when (new.current_qty > 0) execute function stock_rsbb.reactivate_item_with_stock();

-- A Stock Opname count above zero does the same: the item is in use (it is found in Stock
-- Opname's search even while inactive, so it can be counted or added to a unit). A farmasi
-- count doesn't move the stock itself (a Penyesuaian does), hence its own trigger. It is the
-- database that does this because the person counting is often staff, who may not write items.

create function stock_rsbb.reactivate_counted_item() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update stock_rsbb.item it
  set is_active = true
  from stock_rsbb.inventory inv
  where inv.id_inventory = new.id_inventory
    and it.id_barang = inv.id_barang
    and not it.is_active;
  return new;
end;
$$;
revoke execute on function stock_rsbb.reactivate_counted_item() from public, anon, authenticated;

create trigger trg_reactivate_counted_item after insert on stock_rsbb.opname_count
  for each row when (new.counted_qty > 0) execute function stock_rsbb.reactivate_counted_item();

notify pgrst, 'reload schema';
