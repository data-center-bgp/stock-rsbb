-- Masters can approve and reject adjustments too.
--
-- 0018 made finance the only decider. A master already submits, cancels and
-- sees everything, so it can also decide: that lets the whole flow be tried
-- end to end with one account, and covers a day when finance is away. Only the
-- role check in decide_stock_adjustment() changes; everything else is as in
-- 0018. Safe to run twice (create or replace keeps the grants).

create or replace function stock_rsbb.decide_stock_adjustment(p_id uuid, p_approve boolean, p_note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  a stock_rsbb.stock_adjustment%rowtype;
  v_qty integer;
  v_tx uuid := gen_random_uuid();
begin
  -- coalesce: a user without a profile has no role, and null not in (...) is null, not true.
  if coalesce(stock_rsbb.my_role(), '') not in ('finance', 'master') then
    raise exception 'Hanya keuangan atau master yang dapat menyetujui atau menolak penyesuaian.' using errcode = '42501';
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

notify pgrst, 'reload schema';
