'use strict';
// Dungeons: ranks E to SS and National Level. Ported from the old bot's lib/dungeons.js.
// Ported here: the dungeon data, rewards, minerals, selling, forging and weapons.
// Not yet ported: the group spawn timer (it needs the WhatsApp group layer) and the fight itself (needs the combat engine).
const crypto = require('crypto');
const hunter = require('./hunter');

const RANKS = [
  { id: 'E', name: 'E-Rank', req: 1, mult: 1.0, floors: 2, price: 3000, xp: 120, gold: 150, stones: 3, env: 'Goblin Cave', boss: 'Goblin Chieftain', mon: ['Goblin Raider', 'Giant Rat', 'Cave Spider'] },
  { id: 'D', name: 'D-Rank', req: 17, mult: 1.15, floors: 3, price: 12000, xp: 400, gold: 500, stones: 6, env: 'Abandoned Mine', boss: 'Stone Golem Lord', mon: ['Orc Brute', 'Rock Lizard', 'Dire Wolf'] },
  { id: 'C', name: 'C-Rank', req: 30, mult: 1.3, floors: 3, price: 40000, xp: 1100, gold: 1400, stones: 12, env: 'Frozen Tundra Gate', boss: 'Ice Bear King', mon: ['Frost Wolf', 'Ice Elf', 'Snow Troll'] },
  { id: 'B', name: 'B-Rank', req: 50, mult: 1.5, floors: 4, price: 120000, xp: 3000, gold: 4000, stones: 25, env: 'Demon Castle Outskirts', boss: 'Demon Knight Commander', mon: ['Armored Knight', 'Imp Mage', 'Shadow Wraith'] },
  { id: 'A', name: 'A-Rank', req: 70, mult: 1.8, floors: 4, price: 350000, xp: 8000, gold: 11000, stones: 50, env: 'Red Gate', boss: 'Blood Drake', mon: ['Magma Drake', 'Venom Naga', 'Lizardman Elite'] },
  { id: 'S', name: 'S-Rank', req: 145, mult: 2.3, floors: 5, price: 1200000, xp: 25000, gold: 35000, stones: 120, env: 'Jeju Island Nest', boss: 'Ant King', mon: ['Giant Ant Soldier', 'Ant Elite', 'Winged Ant'] },
  { id: 'SS', name: 'SS-Rank', req: 170, mult: 3.0, floors: 6, price: 4000000, xp: 80000, gold: 110000, stones: 300, env: 'Double Dungeon', boss: 'Statue of God', mon: ['Stone Guardian', 'Priest of the Idol', 'Idol Knight'] },
  { id: 'N', name: 'NATIONAL LEVEL', req: 170, mult: 4.0, floors: 7, price: 12000000, xp: 250000, gold: 400000, stones: 800, env: 'The Demon Realm Gate', boss: 'Monarch of Destruction', mon: ['Demon Marshal', 'Gate Warden', 'Void Knight'] },
];
const MINERALS = {
  iron: { name: 'Iron Ore', icon: '⛓️', price: 40 }, silver: { name: 'Silver Ore', icon: '🥈', price: 140 },
  mythril: { name: 'Mythril', icon: '🔷', price: 600 }, crystal: { name: 'Mana Crystal', icon: '💎', price: 420 },
  core: { name: 'Magic Core', icon: '🔮', price: 1500 },
};
const STONE_PRICE = 120;
const WEAPONS = [
  { id: 'dagger', name: 'Iron Dagger', rarity: 'Common', atk: 8, cost: { iron: 5, stones: 2 } },
  { id: 'knightkiller', name: 'Knight Killer', rarity: 'Uncommon', atk: 20, cost: { iron: 10, silver: 4, stones: 8 } },
  { id: 'venomfang', name: "Kasaka's Venom Fang", rarity: 'Rare', atk: 45, cost: { silver: 10, crystal: 6, stones: 20 } },
  { id: 'baruka', name: "Baruka's Dagger", rarity: 'Epic', atk: 90, cost: { mythril: 6, crystal: 10, stones: 40 } },
  { id: 'demonking', name: "Demon King's Dagger", rarity: 'Legendary', atk: 160, cost: { mythril: 15, core: 4, stones: 80 } },
  { id: 'avarice', name: 'Orb of Avarice Staff', rarity: 'Mythical', atk: 260, cost: { mythril: 30, core: 10, stones: 150 } },
  { id: 'sovereign', name: "Shadow Sovereign's Blade", rarity: 'Divine', atk: 400, cost: { core: 25, mythril: 40, stones: 300 } },
  { id: 'monarchblade', name: 'Monarch Grade Relic', rarity: 'Monarch Grade', atk: 600, cost: null },
  { id: 'kamish', name: "Twin Daggers of Kamish's Wrath", rarity: 'A-Rank', atk: 130, type: 'Dagger', cost: { mythril: 10, core: 2, stones: 60 }, fx: { twin: 0.4, status: 'bleed', chance: 0.25 }, note: 'strikes twice, may bleed' },
  { id: 'emberaxe', name: 'Emberfang Axe', rarity: 'B-Rank', atk: 70, type: 'Axe', cost: { silver: 12, crystal: 8, stones: 30 }, fx: { status: 'burn', chance: 0.3 }, note: 'may burn' },
  { id: 'frostspear', name: 'Frostbite Spear', rarity: 'B-Rank', atk: 65, type: 'Spear', cost: { silver: 12, crystal: 8, stones: 30 }, fx: { status: 'freeze', chance: 0.12 }, note: 'may freeze' },
  { id: 'stormbow', name: 'Stormpiercer Bow', rarity: 'A-Rank', atk: 115, type: 'Bow', cost: { mythril: 8, crystal: 12, stones: 55 }, fx: { status: 'stun', chance: 0.12 }, note: 'may stun' },
  { id: 'soulscythe', name: 'Soul Reaper Scythe', rarity: 'S-Rank', atk: 190, type: 'Scythe', cost: { mythril: 18, core: 6, stones: 100 }, fx: { leech: 0.15 }, note: 'heals 15% of damage' },
  { id: 'titanfists', name: 'Titan Gauntlets', rarity: 'A-Rank', atk: 120, type: 'Fist', cost: { mythril: 9, core: 2, stones: 55 }, fx: { bonus: 0.15 }, note: '+15% damage' },
  { id: 'voidgun', name: 'Voidcaller Revolver', rarity: 'S-Rank', atk: 175, type: 'Gun', cost: { mythril: 16, core: 5, stones: 95 }, fx: { bonus: 0.1, status: 'poison', chance: 0.25 }, note: '+10% damage, may poison' },
];

const BY = {};
RANKS.forEach((r) => { BY[r.id.toLowerCase()] = r; BY[r.name.toLowerCase()] = r; BY[`${r.id.toLowerCase()}-rank`] = r; });
BY.national = BY.n;
const rankIdx = (id) => RANKS.findIndex((r) => r.id === id);
const findRank = (q) => { q = String(q || '').toLowerCase(); return BY[q] || BY[q.replace(/-?rank$/, '')] || null; };
const normal = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const findWeapon = (q) => {
  const n = normal(q);
  if (!n) return null;
  return WEAPONS.find((w) => w.id === n || normal(w.name) === n) || WEAPONS.find((w) => normal(w.name).includes(n)) || null;
};
const priceOf = (r) => Math.round(r.price * (0.9 + r.floors * 0.02));

// Dungeons live on the store. Expired ones are dropped whenever the list is read.
const listOf = (store) => { store.data.dungeons = store.data.dungeons || []; return store.data.dungeons; };
function active(store, now = Date.now()) {
  const list = listOf(store);
  store.data.dungeons = list.filter((d) => d.expires > now);
  return store.data.dungeons;
}
function spawn(store, rank, where, now = Date.now()) {
  const r = typeof rank === 'string' ? findRank(rank) : rank;
  if (!r) return null;
  const hours = r.id === 'N' ? 6 : r.id === 'SS' ? 5 : 3;
  const d = { id: crypto.randomBytes(2).toString('hex'), rank: r.id, where: where || 'the world', at: now, expires: now + hours * 3600000, claimed: {} };
  listOf(store).push(d);
  return d;
}

// Can this player enter? Returns an error message, or null if they can.
function mayEnter(p, d) {
  const r = findRank(d.rank);
  if (d.claimed[p.id]) return 'You already cleared this dungeon.';
  if ((p.level || 1) < r.req) return `Entry requires level ${r.req} (${r.name}).`;
  return null;
}

// Rewards for clearing a dungeon. Higher ranks drop rarer minerals.
function rewards(d, rng = Math.random) {
  const r = findRank(d.rank);
  const rng2 = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const idx = rankIdx(r.id), min = {};
  min.iron = rng2(2, 6) + idx * 2;
  if (idx >= 1) min.silver = rng2(1, 4) + idx;
  if (idx >= 3) min.crystal = rng2(1, 3) + idx - 2;
  if (idx >= 4) min.mythril = rng2(1, 3) + idx - 3;
  if (idx >= 5) min.core = rng2(1, 2) + idx - 5;
  return {
    xp: Math.round(r.xp * (0.9 + rng() * 0.3)),
    gold: Math.round(r.gold * (0.9 + rng() * 0.3)),
    stones: r.stones + rng2(0, Math.ceil(r.stones / 3)),
    minerals: min,
  };
}

function grant(p, rw) {
  const h = hunter.hunterOf(p);
  h.minerals = h.minerals || {};
  Object.keys(rw.minerals).forEach((k) => { h.minerals[k] = (h.minerals[k] || 0) + rw.minerals[k]; });
  h.stones = (h.stones || 0) + rw.stones;
  h.dungeons = (h.dungeons || 0) + 1;
  p.coins = (p.coins || 0) + rw.gold;
}

const mineralText = (m) => Object.keys(m).filter((k) => m[k])
  .map((k) => `${MINERALS[k].icon} ${m[k]} ${MINERALS[k].name}`).join(', ') || 'none';

// Sell minerals or stones. what: a mineral id, "stones", or "all". n: a number or "all".
function sell(p, what, n) {
  const h = hunter.hunterOf(p);
  h.minerals = h.minerals || {};
  what = String(what || '').toLowerCase();
  if (what === 'all') {
    let gold = 0;
    Object.keys(h.minerals).forEach((k) => { gold += h.minerals[k] * MINERALS[k].price; h.minerals[k] = 0; });
    if (!gold) return { ok: false, msg: 'You have no minerals to sell.' };
    p.coins = (p.coins || 0) + gold;
    return { ok: true, msg: `Sold all minerals for ${gold} Gold.` };
  }
  const isStone = /^(stone|stones|manastone|manastones|ms)$/.test(what);
  const key = isStone ? 'stones' : Object.keys(MINERALS).find((k) => k === what || normal(MINERALS[k].name) === normal(what));
  if (!key) return { ok: false, msg: `Sell what? ${Object.keys(MINERALS).join(', ')}, stones, or all.` };
  const have = isStone ? (h.stones || 0) : (h.minerals[key] || 0);
  let q = n === 'all' || !n ? have : Math.floor(Number(n));
  if (!(q > 0)) return { ok: false, msg: 'You have none.' };
  if (q > have) q = have;
  const gold = q * (isStone ? STONE_PRICE : MINERALS[key].price);
  if (isStone) h.stones -= q; else h.minerals[key] -= q;
  p.coins = (p.coins || 0) + gold;
  return { ok: true, msg: `Sold ${q} ${isStone ? 'Mana Stones' : MINERALS[key].name} for ${gold} Gold.` };
}

// Forge a weapon from minerals and stones, then equip it if it is the strongest you have.
function forge(p, q) {
  const w = findWeapon(q);
  if (!w) return { ok: false, msg: 'Unknown weapon. See .weapons' };
  if (!w.cost) return { ok: false, msg: 'That relic cannot be forged. Only the System can grant it.' };
  const h = hunter.hunterOf(p);
  h.minerals = h.minerals || {};
  h.weapons = h.weapons || [];
  if (h.weapons.some((x) => x.id === w.id)) return { ok: false, msg: `You already own ${w.name}.` };
  const have = (k) => (k === 'stones' ? (h.stones || 0) : (h.minerals[k] || 0));
  const lack = Object.keys(w.cost).filter((k) => have(k) < w.cost[k]);
  if (lack.length) {
    return { ok: false, msg: `Missing: ${lack.map((k) => `${k === 'stones' ? 'Mana Stones' : MINERALS[k].name} ${have(k)}/${w.cost[k]}`).join(', ')}` };
  }
  Object.keys(w.cost).forEach((k) => { if (k === 'stones') h.stones -= w.cost[k]; else h.minerals[k] -= w.cost[k]; });
  h.weapons.push({ id: w.id, name: w.name, rarity: w.rarity, atk: w.atk });
  const current = h.weapons.find((x) => x.id === h.weapon);
  if (!h.weapon || !current || current.atk < w.atk) h.weapon = w.id;
  return { ok: true, msg: `The System forged ${w.name} [${w.rarity}] (+${w.atk} attack) and equipped it.` };
}

function equip(p, q) {
  const h = hunter.hunterOf(p);
  const w = findWeapon(q);
  const own = w && (h.weapons || []).find((x) => x.id === w.id);
  if (!own) return { ok: false, msg: 'You do not own that weapon. See .weapons' };
  h.weapon = own.id;
  return { ok: true, msg: `Equipped ${own.name} (+${own.atk} attack).` };
}

module.exports = { RANKS, MINERALS, WEAPONS, STONE_PRICE, findRank, findWeapon, rankIdx, active, spawn, mayEnter, rewards, grant, mineralText, sell, forge, equip, priceOf };

// Called when a hunter wins the fight that was started by .enter. Marks the gate cleared, pays the rewards and counts the clear.
function clear(p, d, now = Date.now()) {
  if (!d || d.claimed[p.id]) return null;
  d.claimed[p.id] = true;
  const rw = rewards(d);
  grant(p, rw);
  require('./xp').grantXp(p, rw.xp, now);
  const records = require('./records');
  records.bump(p, 'dungeons');
  return rw;
}

// A private gate for one hunter, bought with gold.
function spawnPrivate(store, rank, owner, where, now = Date.now()) {
  const d = spawn(store, rank, where, now);
  if (d) d.owner = owner;
  return d;
}

// Weapon value when a weapon is sold to the System or to another hunter (a simple rule: attack times ten).
const weaponValue = (w) => (w && w.atk ? w.atk * 10 : 0);

module.exports.clear = clear;
module.exports.spawnPrivate = spawnPrivate;
module.exports.weaponValue = weaponValue;
module.exports.findOwnedWeapon = function findOwnedWeapon(p, q) {
  const h = hunter.hunterOf(p);
  const w = findWeapon(q);
  return w && (h.weapons || []).find((x) => x.id === w.id) ? { w, owned: h.weapons.find((x) => x.id === w.id) } : null;
};
module.exports.removeWeapon = function removeWeapon(p, id) {
  const h = hunter.hunterOf(p);
  h.weapons = (h.weapons || []).filter((x) => x.id !== id);
};
module.exports.addWeapon = function addWeapon(p, w) {
  const h = hunter.hunterOf(p);
  h.weapons = h.weapons || [];
  if (!h.weapons.some((x) => x.id === w.id)) h.weapons.push({ id: w.id, name: w.name, rarity: w.rarity, atk: w.atk });
};
