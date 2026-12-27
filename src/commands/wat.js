'use strict';
// .wat / .watfriday / .friday: the weekly W.A.T. Friday event. Logic lives in src/game/wat.js.
const wat = require('../game/wat');

const dur = (ms) => {
  const m = Math.ceil(ms / 60000);
  if (m >= 1440) return `${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h`;
  if (m >= 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return `${m}m`;
};

function addWatCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });

  add(['wat', 'watfriday', 'friday'], (ctx) => {
    const now = ctx.now || Date.now();
    const live = wat.isWat(now);
    return [
      '🕕 *W.A.T. FRIDAY*',
      '',
      live ? '🟢 *LIVE NOW* — double XP is on!' : `⏳ Opens in *${dur(wat.untilWat(now))}*`,
      'Every Friday, 18:00-21:00 West Africa Time.',
      'Double XP for 3 hours.',
    ].join('\n');
  });

  return { skipped };
}

module.exports = { addWatCommands };
