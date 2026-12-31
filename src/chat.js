// Does the model get the whole text? Two witnesses: what the server counted, and what the model can repeat.
import { complaint, send, set, tooLong } from './ask.js';
import { found, paper, question } from './paper.js';

const ROOM = 700;
const CONTROL = 24;

export async function chat({ url, door, model, headers = {}, changes = [], tokens = 10000, patience, seed = String(Math.random()).slice(2, 10) }, { onStep = () => {} } = {}) {
  let slow = 0, calls = 0, renamed = false, room = ROOM;
  const say = async (count, step) => {
    onStep(step); calls++;
    // The seed goes first. Without it, a server that remembers the last text could count only what is new.
    const { lines, marks } = paper(count, `${seed}-${count}`), ask = question(marks);
    const make = () => { const body = set(door.body({ model, system: `Test ${seed}-${count}. ${ask}`, user: `${lines.join('\n')}\n\n${ask}`, room }), changes); if (renamed && 'max_tokens' in body) { body.max_completion_tokens = body.max_tokens; delete body.max_tokens; } return body; };
    let answer = await send(url, { headers, body: make(), patience });
    if (answer.status === 400 && /max_completion_tokens/.test(complaint(answer)) && !renamed) { renamed = true; answer = await send(url, { headers, body: make(), patience }); }
    // A model that thinks first can spend all the room thinking, and say nothing.
    if (answer.status === 200 && room === ROOM && !door.own && !door.answer(answer.json ?? {}, answer.text).trim()) { room = ROOM * 12; answer = await send(url, { headers, body: make(), patience }); }
    slow = Math.max(slow, answer.ms);
    if (answer.status !== 200) return { count, marks, answer, long: tooLong(answer) };
    return { count, marks: found(door.answer(answer.json ?? {}, answer.text), marks), tokens: answer.json ? door.count(answer.json) : null, said: door.answer(answer.json ?? {}, answer.text), answer };
  };
  const fail = ({ answer }) => { throw Object.assign(new Error(`The server said no: ${answer.status}. ${complaint(answer)}`), { status: answer.status }); };

  // Two short ones first: how many tokens a line takes here, and whether this model can do what we ask.
  const small = await say(4, 'short'), control = await say(CONTROL, 'control');
  if (small.answer.status !== 200) fail(small);
  if (control.answer.status !== 200) fail(control);
  const counts = small.tokens !== null && control.tokens > small.tokens;
  const each = counts ? (control.tokens - small.tokens) / (CONTROL - 4) : 30, base = counts ? small.tokens - 4 * each : 230;
  // Small models leave some out even in a short text. What they do repeat is still a proof.
  const able = control.marks.filter((mark) => mark.found).length >= 4;

  const count = Math.max(CONTROL + 6, Math.round((tokens - base) / each)), sent = Math.round(base + count * each), big = await say(count, 'big');
  const out = { reads: 'chat', model, url, lines: count, sent, each, base, counts, able, control: control.marks, marks: big.marks, said: big.said ?? null, read: null, readLines: null, where: null, calls, slow };
  if (big.answer.status !== 200) { if (!big.long) fail(big); return { ...out, verdict: 'refused', status: big.answer.status, message: complaint(big.answer) }; }

  out.read = counts ? big.tokens : null;
  // The lines are not all the same size, so there is some room for error.
  const short = out.read !== null && sent - out.read > Math.max(sent * 0.04, each * 3);
  const seen = big.marks.map((mark) => mark.found), [start] = seen, end = seen.at(-1), some = seen.some(Boolean), all = seen.every(Boolean);
  const where = !some || all ? null : !start && end ? 'start' : start && !end ? 'end' : start && end ? 'middle' : seen.lastIndexOf(true) > seen.length / 2 ? 'start' : 'end';
  if (short) {
    out.readLines = Math.max(0, Math.min(count, Math.round((out.read - base) / each)));
    return { ...out, verdict: 'cut', where: where ?? null, proof: some && !all ? 'both' : 'count' };
  }
  if (all) return { ...out, verdict: 'all', readLines: count, proof: out.read === null ? 'words' : 'both' };
  if (out.read !== null && !able) return { ...out, verdict: 'all', readLines: count, proof: 'count' };
  if (!able) return { ...out, verdict: 'unclear' };
  // Nobody says that it was cut, but it does not know all of it. If what is missing is one whole piece, somebody cut it.
  const missing = seen.map((yes, i) => (yes ? null : i)).filter((i) => i !== null), piece = missing.at(-1) - missing[0] === missing.length - 1;
  if (out.read === null && piece && some && (missing.length > 1 || !start)) {
    // With one witness only, it has to say the same thing twice.
    const twice = await say(count + 1, 'again'), same = twice.answer.status === 200 && twice.marks.every((mark, i) => mark.found === seen[i]);
    return same ? { ...out, calls, verdict: 'cut', where, proof: 'words' } : { ...out, calls, verdict: 'unclear' };
  }
  return { ...out, verdict: out.read === null ? 'unclear' : 'forgot', readLines: out.read === null ? null : count, where };
}
