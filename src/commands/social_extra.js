'use strict';
// Social commands: .char / .talk (AI characters), .ship / .love, .gender / .setgender / .iam. Ported from the old bot's social.js.
const outbox = require('../game/outbox');
const ai = require('../ai');
const { CHARS, CINFO } = require('../data/characters');

const bar = (p, n) => { const f = Math.round((p / 100) * n); return '█'.repeat(f) + '░'.repeat(n - f); };
const pickOf = (rng = Math.random) => Math.floor(rng() * 101);

function addSocialExtraCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });

  add(['char', 'talk'], (ctx) => {
    const args = [...ctx.args];
    const p = ctx.store.player(ctx.sender.id, ctx.sender.name);
    let key = CHARS.includes(String(args[0] || '').toLowerCase()) ? args.shift().toLowerCase() : p.activeChar;
    key = key || 'malfoy';
    const msg = args.join(' ').trim();
    if (!msg) return `Use: .char nyx hello  (names: ${CHARS.join(', ')})`;
    p.activeChar = key;
    ctx.store.save();
    const info = CINFO[key];
    outbox.later(ai.reply(msg, { persona: info.n }).then((text) => ({ chat: ctx.chat, message: { text: `${info.e} *${info.n}*: ${text || '...'}` } })));
    return `${info.e} ${info.n} is thinking...`;
  });

  add(['ship', 'love'], (ctx) => {
    const other = ctx.mentions && ctx.mentions[0];
    const name = (ctx.args.find((a) => /^@/.test(a)) || '').replace(/^@/, '');
    if (!other && !name) return 'Use: .ship @user';
    const p = pickOf(ctx.rng);
    const who = other ? other.split('@')[0] : name;
    return `💘 *@${ctx.sender.id.split('@')[0]}* + *@${who}*\n${bar(p, 10)} ${p}%`;
  });

  add(['gender', 'setgender', 'iam'], (ctx) => {
    const p = ctx.store.player(ctx.sender.id, ctx.sender.name);
    const a = String(ctx.args[0] || '').toLowerCase();
    const g = /^(m|male|man|boy|guy)$/.test(a) ? 'male' : /^(f|female|woman|girl|lady)$/.test(a) ? 'female' : null;
    if (!g) return `Your gender: *${p.genderSet ? p.gender : 'not set'}*\nSet it with *.gender male* or *.gender female*.`;
    p.gender = g;
    p.genderSet = true;
    ctx.store.save();
    return `✅ Gender set to *${g}*.`;
  });

  return { skipped };
}

module.exports = { addSocialExtraCommands };
