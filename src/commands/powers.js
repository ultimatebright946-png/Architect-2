'use strict';
// Monarch and ruler powers, ported from the old bot's commands/powers.js. Each seat has four skills (the last is its ultimate).
// A skill is used in a duel (.pvp / .duel). Outside a duel the command explains that. The skills come from src/data/seat_skills.js.
// Only the seat's holder (or the hunter it possesses) can use a seat's skills.
const monarchs = require('../game/monarchs');
const seatSkills = require('../data/seat_skills');

let duelAct = null;      // set by commands/extra.js: (store, sender, action) => message | null (null when not in a duel)
function setDuelAct(fn) { duelAct = fn; }
function getDuelAct() { return duelAct; }

const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const isMonarchSeat = (seat) => /Monarch/.test(seat.title);
const allSkills = () => seatSkills.SEATS.flatMap((seat, i) => seat.skills.map((k) => ({ seat, seatNumber: i + 1, skill: k })));

function mySeatNumber(p) { return monarchs.seatNumberOf(p); }

function addPowerCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (ctx) => ctx.store.player(ctx.sender.id, ctx.sender.name);

  function useSkill(ctx, entry) {
    const p = me(ctx);
    if (mySeatNumber(p) !== entry.seatNumber) {
      return `🔒 *${entry.skill.name}* belongs to the ${entry.seat.title}. Only its holder can use it.`;
    }
    if (!duelAct) return 'Duels are not available right now.';
    const r = duelAct(ctx.store, ctx.sender, { type: 'seat', skill: entry.skill });
    if (r === null) return `⚔️ *${entry.skill.name}* needs an enemy. Start a duel (.pvp @player) and use it there.`;
    return r;
  }

  // ".apexgenesis" and friends: one command per skill, skipped if the name is already taken.
  allSkills().forEach((entry) => add([slug(entry.skill.name)], (ctx) => useSkill(ctx, entry)));

  // .power <name> and .usepower <name>
  add(['power', 'usepower'], (ctx) => {
    const p = me(ctx);
    const q = ctx.args.join(' ').trim();
    if (!q) {
      const seat = monarchs.seatSkillsOf(p);
      if (!seat) return '🔒 You hold no Monarch or Ruler seat, so you have no powers. See .powers.';
      return `👑 *YOUR POWERS* (${seat.title})\n` + seat.skills.map((k) => `• ${k.name}${k.ult ? ' ★' : ''}`).join('\n');
    }
    const entry = allSkills().find((e) => slug(e.skill.name) === slug(q) || slug(e.skill.name).startsWith(slug(q)) && slug(q).length >= 4);
    if (!entry) return '❌ No such power. See .powers.';
    return useSkill(ctx, entry);
  });

  // .powers [seat title]: every seat's skills, or the ones you hold. monarchpowers is the same list.
  add(['powers', 'monarchpowers'], (ctx) => {
    const p = me(ctx);
    const q = ctx.args.join(' ').trim().toLowerCase();
    const seats = q ? seatSkills.SEATS.filter((s) => s.title.toLowerCase().includes(q) || s.id === q)
      : (monarchs.seatSkillsOf(p) ? [monarchs.seatSkillsOf(p)] : seatSkills.SEATS);
    if (!seats.length) return 'No seat with that name. See .monarchs';
    return '👑 *MONARCH & RULER POWERS*\n\n' + seats.map((s) => `*${s.title}*\n` + s.skills.map((k) => `  • ${k.name}${k.ult ? ' ★ ult' : ''}`).join('\n')).join('\n\n');
  });

  const kindList = (monarch) => (ctx) => {
    const seats = seatSkills.SEATS.filter((s) => isMonarchSeat(s) === monarch);
    return `${monarch ? '🜲 *MONARCH SKILLS*' : '🜚 *RULER SKILLS*'}\n\n` + seats.map((s) => `▸ *${s.title}*\n` + s.skills.map((k) => `   • ${k.name}${k.ult ? ' ★' : ''}`).join('\n')).join('\n');
  };
  add(['monarchskills', 'mskills'], kindList(true));
  add(['rulerskills', 'rskills'], kindList(false));

  return { skipped };
}

module.exports = { addPowerCommands, getDuelAct, setDuelAct };
