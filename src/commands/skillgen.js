'use strict';
// .skillgen - generate (or regenerate) your unique skill set. .genskills - show it.
const gen = require('../game/skill_gen');

function addSkillGenCommands(table) {
  table.skillgen = ({ store, sender }) => {
    const p = store.player(sender.id, sender.name);
    store.data.skillSigs = store.data.skillSigs || {};
    const prev = p.genSig;
    if (prev && store.data.skillSigs[prev] === p.id) delete store.data.skillSigs[prev];
    const { skills, sig } = gen.generate(p, store.data.skillSigs);
    store.data.skillSigs[sig] = p.id;
    p.genSig = sig;
    p.genSkills = skills;
    store.save();
    if (!skills.length) return 'You have no skill sources yet. Level up, rank up, or collect Pokemon.';
    return `Generated ${skills.length} skills (cap ${gen.MAX_GENERATED}). See .genskills`;
  };

  table.genskills = ({ store, sender }) => {
    const p = store.player(sender.id, sender.name);
    if (!p.genSkills || !p.genSkills.length) return 'No generated skills yet. Use .skillgen';
    return p.genSkills.map((s, i) => {
      const tail = s.status ? ` +${s.status} ${Math.round(s.chance * 100)}%` : '';
      return `${i + 1}. ${s.name} [${s.sys}] ${s.mp}MP x${s.pow} cd${s.cd}${tail} (${s.source})`;
    }).join('\n');
  };
  return table;
}

module.exports = { addSkillGenCommands };
