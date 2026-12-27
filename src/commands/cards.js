'use strict';
// Card and loan commands ported from the old bot: cards, cardpack, carddaily, claim, cardinfo, sellcard, givecard,
// cardtop, loan, repay, debt, rob. The old card-spawn timer in chat is not ported yet; .spawncard is owner-only.
const cards = require('../game/cards');
const loans = require('../game/loans');
const rob = require('../game/rob');
const ledger = require('../game/ledger');

function addCardCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (store, sender) => store.player(sender.id, sender.name);
  const who = (store, target) => (target ? store.player(target.id, target.name) : null);

  add(['cards', 'mycards'], ({ store, sender, target, args }) => {
    const p = target ? who(store, target) : me(store, sender);
    const list = cards.owned(p).sort((a, b) => Object.keys(cards.RARITY).indexOf(b.card.rarity) - Object.keys(cards.RARITY).indexOf(a.card.rarity));
    const page = Math.max(1, parseInt(args.find((a) => /^\d{1,2}$/.test(a)), 10) || 1);
    const pages = Math.max(1, Math.ceil(list.length / 20));
    const rows = list.slice((page - 1) * 20, page * 20).map((x) => cards.label(x.card) + (x.n > 1 ? ` x${x.n}` : ''));
    return `🃏 *${p.name}'s cards* (${list.length}/${cards.CARDS.length})\nValue: ${cards.worth(p)} BTG\n\n` +
      (list.length ? `${rows.join('\n')}\n\nPage ${page}/${pages}` : 'No cards yet. Try .carddaily or .cardpack');
  });

  add(['cardpack', 'buypack'], ({ store, sender, now }) => {
    const p = me(store, sender);
    if (!require('../game/economy').spend(p, cards.PACK.price, 'shop', 'Card pack', now)) {
      return `A pack costs ${cards.PACK.price} BTG. You have ${p.btg || 0}.`;
    }
    const got = [];
    for (let i = 0; i < cards.PACK.size; i++) { const c = cards.random(); cards.give(p, c); got.push(c); }
    store.save();
    return `📦 *PACK OPENED*\n${got.map(cards.label).join('\n')}`;
  });

  add(['carddaily', 'freecard'], ({ store, sender, now }) => {
    const r = cards.daily(me(store, sender), now);
    if (r.ok) store.save();
    return r.ok ? `🎁 Free card: ${cards.label(r.card)}` : `⏳ ${r.msg}`;
  });

  // .claim <code>: claim a wild card the owner has spawned (valid for five minutes).
  add(['claim'], ({ store, sender, args, now, chat }) => {
    const r = cards.claim(me(store, sender), args[0], chat, now);
    if (r.ok) store.save();
    return r.ok ? `🃏 You claimed ${cards.label(r.card)}.` : `❌ ${r.msg}`;
  });

  add(['cardinfo', 'card'], ({ store, sender, args }) => {
    const c = cards.find(args.join(' '));
    if (!c) return 'Use: .cardinfo <id or name>';
    const p = me(store, sender);
    return `🃏 ${cards.label(c)}\nType: ${c.kind}\nRarity: ${c.rarity}\nSells for: ${cards.RARITY[c.rarity].value} BTG\nYou own: ${cards.deckOf(p)[c.id] || 0}`;
  });

  add(['sellcard'], ({ store, sender, args }) => {
    const a = args.slice();
    const last = a[a.length - 1];
    const n = a.length > 1 && /^(\d+|all)$/i.test(last) ? (a.pop().toLowerCase()) : 1;
    const r = cards.sell(me(store, sender), a.join(' '), n);
    if (!r.ok) return `❌ ${r.msg}`;
    const p = me(store, sender);
    p.btg = (p.btg || 0) + r.amount;
    require('../game/ledger').log(p, 'shop', r.amount, `Sold ${r.count} x ${r.card.name}`);
    store.save();
    return `✅ Sold ${r.count} x ${r.card.name} for ${r.amount} BTG.`;
  });

  add(['givecard'], ({ store, sender, target, args }) => {
    if (!target) return 'Use: .givecard @player <card id>';
    const from = me(store, sender);
    const why = loans.blocked(from);
    if (why) return `❌ ${why}`;
    const r = cards.transfer(from, who(store, target), args.filter((a) => !a.startsWith('@')).join(' '));
    if (r.ok) store.save();
    return r.ok ? `🎁 Gave ${cards.label(r.card)} to ${target.name}.` : `❌ ${r.msg}`;
  });

  add(['cardtop'], ({ store }) => {
    const rows = Object.values(store.data.players)
      .filter((p) => p.deck && !p.creator)
      .map((p) => ({ p, v: cards.worth(p) }))
      .filter((x) => x.v > 0)
      .sort((a, b) => b.v - a.v)
      .slice(0, 10);
    return `🏆 *TOP COLLECTORS*\n${rows.length ? rows.map((x, i) => `${i + 1}. ${x.p.name} · ${x.v} BTG`).join('\n') : 'Nobody has cards yet.'}`;
  });

  add(['loan', 'borrow'], ({ store, sender, args, now }) => {
    const p = me(store, sender);
    const sub = String(args[0] || '').toLowerCase();
    if (sub === 'request') {
      const r = loans.take(p, args[1], args[2], now);
      if (r.ok) store.save();
      return `${r.ok ? '✅ ' : '❌ '}${r.msg}`;
    }
    if (sub === 'repay') { const r = loans.repay(p, args[1], now); if (r.ok) store.save(); return `${r.ok ? '✅ ' : '❌ '}${r.msg}`; }
    if (sub === 'status') return loans.status(p, now);
    if (sub === 'cards') return loans.cardList(p);
    return loans.menu('.');
  });

  add(['repay', 'payloan'], ({ store, sender, args, now }) => {
    const r = loans.repay(me(store, sender), args[0], now);
    if (r.ok) store.save();
    return `${r.ok ? '✅ ' : '❌ '}${r.msg}`;
  });

  add(['debt', 'myloan'], ({ store, sender, now }) => loans.status(me(store, sender), now));

  add(['rob'], ({ store, sender, target, now, rng }) => {
    const thief = me(store, sender);
    const victim = target ? who(store, target) : null;
    const r = rob.rob(thief, victim, rng || Math.random, now);
    if (r.ok || r.msg) store.save();
    return r.msg;
  });

  // Owner-only: spawn a wild card. Anyone can claim it with .claim <code> within five minutes.
  add(['spawncard'], ({ isOwner, args, store, now, chat }) => {
    if (!isOwner) return '🔒 Only the Creator can spawn cards.';
    const { code, card } = cards.spawn(chat || null, args[0], now);
    store.save();
    return `🃏 *A wild card appeared!*\n${cards.label(card)}\nFirst to send .claim ${code} keeps it. Five minutes.`;
  });

  return { skipped };
}

module.exports = { addCardCommands, ledger };
