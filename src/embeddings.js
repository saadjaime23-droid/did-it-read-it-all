// Does a model of embeddings read the whole text? The vector of a text and the vector of only its beginning are the same if it never read the rest.
import { complaint, send, set, tooLong } from './ask.js';
import { paper } from './paper.js';

/** How far apart two vectors are: 0 is the same, 2 is the opposite. */
export function distance(a, b) {
  let dot = 0, one = 0, two = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; one += a[i] * a[i]; two += b[i] * b[i]; }
  return Math.max(0, 1 - dot / Math.sqrt(one * two || 1));
}

/** Where each word ends. */
const ends = (text) => [...text.matchAll(/\S+/g)].map((word) => word.index + word[0].length);

export async function embeddings({ url, door, model, headers = {}, changes = [], tokens = 10000, text = null, patience, seed = 'paper' }, { onStep = () => {} } = {}) {
  let calls = 0, slow = 0;
  const ask = async (piece, step) => {
    onStep(step); calls++;
    const answer = await send(url, { headers, body: set(door.body({ model, text: piece }), changes), patience });
    slow = Math.max(slow, answer.ms);
    const vector = answer.status === 200 && answer.json ? door.vector(answer.json) : null;
    return { answer, vector: Array.isArray(vector) ? vector : null, tokens: vector ? door.count(answer.json) : null };
  };
  const mine = text !== null, whole = (text ?? paper(Math.max(20, Math.round(tokens / 30)), seed).lines.join('\n')).trim(), words = ends(whole), total = words.length;
  const out = { reads: 'embeddings', model, url, mine, text: whole, words: total, characters: whole.length, sent: null, read: null, readWords: null, readCharacters: null, where: null };
  if (total < 8) throw new Error('The text is too short to tell anything.');
  const small = await ask(whole.slice(0, words[Math.min(19, total - 1)]), 'short');
  if (!small.vector) throw Object.assign(new Error(small.answer.status === 200 ? 'The answer has no vector. Is it a model of embeddings?' : `The server said no: ${small.answer.status}. ${complaint(small.answer)}`), { status: small.answer.status });

  const all = await ask(whole, 'big');
  if (!all.vector) {
    if (!tooLong(all.answer)) throw Object.assign(new Error(`The server said no: ${all.answer.status}. ${complaint(all.answer)}`), { status: all.answer.status });
    return { ...out, verdict: 'refused', status: all.answer.status, message: complaint(all.answer), calls, slow };
  }
  out.read = all.tokens;
  // The same text twice is not always the same vector. What it moves by itself is not a difference.
  const again = await ask(whole, 'again'), noise = distance(all.vector, again.vector ?? all.vector), limit = Math.max(1e-7, noise * 4);
  const same = async (count) => { const piece = await ask(whole.slice(0, words[count - 1]), 'search'); if (!piece.vector) throw new Error(`The server said no: ${piece.answer.status}. ${complaint(piece.answer)}`); return distance(all.vector, piece.vector) <= limit; };

  // Without the last words. If the vector is another one, it had read them.
  if (!(await same(Math.max(1, Math.min(total - 1, Math.floor(total * 0.97)))))) {
    // And if it reads the end but not the beginning, they cut the other side.
    const from = words[Math.floor(total * 0.05)], other = await ask(whole.slice(from), 'search'), missed = other.vector && distance(all.vector, other.vector) <= limit;
    if (!missed) return { ...out, verdict: 'all', readWords: total, readCharacters: whole.length, noise, calls, slow };
    let low = Math.floor(total * 0.05), high = total - 1;
    while (high - low > 1) { const middle = Math.floor((low + high) / 2), piece = await ask(whole.slice(words[middle]), 'search'); if (piece.vector && distance(all.vector, piece.vector) <= limit) low = middle; else high = middle; }
    return { ...out, verdict: 'cut', where: 'start', readWords: total - low - 1, readCharacters: whole.length - words[low], from: words[low], noise, calls, slow };
  }
  let low = 0, high = Math.floor(total * 0.97);
  while (high - low > 1) { const middle = Math.floor((low + high) / 2); if (await same(middle)) high = middle; else low = middle; }
  return { ...out, verdict: 'cut', where: 'end', readWords: high, readCharacters: words[high - 1], noise, calls, slow };
}
