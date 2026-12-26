// Armour ranks, priced in BTG. Package rate: 100 BTG = 200 naira.
const ARMOUR = [
  { id: 'scout', name: 'Scout', btg: 5000, def: 3 },
  { id: 'warden', name: 'Warden', btg: 15000, def: 6 },
  { id: 'knight', name: 'Knight', btg: 35000, def: 10 },
  { id: 'sentinel', name: 'Sentinel', btg: 70000, def: 15 },
  { id: 'omega', name: 'Omega', btg: 130000, def: 22 },
];

function getArmour(id) {
  return ARMOUR.find((a) => a.id === String(id).toLowerCase()) || null;
}

module.exports = { ARMOUR, getArmour };
