// Turns the group settings (invite links or group IDs) into WhatsApp group IDs ending in @g.us.
// An invite link is resolved through the live socket, so this only works once the bot is connected.
const INVITE = /chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/;

function parseInviteCode(value) {
  if (!value) return null;
  const m = String(value).match(INVITE);
  return m ? m[1] : null;
}

function isGroupId(value) {
  return /@g\.us$/.test(String(value || '').trim());
}

async function resolveGroup(sock, value) {
  const v = String(value || '').trim();
  if (!v) return null;
  if (isGroupId(v)) return v;
  const code = parseInviteCode(v);
  if (!code) return null;
  if (!sock || !sock.groupGetInviteInfo) throw new Error('socket not ready');
  const info = await sock.groupGetInviteInfo(code);
  return info.id;
}

// Resolve every group setting. A bad link is recorded as an error and does not stop the others.
async function resolveAll(sock, env = process.env) {
  const out = { errors: {} };
  const settings = [['GAMBLE_GC', 'gamble'], ['GUILDWAR_GC', 'guildwar'], ['ANN_GROUP', 'news']];
  for (const [key, name] of settings) {
    try {
      out[name] = await resolveGroup(sock, env[key]);
    } catch (e) {
      out[name] = null;
      out.errors[name] = e.message;
    }
  }
  return out;
}

// The gamble group's join link, for the warning sent outside it. An invite link in GAMBLE_GC is used as it is;
// a group id gets its invite code from WhatsApp once the bot is connected (see setGambleLink).
let fetchedGambleLink = null;
function setGambleLink(url) { fetchedGambleLink = url || null; }
function gambleLink() {
  const code = parseInviteCode(process.env.GAMBLE_GC);
  if (code) return `https://chat.whatsapp.com/${code}`;
  return fetchedGambleLink;
}

module.exports = { parseInviteCode, isGroupId, resolveGroup, resolveAll, setGambleLink, gambleLink };
