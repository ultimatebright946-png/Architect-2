'use strict';
// Army divisions: groups of shadow soldiers. Ported from the old bot's commands/extras2.js.
// Soldiers are p.shadows (a list; the Hunter army group fills it). Divisions are p.divisions, keyed D1 to D9.
const MAX_DIVISIONS = 9;
const MAX_MORALE = 150;
const MIN_MORALE = 10;

// order: damage %, defence %, morale change, expected losses %
const ORDERS = {
  forward: [110, 90, 5, 4], retreat: [20, 120, -10, 1], siege: [130, 80, -5, 6], attack: [125, 85, 0, 7],
  defend: [60, 140, 5, 2], hold: [70, 125, 0, 2], flank: [135, 75, 5, 6], ambush: [150, 70, 5, 5],
  charge: [160, 60, 10, 12], strike: [140, 80, -2, 9], scout: [20, 80, 0, 1], encircle: [120, 90, 5, 5],
  rally: [50, 100, 20, 0], heal: [0, 90, 10, 0], regroup: [30, 110, 15, 0], volley: [100, 100, 0, 3],
  fortify: [40, 160, 5, 1], pursue: [120, 70, 5, 6], support: [60, 110, 10, 1],
};
const clampMorale = (m) => Math.max(MIN_MORALE, Math.min(MAX_MORALE, m));

function soldiers(p) { return p.shadows || (p.shadows = []); }
function divs(p) { return p.divisions || (p.divisions = {}); }
function total(p) { return soldiers(p).length; }
function used(p) { return Object.values(divs(p)).reduce((a, d) => a + d.count, 0); }
function loose(p) { return Math.max(0, total(p) - used(p)); }
function get(p, key) { return divs(p)[String(key || '').toUpperCase()]; }

function newDivision(p, name, count) {
  let i = 1;
  while (divs(p)['D' + i]) i++;
  divs(p)['D' + i] = { name: name || 'Division ' + i, count, morale: 100 };
  return 'D' + i;
}

function show(p) {
  const rows = Object.entries(divs(p)).map(([k, d]) => `${k} ${d.name}: ${d.count} soldiers, morale ${d.morale}`);
  return '🚩 *DIVISIONS*\n' + (rows.join('\n') || 'None. Send .dcreate') + '\nUnassigned: ' + loose(p);
}

function create(p, name) {
  if (Object.keys(divs(p)).length >= MAX_DIVISIONS) return { ok: false, msg: 'Limit: D1 to D9.' };
  newDivision(p, String(name || '').slice(0, 30), 0);
  return { ok: true, msg: show(p) };
}

function assign(p, key, n) {
  const d = get(p, key);
  if (!d || !Number.isInteger(n) || n < 1 || n > loose(p)) return { ok: false, msg: '.dassign d1 <amount>\n\n' + show(p) };
  d.count += n;
  return { ok: true, msg: show(p) };
}

function merge(p, a, b) {
  const x = get(p, a), y = get(p, b);
  if (!x || !y || x === y) return { ok: false, msg: '.dmerge d1 d2' };
  x.count += y.count;
  delete divs(p)[String(b).toUpperCase()];
  return { ok: true, msg: show(p) };
}

function split(p, key, n) {
  const d = get(p, key);
  if (!d || !Number.isInteger(n) || n < 1 || n >= d.count || Object.keys(divs(p)).length >= MAX_DIVISIONS) {
    return { ok: false, msg: '.dsplit d1 <amount smaller than the division>' };
  }
  d.count -= n;
  newDivision(p, '', n);
  return { ok: true, msg: show(p) };
}

function rename(p, key, name) {
  const d = get(p, key);
  const clean = String(name || '').trim().slice(0, 30);
  if (!d || !clean) return { ok: false, msg: '.drename d1 <name>' };
  d.name = clean;
  return { ok: true, msg: show(p) };
}

// Gives a division an order outside a war. "support" also needs the division it supports.
function order(p, key, name, supportKey) {
  const d = get(p, key);
  const k = String(name || '').toLowerCase();
  const o = Object.prototype.hasOwnProperty.call(ORDERS, k) ? ORDERS[k] : null;
  if (!d || !o) return { ok: false, msg: `.${String(key).toLowerCase()} <order>: ${Object.keys(ORDERS).join(', ')}` };
  if (k === 'support') {
    const s = get(p, supportKey);
    if (!s) return { ok: false, msg: `.${String(key).toLowerCase()} support <d#>` };
    s.morale = clampMorale(s.morale + 10);
  }
  d.order = k;
  d.morale = clampMorale(d.morale + o[2]);
  return {
    ok: true,
    msg: `🚩 ${d.name}: *${k}*\nDamage ${Math.round(o[0] * d.morale / 100)}%, defence ${o[1]}%, morale ${d.morale}, expected losses ${o[3]}%`,
  };
}

module.exports = { ORDERS, MAX_DIVISIONS, soldiers, divs, total, used, loose, get, newDivision, show, create, assign, merge, split, rename, order, clampMorale };
