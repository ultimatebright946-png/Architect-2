'use strict';
// Per-player counters that achievements and BTG rewards read from: hunt wins, duel wins, kills, bosses, dungeon clears.
function of(p) {
  p.record = p.record || { wins: 0, pvpWins: 0, kills: 0, bosses: 0, dungeons: 0, btgDay: '', btgToday: 0, claimDay: '', streak: 0 };
  return p.record;
}

function bump(p, key, n = 1) {
  const r = of(p);
  r[key] = (r[key] || 0) + n;
  return r[key];
}

module.exports = { of, bump };
