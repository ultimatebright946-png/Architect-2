const test = require('node:test');
const assert = require('node:assert/strict');
const { createBot } = require('../src/index');
const groupops = require('../src/game/groupops');

const GC = '2340000099-1@g.us';
const ADMIN = { id: '2340000010@s.whatsapp.net', name: 'Admin', number: '2340000010' };
const MEMBER = { id: '2340000011@s.whatsapp.net', name: 'Member', number: '2340000011' };
const TARGET = { id: '2340000012@s.whatsapp.net', name: 'Target' };
const group = (overrides = {}) => ({
  subject: 'Test Group', size: 3, members: [ADMIN.id, MEMBER.id, TARGET.id], admins: [ADMIN.id], botAdmin: true, announce: false, ...overrides,
});
const opts = (extra = {}) => ({ chat: GC, group: group(), ...extra });

test('group commands refuse private chats and non-admins', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  assert.match(bot.handle('.tagall', ADMIN, { chat: '2340000010@s.whatsapp.net' }), /inside a group/);
  assert.match(bot.handle('.tagall', MEMBER, opts()), /Only group admins/);
  assert.equal(bot.handle('.tagall', ADMIN, opts()), '');
  assert.equal(groupops.size() >= 1, true);
  groupops.drain();
});

test('mute and unmute keep a per-group list', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  assert.match(bot.handle('.mute', ADMIN, opts({ target: TARGET })), /is muted/);
  assert.equal(groupops.isMuted(bot.store, GC, TARGET.id), true);
  bot.handle('.unmute', ADMIN, opts({ target: TARGET }));
  assert.equal(groupops.isMuted(bot.store, GC, TARGET.id), false);
});

test('three warns remove the target when the bot is admin', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  assert.match(bot.handle('.warn', ADMIN, opts({ target: TARGET })), /1\/3/);
  bot.handle('.warn', ADMIN, opts({ target: TARGET }));
  assert.equal(bot.handle('.warn', ADMIN, opts({ target: TARGET })), '');
  const ops = groupops.drain();
  assert.equal(ops.length, 1, 'a removal was queued');
});

test('a welcome message fills in the user, group and count', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  bot.handle('.setwelcome Hi {user}, welcome to {group} (#{count})', ADMIN, opts());
  const cfg = groupops.cfg(bot.store, GC);
  assert.equal(cfg.welcome, true);
  assert.equal(groupops.renderWelcome(cfg.welcomeText, { user: '2340000012', group: 'Test Group', count: 3 }), 'Hi @2340000012, welcome to Test Group (#3)');
});

test('antilink needs an on or off, and remembers it', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  assert.match(bot.handle('.antilink', ADMIN, opts()), /Use: \.antilink/);
  bot.handle('.antilink on', ADMIN, opts());
  assert.equal(groupops.cfg(bot.store, GC).antilink, true);
  assert.equal(groupops.isLink('join https://example.com'), true);
  assert.equal(groupops.isLink('hello'), false);
});

test('an unready group gives a clear message, not a crash', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  assert.match(bot.handle('.lock', ADMIN, { chat: GC, group: null }), /not ready/);
});

test('flag sets, lists and removes a word; only admins can change it', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  assert.match(bot.handle('.flag ass delete', MEMBER, opts()), /Only group admins/);
  assert.match(bot.handle('.flag ass delete', ADMIN, opts()), /flagged: messages with it are deleted/);
  assert.match(bot.handle('.flag rude warn', ADMIN, opts()), /sender is warned/);
  assert.match(bot.handle('.flaglist', MEMBER, opts()), /ass - delete[\s\S]*rude - warn/);
  assert.match(bot.handle('.flag rude off', ADMIN, opts()), /no longer flagged/);
  assert.doesNotMatch(bot.handle('.flaglist', MEMBER, opts()), /rude/);
  assert.match(bot.handle('.flag', ADMIN, opts()), /Use: \.flag/);
});

test('a flagged word is matched as a whole word', () => {
  const bot = createBot({ dataFile: null, ownerNumber: '2340000000' });
  bot.handle('.flag ass delete', ADMIN, opts());
  assert.equal(groupops.flagHit(bot.store, GC, 'this is a class'), null);
  assert.deepEqual(groupops.flagHit(bot.store, GC, 'what an ASS!'), { word: 'ass', action: 'delete' });
});
