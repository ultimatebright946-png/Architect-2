// Christmas and New Year event. Runs 25 Dec to 1 Jan in Lagos time. One gift per player per year.
const GIFT = { coins: 500, gems: 5 };

function lagosDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(now);
  const get = (t) => Number(parts.find((p) => p.type === t).value);
  return { year: get('year'), month: get('month'), day: get('day') };
}

function eventActive(now = new Date()) {
  const { month, day } = lagosDate(now);
  return (month === 12 && day >= 25) || (month === 1 && day === 1);
}

// Returns the gift, or null if the event is off or already claimed this event year.
function claimGift(player, now = new Date()) {
  if (!eventActive(now)) return null;
  const { year } = lagosDate(now);
  if (player.giftYear === year) return null;
  player.giftYear = year;
  player.coins = (player.coins || 0) + GIFT.coins;
  player.gems = (player.gems || 0) + GIFT.gems;
  return GIFT;
}

module.exports = { GIFT, lagosDate, eventActive, claimGift };
