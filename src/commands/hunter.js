'use strict';
// Hunter commands ported from the old bot's commands/hunter.js.
// Names that Architect 2 already uses (for example .class, .skills, .stats) are NOT overwritten:
// addHunterCommands() returns them in `skipped` so they can be given new names or merged later.
const Races = require('../data/races');
const Combat = require('../data/combat_classes');
const hunter = require('../game/hunter');

const box = (icon, title, lines) =>
  `╭━━〔 ${icon} ${title} 〕━━┈⊷\n${lines.map((l) => `┃ ${l}`).join('\n')}\n╰━━━━━━━━━━━━┈⊷`;

function addHunterCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });

  const profile = ({ store, sender }) => {
    const me = store.player(sender.id, sender.name);
    const h = hunter.hunterOf(me), s = hunter.stats(me), ra = hunter.raceOf(me), cl = hunter.classOf(me), rk = hunter.rankOf(me.level);
    return box('🜏', 'hunter status', [
      `👤 ${me.name}`,
      `🏷️ ${rk.name}`,
      `🏅 Level ${me.level}`,
      `${ra.icon} Race: ${ra.name}`,
      `${cl.icon} Combat class: ${cl.name}`,
      `🌀 Affinity: ${h.affinity}`,
      `🔵 Mana pool: ${h.manaPool}`,
      `🌱 Potential: ${h.potential}%`,
      me.creator ? '❤️ HP ∞ · 🔵 MP ∞' : `❤️ HP ${s.maxHp} · 🔵 MP ${s.maxMp}`,
      `💪 STR ${s.str} · ⚡ AGI ${s.agi} · 🧠 INT ${s.int}`,
      `🛡️ DEF ${s.def} · 💨 EVA ${s.eva} · 🎯 Crit ${s.crit.toFixed(1)}%`,
      `💎 Mana Stones ${h.stones}`,
      `✨ Power ${hunter.power(me)}`,
    ]);
  };
  add(['hunter', 'hunterinfo'], profile);
  add(['status'], profile);

  add(['race', 'myrace'], ({ store, sender, args }) => {
    const q = args.join(' ');
    const ra = q ? Races.get(q) : hunter.raceOf(store.player(sender.id, sender.name));
    if (!ra) return `❌ Unknown race. Races: ${Races.LIST.map((r) => r.name).join(', ')}`;
    const b = ra.bonus;
    const bonuses = Object.keys(b).filter((k) => b[k] && k !== 'manaMul')
      .map((k) => `${b[k] > 0 ? '+' : ''}${b[k]} ${k}`).join(', ');
    return box(ra.icon, ra.name.toLowerCase(), [
      ra.desc, '',
      `✅ Advantages: ${ra.adv.join('; ')}`,
      `⚠️ Disadvantages: ${ra.dis.join('; ')}`,
      `⚔️ Special: ${ra.special.join(', ')}`,
      `🧬 Passive: ${ra.passive.join('; ') || 'none'}`,
      `📈 Bonuses: ${bonuses || 'none'} · mana x${b.manaMul || 1}`,
      `🌀 Affinity: ${ra.affinity}`,
      `🦋 Evolution: ${ra.evo.join(' → ')}`,
      `🔥 Transformation: ${ra.transform.name} - ${ra.transform.desc}`,
    ]);
  });

  // Combat classes (16). The existing .class command manages the 8 player classes, so these use their own names.
  add(['combatclass', 'hunterclass'], ({ store, sender, args }) => {
    const q = args.join(' ');
    const cl = q ? Combat.get(q) : hunter.classOf(store.player(sender.id, sender.name));
    if (!cl) return '❌ Unknown combat class. See .combatclasses';
    return box(cl.icon, cl.name.toLowerCase(), [
      `🎯 ${cl.spec}`,
      `🧬 Passive: ${cl.passive}`,
      `⚠️ Weakness: ${cl.weak}`,
      `⚔️ Skills: ${cl.skills.map((s) => `${s.name} (Lv${s.lvl}, ${s.sys})`).join(', ')}`,
      `🌟 Ultimate: ${cl.ultimate.name} (Lv${cl.ultimate.lvl})`,
      `🦋 Evolution: ${cl.evo.join(' → ')}`,
    ]);
  });
  add(['combatclasses'], () => box('🎓', 'combat classes', Combat.LIST.map((k) => `${k.icon} ${k.name} - ${k.spec}`)));

  add(['skills', 'hunterskills'], ({ store, sender }) => {
    const me = store.player(sender.id, sender.name);
    const list = hunter.skillList(me).slice(0, 70);
    const lines = list.map((s, i) =>
      `${i + 1}. ${s.unlocked ? '✅' : `🔒Lv${s.lvl}`} *${s.name}* [${s.sys}] ${s.mp}MP x${s.pow} Lv${s.slvl}`)
      .concat(['', 'Improve: .upgradeskill <name or number>']);
    // A monarch or ruler also sees their seat powers. These are hidden from the menu but listed here.
    const seat = require('../game/monarchs').seatSkillsOf(me);
    if (seat) {
      lines.push('', `👑 *${seat.title}* powers (use .seat_skill <1-4>):`);
      seat.skills.forEach((k, i) => lines.push(`${i + 1}. *${k.name}*${k.ult ? ' (ultimate)' : ''}: ${k.nerf}`));
    }
    return box('📜', 'skills', lines);
  });

  add(['upgradeskill', 'skillup'], ({ store, sender, args }) => {
    const me = store.player(sender.id, sender.name);
    const r = hunter.upgradeSkill(me, args.join(' '));
    if (r.ok) store.save();
    return (r.ok ? '✅ ' : '❌ ') + r.msg;
  });

  add(['hunterboard', 'toph'], ({ store }) => {
    const list = Object.values(store.data.players)
      .filter((p) => p.hunter)
      .sort((a, b) => hunter.power(b) - hunter.power(a))
      .slice(0, 10);
    return box('🏆', 'hunter leaderboard', list.length
      ? list.map((p, i) => `${i + 1}. ${p.name} · ${hunter.rankOf(p.level).name} · Lv${p.level} · ${hunter.power(p)} power`)
      : ['No hunters yet.']);
  });

  add(['allocate', 'addpoint', 'spend'], ({ store, sender, args }) => {
    const me = store.player(sender.id, sender.name);
    const r = hunter.allocate(me, args[0], args[1]);
    if (r.ok) store.save();
    return (r.ok ? '✅ ' : '❌ ') + r.msg;
  });

  add(['mana', 'mp'], ({ store, sender }) => {
    const me = store.player(sender.id, sender.name), h = hunter.hunterOf(me), s = hunter.stats(me);
    return box('🔵', 'mana', [
      `Mana pool: ${h.manaPool}`,
      `Combat MP: ${s.maxMp}`,
      `Affinity: ${h.affinity}`,
      `Mana Stones: ${h.stones} (upgrade skills with .upgradeskill)`,
    ]);
  });

  return { skipped };
}

module.exports = { addHunterCommands };
