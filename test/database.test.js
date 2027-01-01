import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const sql = await readFile(new URL('../supabase/setup.sql', import.meta.url), 'utf8');
const db = new PGlite();
// The pieces Supabase provides out of the box.
await db.exec('create role anon; create role authenticated; create publication supabase_realtime;');
const setup = async () => (await db.exec(sql)).at(-1).rows[0].admin_key;
const asVisitor = async (q, args) => {
  await db.exec('set role anon');
  try { return (await db.query(q, args)).rows; } finally { await db.exec('reset role'); }
};
const save = (key, date, scores) => asVisitor('select save_day($1, $2, $3)', [key, date, scores]);
const read = () => asVisitor('select date::text, scores from days order by date');

test('database rules', async () => {
  const key = await setup();
  await save(key, '2026-01-01', { josh: 3, pat: 7, bill: 8 });
  await save(key, '2026-01-01', { josh: 4 });
  assert.deepEqual(await read(), [{ date: '2026-01-01', scores: { josh: 4 } }], 'edit replaces the day');

  await assert.rejects(save('wrong', '2026-01-01', { josh: 1 }), /not valid/);
  await assert.rejects(save(null, '2026-01-01', { josh: 1 }), /not valid/);
  for (const bad of [{ josh: 9 }, { josh: 0 }, { josh: null }, { '<b>': 1 }, [1]]) await assert.rejects(save(key, '2026-01-01', bad), /not valid/);
  await assert.rejects(save(key, '2099-01-01', { josh: 1 }), /not allowed/);

  await assert.rejects(asVisitor("insert into days values ('2026-01-02', '{}')"), /permission denied/);
  await assert.rejects(asVisitor('delete from days'), /permission denied/);
  await assert.rejects(asVisitor('select * from league_private.admin_key'), /permission denied/);
  await assert.rejects(asVisitor('select league_private.new_admin_key()'), /permission denied/);

  const key2 = await setup();
  assert.equal((await read()).length, 1, 'rerunning setup keeps scores');
  assert.equal((await asVisitor('select check_admin($1) ok', [key]))[0].ok, false);
  assert.equal((await asVisitor('select check_admin($1) ok', [key2]))[0].ok, true);

  await save(key2, '2026-01-01', {});
  assert.deepEqual(await read(), [], 'clearing removes the day');
});
