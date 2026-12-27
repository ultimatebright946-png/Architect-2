'use strict';
// Monarch and ruler moves for PvP, from the balance sheet.
// Numbers marked "made up" are not in the sheet: mana costs, cooldowns, and some status damage.
// Fields: flat = damage, status + sdmg (damage per turn) + turns, self = HP the user pays,
// steal = HP taken from the target, summon = a shadow {hp, dmg, turns}, silence = target cannot use skills,
// armor = damage taken reduced by 40%, cond = a condition on the target, random = [min, max] damage.
// Normal moves: mp 300, cd 1 (made up). Ultimates: mp 1000, cd 5 and once per fight (made up).
const N = (name, flat, extra) => Object.assign({ name, flat, mp: 300, cd: 1 }, extra || {});
const U = (name, flat, extra) => Object.assign({ name, flat, mp: 1000, cd: 5, ult: true, lvl: 100 }, extra || {});

const SEAT_MOVES = {
  1: { title: 'Beast Monarch', kind: 'monarch', moves: [N('Fang Storm', 900, { status: 'bleed', sdmg: 400, turns: 2 }), U('Primal Rampage', 3200, { status: 'bleed', sdmg: 400, turns: 2, self: 800 })] },
  2: { title: 'Insect Monarch', kind: 'monarch', moves: [N('Venom Swarm', 700, { status: 'poison', sdmg: 450, turns: 2 }), U('Swarm of a Thousand Wings', 2800, { status: 'poison', sdmg: 450, turns: 2 })] },
  3: { title: 'Frost Monarch', kind: 'monarch', moves: [N('Glacier Spear', 1200), N('Absolute Zero', 800, { status: 'freeze', turns: 1, sdmg: 0 }), U('Frozen Heart Eternal', 3000, { status: 'freeze', turns: 1, sdmg: 0 })] },
  4: { title: 'Plague Monarch', kind: 'monarch', moves: [N('Blight Cloud', 700, { status: 'poison', sdmg: 500, turns: 2 }), U('Black Plague Bloom', 2900, { status: 'poison', sdmg: 500, turns: 2, self: 400 })] },
  5: { title: 'Iron Body Monarch', kind: 'monarch', moves: [N('Titan Fist', 1400), N('Adamant Skin', 0, { armor: 2 }), U('Fortress of Iron Will', 2000, { status: 'stun', turns: 1, sdmg: 0 })] },
  6: { title: 'Transfiguration Monarch', kind: 'monarch', moves: [N('Mimic Strike', 1000, { status: 'bleed', sdmg: 350, turns: 2 }), U('Thousand Faces', 3400, { status: 'bleed', sdmg: 350, turns: 2 })] },
  7: { title: 'White Flames Monarch', kind: 'monarch', moves: [N('Pale Inferno', 900, { status: 'burn', sdmg: 400, turns: 2 }), U('White Flame Cataclysm', 3600, { status: 'burn', sdmg: 400, turns: 2 })] },
  8: { title: 'Dragon Monarch', kind: 'monarch', moves: [N('Annihilation Breath', 1500), U("Dragon Emperor's Wrath", 4000, { status: 'burn', sdmg: 400, turns: 2, skillLock: 1 })] },
  9: { title: 'Shadow Monarch', kind: 'monarch', moves: [N('Shadow Extraction', 0, { summon: { hp: 1500, dmg: 600, turns: 3 } }), U("Sovereign's Rule", 3500, { status: 'bleed', sdmg: 350, turns: 2 })] },
  10: { title: 'Ruler of Death', kind: 'ruler', moves: [N('Reaper Touch', 1100, { status: 'bleed', sdmg: 350, turns: 2 }), U("Reaper's Final Hour", 3800, { status: 'bleed', sdmg: 350, turns: 2, cond: 'below40' })] },
  11: { title: 'Ruler of Light', kind: 'ruler', moves: [N('Sun Lance', 1300, { status: 'burn', sdmg: 400, turns: 2 }), U('Rain of the Phantom Light', 3000, { status: 'burn', sdmg: 400, turns: 2 })] },
  12: { title: 'Ruler of Harvest', kind: 'ruler', moves: [N('Harvest Sickle', 600), U('Harvest of Ruin', 0, { steal: 2500 })] },
  13: { title: 'Ruler of Time', kind: 'ruler', moves: [N('Time Stop', 0, { status: 'freeze', turns: 1, sdmg: 0 }), U('Chronos Collapse', 3000, { status: 'freeze', turns: 1, sdmg: 0 })] },
  14: { title: 'Ruler of Gravity', kind: 'ruler', moves: [N('Crushing Weight', 1300), U('Singularity Crush', 3400, { status: 'stun', turns: 1, sdmg: 0 })] },
  15: { title: 'Ruler of Dreams', kind: 'ruler', moves: [N('Nightmare', 600, { status: 'stun', turns: 1, sdmg: 0 }), U('Eternal Nightmare', 1500, { status: 'stun', turns: 2, sdmg: 0 })] },
  16: { title: 'Ruler of Tides', kind: 'ruler', moves: [N('Tidal Wave', 1200), U('Tsunami of the Deep', 3000, { status: 'freeze', turns: 1, sdmg: 0 })] },
  17: { title: 'Ruler of Thunder', kind: 'ruler', moves: [N('Thunderfall', 1100), U('Heavens Thunder Fall', 3600, { status: 'stun', turns: 1, sdmg: 0 })] },
  18: { title: 'Ruler of Stillness', kind: 'ruler', moves: [N('Hush', 0, { silence: 1 }), U('Absolute Silence', 2000, { status: 'stun', turns: 1, sdmg: 0, silence: 1 })] },
  19: { title: 'Monarch of Chaos', kind: 'monarch', moves: [N('Chaos Bolt', 0, { random: [700, 1500] }), U('Pandemonium', 0, { random: [2500, 4000], status: 'bleed', sdmg: 350, turns: 2 })] },
  20: { title: 'Ruler of Reality', kind: 'ruler', moves: [N('Reality Snap', 900), U('Genesis Decree', 3200, { status: 'stun', turns: 1, sdmg: 0, mp: 3000 })] },
  21: { title: 'Monarch of Fate', kind: 'monarch', moves: [N('Fated Blow', 1200, { status: 'bleed', sdmg: 350, turns: 2, mark: 2 }), U('Thread of Fate', 3800, { status: 'bleed', sdmg: 350, turns: 2, cond: 'marked' })] },
  22: { title: 'Ruler of Destiny', kind: 'ruler', moves: [N('Fate Shackle', 800), U('Destined End', 3500, { status: 'stun', turns: 1, sdmg: 0, cond: 'notFull' })] },
};

// PvP base HP and mana for seated players (from the balance sheet).
const BASE = { monarch: { hp: 16000, mp: 5000 }, ruler: { hp: 18000, mp: 6000 } };

module.exports = { SEAT_MOVES, BASE };
