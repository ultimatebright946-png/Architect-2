const test = require('node:test');
const assert = require('node:assert/strict');
const links = require('../src/game/group_links');

const GAMBLE = 'https://chat.whatsapp.com/JAVA87HtBaI1wCmDpmPGAk?s=cl&p=a&iam=2';
const WAR = 'https://chat.whatsapp.com/HTjYVrnlV4zBhWnTF6MCfG?s=cl&p=a&iam=2';

const fakeSock = (map) => ({
  groupGetInviteInfo: async (code) => {
    if (!map[code]) throw new Error('invite not found');
    return { id: map[code] };
  },
});

test('parseInviteCode strips the query string', () => {
  assert.equal(links.parseInviteCode(GAMBLE), 'JAVA87HtBaI1wCmDpmPGAk');
  assert.equal(links.parseInviteCode('not a link'), null);
});

test('a group ID is used as-is', async () => {
  assert.equal(await links.resolveGroup(null, '120363000000000000@g.us'), '120363000000000000@g.us');
});

test('an invite link is resolved to its group ID through the socket', async () => {
  const sock = fakeSock({ JAVA87HtBaI1wCmDpmPGAk: '120363111111111111@g.us' });
  assert.equal(await links.resolveGroup(sock, GAMBLE), '120363111111111111@g.us');
});

test('resolveAll resolves each setting and records errors without stopping', async () => {
  const sock = fakeSock({ JAVA87HtBaI1wCmDpmPGAk: '1@g.us' });
  const env = { GAMBLE_GC: GAMBLE, GUILDWAR_GC: WAR, ANN_GROUP: '' };
  const out = await links.resolveAll(sock, env);
  assert.equal(out.gamble, '1@g.us');
  assert.equal(out.guildwar, null);
  assert.ok(out.errors.guildwar);
  assert.equal(out.news, null);
});

test('a link cannot be resolved before the socket is ready', async () => {
  await assert.rejects(links.resolveGroup(null, GAMBLE), /socket not ready/);
});
