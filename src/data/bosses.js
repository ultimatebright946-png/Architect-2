// Itarim bosses, stronger than the monarchs. Stats are my own balance numbers; tune them later.
// The Outer Gods (Itarim) are the antagonists of Solo Leveling: Ragnarok.
const BOSSES = [
  { id: 'itarim', name: 'Itarim', hp: 4000, str: 90, def: 60, int: 80 },
  { id: 'terrifying', name: 'Terrifying', hp: 6000, str: 110, def: 80, int: 95 },
];

function getBoss(id) {
  return BOSSES.find((b) => b.id === String(id).toLowerCase()) || null;
}

module.exports = { BOSSES, getBoss };
