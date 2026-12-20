const assert = require('node:assert/strict');
require('ts-node').register({ transpileOnly: true, compilerOptions: { module: 'commonjs' } });
const { tournamentCatalog } = require('../lib/riftbound-scans.server');
const { loadCatalog } = require('../lib/openrift.server');
async function check() {
  const cards = await tournamentCatalog();
  const {catalog} = await loadCatalog();
  console.log('Matched',cards.length,'of',catalog.summary.choices.length);
  assert.equal(cards.length, catalog.summary.choices.length);
  assert.equal(new Set(cards.map(c => c.id)).size, cards.length);
  assert.equal(new Set(cards.map(c => c.code)).size, cards.length);
  const linked = new Map(catalog.summary.choices.map(c=>[c.id,c]));
  const normalize = name => name.toLowerCase().replace(/[^a-z0-9]/g,'');
  const mismatched = cards.filter(c=>normalize(c.name)!==normalize(linked.get(c.id).name));
  console.log('Name differences:',mismatched.map(c=>[c.code,c.name,linked.get(c.id).name]));
  for(const code of ['OGN-255','UNL-205']) {
    const c = cards.find(c=>c.code===code);
    assert.ok(c);
    for(const url of [c.thumbnail,c.image]) {
      const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000)});
      assert.equal(res.status,200);
      assert.match(res.headers.get('content-type'), /^image\//);
      assert.ok((await res.arrayBuffer()).byteLength>10000);
    }
    console.log('Verified',c.name);
  }
}
check().catch(e=>{console.error(e);process.exitCode=1});
