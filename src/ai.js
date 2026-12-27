// Always-on AI replies. Uses GROQ_API_KEY or GEMINI_API_KEY from the environment if either is set.
// With no key, it falls back to fixed replies, so the bot never goes silent.
const FALLBACK = [
  'The Architect is listening. Try .profile or .hunt.',
  'Hunter, the gates are restless. Keep moving.',
  'Ask me again when you have a stand.',
];

function fallback(text, rng = Math.random) {
  return FALLBACK[Math.floor(rng() * FALLBACK.length)];
}

const ARCH_SYSTEM = 'You are the Architect, a calm narrator in a Solo Leveling style RPG chat. Keep replies short.';

async function askGroq(prompt, key, fetchFn, system = ARCH_SYSTEM) {
  const res = await fetchFn('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: 'openai/gpt-oss-120b',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Groq ${res.status}`);
  const json = await res.json();
  return json.choices[0].message.content;
}

async function reply(text, { env = process.env, fetchFn = fetch, rng, persona } = {}) {
  const groq = env.GROQ_API_KEY;
  if (!groq) return fallback(text, rng);
  const system = persona ? `You are ${persona}, a funny, sassy anime character chatting on WhatsApp. Reply short, in English, with emojis. Max 3 lines.` : ARCH_SYSTEM;
  try {
    return await askGroq(text, groq, fetchFn, system);
  } catch (e) {
    // Daily limit or outage: stay quiet-ish rather than crash.
    return fallback(text, rng);
  }
}

module.exports = { reply, fallback };
