'use strict';
// Characters for .char / .talk, lore entries for .lore, and the daily quest list. Ported from the old bot.
const CHARS = ['malfoy', 'nyx', 'mika', 'yuna', 'yako', 'erza', 'kashimo'];
const CINFO = {
  malfoy: { n: 'Architect', e: '🐍' }, nyx: { n: 'Nyx', e: '🌙' }, mika: { n: 'Mika', e: '🌸' },
  yuna: { n: 'Yuna', e: '💖' }, yako: { n: 'Yako', e: '💙' }, erza: { n: 'Erza', e: '⚔️' }, kashimo: { n: 'Kashimo', e: '🍔' },
};

const DAILY_QUEST = ['100 push-ups', '100 sit-ups', '100 squats', 'a 10 km run'];

const LORE = {
  jinwoo: ['Sung Jinwoo', 'The weakest E-Rank hunter who became the Shadow Monarch. Leveled alone through the System and raised an army that ended a war between Monarchs and Rulers.'],
  igris: ['Igris', 'The Blood-Red Commander, Jinwoo\'s first elite knight. Absolutely loyal. Kneel.'],
  beru: ['Beru', 'The Ant King. Once Jinwoo\'s enemy, now his strongest and most devoted shadow.'],
  bellion: ['Bellion', 'The Grand Marshal of the Shadows. Commands the army of the Shadow Monarch.'],
  tusk: ['Tusk', 'The orc shaman High Orc. A shadow of great power and a fierce spellcaster.'],
  iron: ['Iron', 'A knight shadow who once was a thug, raised to guard Jinwoo\'s side.'],
  tank: ['Tank', 'The bear shadow that serves as the army\'s mountain.'],
  kaisel: ['Kaisel', 'The sky dragon shadow, Jinwoo\'s mount and flying ally.'],
  haein: ['Cha Hae-In', 'S-Rank hunter of the Hunters Guild. Sword master who can sense Jinwoo\'s aura.'],
  goto: ['Goto Ryuji', 'Japan\'s S-Rank and the Hunter Association\'s Japanese guild master.'],
  thomas: ['Thomas Andre', 'The American national-level hunter called Goliath. A giant who tests the strong.'],
  baruka: ['Baruka', 'The Elf shaman. Healer, shapeshifter and the first Elf shadow of Jinwoo.'],
  antares: ['Antares', 'The Dragon Monarch. Ruler of all dragons and the greatest threat to the humans.'],
  system: ['The System', 'The Player\'s power. Gives quests, levels, stats and the right to command shadows.'],
};

module.exports = { CHARS, CINFO, DAILY_QUEST, LORE };
