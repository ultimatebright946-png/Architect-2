// Gem shop (paid in gems) and premium packages (paid through a bank transfer, approved by the owner).
const PACKAGE_RATE = { btg: 100, naira: 200 }; // 100 BTG = 200 naira

const GEM_SHOP = [
  { id: 'potion', name: 'Mana Potion', gems: 3, mana: 50 },
  { id: 'elixir', name: 'Health Elixir', gems: 4, hp: 80 },
  { id: 'scroll', name: 'Skill Scroll', gems: 10 },
];

const PACKAGES = [
  { id: 'starter', btg: 100 },
  { id: 'hunter', btg: 500 },
  { id: 'monarch', btg: 2000 },
].map((p) => ({ ...p, naira: (p.btg / PACKAGE_RATE.btg) * PACKAGE_RATE.naira }));

function buyGem(player, itemId) {
  const item = GEM_SHOP.find((i) => i.id === itemId);
  if (!item) return { ok: false, msg: `Items: ${GEM_SHOP.map((i) => i.id).join(', ')}` };
  if ((player.gems || 0) < item.gems) return { ok: false, msg: `${item.name} costs ${item.gems} gems. You have ${player.gems || 0}.` };
  player.gems -= item.gems;
  player.inventory = player.inventory || [];
  player.inventory.push(item.id);
  return { ok: true, msg: `You bought ${item.name}.` };
}

module.exports = { PACKAGE_RATE, GEM_SHOP, PACKAGES, buyGem };
