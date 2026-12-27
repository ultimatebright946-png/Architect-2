'use strict';
// Hunter commands: army and shadows, recruiting, awakening, status window, and the class/skill aliases. Ported from the old bot's hunter.js and extra.js.
const army = require('../game/army');

const box = (title, lines) => `╭━━〔 ${title} 〕━━┈⊷\n${lines.map((l) => '┃ ' + l).join('\n')}\n╰━━━━━━━━━━━━┈⊷`;
const fmt = (n) => Number(n).toLocaleString('en-US');

function addHunterArmyCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (ctx) => ctx.store.player(ctx.sender.id, ctx.sender.name);

  add(['army', 'shadows'], (ctx) => {
    const p = me(ctx);
    const seat = army.seatOf(p, ctx.isOwner);
    if (!seat) return '🔒 Only Monarchs and Rulers command armies. Each seat has its own: Shadow Monarch → Shadow Army, Dragon Monarch → Dragon Host, Iron Body Monarch → Iron Vanguard…';
    const sub = String(ctx.args[0] || '').toLowerCase();
    if (sub === 'release') {
      const i = Number(ctx.args[1]) - 1;
      const u = (p.shadows || [])[i];
      if (!u) return '❌ Use .army release <number>';
      p.shadows.splice(i, 1);
      ctx.store.save();
      return `🌑 ${u.name} is dismissed from the ${army.armyName(seat)}.`;
    }
    const list = p.shadows || [];
    const title = army.armyName(seat).toUpperCase();
    if (!list.length) return box(title, ['Empty.', `Clear a fight, then use ${seat.number === 9 ? '.arise' : '.rally'}.`]);
    return box(title, [
      ...list.map((x, i) => `${i + 1}. ${x.name} · ⚡${x.power} · from ${x.from}`),
      '',
      `Total power: ${fmt(army.armyPower(p, ctx.isOwner))} (adds to combat power)`,
    ]);
  });

  add(['extract', 'rally', 'recruit'], (ctx) => {
    const r = army.extract(me(ctx), { isOwner: ctx.isOwner, now: ctx.now || Date.now() });
    ctx.store.save();
    return r.ok ? r.msg : `❌ ${r.msg}`;
  });

  add(['awakening', 'trials'], (ctx) => {
    const a = army.awakening(me(ctx));
    if (a.awakened) return box('AWAKENING', ['✅ You have awakened. Extraction and the shadow army are yours.']);
    return box('AWAKENING', [
      ...a.st.map((x) => `${x.done ? '✅' : '⬜'} ${x.q.t}`),
      '',
      a.ready ? 'All trials done! Use *.awaken*' : 'Complete every trial, then use .awaken',
    ]);
  });

  add(['awaken'], (ctx) => {
    const p = me(ctx);
    const r = army.awaken(p);
    if (r.ok) ctx.store.save();
    return r.ok ? r.msg : `❌ ${r.msg}`;
  });

  // Aliases of commands that already exist: they are resolved when called, so the order of registration does not matter.
  add(['statuswindow', 'window'], (ctx) => (table.stats ? table.stats(ctx) : 'Use .stats'));
  add(['myclass'], (ctx) => (table.class ? table.class(ctx) : 'Use .class'));
  add(['myskills', 'skilllist'], (ctx) => (table.skills ? table.skills(ctx) : 'Use .skills'));

  return { skipped };
}

module.exports = { addHunterArmyCommands };
