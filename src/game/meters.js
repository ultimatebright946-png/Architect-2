'use strict';
// Fun percentage meters. Each person's result is fixed per meter per Lagos day, and the wording follows the tier.
const METERS = {
  gay: ['🌈', 'RAINBOW METER', ['Barely a sparkle.', 'A little shimmer.', 'Glittering nicely!', 'Full rainbow energy!']],
  les: ['💜', 'SAPPHIC METER', ['Just a hint.', 'Getting warmer.', 'Strong sapphic aura.', 'Maximum sapphic power!']],
  goon: ['🥷', 'GOON METER', ["A lone wanderer.", "Carries the boss's bags.", 'Reliable muscle.', 'Head henchman of the Gates!']],
  simp: ['🥺', 'SIMP METER', ["Cool and distant.", 'Sends the occasional heart.', 'Down bad for a few characters.', "Would carry the whole squad's bags."]],
  delulu: ['🌀', 'DELULU METER', ['Feet on the ground.', 'A little daydreaming.', 'Living in a fantasy.', 'The delulu is the solulu!']],
  downbad: ['📉', 'DOWN BAD METER', ['Doing fine.', 'A small crush wobble.', 'Texting at 3am.', 'Down terrible. Send help.']],
  sigma: ['🐺', 'SIGMA METER', ['Follows the crowd.', 'Has some independence.', 'Walks alone.', 'Pure sigma. Needs nobody.']],
  alpha: ['🦁', 'ALPHA METER', ['Quiet and calm.', 'Takes the lead sometimes.', 'Natural leader.', 'King of the pride!']],
  beta: ['🐟', 'BETA METER', ['Not beta at all.', 'A little shy.', 'Pretty chill and soft.', "Gentle beta, everyone's friend."]],
  npc: ['🤖', 'NPC METER', ['Fully in control.', 'Has a few scripted lines.', 'Mostly walks in circles.', 'Says "Welcome to Hunter Association Hall" all day.']],
  baddie: ['💅', 'BADDIE METER', ['Low-key.', 'Looking good.', 'Certified baddie.', 'Walks in and the room stops.']],
  cute: ['🥰', 'CUTE METER', ['Cool and mysterious.', 'Quite cute.', 'Very cute.', 'Dangerously cute!']],
  smart: ['🧠', 'BRAIN METER', ['Vibes over books.', 'Pretty sharp.', 'Big brain.', 'Galaxy brain. The Architect is impressed.']],
  dumb: ['🪨', 'CLUELESS METER', ['Sharp as a blade.', 'A few blank moments.', 'Often lost in thought.', 'Lost in the Deep Catacombs without a map.']],
  lucky: ['🍀', 'LUCK METER', ['Not today.', 'Some good breaks.', 'Fortune smiles.', 'Gold falls from the sky!']],
  unlucky: ['🌧️', 'BAD LUCK METER', ['Skies are clear.', 'A small puddle.', 'Stepped on a spike trap.', 'Cursed. Stay away from the Deep Catacombs.']],
  aura: ['✨', 'AURA METER', ['Quiet aura.', 'Decent glow.', 'Strong presence.', 'Infinite aura points!']],
  rizz: ['😎', 'RIZZ METER', ['Needs practice.', 'Some charm.', 'Smooth talker.', 'Unspoken rizz. Charms everyone.']],
  straight: ['📏', 'STRAIGHT METER', ['Very much bent.', 'Mostly straight, with a twist.', 'Straight as an arrow.', 'Straight line. Dead centre.']],
};

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const lagosDay = (now) => new Date(now + 3600000).toISOString().slice(0, 10);
const pct = (id, name, meter, now = Date.now()) => hash(`${id}|${name}|${meter}|${lagosDay(now)}`) % 101;
const bar = (p) => { const n = 10, f = Math.round((p / 100) * n); return '█'.repeat(f) + '░'.repeat(n - f); };

function tierOf(p) { return p < 25 ? 0 : p < 50 ? 1 : p < 75 ? 2 : 3; }

function render(meter, target, now = Date.now()) {
  const m = METERS[meter];
  const p = pct(target.id, target.name || '', meter, now);
  return `${m[0]} *${m[1]}*\n\n${target.name || 'They'} is *${p}%*\n${bar(p)}\n\n_${m[2][tierOf(p)]}_`;
}

module.exports = { METERS, pct, render, tierOf, bar };
