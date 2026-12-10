const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');

const rankingPath = path.resolve(__dirname, '../src/lib/ranking.ts');
const source = fs.readFileSync(rankingPath, 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const rankingModule = new Module(rankingPath, module);
rankingModule.filename = rankingPath;
rankingModule.paths = module.paths;
rankingModule._compile(compiled, rankingPath);

const { normalizeMarketplaceText, rankFeed } = rankingModule.exports;
const now = Date.parse('2026-10-26T12:00:00.000Z');

function candidate(id, overrides = {}) {
  return {
    id,
    category: 'electronics',
    storeId: 'store-1',
    price: 100,
    relevance: 0.9,
    views7d: 10,
    saves7d: 10,
    contacts7d: 10,
    freshnessUpdatedAt: '2026-10-26T12:00:00.000Z',
    coordinates: undefined,
    responseRate: 0.5,
    rating: 4,
    verified: true,
    paidBoost: false,
    ...overrides,
  };
}

const personalized = rankFeed([candidate('weighted')], {
  now,
  categoryAffinity: { electronics: 0.8 },
  storeAffinity: { 'store-1': 0.6 },
})[0].score;
assert.ok(Math.abs(personalized.total - 0.834) < 1e-9);

const coldStart = rankFeed([candidate('cold', { relevance: 0, verified: false })], {
  now,
})[0].score;
assert.equal(coldStart.total, 0.875);
assert.equal(coldStart.personalization, 0);

const contacted = rankFeed(
  [
    candidate('few-contacts', { contacts7d: 1 }),
    candidate('many-contacts', { contacts7d: 20 }),
  ],
  { mode: 'contacted', now },
);
assert.equal(contacted[0].item.id, 'many-contacts');

const promoted = Array.from({ length: 10 }, (_, index) =>
  candidate(`item-${index}`, { paidBoost: index < 2 }),
);
const boostedFeed = rankFeed(promoted, { now });
assert.equal(boostedFeed.length, 10);
assert.deepEqual(
  boostedFeed.filter((result) => result.item.paidBoost).map((result) => result.item.id),
  ['item-0', 'item-1'],
);
assert.deepEqual(
  boostedFeed
    .map((result, index) => (result.item.paidBoost ? index : -1))
    .filter((index) => index >= 0),
  [4, 9],
);
for (let start = 0; start < boostedFeed.length; start += 5) {
  const window = boostedFeed.slice(start, start + 5);
  assert.ok(window.filter((result) => result.item.paidBoost).length <= 1);
}

const shortFeed = rankFeed(
  [
    candidate('promoted', { paidBoost: true }),
    candidate('organic-1'),
    candidate('organic-2'),
  ],
  { now },
);
assert.deepEqual(shortFeed.map((result) => result.item.id), ['organic-1', 'organic-2']);
assert.equal(normalizeMarketplaceText('إِلَىٰ مَدْرَسَة'), normalizeMarketplaceText('الى مدرسه'));

console.log('Ranking checks passed');
