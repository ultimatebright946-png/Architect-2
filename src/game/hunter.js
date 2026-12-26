'use strict';
// Hunter profile: race, combat class, potential, starting rank, and derived stats.
// Stored on the player as p.hunter. Ported from the old bot's lib/hunter.js; the parts that depend on
// systems not yet ported (weapons, shadow army, vessels, dungeon throws) are left out on purpose.
const Races = require('../data/races');
const Combat = require('../data/combat_classes');

const RANKS = [
  { id: 'FF', name: 'FF-Rank', lvl: 0 }, { id: 'U', name: 'F-Rank', lvl: 1 }, { id: 'E', name: 'E-Rank', lvl: 3 },
  { id: 'D', name: 'D-Rank', lvl: 17 }, { id: 'C', name: 'C-Rank', lvl: 30 }, { id: 'B', name: 'B-Rank', lvl: 50 },
  { id: 'A', name: 'A-Rank', lvl: 70 }, { id: 'S', name: 'S-Rank', lvl: 145 }, { id: 'SS', name: 'SS-Rank', lvl: 200 },
  { id: 'SSS', name: 'SSS-Rank', lvl: 270 }, { id: 'Z', name: 'Z-Rank', lvl: 350 }, { id: 'OMEGA', name: 'Omega', lvl: 500 },
];
// Chance (out of 100) of each starting rank for a new hunter. The starting level matches the rank.
const START_ODDS = [['U', 40], ['E', 20], ['D', 10], ['C', 6], ['B', 4], ['A', 3], ['S', 15], ['SS', 1], ['SSS', 1]];
const STAT_POINTS_PER_LEVEL = 3;
const STONE_COST_PER_RANK = 5;   // upgrading a skill from level n costs n * 5 Mana Stones
const MAX_SKILL_LEVEL = 10;

const rnd = (a, b, rng = Math.random) => a + Math.floor(rng() * (b - a + 1));

function rankOf(level) {
  const lv = level == null ? 1 : level;
  let r = RANKS[0];
  RANKS.forEach((x) => { if (lv >= x.lvl) r = x; });
  return r;
}

function startRank(rng = Math.random) {
  let x = rng() * 100;
  for (const [id, p] of START_ODDS) { x -= p; if (x < 0) return id; }
  return 'U';
}

// Create a hunter profile on a player the first time it is needed. A new hunter starts at the level of its random rank.
function create(p, rng = Math.random) {
  const race = Races.pick(rng);
  const cls = Combat.pick(rng);
  const startId = startRank(rng);
  const rk = RANKS.find((x) => x.id === startId);
  const bias = race.bonus.manaMul || 1;
  p.hunter = {
    race: race.id,
    cls: cls.id,
    startRank: startId,
    affinity: race.affinity,
    manaPool: Math.round((300 + rnd(0, 700, rng)) * bias),
    potential: rnd(40, 100, rng),
    attr: { str: 5 + rnd(0, 4, rng), agi: 5 + rnd(0, 4, rng), int: 5 + rnd(0, 4, rng), vit: 5 + rnd(0, 4, rng), def: 4 + rnd(0, 3, rng), eva: 3 + rnd(0, 3, rng) },
    spent: 0,
    skills: {},          // skill id -> level (starts at 1)
    stones: 25,
  };
  if ((p.level || 1) <= 1) p.level = rk.lvl || 1;
  return p.hunter;
}

const hunterOf = (p, rng) => (p.hunter ? p.hunter : create(p, rng));
const raceOf = (p) => Races.BY[hunterOf(p).race];
const classOf = (p) => Combat.BY[hunterOf(p).cls];

// Derived stats. Race bonuses and class bias add to the hunter's own attributes, scaled by level and potential.
function stats(p) {
  const h = hunterOf(p), ra = Races.BY[h.race], cl = Combat.BY[h.cls];
  const L = p.level || 1, b = ra.bonus, a = h.attr;
  const pot = 1 + h.potential / 400;
  const g = (k) => (a[k] || 0) + (b[k] || 0) + ((cl.bias || {})[k] || 0);
  const s = {
    str: Math.round((g('str') + L * 1.3) * pot),
    agi: Math.round((g('agi') + L * 1.1) * pot),
    int: Math.round((g('int') + L * 1.3) * pot),
    vit: Math.round((g('vit') + L * 1.2) * pot),
    def: Math.round((g('def') + L * 0.9) * pot),
    eva: Math.round(g('eva') + L * 0.25),
  };
  s.maxHp = Math.round((120 + L * 14 + s.vit * 9) * (1 + (b.hpPct || 0) / 100));
  s.maxMp = Math.round((60 + s.int * 5 + L * 4) * (1 + (b.mpPct || 0) / 100 + (cl.id === 'archmage' ? 0.2 : 0)));
  s.crit = 5 + s.agi / 12 + (b.critPct || 0) + (cl.id === 'archer' ? 10 : cl.id === 'swordsaint' ? 8 : 0);
  s.dmgPct = b.dmgPct || 0;
  s.level = L;
  return s;
}

// Power score used by the hunter leaderboard.
function power(p) {
  const s = stats(p);
  return Math.round(s.str + s.int + s.def + s.agi + s.maxHp / 10 + (RANKS.indexOf(rankOf(p.level)) * 200));
}

// Skills a hunter can use: the class skills and ultimate, plus any unlocked by level. Each entry shows its unlock state.
function skillList(p) {
  const cl = classOf(p), L = p.level || 1, h = hunterOf(p);
  return cl.skills.concat(cl.ultimate).map((s) => Object.assign({}, s, { unlocked: L >= s.lvl, slvl: h.skills[s.id] || 1 }));
}

function findSkill(p, q) {
  q = String(q || '').toLowerCase().trim();
  if (!q) return null;
  const l = skillList(p);
  if (/^\d+$/.test(q)) return l[Number(q) - 1] || null;
  return l.find((s) => s.id === q || s.name.toLowerCase() === q)
    || l.find((s) => s.name.toLowerCase().includes(q) || s.id.startsWith(q)) || null;
}

function upgradeSkill(p, q) {
  const s = findSkill(p, q);
  if (!s) return { ok: false, msg: 'Unknown skill. See .skills' };
  if (!s.unlocked) return { ok: false, msg: `${s.name} unlocks at level ${s.lvl}.` };
  const h = hunterOf(p), lv = h.skills[s.id] || 1;
  if (lv >= MAX_SKILL_LEVEL) return { ok: false, msg: `${s.name} is already max level (${MAX_SKILL_LEVEL}).` };
  const cost = lv * STONE_COST_PER_RANK;
  if ((h.stones || 0) < cost) return { ok: false, msg: `Upgrading needs ${cost} Mana Stones (you have ${h.stones || 0}).` };
  h.stones -= cost;
  h.skills[s.id] = lv + 1;
  return { ok: true, msg: `${s.name} is now level ${lv + 1} (+8% power).` };
}

// Stat points: 3 per level above 1, spent with .allocate
function points(p) {
  return Math.max(0, ((p.level || 1) - 1) * STAT_POINTS_PER_LEVEL - hunterOf(p).spent);
}

const ATTRS = ['str', 'agi', 'int', 'vit', 'def', 'eva'];
function allocate(p, stat, n) {
  const h = hunterOf(p);
  stat = String(stat || '').toLowerCase();
  if (stat === 'hp') stat = 'vit';          // HP grows with VIT
  if (stat === 'sense') stat = 'eva';
  if (!ATTRS.includes(stat)) return { ok: false, msg: 'Stats: str, agi, int, vit (or hp), def, sense.' };
  n = Math.floor(Number(n) || 1);
  if (n < 1) return { ok: false, msg: 'Enter a positive number.' };
  if (n > points(p)) return { ok: false, msg: `You only have ${points(p)} stat points.` };
  h.attr[stat] = (h.attr[stat] || 0) + n;
  h.spent += n;
  return { ok: true, msg: `+${n} ${stat.toUpperCase()}. Points left: ${points(p)}` };
}

module.exports = { RANKS, START_ODDS, rankOf, startRank, create, hunterOf, raceOf, classOf, stats, power, skillList, findSkill, upgradeSkill, points, allocate, MAX_SKILL_LEVEL };
