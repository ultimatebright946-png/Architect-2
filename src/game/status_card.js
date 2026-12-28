// The player card shown by .profile and .stats. The layout is fixed; hidden fields show 🔒 to other players.
function formatStatus(p) {
  return `╔════════════════════╗
   ${p.name}
╚════════════════════╝
┏━━━━━━━━━━━━━━━━━━━━┓
┃ 🏆 *Rank:* ${p.rank}    ⭐ *Level:* ${p.level}
┣━━━━━━━━━━━━━━━━━━━━┫
┃ ⚔️ *STR:* ${p.str}    💨 *AGI:* ${p.agi}
┃ 🧠 *INT:* ${p.int}    ❤️ *VIT:* ${p.vit}
┃ 🛡️ *DEF:* ${p.def}    🔮 *Mana:* ${p.mana}
┣━━━━━━━━━━━━━━━━━━━━┫
┃ 👤 *Stand:* ${p.stand}
┃ ⚡ *Pokémon:* ${p.pokemon}
┃ 🌌 *Universe:* ${p.universe}
┃ 📍 *Zone:* ${p.zone}
┣━━━━━━━━━━━━━━━━━━━━┫
┃ 🪙 *Coins:* ${p.coins}   💎 *Gems:* ${p.gems}
┃ 🎴 *BTG:* ${p.btg}
┃ ✨ *Spells Known:* ${p.spells}
┃ 🎯 *Skills Known:* ${p.skills}
┗━━━━━━━━━━━━━━━━━━━━┛`;
}

// Builds the card for a player. visible(field) says whether a field may be shown to this viewer.
// extras: { standName, mana } supplied by the caller, since mana and stands are computed there.
function cardFor(who, visible, extras = {}) {
  const shown = (field, value) => (visible(field) ? value : '🔒');
  const s = who.stats || {};
  return formatStatus({
    name: who.name,
    rank: who.rank,
    level: who.level,
    str: shown('stats', s.str),
    agi: shown('stats', s.agi),
    int: shown('stats', s.int),
    vit: shown('stats', s.vit),
    def: shown('stats', s.def),
    mana: shown('mana', extras.mana ?? '?'),
    stand: shown('stand', extras.standName || 'None'),
    pokemon: shown('pokemon', (who.pokemon || []).length),
    universe: shown('universe', who.universe || 'None'),
    zone: shown('zone', who.zone ? `${who.zone.x},${who.zone.y}` : '0,0'),
    coins: shown('coins', who.coins ?? 0),
    gems: shown('gems', who.gems || 0),
    btg: shown('btg', who.btg ?? 0),
    spells: shown('spells', (who.progress?.spells || []).length),
    skills: shown('skills', (who.progress?.skills || []).length),
  });
}

module.exports = { formatStatus, cardFor };
