const test = require('node:test');
const assert = require('node:assert/strict');
const { SEATS, getSeat } = require('../src/data/seat_skills');

const BANNED = /infinite|delete|never existed|erase|instant|forever|no save|no revive/i;

test('22 seats, each with 4 skills and exactly one ultimate in slot 4', () => {
  assert.equal(SEATS.length, 22);
  for (const s of SEATS) {
    assert.equal(s.skills.length, 4, s.title);
    assert.equal(s.skills.filter((k) => k.ult).length, 1, s.title);
    assert.ok(s.skills[3].ult, `${s.title} ultimate must be slot 4`);
  }
});

test('ultimates are once per fight-sized: mp 90, cooldown 12', () => {
  for (const s of SEATS) {
    const ult = s.skills[3];
    assert.equal(ult.mp, 90, s.title);
    assert.equal(ult.cd, 12, s.title);
  }
});

test('no nerfed description keeps the unbalanced wording', () => {
  for (const s of SEATS) for (const k of s.skills) {
    assert.ok(!BANNED.test(k.nerf), `${s.title} / ${k.name}: ${k.nerf}`);
  }
});

test('getSeat finds seats by id', () => {
  assert.equal(getSeat('shadow').title, 'Shadow Monarch');
  assert.equal(getSeat('nope'), null);
});
