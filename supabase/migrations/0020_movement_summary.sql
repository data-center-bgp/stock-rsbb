-- Dashboard: what moved each item over a period.
--
-- One row per inventory item with what came in (plus) and went out (minus)
-- between two dates, from every kind of movement together:
--   mutasi      barang masuk / keluar, and a unit's pemakaian
--   opname      the selisih of Stock Opname counts (+ found more, - found less)
--   penyesuaian approved adjustments
-- next to the stock it has now. Adjustments are stock_transactions
-- (in_adjustment / out_adjustment), so they are split out of mutasi here.
--
-- Runs with the caller's rights (security invoker): row-level security still
-- decides what each person sees (staff: their own inventory), as for every
-- other read. A pharmacy opname count doesn't change stock (units' counts do);
-- its selisih is shown as a movement all the same, as it was asked for.
--
--   p_gudang      only this inventory (null = all the caller may see)
--   p_search      part of the item name
--   p_only_moved  true: only items with a movement in the period;
--                 false: every item, with zeros where nothing moved
--
-- Ordered by the most movement first. total_count is the number of rows before
-- limit/offset, repeated on each row, for paging. Safe to run twice.

create or replace function stock_rsbb.movement_summary(
  p_from date,
  p_to date,
  p_gudang bigint default null,
  p_search text default null,
  p_only_moved boolean default true,
  p_limit integer default 25,
  p_offset integer default 0
)
returns table (
  id_inventory bigint,
  id_gudang bigint,
  item_nama text,
  satuan_jual text,
  nama_gudang text,
  nama_lokasi text,
  current_qty integer,
  mutasi_plus bigint,
  mutasi_minus bigint,
  opname_plus bigint,
  opname_minus bigint,
  adjust_plus bigint,
  adjust_minus bigint,
  total_count bigint
)
language sql stable security invoker set search_path = ''
as $$
  with tx as (
    select
      t.id_inventory,
      coalesce(sum(t.quantity) filter (where t.type in ('in_receipt', 'in_unit_return', 'in_pharmacy_delivery')), 0) as mutasi_plus,
      coalesce(sum(t.quantity) filter (where t.type not in ('in_receipt', 'in_unit_return', 'in_pharmacy_delivery', 'in_adjustment', 'out_adjustment')), 0) as mutasi_minus,
      coalesce(sum(t.quantity) filter (where t.type = 'in_adjustment'), 0) as adjust_plus,
      coalesce(sum(t.quantity) filter (where t.type = 'out_adjustment'), 0) as adjust_minus
    from stock_rsbb.stock_transaction t
    where t.transaction_date between p_from and p_to
    group by t.id_inventory
  ),
  op as (
    select
      c.id_inventory,
      coalesce(sum(c.selisih) filter (where c.selisih > 0), 0) as opname_plus,
      coalesce(-sum(c.selisih) filter (where c.selisih < 0), 0) as opname_minus
    from stock_rsbb.opname_count c
    join stock_rsbb.opname_session s on s.id_opname_session = c.id_opname_session
    where s.opname_date between p_from and p_to
    group by c.id_inventory
  ),
  rows as (
    select
      inv.id_inventory,
      inv.id_gudang,
      i.nama as item_nama,
      i.satuan_jual,
      u.nama_gudang,
      l.nama_lokasi,
      inv.current_qty,
      coalesce(tx.mutasi_plus, 0)::bigint as mutasi_plus,
      coalesce(tx.mutasi_minus, 0)::bigint as mutasi_minus,
      coalesce(op.opname_plus, 0)::bigint as opname_plus,
      coalesce(op.opname_minus, 0)::bigint as opname_minus,
      coalesce(tx.adjust_plus, 0)::bigint as adjust_plus,
      coalesce(tx.adjust_minus, 0)::bigint as adjust_minus
    from stock_rsbb.inventory inv
    join stock_rsbb.item i on i.id_barang = inv.id_barang
    left join stock_rsbb.unit u on u.id_gudang = inv.id_gudang
    left join stock_rsbb.location l on l.id_lokasi = inv.id_lokasi
    left join tx on tx.id_inventory = inv.id_inventory
    left join op on op.id_inventory = inv.id_inventory
    where (p_gudang is null or inv.id_gudang = p_gudang)
      and (p_search is null or p_search = '' or i.nama ilike '%' || replace(replace(replace(p_search, '\', '\\'), '%', '\%'), '_', '\_') || '%')
      and (not p_only_moved or tx.id_inventory is not null or op.id_inventory is not null)
  )
  select
    r.id_inventory, r.id_gudang, r.item_nama, r.satuan_jual, r.nama_gudang, r.nama_lokasi, r.current_qty,
    r.mutasi_plus, r.mutasi_minus, r.opname_plus, r.opname_minus, r.adjust_plus, r.adjust_minus,
    count(*) over () as total_count
  from rows r
  order by
    (r.mutasi_plus + r.mutasi_minus + r.opname_plus + r.opname_minus + r.adjust_plus + r.adjust_minus) desc,
    r.item_nama,
    r.id_inventory
  limit greatest(p_limit, 1) offset greatest(p_offset, 0)
$$;

revoke execute on function stock_rsbb.movement_summary(date, date, bigint, text, boolean, integer, integer) from public, anon;
grant execute on function stock_rsbb.movement_summary(date, date, bigint, text, boolean, integer, integer) to authenticated;

notify pgrst, 'reload schema';
