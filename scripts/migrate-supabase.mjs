// Moves the `stock_rsbb` schema, renamed to `stock` (tables, views, functions, policies, data) and the
// auth users it refers to from one Supabase project to another, database to database.
//
//   node scripts/migrate-supabase.mjs check            read-only: what would be copied
//   node scripts/migrate-supabase.mjs run              copy everything (new project must be empty)
//   node scripts/migrate-supabase.mjs verify           compare row counts, old vs new
//   node scripts/migrate-supabase.mjs reset --yes      undo a failed run on the NEW project
//   node scripts/migrate-supabase.mjs sql              only reads the OLD project and writes SQL files
//                                                      (migration-out/) to run in the NEW project's SQL
//                                                      Editor, when its database can't be reached from here
//
// Needs `psql` and `pg_dump` (version 17 or newer) and a git-ignored `.env.migrate`:
//   OLD_DB_URL=postgresql://postgres.<ref>:<password>@<host>:5432/postgres
//   NEW_DB_URL=postgresql://postgres.<ref>:<password>@<host>:5432/postgres
// Use each project's *Session pooler* (or Direct) connection string, never the
// Transaction pooler (port 6543): pg_dump does not work through that one.
//
// Only users that stock_rsbb refers to are copied (the old project's auth is shared
// with other apps), with their password hashes and IDs, so logins keep working.
// Sessions are not copied: everybody signs in again once.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The schema is renamed on the way: `stock_rsbb` in the old project becomes `stock` in the new one.
const OLD_SCHEMA = "stock_rsbb";
const NEW_SCHEMA = "stock";
const mode = process.argv[2] ?? "check";

function loadEnv(needNew) {
  const file = new URL("../.env.migrate", import.meta.url);
  if (!existsSync(file)) fail("Missing .env.migrate (see the header of this script).");
  const env = {};
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
  for (const k of needNew ? ["OLD_DB_URL", "NEW_DB_URL"] : ["OLD_DB_URL"]) {
    if (!env[k] || env[k].includes("<") || env[k].includes("YOUR-PASSWORD")) fail(`${k} in .env.migrate is not filled in.`);
  }
  if (needNew && env.OLD_DB_URL === env.NEW_DB_URL) fail("OLD_DB_URL and NEW_DB_URL are the same database.");
  if (/:6543\//.test(env.OLD_DB_URL + env.NEW_DB_URL)) fail("Use the Session pooler (port 5432) or Direct connection, not the Transaction pooler (6543).");
  return env;
}

function fail(msg) {
  console.error(`\nERROR: ${msg}`);
  process.exit(1);
}

// Errors from execFileSync echo the whole command line (with the password), so show stderr only.
function run(cmd, args, opts = {}) {
  try {
    return execFileSync(cmd, args, { encoding: opts.binary ? "buffer" : "utf8", maxBuffer: 1 << 30, stdio: ["pipe", "pipe", "pipe"], ...opts.exec });
  } catch (e) {
    const err = (e.stderr ? e.stderr.toString() : String(e.message)).replace(/postgres(ql)?:\/\/[^\s'"]+/g, "<db-url>");
    fail(`${cmd} failed:\n${err.trim()}`);
  }
}

const q = (url, sql) =>
  run("psql", [url, "-X", "-A", "-t", "-F", "|", "-v", "ON_ERROR_STOP=1", "-c", sql])
    .trim()
    .split("\n")
    .filter(Boolean);

const one = (url, sql) => q(url, sql)[0] ?? "";

const env = loadEnv(mode !== "sql");
const OLD = env.OLD_DB_URL;
const NEW = env.NEW_DB_URL;

function tableCounts(url, schema) {
  const rows = q(
    url,
    `select table_name, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', table_schema, table_name), false, true, '')))[1]::text
     from information_schema.tables where table_schema='${schema}' and table_type='BASE TABLE' order by 1`,
  );
  return new Map(rows.map((r) => r.split("|")).map(([t, c]) => [t, Number(c)]));
}

// ids of every auth user the schema points at (created_by, submitted_by, profiles.id, ...)
function userIdsSql() {
  const sql = one(
    OLD,
    `select string_agg(format('select %I from %I.%I', a.attname, n.nspname, c.relname), ' union ')
     from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace
     join pg_attribute a on a.attrelid = c.oid and a.attnum = any (k.conkey)
     where k.contype = 'f' and k.confrelid = 'auth.users'::regclass and n.nspname = '${OLD_SCHEMA}'`,
  );
  if (!sql) fail("Found no foreign keys to auth.users in the old schema. Is OLD_DB_URL the right project?");
  return sql;
}

function sharedColumns(table) {
  const cols = (url) =>
    q(
      url,
      `select column_name from information_schema.columns where table_schema='auth' and table_name='${table}' and is_generated='NEVER' order by ordinal_position`,
    );
  const inNew = new Set(cols(NEW));
  return cols(OLD).filter((c) => inNew.has(c));
}

function preflight() {
  const ov = one(OLD, "show server_version");
  const nv = one(NEW, "show server_version");
  console.log(`Old project: PostgreSQL ${ov}\nNew project: PostgreSQL ${nv}`);
  if (Number(nv.split(".")[0]) < 15) fail("The new database is older than PostgreSQL 15.");
  const oldCounts = tableCounts(OLD, OLD_SCHEMA);
  if (oldCounts.size === 0) fail(`The old database has no ${OLD_SCHEMA} tables.`);
  const idsSql = userIdsSql();
  const users = one(OLD, `select count(*) from auth.users where id in (${idsSql})`);
  const total = one(OLD, "select count(*) from auth.users");
  console.log(`\nUsers to copy: ${users} of ${total} in the old project (the rest belong to other apps).`);
  console.log(`\nTables in ${OLD_SCHEMA} (old project), to be created as ${NEW_SCHEMA}.*:`);
  for (const [t, c] of oldCounts) console.log(`  ${t.padEnd(28)} ${c}`);
  return { idsSql, oldCounts };
}

function newIsEmpty(idsSql) {
  const exists = one(NEW, `select count(*) from pg_namespace where nspname='${NEW_SCHEMA}'`);
  if (exists !== "0") fail(`The new project already has a "${NEW_SCHEMA}" schema. Run \`reset --yes\` first if it's a failed attempt.`);
  const ids = q(OLD, `select id from auth.users where id in (${idsSql})`);
  const emails = q(OLD, `select lower(email) from auth.users where id in (${idsSql})`);
  const clash = q(
    NEW,
    `select id::text, email from auth.users where id in (${ids.map((i) => `'${i}'`).join(",") || "null"}) or lower(email) in (${emails.map((e) => `'${e.replace(/'/g, "''")}'`).join(",") || "null"})`,
  );
  if (clash.length) fail(`The new project already has users with the same id or email:\n${clash.join("\n")}`);
}

function copyTable(table, idsSql) {
  const cols = sharedColumns(table).map((c) => `"${c}"`).join(", ");
  const where = table === "users" ? `id in (${idsSql})` : `user_id in (select id from auth.users where id in (${idsSql}))`;
  const data = run("psql", [OLD, "-X", "-v", "ON_ERROR_STOP=1", "-c", `COPY (select ${cols} from auth.${table} where ${where}) TO STDOUT`], { binary: true });
  run("psql", [NEW, "-X", "-v", "ON_ERROR_STOP=1", "-c", `COPY auth.${table} (${cols}) FROM STDIN`], { exec: { input: data } });
  console.log(`  auth.${table}: copied`);
}

// Rewrites the schema name in the dump: in all SQL and in the COPY headers, but never in the
// row data between a COPY header and its terminating "\." line.
function renameSchema(sql) {
  const re = new RegExp(`\\b${OLD_SCHEMA}\\b`, "g");
  let inCopy = false;
  let hits = 0;
  const out = sql.split("\n").map((line) => {
    if (inCopy) {
      if (line === "\\.") inCopy = false;
      return line;
    }
    if (/^COPY .* FROM stdin;$/.test(line)) inCopy = true;
    return line.replace(re, () => (hits++, NEW_SCHEMA));
  });
  console.log(`  renamed ${OLD_SCHEMA} -> ${NEW_SCHEMA} in ${hits} places`);
  return out.join("\n");
}

function exposeSchema() {
  const read = (url) => one(url, `select coalesce((select split_part(c, '=', 2) from pg_roles r, unnest(r.rolconfig) c where r.rolname='authenticator' and c like 'pgrst.db_schemas=%'), '')`);
  const current = read(NEW) || "public,graphql_public";
  const list = current.split(",").map((s) => s.trim()).filter(Boolean);
  if (!list.includes(NEW_SCHEMA)) list.push(NEW_SCHEMA);
  const value = list.join(", ");
  run("psql", [NEW, "-X", "-v", "ON_ERROR_STOP=1", "-c", `alter role authenticator set pgrst.db_schemas = '${value}'`, "-c", "notify pgrst, 'reload config'", "-c", "notify pgrst, 'reload schema'"]);
  console.log(`  API exposed schemas on the new project: ${value}`);
}

function verify() {
  const a = tableCounts(OLD, OLD_SCHEMA);
  const b = tableCounts(NEW, NEW_SCHEMA);
  let bad = 0;
  console.log("\nRow counts (old -> new):");
  for (const [t, c] of a) {
    const n = b.get(t);
    const ok = n === c;
    if (!ok) bad++;
    console.log(`  ${ok ? "ok " : "BAD"} ${t.padEnd(28)} ${c} -> ${n ?? "missing"}`);
  }
  const idsSql = userIdsSql();
  const want = one(OLD, `select count(*) from auth.users where id in (${idsSql})`);
  const got = one(NEW, `select count(*) from auth.users u where exists (select 1 from ${NEW_SCHEMA}.profiles p where p.id = u.id)`);
  const wantProfiles = one(OLD, `select count(*) from ${OLD_SCHEMA}.profiles`);
  console.log(`  users with a profile in new project: ${got} (old profiles: ${wantProfiles}, users copied: ${want})`);
  if (got !== wantProfiles) bad++;
  const objs = (url, s) => one(url, `select (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='${s}') || ' functions, ' || (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='${s}' and c.relkind in ('v','m')) || ' views, ' || (select count(*) from pg_policy po join pg_class c on c.oid=po.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='${s}') || ' policies'`);
  const oo = objs(OLD, OLD_SCHEMA);
  const no = objs(NEW, NEW_SCHEMA);
  console.log(`  old: ${oo}\n  new: ${no}`);
  if (oo !== no) bad++;
  console.log(bad ? `\n${bad} difference(s). Do not switch the app yet.` : "\nEverything matches.");
  return bad;
}

// ---- `sql` mode: write the whole migration as SQL files for the NEW project's SQL Editor --------

const CHUNK_BYTES = 450_000;

// Plain-SQL cleanups so the SQL Editor accepts what pg_restore writes for psql.
function editorSafe(sql) {
  return sql
    .split("\n")
    .filter((l) => !/^\\(un)?restrict\b/.test(l) && !/^SET transaction_timeout\b/.test(l))
    .join("\n");
}

// Data section: only statement starts carry the schema name, never the row values.
function renameDataSection(sql) {
  return sql
    .split("\n")
    .map((l) => l.replace(new RegExp(`^INSERT INTO ${OLD_SCHEMA}\\.`), `INSERT INTO ${NEW_SCHEMA}.`).replace(new RegExp(`^SELECT pg_catalog\\.setval\\('${OLD_SCHEMA}\\.`), `SELECT pg_catalog.setval('${NEW_SCHEMA}.`))
    .join("\n");
}

function splitData(sql) {
  const chunks = [];
  let cur = [];
  let size = 0;
  for (const line of sql.split("\n")) {
    if (line.startsWith("INSERT INTO ") && size > CHUNK_BYTES) {
      chunks.push(cur.join("\n"));
      cur = [];
      size = 0;
    }
    cur.push(line);
    size += line.length + 1;
  }
  chunks.push(cur.join("\n"));
  return chunks;
}

function writeSql(dir, name, body) {
  const text = `-- ${name}: run this whole file in the NEW project's SQL Editor (Run, not "Explain").\nbegin;\n\n${body}\n\ncommit;\n`;
  writeFileSync(join(dir, name), text);
  console.log(`  ${name.padEnd(22)} ${(text.length / 1024).toFixed(0)} KB`);
}

// auth.users columns that the schema points at: [table, column]
function userFkColumns() {
  return q(
    OLD,
    `select c.relname, a.attname
     from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace
     join pg_attribute a on a.attrelid = c.oid and a.attnum = any (k.conkey)
     where k.contype = 'f' and k.confrelid = 'auth.users'::regclass and n.nspname = '${OLD_SCHEMA}' order by 1, 2`,
  ).map((l) => l.split("|"));
}

function usersSql(idsSql) {
  const json = (table, where) => one(OLD, `select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from auth.${table} t where ${where}`);
  const users = json("users", `id in (${idsSql})`);
  const identities = json("identities", `user_id in (${idsSql})`);
  if (users === "[]") fail("No users to copy: is OLD_DB_URL the right project?");
  // Insert only columns that exist both in the JSON and in the new project's table (and are not generated).
  // Users whose email already exists in the new project under another id are NOT inserted: the map
  // table remembers old id -> existing id, and 4-finish.sql repoints the data at the existing account.
  const load = (table, data, skip) => `
do $$
declare
  j jsonb := $json$${data}$json$::jsonb;
  cols text;
  pcols text;
begin${
    table === "users"
      ? `
  create table if not exists public._stock_user_map (old_id uuid primary key, new_id uuid not null);
  insert into public._stock_user_map (old_id, new_id)
  select n.id, x.id from jsonb_populate_recordset(null::auth.users, j) n
  join auth.users x on lower(x.email) = lower(n.email) and x.id <> n.id
  on conflict do nothing;
  raise notice 'Users that already exist here and keep their current login: %', (select count(*) from public._stock_user_map);`
      : ""
  }
  select string_agg(quote_ident(c.column_name), ', ' order by c.ordinal_position),
         string_agg('n.' || quote_ident(c.column_name), ', ' order by c.ordinal_position)
    into cols, pcols
  from information_schema.columns c
  where c.table_schema = 'auth' and c.table_name = '${table}' and c.is_generated = 'NEVER'
    and c.column_name in (select jsonb_object_keys(j->0));
  execute format(
    'insert into auth.${table} (%s) select %s from jsonb_populate_recordset(null::auth.${table}, %L::jsonb) n where n.${skip} not in (select old_id from public._stock_user_map) on conflict (id) do nothing',
    cols, pcols, j);
end $$;`;
  return `-- Users that ${OLD_SCHEMA} refers to, with their password hashes and ids.
-- A user whose email already exists in this project keeps the existing account and its
-- current password; their data is repointed to it in 4-finish.sql.
${load("users", users, "id")}
${identities === "[]" ? "" : load("identities", identities, "user_id")}`;
}

// Runs in 4-finish.sql before the foreign keys exist: repoint rows from the old id to the existing account.
function remapSql() {
  const updates = userFkColumns()
    .map(([t, c]) => `    update ${NEW_SCHEMA}.${t} set ${c} = r.new_id where ${c} = r.old_id;`)
    .join("\n");
  return `-- Repoint data at users that already existed in this project (see 1-users.sql).
do $$
declare r record;
begin
  for r in select old_id, new_id from public._stock_user_map loop
${updates}
  end loop;
end $$;
drop table public._stock_user_map;
`;
}

function verifySql(counts) {
  const values = [...counts].map(([t, c]) => `('${t}', ${c})`).join(",\n  ");
  return `-- Compares the new project with the old one. Every row should say ok.
select t.table_name,
       t.expected,
       (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from ${NEW_SCHEMA}.%I', t.table_name), false, true, '')))[1]::text::bigint as actual,
       case when (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from ${NEW_SCHEMA}.%I', t.table_name), false, true, '')))[1]::text::bigint = t.expected then 'ok' else 'BAD' end as status
from (values
  ${values}
) as t(table_name, expected)
order by t.table_name;

-- Users with a profile must exist in auth (expected: same number as profiles).
select (select count(*) from ${NEW_SCHEMA}.profiles) as profiles,
       (select count(*) from ${NEW_SCHEMA}.profiles p join auth.users u on u.id = p.id) as with_login;

-- The API must see the schema (expected: ${NEW_SCHEMA} is in the list).
select rolconfig from pg_roles where rolname = 'authenticator';
`;
}

function exposeSql() {
  return `-- Let the API see the ${NEW_SCHEMA} schema (same as Project Settings -> Data API -> Exposed schemas).
do $$
declare cur text;
begin
  select split_part(c, '=', 2) into cur from pg_roles r, unnest(r.rolconfig) c
  where r.rolname = 'authenticator' and c like 'pgrst.db_schemas=%';
  cur := coalesce(nullif(cur, ''), 'public, graphql_public');
  if not (string_to_array(replace(cur, ' ', ''), ',') @> array['${NEW_SCHEMA}']) then
    cur := cur || ', ${NEW_SCHEMA}';
  end if;
  execute format('alter role authenticator set pgrst.db_schemas = %L', cur);
end $$;
notify pgrst, 'reload config';
notify pgrst, 'reload schema';`;
}

function buildSqlFiles() {
  const idsSql = userIdsSql();
  const counts = tableCounts(OLD, OLD_SCHEMA);
  if (counts.size === 0) fail(`The old database has no ${OLD_SCHEMA} tables.`);
  const dir = new URL("../migration-out/", import.meta.url);
  const out = decodeURIComponent(dir.pathname.replace(/^\/([A-Za-z]:)/, "$1"));
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const archive = join(tmpdir(), `stock_rsbb-${Date.now()}.dump`);
  const part = (section) => {
    const f = `${archive}.${section}.sql`;
    run("pg_restore", [archive, `--section=${section}`, "--no-owner", "-f", f]);
    const text = readFileSync(f, "utf8");
    rmSync(f, { force: true });
    return editorSafe(text);
  };
  console.log("Reading the old project...");
  try {
    run("pg_dump", [OLD, `--schema=${OLD_SCHEMA}`, "--no-owner", "--format=custom", "--inserts", "--rows-per-insert=200", "-f", archive]);
    const pre = renameSchema(part("pre-data"));
    const data = renameDataSection(part("data"));
    const post = renameSchema(part("post-data"));
    console.log(`\nWriting ${out}`);
    writeSql(out, "1-users.sql", usersSql(idsSql));
    writeSql(out, "2-schema.sql", pre);
    splitData(data).forEach((c, i, all) => writeSql(out, `3-data-${String(i + 1).padStart(2, "0")}-of-${String(all.length).padStart(2, "0")}.sql`, c));
    writeSql(out, "4-finish.sql", `${remapSql()}
${post}`);
    writeSql(out, "5-expose-schema.sql", exposeSql());
    writeFileSync(join(out, "6-verify.sql"), verifySql(counts));
    console.log("  6-verify.sql");
  } finally {
    rmSync(archive, { force: true });
  }
  console.log(`\nThese files contain all the data and the password hashes. Keep them private and delete the folder afterwards.\nRun them in the new project's SQL Editor in order: 1, 2, 3 (every part), 4, 5, then 6.`);
}

if (mode === "sql") {
  buildSqlFiles();
} else if (mode === "check") {
  preflight();
  console.log("\nNothing was changed. Run `node scripts/migrate-supabase.mjs run` to copy.");
} else if (mode === "run") {
  const { idsSql } = preflight();
  newIsEmpty(idsSql);
  console.log("\nCopying users...");
  copyTable("users", idsSql);
  copyTable("identities", idsSql);
  console.log("Dumping and loading the schema with its data...");
  const dump = join(tmpdir(), `stock_rsbb-${Date.now()}.sql`);
  try {
    run("pg_dump", [OLD, `--schema=${OLD_SCHEMA}`, "--no-owner", "--format=plain", "-f", dump]);
    writeFileSync(dump, renameSchema(readFileSync(dump, "utf8")));
    run("psql", [NEW, "-X", "-v", "ON_ERROR_STOP=1", "--single-transaction", "-q", "-f", dump]);
  } finally {
    rmSync(dump, { force: true });
  }
  console.log("  schema and data loaded");
  exposeSchema();
  process.exitCode = verify() ? 1 : 0;
} else if (mode === "verify") {
  process.exitCode = verify() ? 1 : 0;
} else if (mode === "reset") {
  if (!process.argv.includes("--yes")) fail("reset drops the stock schema and the copied users on the NEW project. Add --yes to confirm.");
  const ids = q(OLD, `select id from auth.users where id in (${userIdsSql()})`);
  run("psql", [NEW, "-X", "-v", "ON_ERROR_STOP=1", "-c", `drop schema if exists ${NEW_SCHEMA} cascade`, "-c", `delete from auth.identities where user_id in (${ids.map((i) => `'${i}'`).join(",") || "null"})`, "-c", `delete from auth.users where id in (${ids.map((i) => `'${i}'`).join(",") || "null"})`]);
  console.log("New project reset.");
} else {
  fail(`Unknown mode "${mode}". Use check, run, verify or reset.`);
}
