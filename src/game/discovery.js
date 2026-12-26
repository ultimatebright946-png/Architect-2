// Discovery: moving across the map unlocks the next spell and skill in each player's own order.
// The catalogues can grow; a player's order is a deterministic shuffle of whatever is in them.
const { SPELLS } = require('../data/spells');
const { SKILLS } = require('../data/skills');

const SQUARES_PER_UNLOCK = 3; // every 3 squares travelled unlocks one spell and one skill

function seededOrder(list, seedText) {
  let h = 0;
  for (const ch of String(seedText)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pool = [...list];
  const out = [];
  while (pool.length) {
    h = (h * 1103515245 + 12345) >>> 0;
    out.push(pool.splice(h % pool.length, 1)[0]);
  }
  return out;
}

function ensureProgress(player) {
  if (!player.progress) {
    player.progress = { travelled: 0, spells: [], skills: [] };
  }
  return player.progress;
}

// Add distance travelled; return anything newly unlocked.
function travel(player, squares) {
  const p = ensureProgress(player);
  const before = Math.floor(p.travelled / SQUARES_PER_UNLOCK);
  p.travelled += Math.max(0, squares);
  const earned = Math.floor(p.travelled / SQUARES_PER_UNLOCK) - before;
  const unlocked = { spells: [], skills: [] };

  const spellOrder = seededOrder(SPELLS.map((s) => s.n), `${player.id}:spells`);
  const skillOrder = seededOrder(SKILLS.map((s) => s.n), `${player.id}:skills`);
  for (let i = 0; i < earned; i++) {
    const nextSpell = spellOrder.find((n) => !p.spells.includes(n));
    const nextSkill = skillOrder.find((n) => !p.skills.includes(n));
    if (nextSpell !== undefined) { p.spells.push(nextSpell); unlocked.spells.push(nextSpell); }
    if (nextSkill !== undefined) { p.skills.push(nextSkill); unlocked.skills.push(nextSkill); }
  }
  return unlocked;
}

module.exports = { SQUARES_PER_UNLOCK, seededOrder, ensureProgress, travel };
