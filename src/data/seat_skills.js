// Monarch and ruler skills, built from the OPPED list and nerfed for play.
// Names and flavour come from the OPPED list. Numbers (mana, cooldown, damage %) and status effects come from the
// old bot's nerfed table, matched by slot: slots 1-3 are normal skills, slot 4 is the ultimate (once per fight).
// Infinite, deletion, instant-kill and "never existed" effects were replaced with limited versions.

const ULT_MP = 90;
const ULT_CD = 12;

const SEATS = [
  { id: 'beast', title: 'Beast Monarch', skills: [
    { name: 'Apex Genesis', nerf: 'Calls one beast ally that fights for 3 turns.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Blood King', nerf: 'Marks a target. The next hit on them deals bonus damage.', mp: 32, cd: 5, pct: 0.10 },
    { name: 'Primal God', nerf: 'Regenerates HP for 2 turns.', mp: 30, cd: 6 },
    { name: 'Roar of Creation', nerf: 'A roar that deals heavy damage and causes bleed.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'bleed', ult: true },
  ]},
  { id: 'insect', title: 'Insect Monarch', skills: [
    { name: 'Hive Infinity', nerf: 'Poisons the target with a swarm for 2 turns.', mp: 28, cd: 5, pct: 0.08, status: 'poison' },
    { name: 'Mind Plague', nerf: 'Lowers the target’s STR for 2 turns.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Swarm God', nerf: 'Lowers the target’s DEF for 2 turns.', mp: 30, cd: 5, pct: 0.08 },
    { name: 'Evolution Eater', nerf: 'A swarm that poisons and drains a little of the target’s power.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'poison', ult: true },
  ]},
  { id: 'frost', title: 'Frost Monarch', skills: [
    { name: 'Absolute Zero God', nerf: 'Freezes the target for 1 turn.', mp: 28, cd: 5, pct: 0.08, status: 'freeze' },
    { name: 'Eternal Winter', nerf: 'Cold damage that slows the target.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Frozen Soul', nerf: 'Lowers the target’s AGI for 2 turns.', mp: 30, cd: 5, pct: 0.08 },
    { name: 'Ice God Rebirth', nerf: 'Revives once with partial HP after a defeat in this fight.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'freeze', ult: true },
  ]},
  { id: 'plague', title: 'Plague Monarch', skills: [
    { name: 'Concept Plague', nerf: 'Poisons the target for 2 turns.', mp: 28, cd: 5, pct: 0.08, status: 'poison' },
    { name: 'Death Bloom', nerf: 'Heavy poison damage.', mp: 32, cd: 5, pct: 0.10 },
    { name: 'Plague God', nerf: 'Spreads a small poison hit to every enemy.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Patient Zero', nerf: 'Poisons the target for 3 turns.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'poison', ult: true },
  ]},
  { id: 'iron_body', title: 'Iron Body Monarch', skills: [
    { name: 'Indestructible Law', nerf: 'Raises DEF for 2 turns.', mp: 30, cd: 5, pct: 0.08 },
    { name: 'Damage God', nerf: 'Returns part of the damage taken for 1 turn.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Mountain God', nerf: 'Stuns the target for 1 turn.', mp: 30, cd: 5, pct: 0.08, status: 'stun' },
    { name: 'Core Breaker', nerf: 'A heavy punch that stuns the target.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'stun', ult: true },
  ]},
  { id: 'transfiguration', title: 'Transfiguration Monarch', skills: [
    { name: 'Rewrite God', nerf: 'Copies the target’s STR for 2 turns.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Form Steal', nerf: 'Copies one of the target’s skills for this fight.', mp: 28, cd: 5, pct: 0.08, status: 'bleed' },
    { name: 'Matter God', nerf: 'Reshapes the target’s stats for 2 turns.', mp: 32, cd: 5, pct: 0.10 },
    { name: 'Reality Clay', nerf: 'Changes the battlefield so the target bleeds.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'bleed', ult: true },
  ]},
  { id: 'white_flames', title: 'White Flames Monarch', skills: [
    { name: 'Flames That Burn Death', nerf: 'Burns the target for 2 turns.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Holy Annihilation', nerf: 'Hits hard with white flame.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'White Sun God', nerf: 'Burns the target for 2 turns.', mp: 28, cd: 5, pct: 0.08, status: 'burn' },
    { name: 'Ash God', nerf: 'Burns the target for 3 turns.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'burn', ult: true },
  ]},
  { id: 'dragon', title: 'Dragon Monarch', skills: [
    { name: 'Dragon Roar God', nerf: 'Burns the target and lowers their power for 1 turn.', mp: 28, cd: 5, pct: 0.08, status: 'burn' },
    { name: 'Dragon God', nerf: 'Summons a dragon that hits once.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Scale of God', nerf: 'Raises DEF for 2 turns.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Ancient Breath', nerf: 'A burning breath that deals heavy damage.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'burn', ult: true },
  ]},
  { id: 'shadow', title: 'Shadow Monarch', skills: [
    { name: 'Eternal Arise', nerf: 'Summons a shadow soldier for 3 turns.', mp: 32, cd: 5, pct: 0.10 },
    { name: 'Shadow God', nerf: 'Hides in a shadow and bleeds the target.', mp: 28, cd: 5, pct: 0.08, status: 'bleed' },
    { name: 'Shadow Devour', nerf: 'Lowers the target’s power for 2 turns.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Monarch’s Army', nerf: 'Summons several shadow soldiers, each hitting once, and bleeds the target.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'bleed', ult: true },
  ]},
  { id: 'death', title: 'Ruler of Death', skills: [
    { name: 'Final Verdict God', nerf: 'Marks the target. Their next attack is weakened.', mp: 32, cd: 5, pct: 0.10 },
    { name: 'Death God', nerf: 'Bleeds the target for 2 turns.', mp: 28, cd: 5, pct: 0.08, status: 'bleed' },
    { name: 'Soul Harvest', nerf: 'Heals a portion of damage dealt.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Grave God', nerf: 'Bleeds the target for 3 turns.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'bleed', ult: true },
  ]},
  { id: 'light', title: 'Ruler of Light', skills: [
    { name: 'Judgement God', nerf: 'A light strike that hits hard.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Blind God', nerf: 'Lowers the target’s accuracy for 1 turn.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Light Prison', nerf: 'Heals the caster for 2 turns.', mp: 30, cd: 6 },
    { name: 'Purge God', nerf: 'Burns the target for 3 turns.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'burn', ult: true },
  ]},
  { id: 'harvest', title: 'Ruler of Harvest', skills: [
    { name: 'Reap God', nerf: 'Steals a portion of the target’s power for this fight.', mp: 32, cd: 5, pct: 0.10 },
    { name: 'Golden Field', nerf: 'Poisons the target for 2 turns.', mp: 28, cd: 5, pct: 0.08, status: 'poison' },
    { name: 'Seed God', nerf: 'Regenerates mana for 2 turns.', mp: 30, cd: 6 },
    { name: 'Harvest Scythe', nerf: 'A scythe cut that poisons the target.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'poison', ult: true },
  ]},
  { id: 'time', title: 'Ruler of Time', skills: [
    { name: 'Time God', nerf: 'Freezes the target for 1 turn.', mp: 28, cd: 5, pct: 0.08, status: 'freeze' },
    { name: 'Time Debt', nerf: 'Rewinds the caster’s mana.', mp: 30, cd: 6 },
    { name: 'Rewind God', nerf: 'Hastes the caster for 2 turns.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Future Steal', nerf: 'Freezes the target and steals part of their power.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'freeze', ult: true },
  ]},
  { id: 'gravity', title: 'Ruler of Gravity', skills: [
    { name: 'Black Hole God', nerf: 'Stuns the target for 1 turn.', mp: 28, cd: 5, pct: 0.08, status: 'stun' },
    { name: 'Gravity God', nerf: 'Heavy damage from crushing weight.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Orbit God', nerf: 'Throws a stone that hits once.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Zero Gravity Soul', nerf: 'Stuns the target and lowers their AGI for 2 turns.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'stun', ult: true },
  ]},
  { id: 'dreams', title: 'Ruler of Dreams', skills: [
    { name: 'Dream God', nerf: 'Stuns the target for 1 turn.', mp: 28, cd: 5, pct: 0.08, status: 'stun' },
    { name: 'Never Wake Up', nerf: 'Raises the caster’s DEF for 2 turns.', mp: 30, cd: 5, pct: 0.08 },
    { name: 'Nightmare God', nerf: 'Lullaby: the target sleeps and loses a turn.', mp: 30, cd: 6 },
    { name: 'Dream Eater', nerf: 'Stuns the target for 3 turns.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'stun', ult: true },
  ]},
  { id: 'tides', title: 'Ruler of Tides', skills: [
    { name: 'Ocean God', nerf: 'A wave that hits once.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Blood Tide God', nerf: 'Heals the caster for a portion of max HP.', mp: 30, cd: 6 },
    { name: 'Tsunami God', nerf: 'A heavy wave that lowers the target’s AGI.', mp: 32, cd: 5, pct: 0.10 },
    { name: 'Drown God', nerf: 'Freezes the target for 2 turns.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'freeze', ult: true },
  ]},
  { id: 'thunder', title: 'Ruler of Thunder', skills: [
    { name: 'Verdict God', nerf: 'A lightning strike that hits once.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Storm God', nerf: 'Stuns the target for 1 turn.', mp: 28, cd: 5, pct: 0.08, status: 'stun' },
    { name: 'Thunder Prison', nerf: 'Stuns the target for 1 turn.', mp: 28, cd: 5, pct: 0.08, status: 'stun' },
    { name: 'Judgment God', nerf: 'A bolt that stuns the target.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'stun', ult: true },
  ]},
  { id: 'stillness', title: 'Ruler of Stillness', skills: [
    { name: 'Silence God', nerf: 'Stuns the target for 1 turn.', mp: 28, cd: 5, pct: 0.08, status: 'stun' },
    { name: 'Still God', nerf: 'Hastes the caster for 2 turns.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Quiet Kill', nerf: 'Lowers the target’s STR for 2 turns.', mp: 30, cd: 5, pct: 0.08 },
    { name: 'Null God', nerf: 'Stuns the target for 3 turns.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'stun', ult: true },
  ]},
  { id: 'chaos', title: 'Monarch of Chaos', skills: [
    { name: 'Reality Glitch God', nerf: 'A chaotic hit that deals damage.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Rule Breaker', nerf: 'Bleeds the target for 2 turns.', mp: 28, cd: 5, pct: 0.08, status: 'bleed' },
    { name: 'Chaos Roll', nerf: 'Lowers the target’s power for 2 turns.', mp: 28, cd: 5, pct: 0.08, status: 'bleed' },
    { name: 'Paradox God', nerf: 'Bleeds the target for 3 turns.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'bleed', ult: true },
  ]},
  { id: 'reality', title: 'Ruler of Reality', skills: [
    { name: 'Author God', nerf: 'A rewrite that hits once.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Erase Mark', nerf: 'Marks the target and lowers their DEF for 2 turns.', mp: 28, cd: 5, pct: 0.08 },
    { name: 'Paste God', nerf: 'Regenerates HP for 2 turns.', mp: 30, cd: 6 },
    { name: 'Reality Save', nerf: 'Stuns the target for 3 turns.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'stun', ult: true },
  ]},
  { id: 'fate', title: 'Monarch of Fate', skills: [
    { name: 'Thread God', nerf: 'A thread that hits once.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Thread Cutter', nerf: 'Bleeds the target for 2 turns.', mp: 28, cd: 5, pct: 0.08, status: 'bleed' },
    { name: 'Fate Rewrite', nerf: 'Lowers the target’s power for 2 turns.', mp: 32, cd: 5, pct: 0.10 },
    { name: 'Inevitable God', nerf: 'Bleeds the target for 3 turns.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'bleed', ult: true },
  ]},
  { id: 'destiny', title: 'Ruler of Destiny', skills: [
    { name: 'Destiny God', nerf: 'Stuns the target for 1 turn.', mp: 28, cd: 5, pct: 0.08, status: 'stun' },
    { name: 'Destiny Lock', nerf: 'Lowers the target’s DEF for 2 turns.', mp: 26, cd: 4, pct: 0.12 },
    { name: 'Lucky God', nerf: 'Regenerates mana for 2 turns.', mp: 30, cd: 6 },
    { name: 'Destiny Swap', nerf: 'Stuns the target for 3 turns.', mp: ULT_MP, cd: ULT_CD, pct: 0.25, status: 'stun', ult: true },
  ]},
];

function getSeat(id) {
  return SEATS.find((s) => s.id === id) || null;
}

module.exports = { SEATS, getSeat };
