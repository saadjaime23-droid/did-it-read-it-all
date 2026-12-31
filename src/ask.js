// One request. A model in a small computer can think for many minutes before the first byte, and fetch() gives up at five.
import http from 'node:http';
import https from 'node:https';

export function send(url, { method = 'POST', headers = {}, body = null, patience = 900000 } = {}) {
  return new Promise((done, fail) => {
    const start = performance.now(), target = new URL(url), data = body === null ? null : JSON.stringify(body);
    const request = (target.protocol === 'https:' ? https : http).request(target, { method, headers: { Accept: 'application/json', ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}), ...headers } }, (answer) => {
      const pieces = [];
      answer.on('data', (piece) => pieces.push(piece));
      answer.on('error', fail);
      answer.on('end', () => {
        clearTimeout(timer);
        const text = Buffer.concat(pieces).toString('utf8'); let json = null;
        try { json = JSON.parse(text); } catch { /* It is not JSON. */ }
        done({ status: answer.statusCode, headers: answer.headers, text, json, ms: performance.now() - start });
      });
    });
    const timer = setTimeout(() => request.destroy(Object.assign(new Error(`No answer in ${Math.round(patience / 1000)} s.`), { code: 'PATIENCE' })), patience);
    request.on('error', (error) => { clearTimeout(timer); fail(error); });
    request.end(data ?? undefined);
  });
}

/** What they say when something is wrong, without the wrapping. */
export function complaint({ json, text }) {
  const inside = json?.error?.message ?? json?.error ?? json?.message ?? json?.detail ?? (Array.isArray(json) ? json[0]?.error : null) ?? text;
  return String(typeof inside === 'string' ? inside : JSON.stringify(inside)).replace(/\s+/g, ' ').trim().slice(0, 500);
}
const TOO_LONG = new RegExp([
  'context[ _-]*(length|window|size)', 'maximum[ _-]*(context|input|sequence|prompt|allowed)', '(input|prompt|text|request|sequence|content)\\b.{0,40}\\b(is )?too (long|large)', 'too many (input )?tokens', 'longer than the (max|model)', 'less than \\d+ tokens',
  'exceed\\w* .{0,40}(context|tokens allowed|input (token )?(length|limit)|sequence length|max(imum)? (length|tokens))', '(token count|number of tokens).{0,40}exceed',
].join('|'), 'i');
/** They did not cut it: they said that it is too long. A bad key or a limit of money also speak of tokens and of exceeding. */
export const tooLong = (answer) => [400, 413, 422, 500].includes(answer.status) && TOO_LONG.test(complaint(answer));

/** options.num_ctx=16384 → { options: { num_ctx: 16384 } }, on top of what there is. */
export function set(body, changes) {
  const out = structuredClone(body);
  for (const change of changes) {
    const at = change.indexOf('=');
    if (at < 1) throw new Error(`"${change}" needs a name and a value, such as options.num_ctx=16384.`);
    const path = change.slice(0, at).split('.'), raw = change.slice(at + 1); let value = raw;
    try { value = JSON.parse(raw); } catch { /* A word is a word. */ }
    let here = out;
    for (const step of path.slice(0, -1)) here = here[step] = here[step] && typeof here[step] === 'object' ? here[step] : {};
    here[path.at(-1)] = value;
  }
  return out;
}
