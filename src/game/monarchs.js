'use strict';
// Monarch and ruler seats (universes 1-22). One holder per seat. A holder can possess hunters as vessels.
// Vessels are permanent until the seat's holder (or the owner) releases them.
const { SEAT_TITLES } = require('../data/universes');
const { SEATS } = require('../data/seat_skills');

const MAX_SEAT = SEAT_TITLES.length;
const isSeat = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_SEAT;
const all = (store) => Object.values(store.data.players);

const holderOf = (store, n) => all(store).find((p) => p.seat === n) || null;

// Give a seat to a player. The previous holder loses it, so a seat never has two holders.
function appoint(store, n, player) {
  if (!isSeat(n)) return { ok: false, msg: `Seats run 1-${MAX_SEAT}.` };
  all(store).forEach((p) => { if (p.seat === n) p.seat = null; });
  player.seat = n;
  return { ok: true, msg: `${player.name} now holds ${SEAT_TITLES[n - 1]}.` };
}

// The seat a player's skills come from: their own seat, or the seat that possesses them.
function seatNumberOf(p) {
  return p.seat || (p.vessel && p.vessel.seat) || null;
}

// Seat skills for a player, or null. Seat numbers 1-22 match the order of SEATS.
function seatSkillsOf(p) {
  const n = seatNumberOf(p);
  return isSeat(n) ? SEATS[n - 1] : null;
}

// Only the seat's holder or the owner may possess or release on that seat.
function canCommand(store, actor, n, isOwner) {
  return isOwner || (holderOf(store, n) && holderOf(store, n).id === actor.id);
}

function possess(store, actor, target, isOwner, n) {
  const seat = n || actor.seat;
  if (!isSeat(seat)) return { ok: false, msg: 'You hold no seat.' };
  if (!canCommand(store, actor, seat, isOwner)) return { ok: false, msg: `Only the holder of ${SEAT_TITLES[seat - 1]} can possess.` };
  if (target.id === actor.id) return { ok: false, msg: 'You cannot possess yourself.' };
  if (target.seat) return { ok: false, msg: `${target.name} holds a seat and cannot be possessed.` };
  if (target.vessel) return { ok: false, msg: `${target.name} is already possessed.` };
  if (target.possessedOnce) return { ok: false, msg: `${target.name} was possessed before and cannot be taken again.` };
  target.vessel = { seat, since: Date.now() };
  target.possessedOnce = true;
  return { ok: true, msg: `${target.name} is now a vessel of ${SEAT_TITLES[seat - 1]} until released.` };
}

function release(store, actor, target, isOwner) {
  if (!target.vessel) return { ok: false, msg: `${target.name} is not possessed.` };
  if (!canCommand(store, actor, target.vessel.seat, isOwner)) {
    return { ok: false, msg: `Only the holder of ${SEAT_TITLES[target.vessel.seat - 1]} can release them.` };
  }
  const seat = target.vessel.seat;
  delete target.vessel;
  return { ok: true, msg: `${target.name} is released from ${SEAT_TITLES[seat - 1]}.` };
}

const vessels = (store) => all(store).filter((p) => p.vessel);

module.exports = { MAX_SEAT, isSeat, holderOf, appoint, seatNumberOf, seatSkillsOf, possess, release, vessels, SEAT_TITLES };
