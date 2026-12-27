'use strict';
// Economy rules, adapted from the old bot's Yul economy. BTG is the currency now.
// Work and miner hauls are play income, so they share the daily play cap in btg.js.
const btg = require('./btg');
const ledger = require('./ledger');
const vitals = require('./vitals');
const hunter = require('./hunter');
const xp = require('./xp');
const { find: findConsumable } = require('../data/consumables');

const HOUR = 60 * 60 * 1000;
const WORK_COOLDOWN = HOUR;
const MINER_HOURS = 12;
const MINER_COUNT = 4;
const MINER_HAUL = { min: 1, max: 3 };     // BTG per miner run (before the daily play cap)
const JOBS = ['mined silver in the Hunter Association mines', 'sold relics at the Hall', 'guarded the city gate', 'ran errands for the Senator', 'hunted bandits on the outskirts'];

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function spend(p, amount, kind, note, now = Date.now()) {
  if ((p.btg || 0) < amount) return false;
  p.btg -= amount;
  ledger.log(p, kind, -amount, note, now);
  return true;
}

// .work: once an hour, pays a little BTG (capped with other play rewards).
function work(p, now = Date.now()) {
  p.lastWork = p.lastWork || 0;
  if (now - p.lastWork < WORK_COOLDOWN) return { ok: false, msg: `Rest for ${fmt(WORK_COOLDOWN - (now - p.lastWork))}.` };
  p.lastWork = now;
  const paid = btg.earnFromPlay(p, 1, now);
  return { ok: true, msg: `💼 You ${pick(JOBS)}.${paid ? ` +${paid} BTG.` : ' You have reached today\'s play cap.'}` };
}

// Miners work for twelve hours. .collect pays what finished.
function ensureMiners(p) {
  if (!p.miners) p.miners = Array.from({ length: MINER_COUNT }, (_, i) => ({ id: i + 1, status: i === 0 ? 'IDLE' : 'LOCKED', endsAt: 0 }));
  return p.miners;
}

function startMiner(p, n, now = Date.now()) {
  const miners = ensureMiners(p);
  const m = miners[n - 1];
  if (!m) return { ok: false, msg: `Miner 1-${MINER_COUNT} only.` };
  if (m.status === 'LOCKED') return { ok: false, msg: `Miner ${n} is locked. Unlock it in the shop.` };
  if (m.status !== 'IDLE') return { ok: false, msg: `Miner ${n} is busy: ${fmt(m.endsAt - now)} left.` };
  let dur = MINER_HOURS * HOUR;
  const i = (p.inventory || []).indexOf('speed');
  if (i > -1) { p.inventory.splice(i, 1); dur = dur / 2; }
  m.status = 'WORKING';
  m.endsAt = now + dur;
  return { ok: true, msg: `⛏️ Miner ${n} sent underground for ${fmt(dur)}. Use .collect when it is done.` };
}

function collect(p, now = Date.now()) {
  const miners = ensureMiners(p);
  let k = 0, earned = 0;
  miners.forEach((m) => {
    if (m.status === 'WORKING' && m.endsAt <= now) {
      m.status = 'IDLE';
      k++;
      earned += btg.earnFromPlay(p, rnd(MINER_HAUL.min, MINER_HAUL.max), now);
    }
  });
  if (!k) return { ok: false, msg: 'Nothing to collect yet. See .miners.' };
  return { ok: true, msg: `⛏️ Collected from ${k} miner${k === 1 ? '' : 's'}: +${earned} BTG.` };
}

function minersText(p, now = Date.now()) {
  return ensureMiners(p).map((m) => `Miner ${m.id}: ${m.status === 'LOCKED' ? '🔒 Locked' : m.status === 'IDLE' ? '💤 Idle' : m.endsAt <= now ? '✅ Ready' : `⏳ ${fmt(m.endsAt - now)}`}`).join('\n');
}

// .give: move BTG to another player. No fees, and the amount must be a whole number.
function give(from, to, amount, now = Date.now()) {
  if (!Number.isInteger(amount) || amount < 1) return { ok: false, msg: 'Enter a whole number of BTG, 1 or more.' };
  if (from.id === to.id) return { ok: false, msg: 'You cannot send BTG to yourself.' };
  if ((from.btg || 0) < amount) return { ok: false, msg: `You only have ${from.btg || 0} BTG.` };
  from.btg -= amount;
  to.btg = (to.btg || 0) + amount;
  ledger.log(from, 'give_out', -amount, `Sent to ${to.name || 'a player'}`, now);
  ledger.log(to, 'give_in', amount, `Received from ${from.name || 'a player'}`, now);
  return { ok: true, msg: `✅ Sent ${amount} BTG to ${to.name || 'them'}. Your balance: ${from.btg} BTG.` };
}

// .buy: spend BTG on a consumable, which goes into the inventory.
function buy(p, id, now = Date.now()) {
  const item = findConsumable(id);
  if (!item) return { ok: false, msg: 'No such item. See .shop.' };
  if (!spend(p, item.btg, 'shop', `Bought ${item.name}`, now)) return { ok: false, msg: `${item.name} costs ${item.btg} BTG. You have ${p.btg || 0}.` };
  p.inventory = p.inventory || [];
  p.inventory.push(item.id);
  return { ok: true, msg: `You bought ${item.name}.` };
}

// .use: apply a consumable from the inventory.
function use(p, id, now = Date.now()) {
  const item = findConsumable(id);
  if (!item) return { ok: false, msg: 'Use: .use lifeblood | soultonic | xpscroll | speed' };
  p.inventory = p.inventory || [];
  const i = p.inventory.indexOf(item.id);
  if (i === -1) return { ok: false, msg: `You do not have ${item.name}.` };
  if (item.use === 'speed') return { ok: false, msg: 'Speed Boost is used automatically on your next .mine.' };
  const v = vitals.ensure(p);
  if (item.use === 'heal') v.hp = vitals.maxHp(p);
  if (item.use === 'mana') v.mana = vitals.maxMp(p);
  if (item.use === 'xp') {
    const gained = xp.grantXp(p, 400, now);
    p.inventory.splice(i, 1);
    return { ok: true, msg: `📜 +400 XP${gained ? ` · LEVEL UP x${gained}` : ''}` };
  }
  p.inventory.splice(i, 1);
  return { ok: true, msg: `${item.emoji} ${item.name} used.` };
}

function inventoryText(p) {
  const counts = {};
  (p.inventory || []).forEach((id) => { counts[id] = (counts[id] || 0) + 1; });
  const lines = Object.keys(counts).map((id) => {
    const it = findConsumable(id);
    return it ? `${it.emoji} ${it.name}${counts[id] > 1 ? ` x${counts[id]}` : ''}` : null;
  }).filter(Boolean);
  return `🎒 *INVENTORY*\n\n${lines.length ? lines.join('\n') : 'Empty'}`;
}

function fmt(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return [h && `${h}h`, m && `${m}m`, (!h && sec) && `${sec}s`].filter(Boolean).join(' ') || '0s';
}

module.exports = { spend, work, startMiner, collect, minersText, give, buy, use, inventoryText, fmt, MINER_COUNT };
