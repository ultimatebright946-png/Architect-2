// .menu - laid out like the old bot's menu: boxed sections, one command per row, and a header block.
// Only commands that exist in the live registry are shown, so a listed command can never be missing.
const VERSION = '0.1.0';
const PREFIX = '.';

// Section titles use the same small-caps style as the old bot.
const SECTIONS = [
  { icon: '🜏', title: 'ɢᴇɴᴇʀᴀʟ', cmds: ['menu', 'profile', 'stats', 'stand', 'awaken', 'class', 'classes', 'claim_gift', 'xmas', 'newyear', 'forfeit'] },
  { icon: '🌑', title: 'ʜᴜɴᴛᴇʀ', cmds: ['move', 'gate', 'hunt', 'pokemon', 'pokedex', 'spells', 'cast_spell', 'skills', 'learned', 'use_skill'] },
  { icon: '⚔️', title: 'ʙᴀᴛᴛʟᴇ', cmds: ['pvp', 'accept', 'decline', 'attack', 'pvp4', 'hit', 'boss'] },
  { icon: '👑', title: 'ᴍᴏɴᴀʀᴄʜ & ʀᴜʟᴇʀ sᴋɪʟʟs', cmds: ['seat_skills', 'seat_skill', 'setseat', 'setmonarch', 'monarchs', 'seat', 'possess', 'release', 'vessels', 'grantmoney', 'setlevel', 'setrank', 'setrace', 'setclass', 'grantpower', 'heal'] },
  { icon: '🌀', title: 'ᴜɴɪᴠᴇʀsᴇs', cmds: ['warp_universe', 'star_tl', 'star_info', 'create_universe', 'delete_universe', 'bring_back_universe', 'list_universe+', 'list_universe-'] },
  { icon: '🏰', title: 'ɢᴜɪʟᴅs', cmds: ['guild'] },
  { icon: '🏆', title: 'ᴀᴄʜɪᴇᴠᴇᴍᴇɴᴛs & ʙᴛɢ', cmds: ['achievements', 'claimbtg', 'earnbtg'] },
  { icon: '🪙', title: 'ᴇᴄᴏɴᴏᴍʏ', cmds: ['cards', 'cardpack', 'carddaily', 'claim', 'cardinfo', 'sellcard', 'givecard', 'cardtop', 'loan', 'repay', 'debt', 'rob', 'balance', 'daily', 'work', 'give', 'transactions', 'miners', 'mine', 'collect', 'shop', 'buy', 'inventory', 'use', 'transfer', 'approve', 'reject', 'armour', 'buy_armour', 'gshop', 'gbuy', 'packages'] },
];

const SHOWN_NAME = { warp_universe: 'warp_universe_<number>', 'list_universe+': 'list_universe+', 'list_universe-': 'list_universe-' };

function box(icon, title) {
  return `╭━━★彡 ${icon} ${title} 彡★━━╮`;
}

function menuText(allCommands) {
  const have = new Set(allCommands);
  const total = allCommands.length;
  const lines = [
    box('🜏', 'ᴀʀᴄʜɪᴛᴇᴄᴛ 2'),
    `┃ 𖤓 Prefix: ${PREFIX}`,
    `┃ 𖤓 Name: Architect 2`,
    `┃ 𖤓 Version: ${VERSION}`,
    `┃ 𖤓 Total Commands: ${total}`,
    '╰━━━━━━━━━━━━━╯',
    '',
    'ꕥ .profile to see your hunter (only what you choose to show)',
    'ꕥ .move to travel and discover new spells and skills',
    '',
  ];

  const shown = new Set();
  for (const s of SECTIONS) {
    const rows = s.cmds.filter((c) => have.has(c));
    if (!rows.length) continue;
    lines.push(box(s.icon, s.title));
    for (const c of rows) {
      shown.add(c);
      lines.push(`┃ 𖤓 ${PREFIX}${SHOWN_NAME[c] || c}`);
    }
    lines.push('╰━━━━━━━━━━━━━╯', '');
  }

  const other = allCommands.filter((c) => !shown.has(c));
  if (other.length) {
    lines.push(box('📦', 'ᴏᴛʜᴇʀ'));
    for (const c of other) lines.push(`┃ 𖤓 ${PREFIX}${c}`);
    lines.push('╰━━━━━━━━━━━━━╯', '');
  }

  lines.push('⚡ *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴛʜᴇ ᴀʀᴄʜɪᴛᴇᴄᴛ 2*');
  return lines.join('\n');
}

module.exports = { menuText, SECTIONS };
