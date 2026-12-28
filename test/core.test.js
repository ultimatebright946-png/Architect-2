const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot, normaliseNumber } = require('../src/index');

const OWNER = '2348000000000';
const ownerSender = { id: `${OWNER}@s.whatsapp.net`, name: 'Owner' };
const me = { id: 'p1', name: 'Sung' };
const other = { id: 'p2', name: 'Jinwoo' };

function bot() {
  return createBot({ dataFile: null, ownerNumber: '+234 800 000 0000' });
}

test('normaliseNumber strips suffixes and formatting', () => {
  assert.equal(normaliseNumber('2348000000000:12@s.whatsapp.net'), OWNER);
  assert.equal(normaliseNumber('+234 800 000 0000'), OWNER);
});

test('owner is recognised by number', () => {
  const b = bot();
  b.store.player(me.id, me.name);
  b.store.data.transfers.push({ id: 1, from: me.id, btg: 100, naira: 200, status: 'pending' });
  assert.ok(b.handle('.approve 1', { id: 'x', number: OWNER, name: 'Owner' }).includes('approved'));
});

test('.profile hides everything from other players by default', () => {
  const b = bot();
  b.store.player(me.id, me.name).btg = 500;
  const out = b.handle('.profile', other, { target: me });
  assert.ok(!out.includes('500'));
  assert.ok(out.includes('🎴 *BTG:* 🔒'));
  assert.ok(out.includes('Only what the player chooses'));
});

test('.profile show lets others see just that field', () => {
  const b = bot();
  b.store.player(me.id, me.name).btg = 500;
  b.handle('.profile show btg', me);
  const out = b.handle('.profile', other, { target: me });
  assert.ok(out.includes('🎴 *BTG:* 500'));
  assert.ok(out.includes('🪙 *Coins:* 🔒'));
});

test('.monitor is owner only', () => {
  const b = bot();
  assert.match(b.handle('.monitor @x', me), /Only the Creator/);
});

test('spells cost mana only, never BTG', () => {
  const b = bot();
  const p = b.store.player(me.id, me.name);
  p.progress = { travelled: 0, spells: [9], skills: [] };
  p.btg = 0;
  p.mana = 100;
  assert.ok(b.handle('.cast_spell 9', me).includes('-60 mana'));
  assert.equal(p.mana, 40);
  assert.equal(p.btg, 0);
});

test('spells are not capped: moving unlocks more as you travel', () => {
  const discovery = require('../src/game/discovery');
  const p = { id: 'x' };
  const unlocked = discovery.travel(p, 3 * 10);
  assert.equal(unlocked.spells.length, 10, 'every spell can be discovered');
  assert.equal(p.progress.spells.length, 10);
});

test('each player has a different discovery order', () => {
  const discovery = require('../src/game/discovery');
  const a = { id: 'alice' };
  const b = { id: 'bob' };
  discovery.travel(a, 3);
  discovery.travel(b, 3);
  assert.notEqual(a.progress.spells[0] ?? null, undefined);
  const orderA = discovery.seededOrder([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'alice:spells');
  const orderB = discovery.seededOrder([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'bob:spells');
  assert.notDeepEqual(orderA, orderB);
});

test('moving reports newly discovered spells and skills', () => {
  const b = bot();
  b.store.player(me.id, me.name);
  const out = b.handle('.move 0 3', me);
  assert.ok(out.includes('Discovered'), out);
});

test('use_skill needs the skill to be known and enough mana', () => {
  const b = bot();
  const p = b.store.player(me.id, me.name);
  assert.ok(b.handle('.use_skill 1', me).includes('do not know'));
  p.progress = { travelled: 0, spells: [], skills: [10] };
  p.mana = 10;
  assert.ok(b.handle('.use_skill 10', me).includes('Not enough mana'));
});

test('gate breach is a Dungeon Break and debuffs nearby hunters only', () => {
  const b = bot();
  b.store.player(me.id, me.name).zone = { x: 1, y: 1 };
  b.store.player(other.id, other.name).zone = { x: 20, y: 20 };
  b.handle('.gate open S 1 1', ownerSender);
  const gateId = Object.keys(b.store.data.gates)[0];
  const out = b.handle(`.gate breach ${gateId}`, ownerSender);
  assert.ok(out.includes('Dungeon Break'));
  assert.equal(b.store.player(me.id).activeDebuffs.length, 1);
  assert.equal(b.store.player(other.id).activeDebuffs.length, 0);
});

test('forfeit costs 5 honor and blocks PvP', () => {
  const b = bot();
  const p = b.store.player(me.id, me.name);
  b.handle('.forfeit', me, { now: 1_000_000 });
  assert.equal(p.honor, 95);
  assert.equal(require('../src/game/honor').canPvp(p, 1_000_500).ok, false);
});

test('Christmas gift only in event window and once per year', () => {
  const events = require('../src/game/events');
  const p = {};
  const dec25 = new Date('2026-12-25T12:00:00+01:00');
  const july = new Date('2026-07-01T12:00:00+01:00');
  assert.equal(events.claimGift(p, july), null);
  assert.ok(events.claimGift(p, dec25));
  assert.equal(events.claimGift(p, dec25), null);
});

test('universes: owner can delete, create and bring back; others cannot', () => {
  const b = bot();
  b.store.player(me.id, me.name);
  assert.ok(b.handle('.delete_universe 5', me).includes('Only the creator'));
  assert.ok(b.handle('.delete_universe 5', ownerSender).includes('deleted'));
  assert.ok(b.handle('.delete_universe 5', ownerSender).includes('already deleted'));
  assert.ok(b.handle('.list_universe-', ownerSender).includes('5'));
  assert.ok(!b.handle('.list_universe+', ownerSender).includes(' 5,'));
  assert.ok(b.handle('.bring_back_universe 5', ownerSender).includes('brought back'));
});

test('a monarch or ruler seat holder can manage universes', () => {
  const b = bot();
  const ruler = b.store.player(other.id, other.name);
  ruler.seat = 10;
  assert.ok(b.handle('.delete_universe 3', other).includes('deleted'));
});

test('universe numbers run 1-22 and match seat order', () => {
  const { UNIVERSES, SEAT_TITLES } = require('../src/data/universes');
  assert.equal(UNIVERSES.length, 22);
  assert.equal(SEAT_TITLES[8], 'Shadow Monarch');
  assert.equal(SEAT_TITLES[21], 'Ruler of Destiny');
});

test('warp_universe_3 uses the number in the command name and costs 50 mana + 3 BTG', () => {
  const b = bot();
  const p = b.store.player(me.id, me.name);
  p.mana = 100;
  p.btg = 10;
  assert.ok(b.handle('.warp_universe_3', me).includes('warped'));
  assert.equal(p.mana, 50);
  assert.equal(p.btg, 7);
  assert.equal(p.universe, 3);
});

test('armour: Omega costs 130,000 BTG and is the most expensive', () => {
  const b = bot();
  const p = b.store.player(me.id, me.name);
  p.btg = 1000;
  assert.ok(b.handle('.buy_armour omega', me).includes('costs 130000'));
  assert.ok(b.handle('.armour', me).includes('Omega: 130,000 BTG'));
});
