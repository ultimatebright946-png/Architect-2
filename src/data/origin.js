'use strict';
// Pathways, affinity matchups, forged-skill styles and the Jojo stand list are not in the new bot yet; they come from the old bot's origin.js and extras2.js.
const PATHS = { Fool: 'trickery', Chaos: 'random surges', Light: 'healing and radiance', Darkness: 'stealth and fear', Death: 'finishing blows', Life: 'regeneration', War: 'raw offence', Time: 'speed and delay', Space: 'positioning', Fate: 'critical luck', Destiny: 'foresight and fated luck', Knowledge: 'reading the enemy', Storm: 'chain attacks', Flame: 'burning damage', Void: 'cancelling effects', Order: 'defence and control' };
// Affinity: which element is strong against it and which is weak against it.
const MATCH = { Fire: ['Ice', 'Water'], Water: ['Fire', 'Lightning'], Wind: ['Earth', 'Ice'], Earth: ['Lightning', 'Wind'], Lightning: ['Water', 'Earth'], Ice: ['Wind', 'Fire'], Light: ['Dark', 'Void'], Dark: ['Void', 'Light'], Void: ['Light', 'Dark'] };
const STYLE = { Fool: 'Gambit', Chaos: 'Surge', Light: 'Halo', Darkness: 'Veil', Death: 'Scythe', Life: 'Bloom', War: 'Onslaught', Time: 'Loop', Space: 'Rift', Fate: 'Thread', Destiny: 'Ledger', Knowledge: 'Insight', Storm: 'Tempest', Flame: 'Pyre', Void: 'Null', Order: 'Decree' };
const FIRST = ['Silent', 'Crimson', 'Hollow', 'Radiant', 'Savage', 'Frozen', 'Howling', 'Eternal', 'Broken', 'Gilded', 'Venomous', 'Astral', 'Iron', 'Feral', 'Sacred', 'Ashen'];
const LAST = ['Fang', 'Requiem', 'Tempest', 'Verdict', 'Lotus', 'Guillotine', 'Comet', 'Oath', 'Maelstrom', 'Talon', 'Eclipse', 'Crown', 'Torrent', 'Reaver', 'Halo', 'Spiral'];

module.exports = { PATHS, MATCH, STYLE, FIRST, LAST };
