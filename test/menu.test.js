const test = require('node:test');
const assert = require('node:assert/strict');
const { createCommands } = require('../src/commands');
const { menuText, SECTIONS, HIDDEN } = require('../src/commands/menu');

test('every command is in exactly one menu section, or hidden', () => {
  const names = Object.keys(createCommands());
  const seen = {};
  for (const s of SECTIONS) for (const c of s.cmds) seen[c] = (seen[c] || 0) + 1;
  const dupes = Object.keys(seen).filter((c) => seen[c] > 1);
  assert.deepEqual(dupes, [], 'no command is in two sections');
  const unplaced = names.filter((c) => !seen[c] && !require('../src/commands/menu').isHidden(c));
  assert.deepEqual(unplaced, [], 'no command falls through to Other');
});

test('the menu hides monarch and ruler commands and has no Other section', () => {
  const names = Object.keys(createCommands());
  const text = menuText(names);
  assert.doesNotMatch(text, /ᴏᴛʜᴇʀ/);
  assert.doesNotMatch(text, /\.beastroar\b/);
  assert.doesNotMatch(text, /\.seat\b/);
  assert.match(text, /ʙᴀᴛᴛʟᴇ/);
});

test('.skills shows a monarch their seat powers, and a normal hunter none', () => {
  const { createBot } = require('../src/index');
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  const ME = { id: '2340000020', name: 'King', number: '2340000020' };
  const plain = bot.handle('.skills', ME);
  assert.doesNotMatch(plain, /powers/);
  bot.store.player(ME.id, ME.name).seat = 1;
  const withSeat = bot.handle('.skills', ME);
  assert.match(withSeat, /powers \(use \.seat_skill <1-4>\)/);
  assert.match(withSeat, /Apex Genesis/);
});
