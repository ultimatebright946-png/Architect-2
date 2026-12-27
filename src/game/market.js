'use strict';
// Weapon offers between hunters, ported from the old bot's lib/market.js. An offer lasts 10 minutes. Weapons can be sold to the System
// too (see dungeons.weaponValue). Offers are kept in memory, so they are lost on restart.
const dungeons = require('./dungeons');

const OFFER_MS = 10 * 60 * 1000;
const offers = new Map(); // buyer id -> { seller, weapon, price, until }

function sellToSystem(seller, q) {
  const found = dungeons.findOwnedWeapon(seller, q);
  if (!found) return { ok: false, msg: 'You do not own that weapon. See .weapons' };
  const value = dungeons.weaponValue(found.w);
  dungeons.removeWeapon(seller, found.w.id);
  seller.coins = (seller.coins || 0) + value;
  return { ok: true, msg: `Sold ${found.w.name} to the System for ${value} Gold.` };
}

function offer(seller, buyer, q, price) {
  const found = dungeons.findOwnedWeapon(seller, q);
  if (!found) return { ok: false, msg: 'You do not own a weapon by that name.' };
  if (seller.id === buyer.id) return { ok: false, msg: 'That is you.' };
  const amount = Math.floor(Number(price));
  if (!(amount >= 1 && amount <= 1e9)) return { ok: false, msg: 'Enter a price.' };
  offers.set(buyer.id, { seller: seller.id, weapon: found.w.id, price: amount, until: Date.now() + OFFER_MS });
  return { ok: true, msg: `Offered ${found.w.name} to ${buyer.name} for ${amount} Gold. They have 10 minutes to .buyweapon.` };
}

function accept(store, buyer) {
  const o = offers.get(buyer.id);
  if (!o || o.until < Date.now()) return { ok: false, msg: 'You have no open weapon offer.' };
  offers.delete(buyer.id);
  const seller = store.data.players[o.seller];
  const found = seller && dungeons.findOwnedWeapon(seller, o.weapon);
  if (!found) return { ok: false, msg: 'The seller no longer has that weapon.' };
  if (dungeons.findOwnedWeapon(buyer, o.weapon)) return { ok: false, msg: `You already own ${found.w.name}.` };
  if ((buyer.coins || 0) < o.price) return { ok: false, msg: `You need ${o.price} Gold. You have ${buyer.coins || 0}.` };
  buyer.coins -= o.price;
  seller.coins = (seller.coins || 0) + o.price;
  dungeons.removeWeapon(seller, o.weapon);
  dungeons.addWeapon(buyer, found.w);
  return { ok: true, msg: `You bought ${found.w.name} for ${o.price} Gold.` };
}

function refuse(buyer) {
  if (!offers.has(buyer.id)) return { ok: false, msg: 'You have no open weapon offer.' };
  offers.delete(buyer.id);
  return { ok: true, msg: 'Offer refused.' };
}

function _reset() { offers.clear(); }

module.exports = { sellToSystem, offer, accept, refuse, _reset, OFFER_MS };
