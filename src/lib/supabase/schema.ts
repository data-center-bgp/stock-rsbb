// The Postgres schema the app lives in. It was `stock_rsbb`; the hospital's own project
// uses `stock` (set NEXT_PUBLIC_DB_SCHEMA=stock there). Read at build time, so rebuild after
// changing it.
export const DB_SCHEMA = process.env.NEXT_PUBLIC_DB_SCHEMA || "stock_rsbb";
