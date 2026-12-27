'use strict';
// Quests, zones, explore fights and charms, ported from the old bot (lib/rpg.js, lib/questlog.js, commands/quest.js).
// Rules that differ on purpose: Yul is BTG, a defeat sends the hunter back to the Hunter Association Hall fully healed
// (there is no death lock), and charm effects are limited to what the new stat sheet has: hearts, damage, crit, XP, BTG.
const quest = require('./quest_data');
const btg = require('./btg');
const xp = require('./xp');
const vitals = require('./vitals');

const MAX_ACTIVE = 3;
const EXPLORE_COOLDOWN = 15 * 1000;
const REST_COOLDOWN = 2 * 60 * 1000;
const HUB = 'dirtmouth';
const HIT_DAMAGE = 8;          // an enemy's attack value is multiplied by this to match the new HP pool
const ENEMY_HIT = 0.4;
const BOSS_HIT = 0.5;

const D = quest;
const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const between = (rng, a, b) => Math.floor(a + rng() * (b - a + 1));

// Quest and charm state lives on the player under p.quest.
function state(p) {
  if (!p.quest) p.quest = {};
  const q = p.quest;
  q.zone = q.zone || HUB;
  q.active = q.active || {};
  q.done = q.done || [];
  q.charms = q.charms || [];
  q.equipped = q.equipped || [];
  q.bosses = q.bosses || {};
  q.kills = q.kills || 0;
  q.explores = q.explores || 0;
  q.treasures = q.treasures || 0;
  return q;
}

function notches(p) { return Math.min(11, 3 + Math.floor((p.level || 1) / 5)); }
function usedNotches(p) { return state(p).equipped.reduce((a, k) => a + D.CHARMS[k].notch, 0); }

// Bonuses from equipped charms: percentages for damage, crit, XP and BTG, and extra hearts.
function bonuses(p) {
  const b = { dmgPct: 0, crit: 0, xp: 0, geo: 0, hp: 0 };
  state(p).equipped.forEach((k) => {
    const s = D.CHARMS[k].stats;
    if (s.dmgPct) b.dmgPct += s.dmgPct;
    if (s.crit) b.crit += s.crit;
    if (s.xp) b.xp += s.xp;
    if (s.geo) b.geo += s.geo;
    if (s.hp) b.hp += s.hp;
  });
  return b;
}

// The hearts pool: the vitals max plus one heart (10 HP) per charm heart.
function heartsMax(p) { return vitals.maxHp(p) + bonuses(p).hp * 10; }
function fullHeal(p) { p.hp = heartsMax(p); }
function clampHearts(p) {
  vitals.ensure(p);
  if (p.hp > heartsMax(p)) p.hp = heartsMax(p);
  if (p.hp < 1) p.hp = 1;
}

// Zone names are matched loosely, the way the old bot did (".travel silva" finds "Silva Nera" style names).
function zoneId(input) {
  const n = String(input || '').toLowerCase().replace(/[^a-z]/g, '');
  if (!n) return null;
  return Object.keys(D.ZONES).find((k) => k === n
    || (n.length >= 3 && D.ZONES[k].n.toLowerCase().replace(/[^a-z]/g, '').indexOf(n) === 0));
}

// Quest progress. ev = { type, zone, enemy }. Returns the lines to show.
function progress(p, ev) {
  const q = state(p);
  const out = [];
  Object.keys(q.active).forEach((id) => {
    const def = D.QMAP[id];
    if (!def) { delete q.active[id]; return; }
    const t = def.t;
    if (t.type !== ev.type) return;
    if (t.zone && t.zone !== ev.zone) return;
    if (t.enemy && t.enemy !== ev.enemy) return;
    q.active[id] += 1;
    if (q.active[id] >= t.n) {
      delete q.active[id];
      q.done.push(id);
      btg.grant(p, def.geo, 'quest', 'Quest: ' + def.name);
      const levels = xp.grantXp(p, def.xp);
      out.push(`📜 *QUEST COMPLETE:* ${def.name}\n   +${def.geo} BTG, +${def.xp} XP` + (levels ? `\n   🎉 LEVEL UP! You are now level ${p.level}` : ''));
    }
  });
  return out;
}

function accept(p, id) {
  const q = state(p);
  id = String(id || '').toLowerCase();
  const def = D.QMAP[id];
  if (!def) return { ok: false, msg: 'That quest does not exist.' };
  if (q.done.includes(id)) return { ok: false, msg: 'Already completed.' };
  if (id in q.active) return { ok: false, msg: 'Already active.' };
  if (Object.keys(q.active).length >= MAX_ACTIVE) return { ok: false, msg: `📜 Max ${MAX_ACTIVE} active quests. Finish or abandon one.` };
  if ((p.level || 1) < D.ZONES[def.zone].lvl) return { ok: false, msg: `🔒 Needs level ${D.ZONES[def.zone].lvl}.` };
  q.active[id] = 0;
  return { ok: true, msg: `📜 *Quest accepted:* ${def.name}\n${def.desc}\nReward: ${def.geo} BTG, ${def.xp} XP` };
}

function abandon(p, id) {
  const q = state(p);
  id = String(id || '').toLowerCase();
  if (!(id in q.active)) return { ok: false, msg: 'Not an active quest.' };
  delete q.active[id];
  return { ok: true, msg: '🗑️ Quest abandoned.' };
}

function travel(p, input) {
  const id = zoneId(input);
  if (!id) return { ok: false, msg: 'Unknown zone. See .map' };
  const z = D.ZONES[id];
  if ((p.level || 1) < z.lvl) return { ok: false, msg: `🔒 ${z.n} needs level ${z.lvl}.` };
  state(p).zone = id;
  return { ok: true, msg: `${z.e} You travel to *${z.n}*.` + (z.hub ? '\nSafe town: rest and regroup here.' : '\nUse .explore or .boss there.') };
}

function equipCharm(p, key) {
  const q = state(p);
  key = String(key || '').toLowerCase();
  if (!D.CHARMS[key]) return { ok: false, msg: 'Unknown charm.' };
  if (!q.charms.includes(key)) return { ok: false, msg: 'You do not own that charm.' };
  if (q.equipped.includes(key)) return { ok: false, msg: 'Already equipped.' };
  if (usedNotches(p) + D.CHARMS[key].notch > notches(p)) return { ok: false, msg: `❌ Not enough notches (${usedNotches(p)}/${notches(p)}).` };
  q.equipped.push(key);
  clampHearts(p);
  return { ok: true, msg: `✅ Equipped ${D.CHARMS[key].e} ${D.CHARMS[key].n} — ${D.CHARMS[key].desc}` };
}

function unequipCharm(p, key) {
  const q = state(p);
  key = String(key || '').toLowerCase();
  const i = q.equipped.indexOf(key);
  if (i === -1) return { ok: false, msg: 'That charm is not equipped.' };
  q.equipped.splice(i, 1);
  clampHearts(p);
  return { ok: true, msg: `➖ Unequipped ${D.CHARMS[key].e} ${D.CHARMS[key].n}.` };
}

// One fight. Returns the outcome and what happened, and leaves the player's hearts where the fight ended.
function fight(p, enemy, isBoss, rng) {
  const q = state(p);
  const b = bonuses(p);
  vitals.ensure(p);
  let hp = Math.min(p.hp, heartsMax(p));
  const attack = Math.max(1, (p.stats && p.stats.str) || 5) * (1 + b.dmgPct / 100);
  let ehp = enemy.hp;
  let rounds = 0;
  let dealt = 0;
  let taken = 0;
  const hitChance = isBoss ? BOSS_HIT : ENEMY_HIT;
  while (ehp > 0 && hp > 0 && rounds < 80) {
    rounds += 1;
    let d = attack * (0.85 + rng() * 0.3);
    if (rng() * 100 < 5 + b.crit) d *= 1.6;
    d = Math.max(1, Math.round(d));
    ehp -= d;
    dealt += d;
    if (ehp > 0 && rng() < hitChance) {
      const hit = enemy.atk * HIT_DAMAGE;
      hp -= hit;
      taken += hit;
    }
  }
  const won = ehp <= 0 && hp > 0;
  p.hp = Math.max(1, Math.floor(hp));
  q.kills += won ? 1 : 0;
  return { won, rounds, dealt, taken };
}

// A defeat sends the hunter back to the hub, fully healed. No BTG is lost.
function defeated(p) {
  state(p).zone = HUB;
  fullHeal(p);
}

function winRewards(p, enemy, isBoss, rng) {
  const b = bonuses(p);
  const geo = Math.floor(between(rng, enemy.geo[0], enemy.geo[1]) * (1 + b.geo / 100));
  const gain = Math.floor(between(rng, enemy.xp[0], enemy.xp[1]) * (1 + b.xp / 100));
  btg.grant(p, geo, isBoss ? 'boss' : 'fight', 'Defeated ' + enemy.n);
  const levels = xp.grantXp(p, gain);
  return { geo, xp: gain, levels };
}

// The explore roll: 70% fight, 12% hidden chest, 8% rest spot, 6% lore or merchant, 4% spike trap.
// Returns the text to send. rng returns a number in [0, 1) and is injectable for tests.
function explore(p, now, rng = Math.random) {
  const q = state(p);
  const zone = D.ZONES[q.zone];
  if (zone.hub) return '🏘️ You are in Hunter Association Hall (safe town).\nTravel somewhere first: *.map*';
  if (q.lastExplore && now - q.lastExplore < EXPLORE_COOLDOWN) {
    return `⏳ Catch your breath: ${Math.ceil((EXPLORE_COOLDOWN - (now - q.lastExplore)) / 1000)}s`;
  }
  q.lastExplore = now;
  q.explores += 1;
  const roll = Math.floor(rng() * 100);
  const lines = [`${zone.e} *${zone.n}*`, ''];
  const after = [];

  if (roll < 70) {
    const enemy = pick(rng, zone.enemies);
    const res = fight(p, enemy, false, rng);
    lines.push(`⚔️ A *${enemy.n}* appears!`, `🗡️ Dealt ${res.dealt} dmg in ${res.rounds} rounds`);
    if (res.won) {
      const w = winRewards(p, enemy, false, rng);
      lines.push(`✅ *Victory!*  +${w.geo} BTG  +${w.xp} XP` + (w.levels ? `\n🎉 *LEVEL UP!* You are now level ${p.level}` : ''));
      after.push(...progress(p, { type: 'kill', zone: q.zone, enemy: enemy.n }), ...progress(p, { type: 'explore' }));
    } else {
      defeated(p);
      lines.push('💀 *You were defeated...*', 'You are sent back to the Hunter Association Hall, fully healed.');
    }
  } else if (roll < 82) {
    const g = Math.floor(between(rng, 40, 120 + (p.level || 1) * 6) * (1 + bonuses(p).geo / 100));
    btg.grant(p, g, 'chest', 'Hidden chest in ' + zone.n);
    q.treasures += 1;
    lines.push(`🧰 You found a hidden chest!\n+${g} BTG`);
    after.push(...progress(p, { type: 'treasure' }), ...progress(p, { type: 'explore' }));
  } else if (roll < 90) {
    fullHeal(p);
    lines.push(`🪑 You found a rest spot and rested.\n${heartsMax(p)}/${heartsMax(p)} hearts.`);
    after.push(...progress(p, { type: 'explore' }));
  } else if (roll < 96) {
    const levels = xp.grantXp(p, 25 + (p.level || 1) * 3);
    lines.push(pick(rng, [
      '📖 You read a Lore Tablet: "Hunter Association Hall was once a bright empire..."',
      '🧑‍🌾 A grateful merchant thanks you for the visit.',
      '🕯️ A mysterious stranger whispers about the Insect Nest below.',
    ]), `+${25 + (p.level || 1) * 3} XP` + (levels ? `\n🎉 *LEVEL UP!* You are now level ${p.level}` : ''));
    after.push(...progress(p, { type: 'explore' }));
  } else {
    clampHearts(p);
    p.hp = Math.max(1, p.hp - 10);
    lines.push(`🕳️ A spike trap! You lost a heart.\n${p.hp}/${heartsMax(p)} hearts.`);
    after.push(...progress(p, { type: 'explore' }));
  }
  return [...lines, ...after.map((x) => '\n' + x)].join('\n');
}

function questView(p, id) {
  const def = D.QMAP[id];
  return `• ${def.name} [${state(p).active[id]}/${def.t.n}]\n   ${def.desc}  (+${def.geo} BTG, +${def.xp} XP)`;
}

function journal(p) {
  const q = state(p);
  const active = Object.keys(q.active).filter((id) => D.QMAP[id]);
  const available = D.QUESTS.filter((d) => !q.done.includes(d.id) && !(d.id in q.active) && (p.level || 1) >= D.ZONES[d.zone].lvl);
  return [
    `📜 *QUEST LOG*`,
    '',
    `*Active (${active.length}/${MAX_ACTIVE})*`,
    active.length ? active.map((id) => questView(p, id)).join('\n') : 'None. Accept one below!',
    '',
    '*Available*',
    available.length ? available.slice(0, 8).map((d) => `• ${d.id} — ${d.name}\n   ${d.desc}`).join('\n') : 'None right now. Level up to unlock more!',
    '',
    'Accept: *.startquest q2*  •  Drop: *.abandon q2*',
    `✅ Completed: ${q.done.length}/${D.QUESTS.length}`,
  ].join('\n');
}

function mapText(p) {
  const q = state(p);
  const rows = Object.keys(D.ZONES).map((k) => {
    const z = D.ZONES[k];
    const mark = q.zone === k ? '📍 ' : (p.level || 1) >= z.lvl ? '✅ ' : '🔒 ';
    const boss = z.boss ? ` — Boss: ${z.boss.n}${q.bosses[k] ? ' ✔' : ''}` : '';
    return `${mark}${z.e} *${z.n}* (Lv ${z.lvl})${boss}`;
  });
  return `🗺️ *MAP*\n\n${rows.join('\n')}\n\nTravel: *.travel greenpath*`;
}

function rest(p, now) {
  const q = state(p);
  if (q.lastRest && now - q.lastRest < REST_COOLDOWN) {
    return `🪑 The rest spot is warm. Wait ${Math.ceil((REST_COOLDOWN - (now - q.lastRest)) / 1000)}s`;
  }
  q.lastRest = now;
  fullHeal(p);
  return `🪑 You sit at the rest spot.\n${heartsMax(p)}/${heartsMax(p)} hearts. Fully healed.`;
}

function gearText(p) {
  const b = bonuses(p);
  const s = p.stats || {};
  return [
    '🛡️ *GEAR*',
    '',
    `❤️ Hearts: ${heartsMax(p)} (charm bonus +${b.hp})`,
    `💥 Damage: ${Math.round((s.str || 5) * (1 + b.dmgPct / 100))} (charm +${b.dmgPct}%)`,
    `🎯 Crit: ${5 + b.crit}% (charm +${b.crit})`,
    `📈 XP bonus: +${b.xp}%`,
    `💰 BTG bonus: +${b.geo}%`,
    `📿 Notches: ${usedNotches(p)}/${notches(p)}`,
  ].join('\n');
}

function artifactsText(p) {
  const q = state(p);
  const rows = q.charms.map((k) => (q.equipped.includes(k) ? '✅ ' : '▫️ ') + `${D.CHARMS[k].e} *${k}* — ${D.CHARMS[k].n} (${D.CHARMS[k].notch} notch) ${D.CHARMS[k].desc}`);
  return `📿 *CHARMS*  •  Notches ${usedNotches(p)}/${notches(p)}\n\n` +
    (rows.length ? rows.join('\n') : 'You own none. Defeat bosses to earn charms (.boss).') +
    '\n\n.equipcharm <name> • .unequip <name>';
}

module.exports = {
  MAX_ACTIVE, state, notches, usedNotches, bonuses, heartsMax, zoneId, progress, accept, abandon, travel,
  equipCharm, unequipCharm, fight, explore, journal, mapText, rest, gearText, artifactsText, fullHeal,
};
