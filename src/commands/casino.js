'use strict';
// Casino and games ported from the old bot's commands/gamble.js, paid in BTG.
// Gambling works only inside the official gamble group: set GAMBLE_GC to that group's id (see .gcid).
// Names already in the table are reported in `skipped`. Blackjack actions are .bjhit / .bjstand / .bjdouble,
// because .hit and .stand already belong to battle and stand commands.
const pc = require('../game/playingcards');
const economy = require('../game/economy');
const ledger = require('../game/ledger');
const loans = require('../game/loans');
const fs = require('fs');
const path = require('path');
const outbox = require('../game/outbox');
const groupLinks = require('../game/group_links');

const MENU_IMAGE = path.join(__dirname, '..', '..', 'media', 'menu.jpg');

const P = '.';
const MIN = 1;
const MAX = () => Number(process.env.GAMBLE_MAX_BET || 100);
const TICKET = 5;
const DAY = 24 * 60 * 60 * 1000;

// The official gamble group's id, from GAMBLE_GC. Invite links are not read; use the id from .gcid.
function officialId() {
  const v = String(process.env.GAMBLE_GC || '').trim();
  if (/^[\d-]+@g\.us$/.test(v)) return v;
  if (/^[\d-]{10,}$/.test(v)) return `${v}@g.us`;
  return null;
}

function closedText() {
  if (!process.env.GAMBLE_GC) return '🎰 Gambling is closed. The owner has not set an official gamble group yet (GAMBLE_GC).';
  return '🚫 Gambling is only allowed in the *official gamble group*.';
}

const inOfficial = (ctx) => Boolean(ctx.chat) && ctx.chat === officialId();

// Sent when a game command is used anywhere but the official gamble group: menu.jpg, the group link, and a responsible-gambling note.
function gambleWarning() {
  const link = groupLinks.gambleLink();
  return [
    '🎰 *Gambling only works in the official gamble group.*',
    link ? `👉 Join and play there: ${link}` : '👉 The official gamble group link is not set yet. Ask the owner.',
    '',
    '⚠️ *Gamble responsibly*',
    '• Only bet what you can afford to lose.',
    '• Set a limit before you start, and stop when you reach it.',
    '• Never gamble to win back losses, or with borrowed money.',
    '• If it stops being fun, take a break. Check your balance with .balance.',
  ].join('\n');
}

function warnOutside(ctx) {
  const caption = gambleWarning();
  const message = fs.existsSync(MENU_IMAGE)
    ? { image: fs.readFileSync(MENU_IMAGE), caption }
    : { text: caption };
  outbox.later(Promise.resolve({ chat: ctx.chat, message }));
  return '';
}

function overdue(p) {
  const l = loans.state(p);
  return Boolean(l && Date.now() > l.due);
}

// Checks a stake. Returns the amount, or null after the reason is saved in `err`.
function stake(ctx, v, usage) {
  const p = ctx.store.player(ctx.sender.id, ctx.sender.name);
  if (overdue(p)) return { err: '⛔ Your loan is overdue. Repay it before gambling (.debt).' };
  const x = String(v || '').toLowerCase().replace(/[,_]/g, '');
  const n = x === 'all' ? Math.min(p.btg || 0, MAX()) : /^\d+$/.test(x) ? Number(x) : 0;
  if (!(n >= MIN) || n > MAX() || n > (p.btg || 0)) {
    return { err: `Use: ${P}${usage}\nBet ${MIN} to ${MAX()} BTG. You have ${p.btg || 0}.` };
  }
  return { n, p };
}

const pay = (p, n, note) => {
  if (n > 0) {
    p.btg = (p.btg || 0) + Math.floor(n);
    ledger.log(p, 'gamble', Math.floor(n), note);
  }
};

// A one-shot game: the stake leaves, and the payout (stake included) comes back.
function settle(ctx, p, bet, mult, name, text) {
  economy.spend(p, bet, 'gamble', `${name} bet`);
  const back = Math.floor(bet * mult);
  pay(p, back, `${name} payout`);
  ctx.store.save();
  const net = back - bet;
  return `${text}\n${net > 0 ? `✅ Won *${net}* BTG` : net < 0 ? `❌ Lost *${-net}* BTG` : '➖ Stake returned'}\n💰 ${p.btg || 0} BTG`;
}

const games = (p) => p.games || (p.games = {});

function addCasinoCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  // Every game command checks the gate first, then the stake.
  const game = (fn) => (ctx) => (inOfficial(ctx) ? fn(ctx) : warnOutside(ctx));
  const betOr = (ctx, usage, then) => {
    const s = stake(ctx, ctx.args[0], usage);
    if (s.err) return s.err;
    return then(s.n, s.p);
  };
  const me = (ctx) => ctx.store.player(ctx.sender.id, ctx.sender.name);

  add(['slots', 'gamble'], game((ctx) => betOr(ctx, 'slots 10', (bet, p) => {
    const S = ['🍒', '🔔', '💎', '⚔️', '🐝'];
    const r = [0, 1, 2].map(() => S[pc.rand(5)]);
    const m = r[0] === r[1] && r[1] === r[2] ? 5 : (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) ? 1.5 : 0;
    return settle(ctx, p, bet, m, 'Slots', `🎰 ${r.join(' ')}`);
  })));

  add(['coinflip', 'cf'], game((ctx) => {
    const side = /^h/i.test(ctx.args[1] || '') ? 'heads' : /^t/i.test(ctx.args[1] || '') ? 'tails' : null;
    if (!side) return `Use: ${P}coinflip 10 heads`;
    return betOr(ctx, 'coinflip 10 heads', (bet, p) => {
      const r = pc.rand(2) ? 'heads' : 'tails';
      return settle(ctx, p, bet, r === side ? 1.95 : 0, 'Coinflip', `🪙 *${r.toUpperCase()}* (you chose ${side})`);
    });
  }));

  add(['gdice', 'betdice'], game((ctx) => {
    const n = Number(ctx.args[1]);
    if (!(Number.isInteger(n) && n >= 1 && n <= 6)) return `Use: ${P}gdice 10 4`;
    return betOr(ctx, 'gdice 10 4', (bet, p) => {
      const r = 1 + pc.rand(6);
      return settle(ctx, p, bet, r === n ? 5.5 : 0, 'Dice', `🎲 Rolled *${r}* (you chose ${n})`);
    });
  }));

  const RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
  add(['roulette', 'rl'], game((ctx) => {
    const q = (ctx.args[1] || '').toLowerCase();
    const num = /^\d+$/.test(q) && Number(q) <= 36 ? Number(q) : null;
    if (num === null && !['red', 'black', 'even', 'odd', 'green'].includes(q)) return `Use: ${P}roulette 10 <red|black|even|odd|green|0-36>`;
    return betOr(ctx, 'roulette 10 red', (bet, p) => {
      const r = pc.rand(37);
      const col = r === 0 ? 'green' : RED.includes(r) ? 'red' : 'black';
      let m = 0;
      if (num !== null) m = r === num ? 36 : 0;
      else if (q === 'green') m = r === 0 ? 36 : 0;
      else if (q === 'red' || q === 'black') m = col === q ? 2 : 0;
      else m = r && (r % 2 === 0 ? 'even' : 'odd') === q ? 2 : 0;
      return settle(ctx, p, bet, m, 'Roulette', `🎡 *${r}* ${col === 'red' ? '🔴' : col === 'black' ? '⚫' : '🟢'}`);
    });
  }));

  add(['wheel', 'spin'], game((ctx) => betOr(ctx, 'wheel 10', (bet, p) => {
    const W = [0, 0, 0, 0.5, 0.5, 1, 1.5, 2, 3, 0];
    const m = W[pc.rand(W.length)];
    return settle(ctx, p, bet, m, 'Wheel', `🎡 The wheel stops on *x${m}*`);
  })));

  add(['crash'], game((ctx) => {
    const t = Number(String(ctx.args[1] || '').replace(/x/i, ''));
    if (!(t >= 1.1 && t <= 20)) return `Use: ${P}crash 10 2.5  (target 1.1 to 20)`;
    return betOr(ctx, 'crash 10 2.5', (bet, p) => {
      const at = Math.max(1, Math.floor(95 / (1 - pc.rand(1000000) / 1000000)) / 100);
      return settle(ctx, p, bet, at >= t ? t : 0, 'Crash', `🚀 Crashed at *x${at.toFixed(2)}* (your target x${t})`);
    });
  }));

  add(['horserace', 'horse'], game((ctx) => {
    const n = Number(ctx.args[1]);
    if (!(Number.isInteger(n) && n >= 1 && n <= 5)) return `Use: ${P}horserace 10 3  (horses 1 to 5)`;
    return betOr(ctx, 'horserace 10 3', (bet, p) => {
      const w = 1 + pc.rand(5);
      const track = [1, 2, 3, 4, 5].map((h) => `${h} ${h === w ? '🏁🐎' : '·'.repeat(1 + pc.rand(5)) + '🐎'}`).join('\n');
      return settle(ctx, p, bet, w === n ? 4.7 : 0, 'Horse race', `${track}\nHorse *${w}* wins!`);
    });
  }));

  add(['scratch'], game((ctx) => betOr(ctx, 'scratch 10', (bet, p) => {
    const x = pc.rand(100);
    const m = x < 1 ? 20 : x < 5 ? 5 : x < 20 ? 2 : x < 40 ? 1 : 0;
    const s = m === 20 ? '👑👑👑' : m === 5 ? '💎💎💎' : m === 2 ? '⚔️⚔️⚔️' : m === 1 ? '🪙🪙🪙' : '💀🪙⚔️';
    return settle(ctx, p, bet, m, 'Scratch', `🎟️ ${s}`);
  })));

  // ---------- blackjack ----------
  const bjView = (g, open) => `🃏 *BLACKJACK* (bet ${g.bet})\nDealer: ${open ? `${pc.hand(g.d)} = ${pc.total(g.d)}` : `${pc.show(g.d[0])} [??]`}\nYou: ${pc.hand(g.p)} = ${pc.total(g.p)}`;
  const bjMenu = `${P}bjhit · ${P}bjstand · ${P}bjdouble`;
  function bjEnd(ctx, p, g) {
    const pt = pc.total(g.p);
    if (pt <= 21) while (pc.total(g.d) < 17) g.d.push(g.deck.pop());
    const dt = pc.total(g.d);
    const natural = pt === 21 && g.p.length === 2;
    const dealerNatural = dt === 21 && g.d.length === 2;
    const back = pt > 21 ? 0
      : natural && !dealerNatural ? Math.floor(g.bet * 2.5)
        : dealerNatural && !natural ? 0
          : dt > 21 || pt > dt ? g.bet * 2
            : pt === dt ? g.bet : 0;
    delete games(p).bj;
    pay(p, back, 'Blackjack payout');
    ctx.store.save();
    return `${bjView(g, true)}\n\n${back > g.bet ? `✅ You win *${back - g.bet}* BTG` : back === g.bet ? '➖ Push, stake returned' : `❌ You lose *${g.bet}* BTG`}`;
  }
  add(['blackjack', 'bj'], game((ctx) => {
    const p = me(ctx);
    const old = games(p).bj;
    if (old) return `${bjView(old)}\n\n${bjMenu}`;
    return betOr(ctx, 'blackjack 10', (bet, pl) => {
      economy.spend(pl, bet, 'gamble', 'Blackjack bet');
      const deck = pc.deck();
      const g = { bet, deck, p: [deck.pop(), deck.pop()], d: [deck.pop(), deck.pop()] };
      games(pl).bj = g;
      ctx.store.save();
      if (pc.total(g.p) === 21 || pc.total(g.d) === 21) return bjEnd(ctx, pl, g);
      return `${bjView(g)}\n\n${bjMenu}`;
    });
  }));
  const withBj = (fn) => game((ctx) => {
    const p = me(ctx);
    const g = games(p).bj;
    return g ? fn(ctx, p, g) : `No hand running. Start with ${P}blackjack 10`;
  });
  add(['bjhit'], withBj((ctx, p, g) => {
    g.p.push(g.deck.pop());
    ctx.store.save();
    return pc.total(g.p) >= 21 ? bjEnd(ctx, p, g) : `${bjView(g)}\n\n${P}bjhit · ${P}bjstand`;
  }));
  add(['bjstand'], withBj((ctx, p, g) => bjEnd(ctx, p, g)));
  add(['bjdouble'], withBj((ctx, p, g) => {
    if (g.p.length !== 2) return 'You can only double on your first two cards.';
    if ((p.btg || 0) < g.bet) return `You need ${g.bet} more BTG to double.`;
    economy.spend(p, g.bet, 'gamble', 'Blackjack double');
    g.bet *= 2;
    g.p.push(g.deck.pop());
    return bjEnd(ctx, p, g);
  }));

  // ---------- high-low ----------
  const hlMenu = `${P}higher · ${P}lower · ${P}cashout`;
  function cashout(ctx, p) {
    const g = games(p).hl;
    if (!g) return 'Nothing to cash out.';
    if (!g.n) return 'Make at least one guess first.';
    delete games(p).hl;
    pay(p, g.pot, 'High-low cashout');
    ctx.store.save();
    return `💰 Cashed out *${g.pot}* BTG.`;
  }
  add(['highlow', 'hilo'], game((ctx) => {
    const p = me(ctx);
    const old = games(p).hl;
    if (old) return `🃏 Card: ${pc.show(old.card)} · pot ${old.pot}\n${hlMenu}`;
    return betOr(ctx, 'highlow 10', (bet, pl) => {
      economy.spend(pl, bet, 'gamble', 'High-low bet');
      const deck = pc.deck();
      const g = { pot: bet, bet, deck, card: deck.pop(), n: 0 };
      games(pl).hl = g;
      ctx.store.save();
      return `🃏 *HIGH OR LOW*\nCard: ${pc.show(g.card)}\nPot: ${g.pot}\n${P}higher or ${P}lower (a tie loses)`;
    });
  }));
  function guess(ctx, up) {
    const p = me(ctx);
    const g = games(p).hl;
    if (!g) return `Start with ${P}highlow 10`;
    const wins = g.deck.filter((x) => (up ? x.r > g.card.r : x.r < g.card.r)).length;
    if (!wins) return `No card left can be ${up ? 'higher' : 'lower'}. Choose the other one.`;
    const odds = g.deck.length / wins;
    const next = g.deck.pop();
    const ok = up ? next.r > g.card.r : next.r < g.card.r;
    if (!ok) {
      delete games(p).hl;
      ctx.store.save();
      return `🃏 ${pc.show(next)}\n❌ Wrong. You lost ${g.bet} BTG.`;
    }
    g.pot = Math.min(g.bet * 20, Math.floor(g.pot * odds * 0.95));
    g.card = next;
    g.n++;
    ctx.store.save();
    if (g.pot >= g.bet * 20 || g.deck.length < 2) return cashout(ctx, p);
    return `🃏 ${pc.show(next)} ✅\nPot: *${g.pot}*\n${hlMenu}`;
  }
  add(['higher'], game((ctx) => guess(ctx, true)));
  add(['lower'], game((ctx) => guess(ctx, false)));
  add(['cashout'], game((ctx) => cashout(ctx, me(ctx))));

  // ---------- draw poker ----------
  add(['poker'], game((ctx) => {
    const p = me(ctx);
    const old = games(p).pk;
    if (old) return `🃏 ${pc.hand(old.h)}\nKeep cards with ${P}hold 1 3 (or ${P}hold none)`;
    return betOr(ctx, 'poker 10', (bet, pl) => {
      economy.spend(pl, bet, 'gamble', 'Poker bet');
      const deck = pc.deck();
      const g = { bet, deck, h: deck.splice(0, 5) };
      games(pl).pk = g;
      ctx.store.save();
      return `🃏 *DRAW POKER* (bet ${bet})\n${pc.hand(g.h)}\n   1    2    3    4    5\n\nChoose the cards to keep: ${P}hold 1 3  (or ${P}hold none)`;
    });
  }));
  add(['hold'], game((ctx) => {
    const p = me(ctx);
    const g = games(p).pk;
    if (!g) return `Start with ${P}poker 10`;
    const a = ctx.args.join(' ').toLowerCase();
    if (!a) return `Use ${P}hold 1 3, ${P}hold all or ${P}hold none`;
    const keep = a === 'all' ? [1, 2, 3, 4, 5] : (a.match(/[1-5]/g) || []).map(Number);
    if (!keep.length && a !== 'none') return `Use ${P}hold 1 3, ${P}hold all or ${P}hold none`;
    g.h = g.h.map((x, i) => (keep.includes(i + 1) ? x : g.deck.pop()));
    const [name, m] = pc.poker(g.h);
    delete games(p).pk;
    pay(p, g.bet * m, 'Poker payout');
    ctx.store.save();
    return `🃏 ${pc.hand(g.h)}\n*${name}*\n${m ? `✅ Paid ${g.bet * m} BTG` : `❌ Lost ${g.bet} BTG`}`;
  }));

  // ---------- daily lottery: one shared pot, drawn once a day ----------
  function lotto(ctx) {
    const w = ctx.store.data;
    w.lottery = w.lottery || { t: {}, ends: Date.now() + DAY, last: null };
    const l = w.lottery;
    if (Date.now() < l.ends) return l;
    const ids = Object.keys(l.t);
    const all = ids.reduce((s, i) => s + l.t[i], 0);
    if (all) {
      let x = pc.rand(all);
      const win = ids.find((i) => (x -= l.t[i]) < 0);
      const u = w.players[win];
      const prize = Math.floor(all * TICKET * 0.9);
      if (u) {
        pay(u, prize, 'Lottery jackpot');
        l.last = { name: u.name, prize };
      }
    }
    l.t = {};
    l.ends = Date.now() + DAY;
    ctx.store.save();
    return l;
  }
  add(['lottery', 'lotto'], game((ctx) => {
    const l = lotto(ctx);
    const p = me(ctx);
    if ((ctx.args[0] || '').toLowerCase() === 'buy') {
      if (overdue(p)) return '⛔ Your loan is overdue.';
      const n = Math.floor(Number(ctx.args[1] || 1));
      if (!(n >= 1 && n <= 100)) return 'Buy 1 to 100 tickets.';
      if (!economy.spend(p, n * TICKET, 'gamble', 'Lottery tickets')) return `You need ${n * TICKET} BTG.`;
      l.t[p.id] = (l.t[p.id] || 0) + n;
      ctx.store.save();
    }
    const all = Object.values(l.t).reduce((s, x) => s + x, 0);
    return `🎫 *SYSTEM LOTTERY*\nPot: *${Math.floor(all * TICKET * 0.9)}* BTG\nYour tickets: ${l.t[p.id] || 0} of ${all}\nDraw in ${Math.ceil((l.ends - Date.now()) / 3600000)}h${l.last ? `\nLast winner: ${l.last.name} (${l.last.prize})` : ''}\n\n${P}lottery buy <n>  (${TICKET} BTG each)`;
  }));

  // ---------- where gambling is allowed ----------
  add(['gamblegc', 'casino'], (ctx) => (officialId()
    ? `🎰 ${inOfficial(ctx) ? '✅ You are in the official gamble group. Games are open here.' : 'Gambling works only in the official gamble group.'}\n\nGames: slots, coinflip, gdice, roulette, wheel, crash, horserace, scratch, blackjack, highlow, poker, lottery`
    : closedText()));
  add(['gcid'], (ctx) => (ctx.chat && ctx.chat.endsWith('@g.us') ? `🆔 This group id:\n${ctx.chat}\n\nTo make it the official gamble group set:\nGAMBLE_GC=${ctx.chat}` : 'Use this inside a group.'));

  return { skipped };
}

module.exports = { addCasinoCommands, officialId };
