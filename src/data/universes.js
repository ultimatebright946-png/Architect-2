// Universes 1-22, in the same order as the monarch and ruler seats (see the old bot's lib/monarchs.js).
// Universe N belongs to seat N. Names below use the seat titles; locations are placeholders until you send them.
const WARP_COST = { mana: 50, btg: 3 };

const SEAT_TITLES = [
  'Beast Monarch', 'Insect Monarch', 'Frost Monarch', 'Plague Monarch', 'Iron Body Monarch',
  'Transfiguration Monarch', 'White Flames Monarch', 'Dragon Monarch', 'Shadow Monarch', 'Ruler of Death',
  'Ruler of Light', 'Ruler of Harvest', 'Ruler of Time', 'Ruler of Gravity', 'Ruler of Dreams',
  'Ruler of Tides', 'Ruler of Thunder', 'Ruler of Stillness', 'Monarch of Chaos', 'Ruler of Reality',
  'Monarch of Fate', 'Ruler of Destiny',
];

const UNIVERSES = SEAT_TITLES.map((title, i) => ({
  id: i + 1,
  name: `Universe ${i + 1} (${title})`,
  locations: [`Location ${i + 1}A`, `Location ${i + 1}B`],
}));

function getUniverse(id) {
  const n = Number(id);
  return UNIVERSES.find((u) => u.id === n) || null;
}

module.exports = { WARP_COST, UNIVERSES, SEAT_TITLES, getUniverse };
