-- Penyesuaian: stock adjustments that finance has to approve.
--
-- Someone who finds that the system stock is wrong (a count came up short and
-- the item turned up misplaced, or a recheck shows less than the system says)
-- submits an adjustment: an item, a change (+ or −) and the reason. Nothing
-- moves until finance approves it. On approval the database records an
-- ordinary stock_transaction (in_adjustment / out_adjustment, 0017), so the
-- stock follows the same trigger as every other movement and the adjustment
-- shows up in the item's Riwayat with its reason.
--
--   who submits : master, or staff of that inventory
--   who decides : finance (a new role: sees everything read-only, like a
--                 manager, and approves or rejects adjustments)
--   cancelling  : the submitter (or a master) while it is still pending
--
-- Run 0017 on its own first (a new enum value can't be used in the
-- transaction that adds it).

-- 1. The finance role ------------------------------------------------------------
-- Read access of a manager. Every read policy of 0005/0010 is restated with
-- 'finance' added; nothing else about them changes.

alter table stock_rsbb.profiles drop constraint profiles_role_check;
alter table stock_rsbb.profiles
  add constraint profiles_role_check check (role in ('master', 'manager', 'finance', 'staff'));

drop policy "read units" on stock_rsbb.unit;
create policy "read units" on stock_rsbb.unit for select to authenticated
  using ((select stock_rsbb.my_role()) in ('master', 'manager', 'finance') or id_gudang = (select stock_rsbb.my_staff_unit()));

drop policy "read locations" on stock_rsbb.location;
create policy "read locations" on stock_rsbb.location for select to authenticated
  using ((select stock_rsbb.my_role()) in ('master', 'manager', 'finance') or id_gudang = (select stock_rsbb.my_staff_unit()));

drop policy "read inventory" on stock_rsbb.inventory;
create policy "read inventory" on stock_rsbb.inventory for select to authenticated
  using ((select stock_rsbb.my_role()) in ('master', 'manager', 'finance') or id_gudang = (select stock_rsbb.my_staff_unit()));

drop policy "read items" on stock_rsbb.item;
create policy "read items" on stock_rsbb.item for select to authenticated
  using (
    (select stock_rsbb.my_role()) in ('master', 'manager', 'finance')
    or (select stock_rsbb.my_unit_kind()) = 'unit'
    or exists (
      select 1 from stock_rsbb.inventory inv
      where inv.id_barang = item.id_barang and inv.id_gudang = (select stock_rsbb.my_staff_unit())
    )
  );

drop policy "read producers" on stock_rsbb.producer;
create policy "read producers" on stock_rsbb.producer for select to authenticated
  using (
    (select stock_rsbb.my_role()) in ('master', 'manager', 'finance')
    or exists (
      select 1 from stock_rsbb.item it
      join stock_rsbb.inventory inv on inv.id_barang = it.id_barang
      where it.id_produsen = producer.id_produsen and inv.id_gudang = (select stock_rsbb.my_staff_unit())
    )
  );

drop policy "read transactions" on stock_rsbb.stock_transaction;
create policy "read transactions" on stock_rsbb.stock_transaction for select to authenticated
  using (
    (select stock_rsbb.my_role()) in ('master', 'manager', 'finance')
    or exists (
      select 1 from stock_rsbb.inventory inv
      where inv.id_inventory = stock_transaction.id_inventory and inv.id_gudang = (select stock_rsbb.my_staff_unit())
    )
  );

drop policy "read opname sessions" on stock_rsbb.opname_session;
create policy "read opname sessions" on stock_rsbb.opname_session for select to authenticated
  using ((select stock_rsbb.my_role()) in ('master', 'manager', 'finance') or id_gudang = (select stock_rsbb.my_staff_unit()));

drop policy "read opname counts" on stock_rsbb.opname_count;
create policy "read opname counts" on stock_rsbb.opname_count for select to authenticated
  using (
    (select stock_rsbb.my_role()) in ('master', 'manager', 'finance')
    or exists (
      select 1 from stock_rsbb.opname_session s
      where s.id_opname_session = opname_count.id_opname_session and s.id_gudang = (select stock_rsbb.my_staff_unit())
    )
  );

drop policy "read profiles" on stock_rsbb.profiles;
create policy "read profiles" on stock_rsbb.profiles for select to authenticated
  using (
    id = auth.uid()
    or (select stock_rsbb.my_role()) in ('master', 'manager', 'finance')
    or id_gudang = (select stock_rsbb.my_staff_unit())
  );

-- 2. The new types move current_qty -----------------------------------------------

create or replace function stock_rsbb.apply_stock_transaction() returns trigger
language plpgsql
security definer
set search_path = stock_rsbb, pg_temp
as $$
declare
  delta integer;
begin
  delta := case
    when new.type in ('in_receipt', 'in_unit_return', 'in_pharmacy_delivery', 'in_adjustment') then new.quantity
    else -new.quantity
  end;

  update inventory
  set current_qty = current_qty + delta
  where id_inventory = new.id_inventory;

  return new;
end;
$$;

-- 3. Adjustment requests ----------------------------------------------------------

create table stock_rsbb.stock_adjustment (
  id_adjustment uuid primary key default gen_random_uuid(),
  id_inventory bigint not null references stock_rsbb.inventory (id_inventory),
  -- + adds stock, − takes it off
  delta integer not null check (delta <> 0),
  reason text not null check (btrim(reason) <> ''),
  -- The Stock Opname session that turned the difference up, if any.
  id_opname_session uuid references stock_rsbb.opname_session (id_opname_session),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  submitted_by uuid not null default auth.uid() references auth.users (id),
  submitted_at timestamptz not null default now(),
  -- Whoever approved, rejected or cancelled it, and when.
  decided_by uuid references auth.users (id),
  decided_at timestamptz,
  decision_note text,
  -- The stock movement an approval recorded.
  id_transaction uuid references stock_rsbb.stock_transaction (id_transaction),
  constraint stock_adjustment_decided check ((status = 'pending') = (decided_at is null))
);

create index stock_adjustment_status_idx on stock_rsbb.stock_adjustment (status, submitted_at desc);
create index stock_adjustment_inventory_idx on stock_rsbb.stock_adjustment (id_inventory, submitted_at desc);

alter table stock_rsbb.stock_adjustment enable row level security;

create policy "read adjustments" on stock_rsbb.stock_adjustment for select to authenticated
  using (
    (select stock_rsbb.my_role()) in ('master', 'manager', 'finance')
    or exists (
      select 1 from stock_rsbb.inventory inv
      where inv.id_inventory = stock_adjustment.id_inventory and inv.id_gudang = (select stock_rsbb.my_staff_unit())
    )
  );

-- Submitting: always as yourself and always pending. There is no update or
-- delete policy: a request only changes through the two functions below.
create policy "submit adjustments" on stock_rsbb.stock_adjustment for insert to authenticated
  with check (
    submitted_by = auth.uid()
    and status = 'pending'
    and decided_by is null and decided_at is null and decision_note is null and id_transaction is null
    and (
      (select stock_rsbb.my_role()) = 'master'
      or (
        (select stock_rsbb.my_role()) = 'staff'
        and exists (
          select 1 from stock_rsbb.inventory inv
          where inv.id_inventory = stock_adjustment.id_inventory and inv.id_gudang = (select stock_rsbb.my_staff_unit())
        )
      )
    )
  );

-- A reduction can't be larger than the stock there is when it is submitted.
-- (Checked again on approval: other movements may happen in between.)
create function stock_rsbb.check_adjustment_stock() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_qty integer;
begin
  select inv.current_qty into v_qty from stock_rsbb.inventory inv where inv.id_inventory = new.id_inventory;
  if new.delta < 0 and v_qty + new.delta < 0 then
    raise exception 'Pengurangan % melebihi stok sistem (% tersedia).', abs(new.delta), v_qty;
  end if;
  return new;
end;
$$;

create trigger trg_check_adjustment_stock
  before insert on stock_rsbb.stock_adjustment
  for each row execute function stock_rsbb.check_adjustment_stock();

-- 4. Approve, reject, cancel ----------------------------------------------------------

create function stock_rsbb.decide_stock_adjustment(p_id uuid, p_approve boolean, p_note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  a stock_rsbb.stock_adjustment%rowtype;
  v_qty integer;
  v_tx uuid := gen_random_uuid();
begin
  if stock_rsbb.my_role() is distinct from 'finance' then
    raise exception 'Hanya keuangan yang dapat menyetujui atau menolak penyesuaian.' using errcode = '42501';
  end if;

  select * into a from stock_rsbb.stock_adjustment where id_adjustment = p_id for update;
  if not found then
    raise exception 'Penyesuaian tidak ditemukan.' using errcode = 'P0002';
  end if;
  if a.status <> 'pending' then
    raise exception 'Penyesuaian ini sudah %.', case a.status when 'approved' then 'disetujui' when 'rejected' then 'ditolak' else 'dibatalkan' end;
  end if;
  if not p_approve and nullif(btrim(p_note), '') is null then
    raise exception 'Alasan penolakan wajib diisi.';
  end if;

  if p_approve then
    select inv.current_qty into v_qty from stock_rsbb.inventory inv where inv.id_inventory = a.id_inventory for update;
    if a.delta < 0 and v_qty + a.delta < 0 then
      raise exception 'Stok sekarang (%) tidak cukup untuk pengurangan %. Tolak pengajuan ini atau minta pengajuan baru.', v_qty, abs(a.delta);
    end if;

    -- Recorded as the submitter's movement (they proposed it); the approval
    -- itself is on the adjustment. Dated today, since that is when stock moves.
    insert into stock_rsbb.stock_transaction (id_transaction, id_inventory, type, quantity, note, created_by)
    values (
      v_tx,
      a.id_inventory,
      (case when a.delta > 0 then 'in_adjustment' else 'out_adjustment' end)::stock_rsbb.stock_transaction_type,
      abs(a.delta),
      a.reason,
      a.submitted_by
    );
  end if;

  update stock_rsbb.stock_adjustment
  set status = case when p_approve then 'approved' else 'rejected' end,
      decided_by = auth.uid(),
      decided_at = now(),
      decision_note = nullif(btrim(p_note), ''),
      id_transaction = case when p_approve then v_tx end
  where id_adjustment = p_id;
end;
$$;

create function stock_rsbb.cancel_stock_adjustment(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  a stock_rsbb.stock_adjustment%rowtype;
begin
  select * into a from stock_rsbb.stock_adjustment where id_adjustment = p_id for update;
  if not found then
    raise exception 'Penyesuaian tidak ditemukan.' using errcode = 'P0002';
  end if;
  if not (a.submitted_by = auth.uid() or stock_rsbb.my_role() = 'master') then
    raise exception 'Hanya pengaju atau master yang dapat membatalkan pengajuan.' using errcode = '42501';
  end if;
  if a.status <> 'pending' then
    raise exception 'Hanya pengajuan yang masih menunggu yang dapat dibatalkan.';
  end if;

  update stock_rsbb.stock_adjustment
  set status = 'cancelled', decided_by = auth.uid(), decided_at = now()
  where id_adjustment = p_id;
end;
$$;

revoke execute on function stock_rsbb.check_adjustment_stock() from public, anon, authenticated;
revoke execute on function stock_rsbb.decide_stock_adjustment(uuid, boolean, text) from public, anon;
revoke execute on function stock_rsbb.cancel_stock_adjustment(uuid) from public, anon;
grant execute on function stock_rsbb.decide_stock_adjustment(uuid, boolean, text) to authenticated;
grant execute on function stock_rsbb.cancel_stock_adjustment(uuid) to authenticated;

-- 5. Riwayat shows adjustments, with their reason -----------------------------------
-- history_entry gains the transaction's note (the adjustment's reason) as its
-- last column, and counts in_adjustment as incoming.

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
  t.note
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
  null::text
from stock_rsbb.opname_count c
join stock_rsbb.opname_session s on s.id_opname_session = c.id_opname_session
join stock_rsbb.inventory inv on inv.id_inventory = c.id_inventory
join stock_rsbb.item i on i.id_barang = inv.id_barang
left join stock_rsbb.unit u on u.id_gudang = inv.id_gudang
left join stock_rsbb.location l on l.id_lokasi = inv.id_lokasi;

notify pgrst, 'reload schema';
