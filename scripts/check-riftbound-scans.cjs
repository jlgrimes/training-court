// Run with node scripts/check-riftbound-scans.cjs to check the live feeds.
// No Supabase connection or private credentials are used.
const assert = require('node:assert/strict');
require('ts-node').register({ transpileOnly: true, compilerOptions: { module: 'commonjs' } });
const { tournamentCatalog } = require('../lib/riftbound-scans.server');
const { loadCatalog } = require('../lib/openrift.server');

async function check() {
  const cards = await tournamentCatalog();
  const { catalog } = await loadCatalog();
  console.log('Matched', cards.length, 'of', catalog.summary.choices.length);
  assert.equal(cards.length, catalog.summary.choices.length);
  assert.equal(new Set(cards.map(c => c.id)).size, cards.length);

  for (const code of ['OGN-255', 'UNL-205']) {
    const card = cards.find(c => c.code === code);
    assert.ok(card);
    for (const url of [card.thumbnail, card.image]) {
      const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) });
      assert.equal(res.status, 200);
      assert.match(res.headers.get('content-type'), /^image\//);
      assert.ok((await res.arrayBuffer()).byteLength > 10000);
    }
    console.log('Verified', card.name);
  }
}

check().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
