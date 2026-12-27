'use strict';
// Generates a unique set of skills for each player from how they play.
// Sources: level milestones, ranks reached, mana pool, stand, speciality, Pokemon and command history.
// Each player's set is deterministic (same player, same skills) and checked against every other player's set,
// so no two players get the same set.
const hunter = require('./hunter');

const MAX_GENERATED = 20;                       // total cap across all sources (set here)
const LEVEL_MILESTONES = [20, 50, 80, 100, 125];
const ELEMENTS = ['Shadow', 'Fire', 'Frost', 'Lightning', 'Wind', 'Earth', 'Water', 'Poison', 'Holy', 'Dark', 'Blood', 'Time', 'Gravity', 'Spirit', 'Dragon', 'Beast'];
const ACTIONS = ['Strike', 'Surge', 'Lance', 'Veil', 'Crash', 'Bind', 'Burst', 'Echo', 'Snare', 'Pulse', 'Tide', 'Fang', 'Gale', 'Ward', 'Ember', 'Shard'];
const MODIFIERS = ['Silent', 'Iron', 'Crimson', 'Hollow', 'Azure', 'Gilded', 'Ashen', 'Wild', 'Sovereign', 'Broken', 'Verdant', 'Night', 'Storm', 'Still', 'Rising', 'Final'];
const STATUSES = [null, 'bleed', 'burn', 'stun', 'freeze'];

// A small deterministic random generator (mulberry32) seeded from a string.
function rngFrom(seedText) {
  let h = 2166136261;
  for (const ch of String(seedText)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// How many skills each source gives. The total is capped at MAX_GENERATED.
function sources(p) {
  const h = hunter.hunterOf(p);
  const level = p.level || 1;
  const rankIndex = hunter.RANKS.indexOf(hunter.rankOf(level));
  const commands = (p.history && p.history.commands) || 0;
  const bySource = {
    level: LEVEL_MILESTONES.filter((l) => level >= l).length,
    rank: Math.max(0, rankIndex - 1),                      // one per rank above F-Rank
    mana: Math.floor((h.manaPool || 0) / 500),
    stand: p.stand ? 1 + (p.standLevel || 0) : 0,
    speciality: p.speciality ? 1 : 0,
    pokemon: Math.floor((p.pokemon || []).length / 10),
    history: Math.floor(commands / 250),
  };
  const total = Math.min(MAX_GENERATED, Object.values(bySource).reduce((a, b) => a + b, 0));
  return { bySource, total };
}

// Build one skill from the player's random stream. Element comes from the mana type, when there is one.
function buildSkill(rng, i, element, source) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const modifier = pick(MODIFIERS), action = pick(ACTIONS);
  const status = pick(STATUSES);
  const skill = {
    id: `gen_${i}`,
    name: `${modifier} ${action}`,
    sys: element || pick(ELEMENTS),
    mp: 10 + Math.floor(rng() * 31),
    cd: 1 + Math.floor(rng() * 4),
    pow: Math.round((1.2 + rng() * 1.8) * 10) / 10,
    source,
  };
  if (status) { skill.status = status; skill.chance = Math.round((0.2 + rng() * 0.4) * 100) / 100; }
  return skill;
}

// Generate a player's skill set. `taken` maps a set signature to the player who owns it.
function generate(p, taken = {}) {
  const { bySource, total } = sources(p);
  const element = (hunter.hunterOf(p).affinity || '').split(' ')[0] || null;
  const order = Object.keys(bySource);
  for (let attempt = 0; attempt < 50; attempt++) {
    const rng = rngFrom(`${p.id}:${attempt}`);
    const skills = [];
    let i = 0;
    for (const source of order) {
      for (let k = 0; k < bySource[source] && skills.length < total; k++) {
        skills.push(buildSkill(rng, i++, element, source));
      }
    }
    const sig = skills.map((s) => s.name).join('|');
    const owner = taken[sig];
    if (!owner || owner === p.id) return { skills, sig, attempt };
  }
  throw new Error('Could not find a unique skill set for this player');
}

module.exports = { MAX_GENERATED, LEVEL_MILESTONES, sources, generate, rngFrom };
