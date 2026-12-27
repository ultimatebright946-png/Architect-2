'use strict';
// Economy commands ported from the old bot (Yul is now BTG): register, balance, daily, work, give,
// transactions, miners, shop, buy, inventory, use. Loans, repay, debt and rob wait for the cards group.
const economy = require('../game/economy');
const ledger = require('../game/ledger');
const btg = require('../game/btg');
const { CONSUMABLES } = require('../data/consumables');

function addEconomyCommands(table) {
  const skipped = [];
  const add = (names, fn) => names.forEach((n) => {
    if (table[n]) skipped.push(n);
    else table[n] = fn;
  });
  const me = (store, sender) => store.player(sender.id, sender.name);

  add(['register'], ({ store, sender, args }) => {
    const n = args.join(' ').replace(/[^\w \-]/g, '').trim().slice(0, 20);
    if (!n) return 'Use: .register YourName';
    const p = me(store, sender);
    p.name = n;
    store.save();
    return `✅ Name set to *${n}*`;
  });

  add(['balance', 'bal', 'wallet'], ({ store, sender }) => {
    const p = me(store, sender);
    return `💰 Wallet: *${p.btg || 0} BTG*\n🏦 Bank: *${require('../game/bank').balance(p)} BTG*\n💎 Gems: *${p.gems || 0}*\n🪙 Gold: *${p.coins || 0}*`;
  });

  add(['me'], (ctx) => (table.profile ? table.profile(ctx) : 'Use .profile'));

  add(['daily'], ({ store, sender, now }) => {
    const p = me(store, sender);
    const r = btg.claimDaily(p, now);
    store.save();
    if (!r.ok) return r.msg;
    return `🎁 *DAILY*\n+${r.amount} BTG\n🔥 Streak: ${r.streak}${r.bonus ? `\n🎉 Streak bonus +${r.bonus} BTG` : ''}`;
  });

  add(['work'], ({ store, sender, now }) => {
    const r = economy.work(me(store, sender), now);
    store.save();
    return r.msg;
  });

  // .give @player 5  (also: .pay, .send)
  add(['give', 'pay', 'send'], ({ store, sender, target, args, now }) => {
    if (!target) return 'Use: .give @player <amount>';
    const amount = parseInt(args[args.length - 1], 10);
    const r = economy.give(me(store, sender), store.player(target.id, target.name), amount, now);
    if (r.ok) store.save();
    return r.msg;
  });

  add(['transactions', 'tx', 'history', 'statement'], ({ store, sender, args }) => {
    const p = me(store, sender);
    const n = Math.max(1, Math.min(25, parseInt(args[0], 10) || 10));
    const list = (p.tx || []).slice(-n).reverse();
    if (!list.length) return '🧾 *TRANSACTIONS*\n\nNothing yet. Earn BTG with .daily, .work or .mine.';
    let inn = 0, out = 0;
    list.forEach((x) => { if (x.a > 0) inn += x.a; else out -= x.a; });
    return `🧾 *TRANSACTIONS* (last ${list.length})\n💰 Balance: *${p.btg || 0} BTG*\n➕ In: ${inn}   ➖ Out: ${out}\n\n` +
      list.map((x) => `${ledger.ICON[x.k] || '💱'} ${x.a === 0 ? '' : `*${x.a > 0 ? '+' : ''}${x.a}*  `}${x.n}\n    ${ledger.fmtTime(x.t)}  balance ${x.b}`).join('\n\n');
  });

  add(['miners', 'mine'], ({ store, sender, args, now }) => {
    const p = me(store, sender);
    const n = parseInt(args[0], 10);
    if (n) {
      const r = economy.startMiner(p, n, now);
      if (r.ok) store.save();
      return r.msg;
    }
    return `⛏️ *MINERS*\n\n${economy.minersText(p, now)}\n\n.mine <1-${economy.MINER_COUNT}> to start, .collect to pay out.`;
  });

  add(['collect'], ({ store, sender, now }) => {
    const r = economy.collect(me(store, sender), now);
    store.save();
    return r.msg;
  });

  add(['shop', 'store'], () => `🛒 *SHOP* (BTG)\n\n${CONSUMABLES.map((i) => `${i.emoji} *${i.name}* - ${i.btg} BTG\n   _${i.desc}_ [${i.id}]`).join('\n\n')}\n\nBuy: .buy <id>`);

  add(['buy'], ({ store, sender, args, now }) => {
    const r = economy.buy(me(store, sender), args[0], now);
    if (r.ok) store.save();
    return r.msg;
  });

  add(['inventory', 'inv', 'bag'], ({ store, sender }) => economy.inventoryText(me(store, sender)));

  add(['use'], ({ store, sender, args, now }) => {
    const r = economy.use(me(store, sender), args[0], now);
    if (r.ok) store.save();
    return r.msg;
  });

  return { skipped };
}

module.exports = { addEconomyCommands };
