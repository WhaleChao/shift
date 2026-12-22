// Usage: node experiments/terminal-bench-4.1/recount.mjs. No network or model.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { tasks, separate_diagnostic: diagnostic } = JSON.parse(readFileSync(new URL('./ledger.json', import.meta.url), 'utf8'));
assert.deepEqual(tasks.map(t => t.id).sort(), [
  'mvcc-lsm-compaction', 'session-window-debug', 'wal-recovery-ordering',
]);

const sum = items => items.reduce((a, b) => a + b, 0);
const passed = receipt => {
  const [ok, n] = receipt.checks;
  assert.ok(Number.isInteger(ok) && Number.isInteger(n) && n > 0 && ok >= 0 && ok <= n);
  assert.equal(receipt.reward, Number(ok === n));
  return ok === n;
};
const widths = Array.from({length:4}, (_,i) => ({ k:i+1, subsets:0, selected:0, possible:0 }));
const arms = { single:[], v5:[], v7:[], extra:[] };

for (const t of tasks) {
  const { receipts, spec, selected, sha256, solve_s, metered_by_role } = t.v7;
  assert.match(selected, /^[ABR]$/);
  assert.equal(receipts[selected].sha256, sha256);
  for (const id of ['A','B','C','D','R']) {
    assert.match(receipts[id].sha256, /^[a-f0-9]{64}$/);
    assert.match(spec[id], /^[01]+$/);
    assert.equal(spec[id].length, spec.base.length);
    passed(receipts[id]);
  }
  for (const name of ['single','v5']) arms[name].push({ ...t[name], solved:passed(t[name]) });
  for (const name of ['v7','extra']) {
    const usage = Object.entries(metered_by_role)
      .filter(([role]) => /^implement-[CD]$/.test(role) === (name === 'extra'))
      .map(([,cost]) => cost);
    const total = key => sum(usage.map(row => row[key]));
    arms[name].push({ solved:name === 'v7' && passed(receipts[selected]),
      solve_s:name === 'v7' ? solve_s : 0, tokens:total('tokens'), unmetered:total('unmetered'),
      list_usd:total('list_cost'), go_usd:total('allowance') });
  }

  // Re-rank without repair or reviewer input. Never use official grades for selection.
  const misses = id => [...spec.base].filter((bit,j) => bit === '1' && spec[id][j] === '0').length;
  const hits = id => [...spec[id]].filter(bit => bit === '1').length;
  const bytes = id => receipts[id].size;
  const order = [...'ABCD'].sort((a,b) => Number(!bytes(a))-Number(!bytes(b)) ||
    misses(a)-misses(b) || hits(b)-hits(a) || bytes(a)-bytes(b) || a.localeCompare(b));
  for (let mask=1; mask<16; mask++) {
    const subset = order.filter((_,i) => mask & (1 << i));
    const w = widths[subset.length-1];
    w.subsets++;
    if (passed(receipts[subset[0]])) w.selected++;
    if (subset.some(id => passed(receipts[id]))) w.possible++;
  }
  console.log(t.id, 'frozen', selected, receipts[selected].checks.join('/'), 'spec order', order.join(''));
}
for (const [name, rows] of Object.entries(arms)) {
  const total = key => sum(rows.map(row => row[key] ?? 0));
  console.log(name, name === 'extra' ? 'study only' : rows.filter(row=>row.solved).length + '/3',
    'list',total('list_usd').toFixed(8),'Go',total('go_usd').toFixed(8),'tokens',total('tokens'),
    'unmetered',total('unmetered'), name === 'extra' ? '' : 'solve seconds ' + total('solve_s').toFixed(3));
}
console.table(widths);

const [primary] = Object.values(diagnostic.candidates).filter(c => c.primary);
assert.equal(passed(primary), Boolean(diagnostic.primary_reward));
console.log('Separate diagnostic', diagnostic.task, primary.checks.join('/'), 'excluded from score');
console.log('Total metered research spend including study and diagnostic, excluding historical comparisons',
  'list', (sum([...arms.v7, ...arms.extra].map(r=>r.list_usd)) + diagnostic.usage.list_usd).toFixed(8),
  'Go', (sum([...arms.v7, ...arms.extra].map(r=>r.go_usd)) + diagnostic.usage.go_allowance_usd).toFixed(8));
