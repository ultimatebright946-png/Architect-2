'use strict';
// Hunter Association by country. A player's branch is their phone's calling code unless they choose one with .setcountry.
// Ported from the old bot's lib/extra.js (country part only). Power comes from src/game/hunter.js.
const hunter = require('./hunter');

const CODES = { '1': 'United States / Canada', '7': 'Russia', '20': 'Egypt', '27': 'South Africa', '30': 'Greece', '31': 'Netherlands', '32': 'Belgium', '33': 'France', '34': 'Spain', '39': 'Italy', '40': 'Romania', '41': 'Switzerland', '43': 'Austria', '44': 'United Kingdom', '45': 'Denmark', '46': 'Sweden', '47': 'Norway', '48': 'Poland', '49': 'Germany', '51': 'Peru', '52': 'Mexico', '53': 'Cuba', '54': 'Argentina', '55': 'Brazil', '56': 'Chile', '57': 'Colombia', '58': 'Venezuela', '60': 'Malaysia', '61': 'Australia', '62': 'Indonesia', '63': 'Philippines', '64': 'New Zealand', '65': 'Singapore', '66': 'Thailand', '81': 'Japan', '82': 'South Korea', '84': 'Vietnam', '86': 'China', '90': 'Turkey', '91': 'India', '92': 'Pakistan', '93': 'Afghanistan', '94': 'Sri Lanka', '95': 'Myanmar', '98': 'Iran', '211': 'South Sudan', '212': 'Morocco', '213': 'Algeria', '216': 'Tunisia', '218': 'Libya', '220': 'Gambia', '221': 'Senegal', '223': 'Mali', '225': 'Ivory Coast', '226': 'Burkina Faso', '227': 'Niger', '228': 'Togo', '229': 'Benin', '230': 'Mauritius', '231': 'Liberia', '232': 'Sierra Leone', '233': 'Ghana', '234': 'Nigeria', '235': 'Chad', '236': 'Central African Republic', '237': 'Cameroon', '238': 'Cape Verde', '240': 'Equatorial Guinea', '241': 'Gabon', '242': 'Congo', '243': 'DR Congo', '244': 'Angola', '249': 'Sudan', '250': 'Rwanda', '251': 'Ethiopia', '252': 'Somalia', '253': 'Djibouti', '254': 'Kenya', '255': 'Tanzania', '256': 'Uganda', '257': 'Burundi', '258': 'Mozambique', '260': 'Zambia', '261': 'Madagascar', '263': 'Zimbabwe', '264': 'Namibia', '265': 'Malawi', '266': 'Lesotho', '267': 'Botswana', '268': 'Eswatini', '351': 'Portugal', '352': 'Luxembourg', '353': 'Ireland', '354': 'Iceland', '358': 'Finland', '380': 'Ukraine', '420': 'Czechia', '852': 'Hong Kong', '880': 'Bangladesh', '886': 'Taiwan', '961': 'Lebanon', '962': 'Jordan', '964': 'Iraq', '966': 'Saudi Arabia', '971': 'United Arab Emirates', '972': 'Israel', '977': 'Nepal' };

function countryOf(player, id) {
  if (player && player.country) return player.country;
  const n = String(id || (player && player.id) || '').split('@')[0].replace(/\D/g, '');
  for (let l = 3; l >= 1; l--) { const c = CODES[n.slice(0, l)]; if (c) return c; }
  return 'Unknown';
}

// Chooses a branch. An empty name clears the choice.
function setCountry(player, name) {
  name = String(name || '').trim().slice(0, 40);
  if (!name) { delete player.country; return { ok: true, msg: 'Country reset to your phone code: ' + countryOf(player) }; }
  player.country = name.replace(/\b\w/g, (c) => c.toUpperCase());
  return { ok: true, msg: 'Your Hunter Association branch is now ' + player.country + '.' };
}

// Hunters who have played: the players map without anyone at level 1 who never registered.
function pool(store) {
  return Object.values(store.data.players).filter((p) => p.level > 1 || p.history);
}

// Top hunters, optionally filtered by country (partial, case-insensitive match).
function board(store, country, n = 10) {
  let list = pool(store).map((p) => ({ p, c: countryOf(p), power: hunter.power(p) }));
  if (country) {
    const q = country.toLowerCase();
    list = list.filter((x) => x.c.toLowerCase().includes(q));
  }
  return list.sort((a, b) => b.power - a.power).slice(0, n);
}

// One row per country: its size and its strongest hunter.
function branches(store) {
  const groups = {};
  pool(store).forEach((p) => {
    const c = countryOf(p);
    (groups[c] = groups[c] || []).push({ p, power: hunter.power(p) });
  });
  return Object.keys(groups).map((c) => {
    groups[c].sort((a, b) => b.power - a.power);
    return { country: c, count: groups[c].length, greatest: groups[c][0].p, power: groups[c][0].power };
  }).sort((a, b) => b.power - a.power);
}

function greatestOf(store, player) {
  const c = countryOf(player);
  const top = board(store, c, 1)[0];
  return Boolean(top && top.p.id === player.id && countryOf(top.p) === c);
}

module.exports = { CODES, countryOf, setCountry, board, branches, greatestOf };
