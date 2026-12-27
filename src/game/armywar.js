'use strict';
// Army wars, turn by turn, ported from the old bot's commands/armywar.js.
//   challenge: 2 minutes to answer. Turns alternate; each turn a division takes an order (or retreats).
//   A retreat pulls that division to base; its soldiers survive and it sits out the rest of the war.
//   The war ends when one side has no soldiers left in the field, or after 20 turns (more soldiers wins).
// Wars and challenges live in memory, like the old bot: a restart cancels them.
const xp = require('./xp');
const D = require('./divisions');

const WAR_MS = 10 * 60 * 1000;
const CHALLENGE_MS = 2 * 60 * 1000;
const MAX_TURNS = 20;
const WAR_ORDERS = Object.keys(D.ORDERS).filter((k) => k !== 'support');
const challenges = new Map();   // target id -> { from, t }
const wars = new Map();         // player id -> war (both sides share one object)

const canAttack = (p) => Object.values(D.divs(p)).some((d) => d.count > 0);

// Soldiers still fighting for a side: divisions that have not retreated, plus the unassigned ones.
function activeSoldiers(store, w, uid) {
  const p = store.data.players[uid];
  return Object.entries(D.divs(p)).filter(([k]) => !w.out[uid].has(k)).reduce((s, [, d]) => s + d.count, 0) + D.loose(p);
}

// Defence a side puts up: each active division at the defence of its last order, plus the unassigned soldiers on hold.
function defenceOf(store, w, uid) {
  const p = store.data.players[uid];
  return Object.entries(D.divs(p)).filter(([k]) => !w.out[uid].has(k))
    .reduce((s, [, d]) => s + d.count * ((D.ORDERS[d.order] || D.ORDERS.hold)[1] / 100) * (d.morale / 100), 0)
    + D.loose(p) * (D.ORDERS.hold[1] / 100);
}

// Removes soldiers from a side: unassigned first, then the largest divisions.
function removeSoldiers(p, n) {
  let left = n;
  const fromLoose = Math.min(D.loose(p), left);
  left -= fromLoose;
  let removed = fromLoose;
  for (const d of Object.values(D.divs(p)).sort((a, b) => b.count - a.count)) {
    if (left <= 0) break;
    const x = Math.min(d.count, left);
    d.count -= x;
    left -= x;
    removed += x;
  }
  p.shadows = D.soldiers(p).slice(removed);
  return removed;
}

function loseFromDivision(p, d, n) {
  const x = Math.min(d.count, n);
  d.count -= x;
  p.shadows = D.soldiers(p).slice(x);
  return x;
}

function strike(store, w, me, key, k) {
  const d = D.get(me, key);
  const O = D.ORDERS[k];
  const enemyId = w.a === me.id ? w.b : w.a;
  const enemy = store.data.players[enemyId];
  const atk = d.count * (O[0] / 100) * (d.morale / 100);
  const def = defenceOf(store, w, enemyId);
  const ratio = atk / ((atk + def) || 1);
  const enemyLoss = Math.round(D.total(enemy) * 0.25 * ratio);
  const myLoss = Math.round(d.count * (O[3] / 100) * (1 - ratio));
  const lostMine = loseFromDivision(me, d, myLoss);
  const lostEnemy = removeSoldiers(enemy, enemyLoss);
  d.order = k;
  d.morale = D.clampMorale(d.morale + O[2]);
  return `⚔️ ${me.name} · ${key.toUpperCase()} ${d.name} (${k}) hits for ${Math.round(atk)} against ${Math.round(def)} defence. You lose ${lostMine}, ${enemy.name} loses ${lostEnemy}.`;
}

function retreat(w, me, key) {
  const d = D.get(me, key);
  w.out[me.id].add(key);
  d.order = 'retreat';
  return `🏠 ${me.name} · ${key.toUpperCase()} ${d.name} retreats to base with ${d.count} soldiers. It sits out the rest of the war.`;
}

function over(store, w) {
  const a = activeSoldiers(store, w, w.a);
  const b = activeSoldiers(store, w, w.b);
  if (a <= 0 && b <= 0) return { draw: true };
  if (a <= 0) return { winner: w.b };
  if (b <= 0) return { winner: w.a };
  if (w.rounds >= MAX_TURNS) return a === b ? { draw: true } : { winner: a > b ? w.a : w.b };
  return null;
}

// Ends the war, starts the cooldown for both sides, and pays the winner XP.
function finish(store, w, result) {
  wars.delete(w.a);
  wars.delete(w.b);
  const now = Date.now();
  [w.a, w.b].forEach((id) => { const p = store.data.players[id]; if (p) p.warCd = now + WAR_MS; });
  store.save();
  if (!result.winner) return '🤝 The war ends in a draw.';
  const win = store.data.players[result.winner];
  xp.grantXp(win, 50 + Math.round((win.level || 1) * 2));
  store.save();
  return `🏆 ${win.name}'s army wins the war!`;
}

function warScreen(store, w) {
  const side = (uid) => {
    const p = store.data.players[uid];
    return [`┃ ✫ ${p.name} · active soldiers ${activeSoldiers(store, w, uid)}`].concat(
      Object.entries(D.divs(p)).map(([k, d]) => `┃ ✫ ${k} ${d.name}: ${d.count} · morale ${d.morale} · ${w.out[uid].has(k) ? 'at base' : (d.order || 'no order')}`),
    );
  };
  return ['╭━━〔 🚩 ᴀʀᴍʏ ᴡᴀʀ · ᴛᴜʀɴ ' + (w.rounds + 1) + ' 〕━━┈⊷', ...side(w.a), '┃ ✫', ...side(w.b),
    '┃ ✫ 🔔 Turn: ' + store.data.players[w.turn].name, '╰━━━━━━━━━━━━┈⊷', ...w.log.slice(-3)].join('\n');
}

// Challenge: returns { ok, msg }.
function challenge(store, from, target, now = Date.now()) {
  if (wars.has(from.id)) return { ok: false, msg: 'You are already in an army war. .armystatus shows it.' };
  if (!target) return { ok: false, msg: 'Use: .armywar @player\nThey answer with .accept or .decline.' };
  if (target.id === from.id) return { ok: false, msg: 'You cannot war with yourself.' };
  if (wars.has(target.id)) return { ok: false, msg: `${target.name} is already in an army war.` };
  if (now < (from.warCd || 0)) return { ok: false, msg: `⏳ Your army is resting (${Math.ceil((from.warCd - now) / 60000)} min).` };
  if (!canAttack(from)) return { ok: false, msg: 'Your army needs a division with soldiers first. Use .dcreate and .dassign.' };
  if (!D.total(target)) return { ok: false, msg: `${target.name} has no army.` };
  challenges.set(target.id, { from: from.id, t: now });
  return { ok: true, msg: `⚔️ ${from.name} challenges ${target.name} to an army war!\n${target.name}: .accept or .decline (2 minutes).` };
}

function accept(store, me, now = Date.now()) {
  const ch = challenges.get(me.id);
  if (!ch || now - ch.t > CHALLENGE_MS) return null;
  challenges.delete(me.id);
  const from = store.data.players[ch.from];
  if (!from) return { ok: false, msg: 'The challenger is gone.' };
  if (wars.has(from.id) || wars.has(me.id)) return { ok: false, msg: 'One of you is already in an army war.' };
  if (!canAttack(from) || !canAttack(me)) return { ok: false, msg: 'Both armies need a division with soldiers. Use .dcreate and .dassign first.' };
  const w = { a: from.id, b: me.id, turn: from.id, rounds: 0, out: {}, log: [] };
  w.out[w.a] = new Set();
  w.out[w.b] = new Set();
  wars.set(w.a, w);
  wars.set(w.b, w);
  return { ok: true, msg: `⚔️ The army war begins! ${from.name} moves first.\n\n${warScreen(store, w)}\n\nYour turn: .d1 forward (or .d<number> <order>). Orders: ${WAR_ORDERS.join(', ')}` };
}

function decline(me) {
  if (!challenges.has(me.id)) return null;
  challenges.delete(me.id);
  return { ok: true, msg: 'You turned down the army war.' };
}

// One division order on your turn during a war.
function turnOrder(store, me, key, name) {
  const w = wars.get(me.id);
  if (w.turn !== me.id) return `⏳ Not your turn. ${store.data.players[w.turn].name} moves.`;
  const k = String(name || '').toLowerCase();
  if (WAR_ORDERS.indexOf(k) === -1) return `.${key} <order>: ${WAR_ORDERS.join(', ')}`;
  const d = D.get(me, key);
  if (!d || !d.count) return `${key.toUpperCase()} has no soldiers.`;
  if (w.out[me.id].has(key)) return `${d.name} is already back at base.`;
  const enemyId = w.a === me.id ? w.b : w.a;
  w.log.push(k === 'retreat' ? retreat(w, me, key) : strike(store, w, me, key, k));
  w.turn = enemyId;
  w.rounds += 1;
  store.save();
  const end = over(store, w);
  if (end) return w.log.slice(-3).join('\n') + '\n\n' + finish(store, w, end);
  return warScreen(store, w);
}

function inWar(p) { return wars.has(p.id); }
function status(store, me) { const w = wars.get(me.id); return w ? warScreen(store, w) : 'You are not in an army war.'; }

module.exports = { WAR_ORDERS, challenge, accept, decline, turnOrder, inWar, status, _reset: () => { challenges.clear(); wars.clear(); } };
