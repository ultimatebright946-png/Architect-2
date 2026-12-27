'use strict';
// Social reactions: .kill (text only; the old bot added anime art from outside APIs, which this bot does not use).
const KILLS = ['killed', 'erased', 'sent to the shadow realm', 'obliterated', 'defeated'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function kill(actorName, targetName) {
  const who = targetName ? `@${targetName}` : 'the air';
  return `💀 *${actorName}* ${pick(KILLS)} ${who}!`;
}

module.exports = { kill, KILLS };
