'use strict';
// Concepts are elements or systems (gravity, fire, shadow...). The owner can delete one from the game:
// no one can use a skill or spell that belongs to a deleted concept until it is restored.
const norm = (s) => String(s || '').trim().toLowerCase();

const deletedOf = (store) => {
  store.data.deletedConcepts = store.data.deletedConcepts || [];
  return store.data.deletedConcepts;
};

const deleteConcept = (store, name) => {
  const n = norm(name);
  if (!n) return { ok: false, msg: 'Use: .deleteconcept <name>' };
  const list = deletedOf(store);
  if (list.includes(n)) return { ok: false, msg: `${n} is already deleted.` };
  list.push(n);
  return { ok: true, msg: `The concept of ${n} has been deleted. No one can use it until it is restored.` };
};

const restoreConcept = (store, name) => {
  const n = norm(name);
  const list = deletedOf(store);
  const i = list.indexOf(n);
  if (i < 0) return { ok: false, msg: `${n} is not deleted.` };
  list.splice(i, 1);
  return { ok: true, msg: `The concept of ${n} is restored.` };
};

// The concept a skill or spell belongs to (its element or system), or null.
const conceptOf = (skill) => norm(skill && (skill.element || skill.sys)) || null;

// Returns an error message if the skill is blocked by a deleted concept, otherwise null.
function blocked(store, skill) {
  const c = conceptOf(skill);
  if (c && deletedOf(store).includes(c)) return `The concept of ${c} has been deleted. ${skill.name} cannot be used.`;
  return null;
}

module.exports = { deleteConcept, restoreConcept, conceptOf, blocked, deletedOf };
