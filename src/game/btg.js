'use strict';
// Ways to earn BTG besides buying it. Play rewards share a daily cap so BTG cannot be farmed.
// Days follow Lagos time (UTC+1), where the game is run.
const records = require('./records');
const ledger = require('./ledger');
const loans = require('./loans');

const PLAY_DAILY_CAP = 5;        // BTG a player can earn from play each day (hunt wins, duel wins, dungeons)
const DAILY_CLAIM = 1;           // .claimbtg pays this each day
const STREAK_BONUS = 3;          // extra BTG on every seventh day in a row
const DAY_MS = 24 * 60 * 60 * 1000;

const lagosDay = (now) => new Date(now + 3600000).toISOString().slice(0, 10);

// Earn BTG from play. Returns how much was actually paid after the daily cap.
function earnFromPlay(p, amount, now = Date.now()) {
  const r = records.of(p);
  const today = lagosDay(now);
  if (r.btgDay !== today) { r.btgDay = today; r.btgToday = 0; }
  const paid = Math.max(0, Math.min(amount, PLAY_DAILY_CAP - r.btgToday));
  if (!paid) return 0;
  r.btgToday += paid;
  const cut = loans.skim(p, paid, now);         // half goes to any open loan
  p.btg = (p.btg || 0) + paid - cut;
  ledger.log(p, 'play', paid - cut, 'Play reward', now);
  return paid;
}

// Uncapped grant, for achievements and the daily claim.
function grant(p, amount, kind = 'reward', note = 'Reward', now = Date.now()) {
  p.btg = (p.btg || 0) + amount;
  ledger.log(p, kind, amount, note, now);
  return amount;
}

// .claimbtg: once per Lagos day. Seven days in a row adds the streak bonus.
function claimDaily(p, now = Date.now()) {
  const r = records.of(p);
  const today = lagosDay(now);
  if (r.claimDay === today) return { ok: false, msg: 'You already claimed today. Come back tomorrow.' };
  const yesterday = lagosDay(now - DAY_MS);
  r.streak = r.claimDay === yesterday ? r.streak + 1 : 1;
  r.claimDay = today;
  const bonus = r.streak % 7 === 0 ? STREAK_BONUS : 0;
  const amount = grant(p, DAILY_CLAIM + bonus, 'claim', `Daily claim, day ${r.streak}`, now);
  return { ok: true, amount, streak: r.streak, bonus };
}

const WAYS = [
  `🎁 .claimbtg - ${DAILY_CLAIM} BTG a day; a 7-day streak adds ${STREAK_BONUS} more.`,
  `🗡️ Hunt wins - 1 BTG every 10 wins.`,
  `⚔️ Duel wins - 1 BTG each.`,
  `🏆 Achievements - 1 to 5 BTG each, once per achievement.`,
  `_Play rewards (hunts, duels) stop at ${PLAY_DAILY_CAP} BTG a day._`,
];

module.exports = { earnFromPlay, grant, claimDaily, PLAY_DAILY_CAP, DAILY_CLAIM, STREAK_BONUS, WAYS, lagosDay };
