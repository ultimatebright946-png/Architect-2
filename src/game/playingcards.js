'use strict';
// Playing cards for blackjack, high-low and draw poker. Ranks run 2 to 14 (14 is an ace). Suits are 0 to 3.
// Named playingcards.js so it does not clash with src/game/cards.js, which is the card-collection game.

const SUITS = ['♠', '♥', '♦', '♣'];
const LABEL = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };

const rand = (n) => Math.floor(Math.random() * n);

// A shuffled 52-card deck. Cards are popped from the end.
function deck() {
  const d = [];
  for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) d.push({ r, s });
  for (let i = d.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

const show = (c) => `${LABEL[c.r] || c.r}${SUITS[c.s]}`;
const hand = (h) => h.map(show).join(' ');

// Blackjack total: aces count 11 and drop to 1 when the hand would bust.
function total(h) {
  let t = 0;
  let aces = 0;
  for (const c of h) {
    if (c.r === 14) {
      aces++;
      t += 11;
    } else t += Math.min(10, c.r);
  }
  while (t > 21 && aces) {
    t -= 10;
    aces--;
  }
  return t;
}

// Five-card draw poker. Returns the name of the hand and its payout multiple.
function poker(h) {
  const ranks = h.map((c) => c.r).sort((a, b) => a - b);
  const count = {};
  for (const r of ranks) count[r] = (count[r] || 0) + 1;
  const groups = Object.values(count).sort((a, b) => b - a);
  const flush = h.every((c) => c.s === h[0].s);
  const wheel = ranks.join() === '2,3,4,5,14';
  const straight = groups.length === 5 && (ranks[4] - ranks[0] === 4 || wheel);
  if (straight && flush) return ranks[0] === 10 ? ['Royal Flush', 250] : ['Straight Flush', 50];
  if (groups[0] === 4) return ['Four of a Kind', 25];
  if (groups[0] === 3 && groups[1] === 2) return ['Full House', 9];
  if (flush) return ['Flush', 6];
  if (straight) return ['Straight', 4];
  if (groups[0] === 3) return ['Three of a Kind', 3];
  if (groups[0] === 2 && groups[1] === 2) return ['Two Pair', 2];
  if (Object.keys(count).some((k) => count[k] === 2 && Number(k) >= 11)) return ['Jacks or Better', 1];
  return ['Nothing', 0];
}

module.exports = { deck, show, hand, total, poker, rand };
