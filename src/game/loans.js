'use strict';
// System loans, staked on a card from your deck. The card's rarity sets its loan tier, and the card is locked until the
// loan is repaid in full. One loan at a time. Limits and rates are in BTG (the old bot used Yul).
// Late: a 5% fee per day after the due date, for ten days at most. While in debt, half of your play earnings go to the debt,
// and you cannot send BTG or cards to others.
const cards = require('./cards');
const ledger = require('./ledger');

const HOUR = 60 * 60 * 1000, DAY = 24 * HOUR;
const TIERS = {
  1: { max: 10, rate: 0.05, days: 1 },
  2: { max: 20, rate: 0.06, days: 2 },
  3: { max: 35, rate: 0.08, days: 3 },
  4: { max: 60, rate: 0.10, days: 7 },
  5: { max: 90, rate: 0.12, days: 10 },
  6: { max: 130, rate: 0.13, days: 12 },
  S: { max: 200, rate: 0.15, days: 21 },
};
const TIER_OF = { common: '1', uncommon: '2', rare: '3', epic: '4', legendary: '5', mythic: '6' };
const tierOf = (card) => (card.kind === 'Ruler' ? 'S' : TIER_OF[card.rarity]);
const CFG = { MIN: 1, LATE: 0.05, LATE_DAYS: 10, COOLDOWN: HOUR };

function stakeable(p) {
  return cards.owned(p).filter((x) => tierOf(x.card))
    .map((x) => ({ card: x.card, tier: tierOf(x.card) }))
    .sort((a, b) => (Number(a.tier) || 99) - (Number(b.tier) || 99) || a.card.name.localeCompare(b.card.name));
}

// Adds late fees when a loan is overdue. Returns the open loan, or null.
function state(p, now = Date.now()) {
  const l = p.loan;
  if (!l) return null;
  const days = Math.min(CFG.LATE_DAYS, Math.max(0, Math.floor((now - l.due) / DAY)));
  if (days > (l.late || 0)) {
    l.owed += Math.ceil(l.base * CFG.LATE * (days - (l.late || 0)));
    l.late = days;
  }
  return l;
}

function take(p, amount, index, now = Date.now()) {
  if (state(p, now)) return { ok: false, msg: 'Repay your current loan first (.loan repay).' };
  const wait = (p.loanAt || 0) + CFG.COOLDOWN - now;
  if (wait > 0) return { ok: false, msg: `The System needs ${Math.ceil(wait / 60000)} more minutes before lending again.` };
  const list = stakeable(p);
  const pick = list[Number(index) - 1];
  if (!pick) return { ok: false, msg: list.length ? `Choose a card index from .loan cards (1 to ${list.length}).` : 'You have no card to stake. Get one with .carddaily or .cardpack.' };
  const T = TIERS[pick.tier];
  const n = String(amount || '').toLowerCase() === 'max' ? T.max : Math.floor(Number(String(amount || '').replace(/[,_]/g, '')));
  if (!(n >= CFG.MIN) || n > T.max) return { ok: false, msg: `A tier ${pick.tier} card lends ${CFG.MIN} to ${T.max} BTG.` };
  const owed = Math.ceil(n * (1 + T.rate));
  cards.remove(p, pick.card, 1);
  p.loan = { base: n, owed, at: now, due: now + T.days * DAY, late: 0, tier: pick.tier, card: pick.card.id };
  p.btg = (p.btg || 0) + n;
  ledger.log(p, 'loan', n, `Loan from the System (tier ${pick.tier})`, now);
  return { ok: true, msg: `Staked ${pick.card.name} (tier ${pick.tier}) and borrowed ${n} BTG. Repay ${owed} within ${T.days} day(s) with .loan repay` };
}

// Pays part of the loan from the wallet. The staked card returns when the debt reaches zero.
function repay(p, v, now = Date.now()) {
  const l = state(p, now);
  if (!l) return { ok: false, msg: 'You have no loan.' };
  const raw = String(v || 'all').toLowerCase();
  let n = raw === 'all' ? Math.min(l.owed, p.btg || 0) : Math.floor(Number(raw.replace(/[,_]/g, '')));
  if (!(n >= 1)) return { ok: false, msg: `Nothing to repay with. You have ${p.btg || 0} BTG. Use .loan repay <amount|all>` };
  n = Math.min(n, l.owed);
  if (n > (p.btg || 0)) return { ok: false, msg: `You only have ${p.btg || 0} BTG in your wallet.` };
  p.btg -= n;
  ledger.log(p, 'repay', -n, 'Loan repayment', now);
  const left = settle(p, n, now);
  return { ok: true, msg: `Repaid ${n} BTG. ${left ? `Still owed: ${left}.` : 'Debt cleared. Your card is back in your deck.'}` };
}

function settle(p, n, now = Date.now()) {
  const l = p.loan;
  l.owed -= n;
  if (l.owed > 0) return l.owed;
  cards.give(p, cards.BY[l.card], 1);
  delete p.loan;
  p.loanAt = now;
  return 0;
}

// Half of play earnings go to the debt while a loan is open. Returns the amount taken.
function skim(p, earned, now = Date.now()) {
  if (!p.loan || earned <= 0) return 0;
  const l = state(p, now);
  const cut = Math.min(l.owed, Math.ceil(earned / 2));
  if (cut > 0) {
    ledger.log(p, 'debt', -cut, 'Earnings go to your loan', now);
    settle(p, cut, now);
  }
  return cut;
}

const blocked = (p, now = Date.now()) => (state(p, now) ? 'Repay your loan first (.loan repay). You cannot move BTG or cards to others while in debt.' : null);

function status(p, now = Date.now()) {
  const l = state(p, now);
  if (!l) return '✅ You have no active loan. Use .loan request <amount> <card index>';
  const left = l.due - now;
  const name = cards.BY[l.card] ? cards.BY[l.card].name : 'a card';
  return `🧾 *YOUR LOAN*\nTier ${l.tier} · staked ${name}\nBorrowed: *${l.base}* BTG\nOwed: *${l.owed}* BTG\n` +
    (left > 0 ? `⏳ Due in ${Math.ceil(left / HOUR)}h` : `⚠️ OVERDUE by ${Math.ceil(-left / HOUR)}h (late fees apply)`) + '\n.loan repay';
}

function cardList(p) {
  const list = stakeable(p);
  if (!list.length) return 'You have no card that can be staked. Get one with .carddaily or .cardpack.';
  return `🃏 *STAKEABLE CARDS*\n${list.map((x, i) => `${i + 1}. ${cards.label(x.card)} → tier ${x.tier}`).join('\n')}`;
}

function menu(P) {
  return `💸 *Loan Command Usage*\n• .loan request <amount> <card index> — borrow against a staked card\n• .loan repay — repay your loan\n• .loan status — see your loan\n• .loan cards — list the cards you can stake\n\n*Limits per tier (BTG)*\n${Object.keys(TIERS).map((t) => `• Tier ${t}: up to ${TIERS[t].max} | ${TIERS[t].rate * 100}% over ${TIERS[t].days} day(s)`).join('\n')}`.replace(/\.loan/g, `${P}loan`);
}

module.exports = { TIERS, CFG, stakeable, state, take, repay, settle, skim, blocked, status, cardList, menu };
