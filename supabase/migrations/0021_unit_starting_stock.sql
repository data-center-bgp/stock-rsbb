-- Starting stock recorded with a unit's first Pemakaian.
--
-- A unit item starts with no record (Impor Item Unit, or added while
-- counting). Until now its stock only became real at the first Stock Opname
-- count, so staff couldn't record a use before that. Now the first Pemakaian
-- of an item that has no record yet (no transaction, no opname count) can
-- carry the stock the unit had before it (stok_awal): the unit's stock
-- becomes that, then the use is taken off it, in the same insert. Works for
-- rows synced later from a phone that was offline.
--
-- Once the item has any record, stok_awal is ignored (set to null on the row,
-- so Riwayat never shows a starting stock that wasn't used); corrections go
-- through Stock Opname or Penyesuaian as before. A later first count is
-- compared with the stock, as for any item with a transaction (0013).
--
-- The hospital's project uses the schema "stock": replace stock_rsbb with
-- stock before running this there (README, Setup step 2).

-- 1. The column ---------------------------------------------------------------

alter table stock_rsbb.stock_transaction
  add column stok_awal integer check (stok_awal >= 0);
comment on column stock_rsbb.stock_transaction.stok_awal is
  'Unit Pemakaian only: the stock before this use, for an item with no record yet (sets quantity_awal and current_qty). Null otherwise.';

-- 2. Apply it before the stock guard looks at current_qty ------------------------
-- BEFORE triggers run in name order: "trg_begin_..." runs before
-- "trg_guard_unit_stock", so the guard already sees the starting stock.

create function stock_rsbb.begin_unit_stock() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_kind text;
begin
  if new.stok_awal is null then
    return new;
  end if;

  select u.kind into v_kind
  from stock_rsbb.inventory inv join stock_rsbb.unit u on u.id_gudang = inv.id_gudang
  where inv.id_inventory = new.id_inventory
  for update of inv;

  if new.type = 'out_usage'
    and v_kind = 'unit'
    and not exists (select 1 from stock_rsbb.stock_transaction t where t.id_inventory = new.id_inventory)
    and not exists (select 1 from stock_rsbb.opname_count c where c.id_inventory = new.id_inventory)
  then
    update stock_rsbb.inventory
    set quantity_awal = new.stok_awal, current_qty = new.stok_awal
    where id_inventory = new.id_inventory;
  else
    new.stok_awal := null;
  end if;
  return new;
end;
$$;

create trigger trg_begin_unit_stock
  before insert on stock_rsbb.stock_transaction
  for each row
  when (new.stok_awal is not null)
  execute function stock_rsbb.begin_unit_stock();

revoke execute on function stock_rsbb.begin_unit_stock() from public, anon, authenticated;

-- 3. Which items still have no record ------------------------------------------------
-- A computed field (select "no_record" with the inventory), so the Pemakaian
-- table knows which rows ask for a starting stock. Runs as the caller, so it
-- only sees what the caller may see, as the table does.

create function stock_rsbb.no_record(inv stock_rsbb.inventory) returns boolean
language sql stable set search_path = ''
as $$
  select not exists (select 1 from stock_rsbb.stock_transaction t where t.id_inventory = inv.id_inventory)
     and not exists (select 1 from stock_rsbb.opname_count c where c.id_inventory = inv.id_inventory);
$$;

revoke execute on function stock_rsbb.no_record(stock_rsbb.inventory) from public, anon;
grant execute on function stock_rsbb.no_record(stock_rsbb.inventory) to authenticated;

-- 4. Riwayat shows it ------------------------------------------------------------------
-- history_entry (as in 0018) gains stok_awal as its last column.

create or replace view stock_rsbb.history_entry with (security_invoker = true) as
select
  'mutasi'::text as kind,
  t.id_transaction as id,
  t.id_inventory,
  inv.id_gudang,
  inv.qr_token,
  i.nama as item_nama,
  i.satuan_jual,
  u.nama_gudang,
  l.nama_lokasi,
  t.transaction_date as event_date,
  t.type::text as mutasi_type,
  t.quantity,
  case when t.type in ('in_receipt', 'in_unit_return', 'in_pharmacy_delivery', 'in_adjustment') then t.quantity else -t.quantity end as delta,
  null::integer as system_qty,
  null::integer as counted_qty,
  null::integer as selisih,
  d.nama as distributor_nama,
  h.nama as hospital_unit_nama,
  t.batch_number,
  t.expiry_date,
  t.synced_offline,
  t.created_by,
  t.created_at,
  t.note,
  t.stok_awal
from stock_rsbb.stock_transaction t
join stock_rsbb.inventory inv on inv.id_inventory = t.id_inventory
join stock_rsbb.item i on i.id_barang = inv.id_barang
left join stock_rsbb.unit u on u.id_gudang = inv.id_gudang
left join stock_rsbb.location l on l.id_lokasi = inv.id_lokasi
left join stock_rsbb.distributor d on d.id_distributor = t.id_distributor
left join stock_rsbb.hospital_unit h on h.id_hospital_unit = t.id_hospital_unit

union all

select
  'opname'::text,
  c.id_opname_count,
  c.id_inventory,
  inv.id_gudang,
  inv.qr_token,
  i.nama,
  i.satuan_jual,
  u.nama_gudang,
  l.nama_lokasi,
  s.opname_date,
  null,
  null,
  null,
  c.system_qty_snapshot,
  c.counted_qty,
  c.selisih,
  null,
  null,
  null,
  null,
  false,
  c.created_by,
  c.created_at,
  null::text,
  null::integer
from stock_rsbb.opname_count c
join stock_rsbb.opname_session s on s.id_opname_session = c.id_opname_session
join stock_rsbb.inventory inv on inv.id_inventory = c.id_inventory
join stock_rsbb.item i on i.id_barang = inv.id_barang
left join stock_rsbb.unit u on u.id_gudang = inv.id_gudang
left join stock_rsbb.location l on l.id_lokasi = inv.id_lokasi;

notify pgrst, 'reload schema';
