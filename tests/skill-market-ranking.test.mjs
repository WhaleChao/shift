import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { SkillMarket } from '../dist/server/market.js';

function fixture(t, response) {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE market_cache(key TEXT PRIMARY KEY, value TEXT NOT NULL, at INTEGER NOT NULL)');
  t.after(() => db.close());
  const urls = [];
  const market = new SkillMarket({ db, dir: '.' }, async (url, init) => {
    assert.equal(init.credentials, 'omit');
    urls.push(url);
    return Response.json(response(url));
  });
  return { market, urls };
}

test('skills rankings keep page, source order, period and refresh caches separate', async t => {
  const { market, urls } = fixture(t, url => ({
    skills: [
      { source: 'one/repo', name: 'demo', installs: 5, description: 'Read this', change: 2 },
      { source: 'two/repo', name: 'demo', installs: 42 },
    ],
    hasMore: url.endsWith('/0'),
  }));
  const first = await market.discover(1);
  assert.equal(first.ranking, 'all-time');
  assert.equal(first.hasNext, true);
  const trend = await market.discover(1, false, 'trending');
  const hot = await market.discover(1, false, 'hot');
  assert.equal(hot.skills[0].change, 2);
  assert.equal(hot.skills[0].description, 'Read this');
  assert.deepEqual(hot.skills.map(item => item.repository), ['one/repo', 'two/repo']);
  const next = await market.discover(2, false, 'trending');
  assert.equal(next.hasNext, false);
  assert.deepEqual(await market.discover(1, false, 'trending'), trend);
  await market.discover(1, true, 'hot');
  assert.deepEqual(urls, ['all-time/0', 'trending/0', 'hot/0', 'trending/1', 'hot/0']
    .map(path => 'https://skills.sh/api/skills/' + path));
  assert.throws(() => market.discover(0));
  assert.throws(() => market.discover(1, false, 'unknown'));
  assert.equal(urls.length, 5);
});

test('unknown install counts and descriptions are not fabricated', async t => {
  const { market } = fixture(t, () => ({ skills: [{ source: 'other/repo', name: 'valid' }] }));
  const {skills} = await market.search('valid');
  assert.equal(skills[0].installs, null);
  assert.equal(skills[0].description, null);
  assert.equal(skills[0].change, null);
});
