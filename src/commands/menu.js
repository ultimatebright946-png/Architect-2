// .menu - laid out like the old bot's menu: boxed sections, one command per row, and a header block.
// Every command is listed under a section. HIDDEN commands still work but are not shown on the menu.
const VERSION = '0.1.0';
const PREFIX = process.env.PREFIX || '.';

// Section titles use the same small-caps style as the old bot.
const SECTIONS = [
  { icon: '🜏', title: 'ɢᴇɴᴇʀᴀʟ', cmds: ['menu', 'help', 'howto', 'tutorial', 'start', 'guide', 'ping', 'alive', 'uptime', 'runtime', 'owner', 'commands', 'support', 'ai', 'ask', 'chat', 'calc', 'math', 'register'] },
  { icon: '🔗', title: 'ɢʀᴏᴜᴘ ʟɪɴᴋs', cmds: ['officialgc', 'group', 'community', 'communitygc', 'botgc'] },
  { icon: '👤', title: 'ᴘʀᴏꜰɪʟᴇ & ʀᴀɴᴋs', cmds: ['profile', 'stats', 'status', 'hunter', 'hunterinfo', 'rank', 'exp', 'xp', 'level', 'top', 'toph', 'hunterboard', 'lb', 'leaderboard', 'class', 'classes', 'combatclass', 'combatclasses', 'hunterclass', 'race', 'myrace', 'allocate', 'addpoint', 'spend', 'mana', 'mp', 'claim_gift', 'xmas', 'newyear'] },
  { icon: '🗿', title: 'sᴛᴀɴᴅs', cmds: ['stand', 'awaken', 'standawaken', 'standcreate', 'changestand', 'mystand', 'standinfo'] },
  { icon: '🌑', title: 'ʜᴜɴᴛᴇʀ', cmds: ['move', 'gate', 'hunt', 'hunt1', 'dungeons', 'skills', 'skillup', 'upgradeskill', 'hunterskills', 'learned', 'spells', 'cast_spell', 'use_skill', 'skillgen', 'genskills', 'minerals'] },
  { icon: '⛏️', title: 'ᴅᴜɴɢᴇᴏɴs & ᴡᴇᴀᴘᴏɴs', cmds: ['dungeon', 'gates', 'enter', 'raid', 'buydungeon', 'ores', 'materials', 'craft', 'armory', 'sellweapon', 'buyweapon', 'refuseweapon'] },
  { icon: '🧬', title: 'ᴏʀɪɢɪɴ', cmds: ['races', 'titles', 'bonds', 'pathways', 'pathway', 'affinity', 'chooseclass', 'forgeskill', 'myskill', 'signature'] },
  { icon: '🆚', title: 'ᴠs & ɢᴀᴍᴇs', cmds: ['vs', 'cc', 'powerscale', 'battlecard', 'duel', 'team', '4v4', 'teamduel'] },
  { icon: '🐾', title: 'ᴘᴏᴋᴇᴍᴏɴ', cmds: ['pokemon', 'pokedex', 'catch', 'party', 'switch', 'choosepokemon', 'starter', 'pc1', 'pc2', 'pc3', 'pc4'] },
  { icon: '⚔️', title: 'ʙᴀᴛᴛʟᴇ', cmds: ['pvp', 'accept', 'decline', 'attack', 'pvp4', 'hit', 'boss', 'fight', 'fightstatus', 'battlestatus', 'forfeit', 'punch', 'kick', 'slash', 'parry', 'dodge', 'jump', 'block', 'counter', 'charge', 'skill', 'ultimate', 'retreat', 'finish'] },
  { icon: '🌀', title: 'ᴜɴɪᴠᴇʀsᴇs', cmds: ['warp_universe', 'star_tl', 'star_info', 'create_universe', 'delete_universe', 'bring_back_universe', 'list_universe+', 'list_universe-', 'concepts', 'deleteconcept', 'restoreconcept'] },
  { icon: '📜', title: 'ǫᴜᴇsᴛs, ᴍᴀᴘ & ᴄʜᴀʀᴍs', cmds: ['explore', 'ex', 'rest', 'camp', 'bench', 'spot', 'map', 'zones', 'travel', 'quests', 'quest', 'journal', 'startquest', 'abandon', 'artifacts', 'equipcharm', 'unequip', 'gear', 'equipment'] },
  { icon: '🚩', title: 'ᴀʀᴍʏ & ᴅɪᴠɪsɪᴏɴs', cmds: ['army', 'shadows', 'extract', 'rally', 'recruit', 'awakening', 'trials', 'statuswindow', 'window', 'myclass', 'myskills', 'skilllist', 'divisions', 'dcreate', 'dassign', 'dmerge', 'dsplit', 'drename', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'd9', 'armywar', 'shadowwar', 'armystatus', 'warstatus'] },
  { icon: '🏰', title: 'ɢᴜɪʟᴅs & ɢᴜɪʟᴅ ᴡᴀʀs', cmds: ['guild', 'guilds', 'guildlist', 'createguild', 'guildcreate', 'joinguild', 'guildjoin', 'leaveguild', 'guildleave', 'guildinfo', 'myguild', 'guildmembers', 'guilddonate', 'guildinvite', 'guildaccept', 'guildreject', 'guildkick', 'guildtop', 'guildbank', 'gbank', 'guilddeposit', 'gdeposit', 'guildwithdraw', 'gwithdraw', 'guildwar', 'guildwars', 'gwar', 'gwars', 'association', 'hunterassociation', 'branch', 'nationalboard', 'natboard', 'countryboard', 'greatest', 'greatesthunter', 'setcountry', 'wat', 'watfriday', 'friday'] },
  { icon: '🔐', title: 'ᴡᴇʙsɪᴛᴇ ᴀᴄᴄᴏᴜɴᴛ', cmds: ['signup', 'website', 'site', 'linkaccount', 'unlinkaccount', '2fa', 'twofa', 'weblogin'] },
  { icon: '🏛️', title: 'ᴄᴏᴜʀᴛ & ᴛʜʀᴏɴᴇ', cmds: ['hierarchy', 'setqueen', 'crownqueen', 'removequeen', 'dethrone', 'throne', 'royals', 'king', 'queen', 'title', 'mytitle', 'mod', 'unmod', 'modlist', 'settitle', 'exile', 'pardon', 'warnplayer', 'warnings', 'fallen', 'revive', 'raise', 'broadcast', 'bc', 'monarchboard', 'rulerboard', 'monarchleaderboard', 'throwdungeon', 'releasedungeon'] },
  { icon: '🛡️', title: 'ɢʀᴏᴜᴘ ᴀᴅᴍɪɴ', cmds: ['infogc', 'groupinfo', 'gcinfo', 'tagall', 'everyone', 'hidetag', 'remove', 'add', 'promote', 'demote', 'mute', 'silence', 'unmute', 'warn', 'close', 'lock', 'open', 'unlock', 'link', 'invite', 'antilink', 'welcome', 'setwelcome', 'flag', 'flaglist', 'out', 'registerall', 'announceall', 'scanhunters'] },
  { icon: '🎨', title: 'ᴛʜᴇᴍᴇs & ᴠɪᴇᴡ ᴏɴᴄᴇ', cmds: ['vt', 'settheme', 'setwallpaper', 'resettheme'] },
  { icon: '🎭', title: 'ꜰᴜɴ & ʀᴇᴀᴄᴛɪᴏɴs', cmds: ['weather', 'speak', 'tts', 'addbot', 'joke', 'fact', 'quote', 'dice', 'roll', 'flip', 'coin', '8ball', 'kill', 'gay', 'murder', 'hug', 'kiss', 'slap', 'pat', 'cuddle', 'bite', 'poke', 'wave', 'shoot', 'bonk', 'yeet', 'highfive', 'handhold', 'tickle', 'feed', 'cute', 'smart', 'dumb', 'lucky', 'unlucky', 'aura', 'rizz', 'straight', 'sigma', 'alpha', 'beta', 'simp', 'goon', 'delulu', 'downbad', 'npc', 'baddie', 'les', 'afk', 'away', 'brb'] },
  { icon: '📜', title: 'sʏsᴛᴇᴍ', cmds: ['dailyquest', 'dq', 'lore', 'sololeveling', 'sl', 'version', 'host', 'whoami', 'architect', 'system', 'systemstatus'] },
  { icon: '💞', title: 'sᴏᴄɪᴀʟ', cmds: ['char', 'talk', 'ship', 'love', 'gender', 'setgender', 'iam'] },
  { icon: '🖼️', title: 'ᴘɪᴄᴛᴜʀᴇs & sᴛɪᴄᴋᴇʀs', cmds: ['waifu', 'anime', 'neko', 'sticker', 's', 'soundsticker', 'ssticker', 'toimage', 'toimg'] },
  { icon: '🏦', title: 'ᴀʀᴇɴᴀ & ʀᴇsᴛᴏʀᴇ', cmds: ['vault', 'minigame', 'arena', 'code', 'otp', 'rc', 'redeem', 'smanhwa', 'manhwa', 'readlist', 'edit', 'editmsg', 'battle1', 'survival'] },
  { icon: '📥', title: 'ᴅᴏᴡɴʟᴏᴀᴅs & ᴘɪᴄᴛᴜʀᴇs', cmds: ['ytmp4', 'video', 'tiktok', 'tt', 'pinterest', 'img', 'image', 'character', 'charimg', 'pfp', 'tomp3'] },
  { icon: '🎵', title: 'ᴍᴜsɪᴄ & ᴍᴇᴅɪᴀ', cmds: ['play', 'song', 'music', 'ytmp3', 'queue', 'q', 'next', 'skip', 'nowplaying', 'np', 'clearqueue', 'cq', 'removequeue', 'rq', 'shufflequeue', 'shuffle', 'pause', 'resume', 'volume', 'vol'] },
  { icon: '🎰', title: 'ᴄᴀsɪɴᴏ', cmds: ['casino', 'gamblegc', 'gcid', 'slots', 'gamble', 'coinflip', 'cf', 'gdice', 'betdice', 'roulette', 'rl', 'wheel', 'spin', 'crash', 'horserace', 'horse', 'scratch', 'blackjack', 'bj', 'bjhit', 'bjstand', 'bjdouble', 'highlow', 'hilo', 'higher', 'lower', 'cashout', 'poker', 'hold', 'lottery', 'lotto'] },
  { icon: '🪙', title: 'ᴇᴄᴏɴᴏᴍʏ', cmds: ['balance', 'bal', 'wallet', 'me', 'daily', 'work', 'give', 'pay', 'send', 'transactions', 'tx', 'history', 'statement', 'miners', 'mine', 'collect', 'shop', 'store', 'buy', 'inventory', 'inv', 'bag', 'use', 'transfer', 'approve', 'reject', 'armour', 'buy_armour', 'sell', 'weapons', 'forge', 'equip', 'wield', 'equipweapon', 'gshop', 'gbuy', 'packages', 'bank', 'deposit', 'dep', 'withdraw', 'wd', 'borrow', 'loan', 'repay', 'payloan', 'debt', 'myloan', 'rob'] },
  { icon: '🃏', title: 'ᴄᴀʀᴅs', cmds: ['cards', 'mycards', 'cardpack', 'buypack', 'carddaily', 'freecard', 'claim', 'card', 'cardinfo', 'sellcard', 'givecard', 'cardtop'] },
  { icon: '🏆', title: 'ʙᴛɢ & ᴀᴄʜɪᴇᴠᴇᴍᴇɴᴛs', cmds: ['dailybtg', 'claimbtg', 'earnbtg', 'btgways', 'achievements', 'achievement', 'badges', 'equipbadge'] },
  { icon: '📢', title: 'sᴛᴀꜰꜰ & ᴇᴠᴇɴᴛs', cmds: ['announce', 'systemmsg', 'spawn', 'spawncard', 'spawnboss', 'worldboss', 'spawndungeon', 'opengate', 'grantxp', 'givexp', 'givegold', 'restore', 'monitor', 'inspect', 'grantmonarch', 'removemonarch', 'removeruler', 'dismissmonarch', 'monarchinfo', 'possesslog', 'hunterlog'] },
  { icon: '👑', title: 'ᴄʀᴇᴀᴛᴏʀ', cmds: ['creator', 'creatorpanel', 'godmode', 'giveall', 'setall', 'shutdown', 'resetworld', 'heavens_decree', 'setsecondthrone', 'removesecondthrone', 'grantauthority', 'setaffinity', 'summonarmy', 'control', 'worldevent', 'event', 'dbstatus', 'backup', 'saveall', 'savedb', 'ban', 'unban', 'addyul', 'removeyul', 'takeyul', 'addxp', 'removexp', 'takexp', 'addgeo', 'addcurrency', 'addgold', 'addmoney', 'github', 'gitpush', 'push'] },
];

// Monarch and ruler commands and powers: they work, but they are not on the menu.
const HIDDEN = new Set([
  'seat_skills', 'seat_skill', 'setseat', 'setmonarch', 'monarchs', 'seat', 'seats', 'possess', 'possessed', 'release', 'vessels',
  'grantmoney', 'setlevel', 'setrank', 'setrace', 'setclass', 'grantpower', 'heal', 'setruler', 'rulers',
  'beastroar', 'swarmcall', 'frostbind', 'plaguetouch', 'ironwill', 'transfigure', 'whiteflame', 'dragonfear', 'arise',
  'deathgrip', 'radiance', 'bountyharvest', 'timestop', 'gravitycrush', 'dreamveil', 'tidecall', 'thunderfall', 'hush',
  'chaosbolt', 'realitywarp', 'fatebind', 'destinyweave', 'powerup',
  'power', 'usepower', 'powers', 'monarchpowers', 'monarchskills', 'mskills', 'rulerskills', 'rskills',
]);

// Every monarch and ruler skill has its own command (.apexgenesis and so on). They stay off the menu too.
const SKILL_SLUGS = new Set(
  require('../data/seat_skills').SEATS.flatMap((seat) => seat.skills.map((k) => k.name.toLowerCase().replace(/[^a-z0-9]/g, ''))),
);
const isHidden = (c) => HIDDEN.has(c) || SKILL_SLUGS.has(c);

const SHOWN_NAME = { warp_universe: 'warp_universe_<number>', 'list_universe+': 'list_universe+', 'list_universe-': 'list_universe-' };

function box(icon, title) {
  return `╭━━★彡 ${icon} ${title} 彡★━━╮`;
}

function menuText(allCommands) {
  const have = new Set(allCommands);
  const total = allCommands.length;
  const lines = [
    box('🜏', 'ᴀʀᴄʜɪᴛᴇᴄᴛ 2'),
    `┃ ☼ Prefix: ${PREFIX}`,
    `┃ ☼ Name: Architect 2`,
    `┃ ☼ Version: ${VERSION}`,
    `┃ ☼ Total Commands: ${total}`,
    '╰━━━━━━━━━━━━━╯',
    '',
    'ꕥ .profile to see your hunter (only what you choose to show)',
    'ꕥ .move to travel and discover new spells and skills',
    '',
  ];

  const shown = new Set();
  for (const s of SECTIONS) {
    const rows = s.cmds.filter((c) => have.has(c) && !isHidden(c));
    if (!rows.length) continue;
    lines.push(box(s.icon, s.title));
    for (const c of rows) {
      shown.add(c);
      lines.push(`┃ 𖤓 ${PREFIX}${SHOWN_NAME[c] || c}`);
    }
    lines.push('╰━━━━━━━━━━━━━╯', '');
  }

  // Anything not in a section and not hidden still gets listed, so no command goes missing.
  const other = allCommands.filter((c) => !shown.has(c) && !isHidden(c));
  if (other.length) {
    lines.push(box('📦', 'ᴏᴛʜᴇʀ'));
    for (const c of other) lines.push(`┃ 𖤓 ${PREFIX}${c}`);
    lines.push('╰━━━━━━━━━━━━━╯', '');
  }

  lines.push('⚡ *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴛʜᴇ ᴀʀᴄʜɪᴛᴇᴄᴛ 2*');
  return lines.join('\n');
}

// The menu goes out as the picture with a caption (the header block and the two tips), then the full list as text.
// Returns { caption, rest }. If the menu has no tips block, the whole text is the caption.
function splitMenu(text) {
  const at = text.indexOf('ꕥ .move');
  const end = at === -1 ? -1 : text.indexOf('\n\n', at);
  if (end === -1) return { caption: text, rest: '' };
  return { caption: text.slice(0, end).trim(), rest: text.slice(end).trim() };
}

// Groups the list into messages of at most max characters, breaking only between blocks.
function chunkMenu(text, max = 3500) {
  const out = [];
  let cur = '';
  for (const block of text.split('\n\n')) {
    if (cur && (cur + '\n\n' + block).length > max) { out.push(cur); cur = block; }
    else cur = cur ? cur + '\n\n' + block : block;
  }
  if (cur.trim()) out.push(cur);
  return out;
}

module.exports = { menuText, splitMenu, chunkMenu, SECTIONS, HIDDEN, isHidden };
