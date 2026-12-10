const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migrationPath = path.resolve(
  __dirname,
  '../supabase/migrations/20261026130000_core_roles_and_schema.sql',
);
const sql = fs.readFileSync(migrationPath, 'utf8');
const tables = [...sql.matchAll(/create table public\.(\w+)/gi)].map((match) => match[1]);
const rlsTables = new Set(
  [...sql.matchAll(/alter table public\.(\w+) enable row level security/gi)].map(
    (match) => match[1],
  ),
);
const policyTables = new Set(
  [...sql.matchAll(/create policy "[^"]+"\s+on public\.(\w+)/gi)].map(
    (match) => match[1],
  ),
);
const productReadPolicy = sql.match(
  /create policy "Live products from active stores are public"([\s\S]*?)create policy "Store owners create their products"/i,
);
const conversationInsertPolicy = sql.match(
  /create policy "Buyers start conversations with active stores"([\s\S]*?)create policy "Participants update conversations"/i,
);

assert.ok(tables.length > 0, 'Migration must define tables');
assert.equal(new Set(tables).size, tables.length, 'Table names must be unique');
for (const table of tables) {
  assert.ok(rlsTables.has(table), `RLS must be enabled on ${table}`);
  assert.ok(policyTables.has(table), `${table} must have at least one policy`);
}

for (const role of ['buyer', 'store_owner', 'admin']) {
  assert.match(sql, new RegExp(`'${role}'`), `Missing ${role} role`);
}
assert.match(sql, /values \(new\.id, 'buyer'::public\.app_role\)/);
assert.match(sql, /store_application_approval_promotes_role/);
assert.match(sql, /prevent_ledger_mutation/);
assert.match(sql, /revoke insert, update, delete on public\.events from anon, authenticated;/);
assert.match(sql, /revoke update, delete on public\.credits_ledger from anon, authenticated;/);
assert.doesNotMatch(sql, /create policy "[^"]+"\s+on public\.events for insert/i);
assert.match(sql, /new\.boost_level is distinct from old\.boost_level/);
assert.match(sql, /public\.owns_store\(store_id\)/);
assert.match(sql, /store_application_approval_promotes_role/);
assert.match(sql, /create policy "Admins manage payments"/);
assert.ok(productReadPolicy, 'Public product read policy must exist');
assert.doesNotMatch(productReadPolicy[1], /conversations\./i);
assert.ok(conversationInsertPolicy, 'Buyer conversation insert policy must exist');
assert.match(conversationInsertPolicy[1], /p\.store_id = conversations\.store_id/);

console.log(`Core migration checks passed (${tables.length} RLS-protected tables)`);
