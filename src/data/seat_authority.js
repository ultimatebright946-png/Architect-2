'use strict';
// Each seat's personal authority command, ported from the old bot's lib/monarchs.js.
// Order matches the seats (1-22). fx = what the command does to a target:
//   lock  - bound for 2 minutes (cannot send commands)
//   curse - loses 10% of XP
//   bless - double XP for 10 minutes
//   heal  - full HP and MP, and cleared of status effects
const AUTHORITY = [
  { seat: 1, cmd: 'beastroar', fx: 'bless' },
  { seat: 2, cmd: 'swarmcall', fx: 'curse' },
  { seat: 3, cmd: 'frostbind', fx: 'lock' },
  { seat: 4, cmd: 'plaguetouch', fx: 'curse' },
  { seat: 5, cmd: 'ironwill', fx: 'bless' },
  { seat: 6, cmd: 'transfigure', fx: 'lock' },
  { seat: 7, cmd: 'whiteflame', fx: 'curse' },
  { seat: 8, cmd: 'dragonfear', fx: 'bless' },
  { seat: 9, cmd: 'arise', fx: 'heal' },
  { seat: 10, cmd: 'deathgrip', fx: 'curse' },
  { seat: 11, cmd: 'radiance', fx: 'heal' },
  { seat: 12, cmd: 'bountyharvest', fx: 'bless' },
  { seat: 13, cmd: 'timestop', fx: 'lock' },
  { seat: 14, cmd: 'gravitycrush', fx: 'lock' },
  { seat: 15, cmd: 'dreamveil', fx: 'lock' },
  { seat: 16, cmd: 'tidecall', fx: 'heal' },
  { seat: 17, cmd: 'thunderfall', fx: 'curse' },
  { seat: 18, cmd: 'hush', fx: 'lock' },
  { seat: 19, cmd: 'chaosbolt', fx: 'curse' },
  { seat: 20, cmd: 'realitywarp', fx: 'bless' },
  { seat: 21, cmd: 'fatebind', fx: 'lock' },
  { seat: 22, cmd: 'destinyweave', fx: 'bless' },
];

module.exports = { AUTHORITY };
