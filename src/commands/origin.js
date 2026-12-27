'use strict';
// Origin commands: races, titles, bonds, pathways, affinity, class choice, forged skills and the personal signature move.
// Ported from the old bot's origin.js, extras2.js and personal.js.
const crypto = require('crypto');
const Races = require('../data/races');
const Combat = require('../data/combat_classes');
const hunter = require('../game/hunter');
const guilds = require('../game/guilds');
const { PATHS, MATCH, STYLE, FIRST, LAST } = require('../data/origin');
const powers = require('./powers');
const battle = require('../game/battle');

const pick = (list, q) => list.find((x) => x.toLowerCase() === String(q || '').trim().toLowerCase());

function signature(p) {
  const d = crypto.createHash('sha256').update(p.id).digest();
  const h = hunter.hunterOf(p);
  const status = ['burn', 'bleed', 'poison', 'freeze', 'stun', null][d[2] % 6];
  return {
    name: `${FIRST[d[0] % 16]} ${h.affinity ? h.affinity.split(' ')[0] : ''} ${LAST[d[1] % 16]}`.replace(/\s+/g, ' ').trim(),
    pct: (8 + (d[3] % 9) + Math.min(4, Math.floor((p.level || 1) / 50))) / 100,
    status,
    mp: 25 + (d[4] % 30),
    cd: 2 + (d[5] % 3),
  };
}

function addOriginCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (ctx) => ctx.store.player(ctx.sender.id, ctx.sender.name);

  add(['races'], () => `🧬 *RACES*\n${Races.LIST.map((r) => `${r.icon} ${r.name}`).join('\n')}`);

  add(['titles'], (ctx) => {
    const p = me(ctx);
    const got = Object.keys(p.achievements || {});
    return `👑 Your title: ${p.title || '—'}\n🏆 Earned: ${got.join(', ') || 'none yet'}`;
  });

  add(['bonds'], (ctx) => {
    const p = me(ctx);
    const g = guilds.mine(ctx.store, p);
    const pokemon = (p.pokemon || []).map((x) => x.species).join(', ');
    return `🤝 *BONDS*\nGuild: ${(g && g.name) || '—'}\nPokemon: ${pokemon || '—'}`;
  });

  add(['pathways'], () => `🛤️ *PATHWAYS*\n${Object.entries(PATHS).map(([k, v]) => `${k}: ${v}`).join('\n')}`);

  add(['pathway'], (ctx) => {
    const p = me(ctx);
    if (p.pathway) return `🛤️ Your pathway: *${p.pathway}*`;
    const k = pick(Object.keys(PATHS), ctx.args[0]);
    if (!k) return `Choose once: .pathway <name>. See .pathways`;
    p.pathway = k;
    ctx.store.save();
    return `🛤️ Your pathway is now *${k}* (${PATHS[k]}).`;
  });

  add(['affinity'], (ctx) => {
    const p = me(ctx);
    const mine = hunter.hunterOf(p).affinity;
    const lines = Object.entries(MATCH).map(([k, [strong, weak]]) => `${k}: strong vs ${strong}, weak to ${weak}`);
    return `🔥 Yours: *${mine || '—'}*\n\n${lines.join('\n')}`;
  });

  add(['setaffinity'], (ctx) => {
    if (!ctx.isOwner) return '🔒 Only the Owner can do that.';
    const word = ctx.args[ctx.args.length - 1] || '';
    const el = pick(Object.keys(MATCH), word);
    if (!el) return `Use: .setaffinity @player <${Object.keys(MATCH).join('|')}>`;
    const { findPlayer } = require('./court');
    const t = ctx.args.length > 1 ? findPlayer(ctx, ctx.args[0]) : me(ctx);
    if (!t) return 'Player not found.';
    hunter.hunterOf(t).affinity = el;
    ctx.store.save();
    return `🔥 ${t.name} now has ${el} affinity.`;
  });

  add(['chooseclass'], (ctx) => {
    const p = me(ctx);
    if (p.classChosen) return 'You already chose your class. Only the Owner can change it now.';
    const cl = Combat.get(ctx.args.join(' '));
    if (!cl) return 'Use: .chooseclass <name>. See .combatclasses. You choose once.';
    hunter.hunterOf(p).cls = cl.id;
    p.classChosen = true;
    ctx.store.save();
    return `${cl.icon} Your class is now *${cl.name}*.`;
  });

  add(['forgeskill'], (ctx) => {
    const p = me(ctx);
    if (!p.pathway) return 'Choose a pathway first: .pathways';
    const aff = (hunter.hunterOf(p).affinity || '').split(' ')[0];
    if (p.forged && p.forged.lvl > (p.level || 1) - 10) return `Your skill: *${p.forged.name}*. Reforge at level ${p.forged.lvl + 10}.`;
    const power = Math.min(20, 8 + Math.floor((p.level || 1) / 10) + Math.floor(Math.random() * 4));
    p.forged = { name: `${aff} ${STYLE[p.pathway]}${p.stand ? ` of ${p.stand.name}` : ''}`.replace(/\s+/g, ' ').trim(), lvl: p.level || 1, power };
    ctx.store.save();
    return `⚒️ *${p.forged.name}* (power ${power}/20)\nShaped by: ${p.pathway} pathway, ${aff || 'no'} affinity, level ${p.level || 1}\nIt is saved to your profile.`;
  });

  add(['myskill', 'signature'], (ctx) => {
    const p = me(ctx);
    const s = signature(p);
    const act = powers.getDuelAct && powers.getDuelAct();
    if (battle.fightOf(p.id)) {
      const r = act && act(ctx.store, ctx.sender, { type: 'seat', skill: { name: s.name, mp: s.mp, cd: s.cd, pct: s.pct, status: s.status } });
      return r || 'Your signature move needs a fight.';
    }
    return `✨ *${s.name}*\nDamage: ${Math.round(s.pct * 100)}% of enemy HP\nEffect: ${s.status || 'none'}\nMana ${s.mp} · cooldown ${s.cd}\nUse .myskill during a fight.`;
  });

  return { skipped };
}

module.exports = { addOriginCommands };
