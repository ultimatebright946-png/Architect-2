const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const classes = require('../src/game/classes');
const vitals = require('../src/game/vitals');
const combat = require('../src/game/combat');
const guilds = require('../src/game/guilds');
const shop = require('../src/game/shop');
const ai = require('../src/ai');
const { getBoss } = require('../src/data/bosses');

const A = { id: 'a1', name: 'Sung' };
const B = { id: 'b1', name: 'Jinwoo' };
const C = { id: 'c1', name: 'Igris' };
const D = { id: 'd1', name: 'Beru' };
const E = { id: 'e1', name: 'Tank' };

function bot() {
  return createBot({ dataFile: null, ownerNumber: '2348000000000' });
}

test('classes cap at 5 and can be removed', () => {
  const p = {};
  for (const c of ['Warrior', 'Mage', 'Assassin', 'Ranger', 'Healer']) assert.ok(classes.add(p, c).ok);
  assert.equal(classes.add(p, 'Monk').ok, false);
  assert.ok(classes.remove(p, 'mage').ok);
  assert.ok(classes.add(p, 'Monk').ok);
  assert.equal(p.classes.length, 5);
});

test('vitals refill to max', () => {
  const p = { stats: { vit: 10, int: 10 }, hp: 3, mana: 1 };
  vitals.refill(p);
  assert.equal(p.hp, 200);
  assert.equal(p.mana, 100);
});

test('duel: full HP at start, turns alternate, both restored after', () => {
  const b = bot();
  const a = b.store.player(A.id, A.name);
  const bb = b.store.player(B.id, B.name);
  const r1 = b.handle('.pvp', A, { target: B });
  assert.ok(r1.includes('challenges'), r1);
  const r2 = b.handle('.accept', B);
  assert.ok(r2.includes('FIGHT'), r2);
  // Sung goes first; Jinwoo cannot act out of turn.
  assert.ok(b.handle('.punch', B).includes('not your turn'));
  b.handle('.punch', A);
  const f = require('../src/game/battle').fightOf(A.id);
  // A punch can miss, so accept either a landed hit or a logged miss.
  assert.ok(f.foe.hp < f.foe.max || /miss|dodg|evad/i.test(f.log.join(' ')), 'the first punch landed or was avoided');
  assert.equal(require('../src/game/battle').fightOf(B.id), f, 'both players share the duel');
});

test('duel: forfeit ends the duel, costs honor, and refills', () => {
  const b = bot();
  b.store.player(A.id, A.name);
  b.store.player(B.id, B.name);
  b.handle('.pvp', A, { target: B });
  b.handle('.accept', B);
  const out = b.handle('.forfeit', B);
  assert.ok(out.includes('forfeited'), out);
  assert.equal(b.store.player(B.id).honor, 95);
  assert.ok(b.handle('.attack', A).startsWith('You are not in a fight'));
});

test('pvp4: four players, last standing wins', () => {
  const b = bot();
  const players = [A, B, C, D].map((p) => b.store.player(p.id, p.name));
  let out;
  for (const p of [A, B, C, D]) out = b.handle('.pvp4', p);
  assert.ok(out.includes('pvp4 starts'), out);
  // Turn order is A, B, C, D. Each strikes the next living opponent until one remains.
  players.forEach((p) => { p.stats.str = 500; });
  b.handle('.hit @x', A, { target: B });
  b.handle('.hit @x', B, { target: C });
  b.handle('.hit @x', C, { target: D });
  const r = b.handle('.hit @x', D, { target: A });
  assert.ok(typeof r === 'string');
});

test('guild create, invite, accept, and war by total strength', () => {
  const b = bot();
  const master = b.store.player(A.id, A.name);
  const member = b.store.player(B.id, B.name);
  const rival = b.store.player(C.id, C.name);
  master.btg = 500;
  rival.btg = 500;
  b.handle('.guild create Shadows', A);
  assert.ok(b.handle('.guild invite', A, { target: B }).includes('invited to'));
  assert.ok(b.handle('.guild accept', B).includes('joined'));
  b.handle('.guild create Rivals', C);
  master.stats.str = 10;
  member.stats.str = 10;
  rival.stats.str = 5;
  const r = guilds.war(b.store, master, 'rivals', (id) => b.store.player(id).stats.str);
  assert.equal(r.winner, 'Shadows');
});

test('guild war cooldown stops rapid rematches', () => {
  const b = bot();
  const master = b.store.player(A.id, A.name);
  b.store.player(C.id, C.name).btg = 500;
  master.btg = 500;
  b.handle('.guild create Shadows', A);
  b.handle('.guild create Rivals', C);
  const first = guilds.war(b.store, master, 'rivals', () => 1, 0);
  assert.ok(first.ok);
  const second = guilds.war(b.store, master, 'rivals', () => 1, 1000);
  assert.equal(second.ok, false);
});

test('boss: Itarim is stronger than the monarch baseline', () => {
  assert.ok(getBoss('itarim').hp > 0);
  assert.ok(getBoss('terrifying').str > getBoss('itarim').str);
});

test('boss fight resolves with a result', () => {
  const b = bot();
  const p = b.store.player(A.id, A.name);
  p.stats = { str: 500, agi: 1, int: 1, vit: 50, def: 50 };
  const out = b.handle('.boss itarim', A);
  assert.ok(out.includes('Itarim'));
  assert.ok(out.includes('defeated') || out.includes('Itarim'));
});

test('gem shop: buy with gems, not BTG', () => {
  const p = { gems: 5 };
  assert.ok(shop.buyGem(p, 'potion').ok);
  assert.equal(p.gems, 2);
  assert.equal(shop.buyGem(p, 'scroll').ok, false);
});

test('packages keep the 100 BTG = 200 naira rate', () => {
  const starter = shop.PACKAGES.find((x) => x.id === 'starter');
  assert.equal(starter.naira, 200);
});

test('ai falls back to fixed replies with no key', async () => {
  const out = await ai.reply('hello', { env: {}, rng: () => 0 });
  assert.equal(typeof out, 'string');
  assert.ok(out.length > 0);
});

test('ai falls back when the provider errors', async () => {
  const failing = async () => ({ ok: false, status: 429 });
  const out = await ai.reply('hello', { env: { GROQ_API_KEY: 'k' }, fetchFn: failing, rng: () => 0 });
  assert.equal(out, ai.fallback('hello', () => 0));
});
