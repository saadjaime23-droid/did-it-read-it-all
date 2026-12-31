// The text that we send: numbered lines, and each one has two words that nobody can guess.
const FIRST = 'amber ancient blue brave bright broken calm clever copper cosmic crimson curious dusty eager early electric emerald faded frozen gentle giant golden hidden hollow humble icy indigo ivory jolly lazy little lonely lucky marble mellow misty modern narrow nervous noble orange patient plastic polite proud purple quiet rapid royal rusty scarlet secret shiny silent silver sleepy smooth solar spicy stormy sturdy velvet violet wild wooden'.split(' ');
const SECOND = 'anchor apple arrow badger balloon barrel basket beacon bicycle bottle bridge button cactus camera candle canyon carpet castle cherry comet compass coral cricket curtain dolphin dragon drum falcon feather forest garden guitar hammer harbor helmet island jacket kettle ladder lantern lemon lizard magnet mirror monkey mountain needle ocean onion otter paddle panther parrot pencil pepper piano pillow planet pocket pumpkin rabbit river rocket saddle shadow'.split(' ');

/** The same numbers for the same seed, so that a test can be repeated. */
export function dice(seed) {
  let state = [...String(seed)].reduce((sum, letter) => Math.imul(sum ^ letter.charCodeAt(0), 16777619) >>> 0, 2166136261);
  return () => { state = (state + 0x6d2b79f5) >>> 0; let t = Math.imul(state ^ (state >>> 15), state | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const REST = ['The rest of this line only takes up room, like most of what people send.', 'Nothing else here matters, but somebody has to read it.', 'This part could be a contract, a manual or an old conversation.', 'It goes on for a while, because real documents do.', 'Do not look for anything more in here.'];

/** Five places where we look: the beginning, the end and three in between. */
export const places = (lines) => (lines < 6 ? Array.from({ length: lines }, (_, i) => i) : [0, 0.25, 0.5, 0.75, 1].map((part) => Math.round(part * (lines - 1))));

/** { lines, marks: [{ line, words }] }. Lines are counted from 1. */
export function paper(count, seed = 'paper') {
  const random = dice(seed), pairs = FIRST.flatMap((a) => SECOND.map((b) => `${a} ${b}`));
  for (let i = pairs.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [pairs[i], pairs[j]] = [pairs[j], pairs[i]]; }
  const at = places(count), special = pairs.splice(0, at.length), marks = at.map((index, i) => ({ line: index + 1, words: special[i] }));
  const lines = Array.from({ length: count }, (_, i) => `Line ${i + 1}. The two words of this line are ${at.includes(i) ? special[at.indexOf(i)] : pairs[i % pairs.length]}. ${REST[i % REST.length]}`);
  return { lines, marks };
}

/** What we ask. It goes before the text and after it, because we do not know which end they will cut. */
export const question = (marks) => { const names = marks.map(({ line }) => `line ${line}`); return `The text has numbered lines. Copy the first sentence of ${names.slice(0, -1).join(', ')} and ${names.at(-1)}, exactly as it is written, one under the other. If one of those lines is not in the text, leave it out. Do not write anything else.`; };

/** Which of the marks are in the answer. */
export function found(answer, marks) {
  const flat = String(answer ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  return marks.map((mark) => ({ ...mark, found: ` ${flat} `.includes(` ${mark.words} `) }));
}
