// Classes. A player can hold at most 5.
const CLASSES = ['Warrior', 'Mage', 'Assassin', 'Ranger', 'Healer', 'Tank', 'Summoner', 'Monk'];
const MAX_CLASSES = 5;

function add(p, name) {
  const cls = CLASSES.find((c) => c.toLowerCase() === String(name).toLowerCase());
  if (!cls) return { ok: false, msg: `Unknown class. Options: ${CLASSES.join(', ')}` };
  p.classes = p.classes || [];
  if (p.classes.includes(cls)) return { ok: false, msg: `You already have ${cls}.` };
  if (p.classes.length >= MAX_CLASSES) return { ok: false, msg: `You can hold at most ${MAX_CLASSES} classes. Remove one first.` };
  p.classes.push(cls);
  return { ok: true, msg: `You gained the ${cls} class (${p.classes.length}/${MAX_CLASSES}).` };
}

function remove(p, name) {
  p.classes = p.classes || [];
  const i = p.classes.findIndex((c) => c.toLowerCase() === String(name).toLowerCase());
  if (i < 0) return { ok: false, msg: 'You do not have that class.' };
  const [gone] = p.classes.splice(i, 1);
  return { ok: true, msg: `Removed ${gone}.` };
}

module.exports = { CLASSES, MAX_CLASSES, add, remove };
