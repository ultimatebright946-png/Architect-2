'use strict';
// Armies and awakening, ported from the old bot's lib/extra.js. Only a Monarch or Ruler (or the Owner) commands an army.
// Each seat has its own kind of army (see UNIT_KEYS). A hunter who clears the awakening trials can recruit a fallen enemy
// after a fight (.rally, or .arise for the Shadow Monarch). Recruits go to p.shadows, which the divisions use.
const { SEAT_TITLES } = require('../data/universes');
const monarchs = require('./monarchs');
const records = require('./records');

const UNITS = {
  shadow: ['Igris', 'Beru', 'Bellion', 'Tusk', 'Iron', 'Tank', 'Kaisel', 'Greed', 'Jima', 'Fangs', 'Kargalgan', 'Baruka'],
  dragon: ['Antares-Spawn', 'Crimson Drake', 'Wyvern Lord', 'Ember Dragon', 'Storm Wyrm', 'Ancient Serpent', 'Bone Dragon', 'Skyrender'],
  beast: ['Rakan Fang', 'Golden Wolf', 'Direclaw', 'Moonmane', 'Blood Tiger', 'Thunder Bear', 'Ashen Panther', 'Wild King'],
  insect: ['Hive Warden', 'Giant Wasp', 'Queen Guard', 'Carapace Lord', 'Venom Mantis', 'Silk Stalker', 'Swarm Captain', 'Drone Titan'],
  frost: ['Ice Giant', 'Snow Wraith', 'Glacier Knight', 'Frostbite Wolf', 'Rime Priest', 'Winter Colossus', 'Hail Archer', 'Pale Sentinel'],
  plague: ['Plague Rat', 'Carrion Fiend', 'Rot Knight', 'Blight Hound', 'Bloat Giant', 'Mist Walker', 'Sickly Priest', 'Pestilent King'],
  ironbody: ['Iron Golem', 'Steel Vanguard', 'Armored Titan', 'Bulwark Knight', 'Adamant Giant', 'Siege Walker', 'Tank Colossus', 'War Anvil'],
  transfiguration: ['Mimic', 'Faceless', 'Doppel Knight', 'Shapeshifter', 'False Priest', 'Chimera', 'Masked Blade', 'Many-Faced Lord'],
  whiteflame: ['Flame Knight', 'Ash Demon', 'Cinder Lord', 'Pale Imp', 'Ember Warden', 'Inferno Brute', 'Blaze Archer', 'Furnace Giant'],
  death: ['Wraith', 'Reaper', 'Grave Knight', 'Pale Mourner', 'Soul Collector', 'Bone Priest', 'Last Breath', 'Hollow King'],
  light: ['Seraph Knight', 'Halo Archer', 'Dawn Guard', 'Radiant Angel', 'Sun Paladin', 'Phantom Blade', 'Lightbringer', 'Archon'],
  harvest: ['Treant', 'Field Spirit', 'Thorn Warden', 'Grain Golem', 'Vine Stalker', 'Scarecrow Knight', 'Bloom Priest', 'Elder Oak'],
  time: ['Clockwork Knight', 'Hourglass Guard', 'Gear Golem', 'Rewind Wraith', 'Minute Hand', 'Pendulum Lord', 'Chrono Archer', 'Eternal Sentinel'],
  gravity: ['Stone Giant', 'Star-Iron Golem', 'Heavy One', 'Weight Walker', 'Anchor Knight', 'Pull Wraith', 'Meteor Brute', 'Core Titan'],
  dreams: ['Dream Beast', 'Night Hag', 'Sleepwalker', 'Lullaby Spirit', 'Nightmare Steed', 'Veil Dancer', 'Fever Knight', 'Dusk Muse'],
  tides: ['Sea Serpent', 'Leviathan', 'Tide Knight', 'Coral Guard', 'Kraken Spawn', 'Wave Dancer', 'Abyss Hunter', 'Storm Mariner'],
  thunder: ['Storm Hawk', 'Lightning Drake', 'Thunder Knight', 'Static Wolf', 'Bolt Archer', 'Tempest Giant', 'Spark Imp', 'Sky Marshal'],
  silence: ['Silent Assassin', 'Void Walker', 'Mute Blade', 'Hush Knight', 'Shade Stalker', 'Quiet Priest', 'Still Wraith', 'Whisper Lord'],
};

// Seat title keyword -> unit kind. The first keyword found in the title wins.
const KIND_WORDS = [
  ['Beast', 'beast'], ['Insect', 'insect'], ['Frost', 'frost'], ['Plague', 'plague'], ['Iron Body', 'ironbody'],
  ['Transfiguration', 'transfiguration'], ['White Flames', 'whiteflame'], ['Dragon', 'dragon'], ['Shadow', 'shadow'],
  ['Death', 'death'], ['Light', 'light'], ['Harvest', 'harvest'], ['Time', 'time'], ['Gravity', 'gravity'],
  ['Dreams', 'dreams'], ['Tides', 'tides'], ['Thunder', 'thunder'], ['Stillness', 'silence'], ['Chaos', 'shadow'],
];
const ARMY_NAMES = { shadow: 'Shadow Army', dragon: 'Dragon Host', ironbody: 'Iron Vanguard' };

const TRIALS = [
  { id: 'a1', t: 'Prove your will: win 5 fights', ok: (r) => r.wins >= 5 },
  { id: 'a2', t: 'Enter the gates: clear 3 dungeons', ok: (r) => r.dungeons >= 3 },
  { id: 'a3', t: 'Slay a boss: defeat 2 bosses', ok: (r) => r.bosses >= 2 },
  { id: 'a4', t: 'Reach level 30', ok: (r, p) => (p.level || 1) >= 30 },
];
const EXTRACT_MS = 2 * 60 * 1000;

function seatOf(p, isOwner = false) {
  const n = monarchs.seatNumberOf(p);
  if (n) return { number: n, title: SEAT_TITLES[n - 1] };
  if (isOwner) return { number: 9, title: 'Shadow Monarch' };
  return null;
}
function unitKind(seat) {
  const hit = KIND_WORDS.find(([w]) => seat.title.includes(w));
  return hit ? hit[1] : 'shadow';
}
function armyName(seat) {
  const kind = unitKind(seat);
  return ARMY_NAMES[kind] || `${seat.title.replace(/ Monarch| Ruler/g, '')} Army`;
}

function awakening(p) {
  const r = records.of(p);
  const st = TRIALS.map((q) => ({ q, done: !!q.ok(r, p) }));
  return { awakened: !!p.awakened, st, ready: st.every((x) => x.done) };
}

function awaken(p) {
  if (p.awakened) return { ok: false, msg: 'You have already awakened.' };
  if (!awakening(p).ready) return { ok: false, msg: 'The trials are not complete. See .awakening.' };
  p.awakened = true;
  p.stats = p.stats || {};
  p.stats.str = (p.stats.str || 0) + 10;
  p.stats.int = (p.stats.int || 0) + 10;
  return { ok: true, msg: '「AWAKENING COMPLETE」\n+10 STR, +10 INT\nThe army of your seat is open to you once you hold a seat.' };
}

// Called after a won fight: the defeated foe can be recruited for the next two minutes.
function offerRecruit(p, name, boss, now = Date.now()) {
  p.extractReady = { name: String(name || 'a fallen enemy').slice(0, 40), boss: !!boss, at: now };
  return p.extractReady;
}

function extract(p, { isOwner = false, now = Date.now(), rng = Math.random } = {}) {
  const seat = seatOf(p, isOwner);
  if (!seat) return { ok: false, msg: 'Only Monarchs and Rulers command armies. The Shadow Monarch has the Shadow Army, the Dragon Monarch the Dragon Host, and so on.' };
  const e = isOwner && !p.extractReady ? { name: 'the Owner', boss: false, at: now } : p.extractReady;
  if (!e || now - e.at > EXTRACT_MS) {
    return { ok: false, msg: 'No fallen enemy to recruit. Win a fight, then recruit within 2 minutes.' };
  }
  p.extractReady = null;
  p.shadows = p.shadows || [];
  const chance = isOwner ? 1 : Math.min(0.95, 0.6 + (p.level || 1) / 400 + (e.boss ? 0.2 : 0));
  if (rng() > chance) return { ok: false, msg: `「RECRUITMENT FAILED」\nThe fallen did not answer. (${Math.round(chance * 100)}% chance)` };
  const pool = UNITS[unitKind(seat)] || UNITS.shadow;
  const name = pool.find((n) => !p.shadows.some((x) => x.name === n)) || `${armyName(seat).split(' ').pop()} ${p.shadows.length + 1}`;
  const power = Math.round((p.level || 1) * (e.boss ? 3 : 1.5) + rng() * 20);
  p.shadows.push({ name, power, from: e.name });
  return { ok: true, name, power, msg: `「${armyName(seat).toUpperCase()}」\n*${name}* (power ${power}) joins from ${e.name}. ${seat.number === 9 ? '"Arise."' : `It answers the ${seat.title}.`}` };
}

function armyPower(p, isOwner = false) {
  return seatOf(p, isOwner) ? (p.shadows || []).reduce((a, s) => a + s.power, 0) : 0;
}

module.exports = { UNITS, TRIALS, seatOf, armyName, awakening, awaken, offerRecruit, extract, armyPower };
