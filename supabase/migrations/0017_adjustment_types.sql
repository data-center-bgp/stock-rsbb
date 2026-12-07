-- Two new transaction types for Penyesuaian (stock adjustments), written by
-- the database when finance approves an adjustment request (0018):
--
--   in_adjustment   Penyesuaian (+)  stock added
--   out_adjustment  Penyesuaian (−)  stock taken off
--
-- Run this file on its own, before 0018: a new enum value can't be used in
-- the transaction that adds it.

alter type stock_rsbb.stock_transaction_type add value if not exists 'in_adjustment';
alter type stock_rsbb.stock_transaction_type add value if not exists 'out_adjustment';
