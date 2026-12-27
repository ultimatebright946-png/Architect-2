'use strict';
// W.A.T. Friday: every Friday 18:00-21:00 West Africa Time (UTC+1). Double XP while it is live.
// Ported from the old bot's lib/extra.js. The gate part of the old event is not in the new bot yet.
const HOUR = 3600000;

// The West Africa calendar date and hour for a moment.
function wat(now = Date.now()) {
  const d = new Date(now + HOUR);
  return { day: d.getUTCDay(), hour: d.getUTCHours(), key: d.toISOString().slice(0, 10) };
}

const isWat = (now = Date.now()) => {
  const t = wat(now);
  return t.day === 5 && t.hour >= 18 && t.hour < 21;
};

// Milliseconds until the next live window opens. Zero if it is live now, or none is found within 8 days.
function untilWat(now = Date.now()) {
  if (isWat(now)) return 0;
  for (let i = 1; i <= 8 * 24; i++) {
    const hourStart = Math.floor((now + HOUR) / HOUR) * HOUR - HOUR + i * HOUR;
    if (isWat(hourStart)) return Math.max(0, hourStart - now);
  }
  return 0;
}

const xpMultiplier = (now = Date.now()) => (isWat(now) ? 2 : 1);

module.exports = { wat, isWat, untilWat, xpMultiplier };
