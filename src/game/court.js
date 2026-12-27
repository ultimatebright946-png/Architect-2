'use strict';
// Court roles and who may moderate, ported from the old bot's lib/roles.js. Roles are stored on the player:
//   King: the owner number (OWNER_NUMBER) and the Second Throne (store.data.secondThrone). Owner only.
//   Queen: p.queen === true, set by the owner. Can moderate unless exiled.
//   Monarch / Ruler: any player holding a seat (p.seat, see src/game/monarchs.js). Can moderate unless exiled.
//   Titles for everyone else: p.rankTitle (noble, knight, citizen, peasant). Exiled: p.exiled === true.
const monarchs = require('./monarchs');

const ORDER = ['king', 'queen', 'moderator', 'noble', 'knight', 'citizen', 'peasant', 'exiled'];
const TITLES = {
  king: { title: 'King', icon: '👑', desc: 'The Creator (owner). Ultimate authority over the universe.' },
  queen: { title: 'Queen', icon: '👸', desc: 'Chosen by the King. Stands above the Monarchs and Rulers in court.' },
  moderator: { title: 'Monarch', icon: '🜲', desc: 'A Monarch or Ruler (moderator). Can revive the fallen.' },
  noble: { title: 'Elite Hunter', icon: '🏰', desc: 'A recognised elite of the Hunter Association.' },
  knight: { title: 'Hunter', icon: '⚔️', desc: 'A licensed hunter.' },
  citizen: { title: 'Citizen', icon: '🏺', desc: 'A full member of the kingdom.' },
  peasant: { title: 'Awakened', icon: '🌾', desc: 'The default rank of a new player.' },
  exiled: { title: 'Exiled', icon: '⛓️', desc: 'Removed from the kingdom; access is suspended.' },
};
const RANK_TITLES = ['noble', 'knight', 'citizen', 'peasant'];

const digits = (s) => String(s || '').replace(/\D/g, '');
const ownerNumbers = () => String(process.env.OWNER_NUMBER || '').split(',').map(digits).filter(Boolean);
const queenNumber = () => digits(process.env.QUEEN_NUMBER);

// The real Creator, by WhatsApp number.
function isRealCreatorId(id) {
  return ownerNumbers().includes(digits(String(id || '').split('@')[0]));
}
function isSecondThrone(store, p) {
  return Boolean(p && store.data.secondThrone && store.data.secondThrone === p.id);
}
// King: the real Creator or whoever holds the Second Throne.
function isKing(store, p) {
  return Boolean(p) && (isRealCreatorId(p.id) || isSecondThrone(store, p));
}
function isQueen(p) {
  if (!p || p.exiled) return false;
  return p.queen === true || (Boolean(queenNumber()) && digits(String(p.id).split('@')[0]) === queenNumber());
}
const isMonarch = (p) => Boolean(p && p.seat);
const isExiled = (p) => Boolean(p && p.exiled === true);

function keyOf(store, p) {
  if (isKing(store, p)) return 'king';
  if (isExiled(p)) return 'exiled';
  if (isQueen(p)) return 'queen';
  if (isMonarch(p)) return 'moderator';
  const k = String((p && p.rankTitle) || 'peasant').toLowerCase();
  return RANK_TITLES.includes(k) ? k : 'peasant';
}
const info = (store, p) => ({ key: keyOf(store, p), ...TITLES[keyOf(store, p)] });
const hierarchy = () => ORDER.map((k) => TITLES[k]);

// Actor may moderate: King, Queen or Monarch, and not exiled.
function canModerate(store, actor, actorIsOwner) {
  if (!actor) return false;
  if (actorIsOwner || isKing(store, actor)) return true;
  return (isQueen(actor) || isMonarch(actor)) && !isExiled(actor);
}

function canPunish(store, actor, actorIsOwner, target) {
  if (!canModerate(store, actor, actorIsOwner) || !target || isKing(store, target)) return false;
  if (target.id === actor.id) return false;
  const actorKing = actorIsOwner || isKing(store, actor);
  if (!actorKing && (isQueen(target) || (isMonarch(target) && !isQueen(actor)))) return false;
  return true;
}

function record(p, action, by, reason) {
  if (!Array.isArray(p.modHistory)) p.modHistory = [];
  p.modHistory.push({ action, by: (by && by.id) || 'system', reason: String(reason || '').slice(0, 180), at: Date.now() });
  if (p.modHistory.length > 30) p.modHistory.splice(0, p.modHistory.length - 30);
}

// Crowns a queen (one at a time). target null clears the throne.
function setQueen(store, target, actor) {
  if (target && (isKing(store, target) || isExiled(target))) return { ok: false, msg: 'That player cannot be crowned Queen.' };
  Object.values(store.data.players).forEach((p) => { if (p.queen) { delete p.queen; record(p, 'queen crown removed', actor); } });
  if (target) { target.queen = true; record(target, 'crowned Queen', actor); }
  store.save();
  return { ok: true, msg: target ? `${target.name} is now the Queen.` : 'The throne of the Queen is empty.' };
}

// Seats a player as a Monarch or Ruler (enabled) or removes their seat. Uses the seat numbers in monarchs.js.
function setMonarch(store, target, enabled, actor, seatNumber) {
  if (!target || isKing(store, target)) return { ok: false, msg: 'The King cannot be changed by this command.' };
  if (isExiled(target)) return { ok: false, msg: 'Pardon this player before changing their seat.' };
  if (enabled) {
    const n = seatNumber || firstVacantSeat(store);
    if (!n) return { ok: false, msg: 'Every seat is taken.' };
    const r = monarchs.appoint(store, n, target);
    if (!r.ok) return r;
    record(target, 'seated as ' + monarchs.SEAT_TITLES[n - 1], actor);
    store.save();
    return { ok: true, msg: r.msg };
  }
  if (!isMonarch(target)) return { ok: false, msg: 'That player is not a Monarch or Ruler.' };
  const was = monarchs.SEAT_TITLES[target.seat - 1];
  target.seat = null;
  record(target, 'removed from the seat' + (was ? ' of ' + was : ''), actor);
  store.save();
  return { ok: true, msg: `${target.name} is no longer a Monarch or Ruler.` };
}

function firstVacantSeat(store) {
  for (let n = 1; n <= monarchs.MAX_SEAT; n++) if (!monarchs.holderOf(store, n)) return n;
  return null;
}

// Titles for ordinary players. Staff and the King cannot be given one.
function setTitle(store, target, title, actor) {
  const k = String(title || '').toLowerCase();
  if (!RANK_TITLES.includes(k)) return { ok: false, msg: 'Choose noble, knight, citizen or peasant.' };
  if (!target || isKing(store, target) || isMonarch(target) || isExiled(target)) return { ok: false, msg: 'That player cannot be assigned this title.' };
  target.rankTitle = k;
  record(target, 'title set to ' + k, actor);
  store.save();
  return { ok: true, msg: `${target.name} is now ${TITLES[k].title}.` };
}

function exile(store, target, actor, reason, actorIsOwner) {
  if (!canPunish(store, actor, actorIsOwner, target)) return { ok: false, msg: 'You cannot exile that player. Moderators cannot exile the King or another Moderator.' };
  if (isExiled(target)) return { ok: false, msg: 'That player is already Exiled.' };
  target.rankBeforeExile = isMonarch(target) ? 'moderator' : (target.rankTitle || 'peasant');
  target.exiled = true;
  target.exiledAt = Date.now();
  target.exiledBy = actor.id;
  target.exileReason = String(reason || 'No reason supplied').slice(0, 180);
  record(target, 'exiled', actor, target.exileReason);
  store.save();
  return { ok: true, msg: `${target.name} has been Exiled. Reason: ${target.exileReason}` };
}

function pardon(store, target, actor, actorIsOwner) {
  if (!canModerate(store, actor, actorIsOwner) || !target || isKing(store, target)) return { ok: false, msg: 'You do not have permission to pardon that player.' };
  if (!isExiled(target)) return { ok: false, msg: 'That player is not Exiled.' };
  if (!(actorIsOwner || isKing(store, actor)) && target.rankBeforeExile === 'moderator') return { ok: false, msg: 'Only the King may restore an Exiled Monarch.' };
  target.exiled = false;
  target.rankTitle = target.rankBeforeExile === 'moderator' ? 'peasant' : (target.rankBeforeExile || 'peasant');
  delete target.rankBeforeExile;
  delete target.exiledAt;
  delete target.exiledBy;
  delete target.exileReason;
  record(target, 'pardoned', actor);
  store.save();
  return { ok: true, msg: `${target.name} has been pardoned and restored as ${info(store, target).title}.` };
}

function warn(store, target, actor, reason, actorIsOwner) {
  if (!canPunish(store, actor, actorIsOwner, target)) return { ok: false, msg: 'You do not have permission to warn that player.' };
  target.warns = (Number(target.warns) || 0) + 1;
  record(target, 'warning #' + target.warns, actor, reason || 'No reason supplied');
  store.save();
  return { ok: true, msg: `${target.name} has received warning #${target.warns}.` };
}

module.exports = {
  ORDER, TITLES, RANK_TITLES, isRealCreatorId, isSecondThrone, isKing, isQueen, isMonarch, isExiled, keyOf, info, hierarchy,
  canModerate, canPunish, setQueen, setMonarch, setTitle, exile, pardon, warn, record, firstVacantSeat,
};
