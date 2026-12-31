// What people see in the terminal.
export const wrap = (text, width, indent) => text.split('\n').flatMap((part) => { const out = ['']; for (const word of part.split(' ')) { if (out.at(-1) && out.at(-1).length + word.length + 1 > width - indent.length) out.push(''); out[out.length - 1] += (out.at(-1) ? ' ' : '') + word; } return out; }).map((line) => indent + line).join('\n');
const n = (value) => Math.round(value).toLocaleString('en-US');
const percent = (part) => (part > 0 && part < 0.01 ? 'less than 1%' : part < 1 && part > 0.99 ? 'more than 99%' : `${Math.round(part * 100)}%`);

/** How much of it was read, from 0 to 1. Null if nobody knows. */
export const share = (found) => (found.verdict === 'all' ? 1 : found.reads === 'embeddings' ? (found.readCharacters === null ? null : found.readCharacters / found.characters) : found.readLines === null ? null : found.readLines / found.lines);

const TITLES = {
  all: ({ reads }) => (reads === 'embeddings' ? 'Yes. It reads until the last word' : 'Yes. It read all of it'),
  refused: () => 'No, but it says so',
  forgot: () => 'It got all of it, but it does not find everything',
  unclear: () => 'Nobody knows',
  cut: (found) => {
    const part = share(found);
    if (found.reads === 'embeddings') return `No. It only reads the ${found.where === 'start' ? 'last' : 'first'} ${n(found.readWords)} words of ${n(found.words)}`;
    if (part === null) return found.where === 'start' ? 'No. It never saw the beginning' : found.where === 'end' ? 'No. It never saw the end' : 'No. There is a hole in the middle';
    return `No. It never saw ${percent(1 - part)} of what you sent`;
  },
};

/** The text as a strip: solid where it was read. */
function strip(found, width) {
  const part = share(found) ?? found.marks.filter((each) => each.found).length / found.marks.length, solid = Math.max(part > 0 ? 1 : 0, Math.min(width - (part < 1 ? 1 : 0), Math.round(part * width))), lost = width - solid;
  if (found.where === 'start') return [[false, lost], [true, solid]];
  if (found.where === 'middle') return [[true, Math.ceil(solid / 2)], [false, lost], [true, Math.floor(solid / 2)]];
  return [[true, solid], [false, lost]];
}

const SAFER = (found) => { const need = found.sent + 2048; let size = 4096; while (size < need) size *= 2; return found.server?.max ? Math.min(size, found.server.max) : size; };

/** The cure, with the names and the numbers of this case. */
export function cure(found) {
  const { reader, server, model } = found;
  if (!reader) return null;
  if (reader.key === 'ollama' && found.reads === 'chat') {
    const size = SAFER(found), mine = `${String(model).replace(/[:/].*$/, '')}-${Math.round(size / 1024)}k`;
    const known = server?.window ? `Ollama opened ${model} with a window of ${n(server.window)} tokens${server.max && server.max > server.window ? `. The model itself can read ${n(server.max)}` : ''}.` : 'Ollama opens the models with a window that is smaller than what they can read.';
    const half = server?.window && found.read && Math.abs(found.read - server.window / 2) < server.window * 0.03 ? ' And when one message does not fit, it does not fill that window: it keeps only the last half.' : '';
    const why = server?.fixed && server.window && server.fixed === server.window ? ' The model says so in its Modelfile (num_ctx).' : '';
    return { ...reader, says: known + why + half, size, code: `OLLAMA_CONTEXT_LENGTH=${size} ollama serve\n\n# or a model with a bigger window\nprintf 'FROM ${model}\\nPARAMETER num_ctx ${size}\\n' > Modelfile\nollama create ${mine} -f Modelfile`, prove: !['ollama', 'generate'].includes(found.door) ? null : `--set options.num_ctx=${size}` };
  }
  if (reader.key === 'ollama') return { ...reader, says: `It cuts what does not fit and says nothing, because "truncate" is true unless you say otherwise.${server?.window ? ` This model is open with a window of ${n(server.window)} tokens.` : ''}`, prove: found.door === 'ollamaEmbed' ? '--set truncate=false' : null };
  if (reader.key === 'llamacpp' && server?.window) return { ...reader, says: `Each request gets ${n(server.window)} tokens${server.slots > 1 ? `, and there are ${server.slots} slots` : ''}${server.max ? `. The model itself can read ${n(server.max)}` : ''}.` };
  if (reader.key === 'lmstudio' && server?.window) return { ...reader, says: `The model is loaded with ${n(server.window)} tokens${server.max > server.window ? `, and it can read ${n(server.max)}` : ''}.`, code: `lms load ${model} --context-length ${SAFER(found)}` };
  return { ...reader, says: reader.says };
}

export function terminal(found, { color = false, width = 80, name = 'did-it-read-it-all' } = {}) {
  const paint = (code) => (text) => (color ? `\x1b[${code}m${text}\x1b[0m` : String(text));
  const red = paint(31), green = paint(32), yellow = paint(33), pink = paint(35), dim = paint(2), bold = paint(1);
  const { verdict, reads } = found, room = Math.min(width, 88), out = [''], say = (text, indent = '  ') => out.push(wrap(text, room, indent));
  const mark = { all: green('✓'), cut: red('✗'), refused: yellow('!'), forgot: yellow('!'), unclear: yellow('?') }[verdict];
  out.push(`  ${dim(`${found.model ? `${found.model} at ` : ''}${found.url}`)}`, '', `  ${mark} ${bold(TITLES[verdict](found))}`, '');

  if (['all', 'cut'].includes(verdict)) {
    const long = room - 4;
    out.push(`  ${strip(found, long).filter(([, size]) => size > 0).map(([read, size]) => (read ? pink('█'.repeat(size)) : dim('░'.repeat(size)))).join('')}`);
    const [left, right] = reads === 'embeddings' ? ['first word', 'last word'] : ['line 1', `line ${n(found.lines)}`];
    out.push(dim(`  ${left}${' '.repeat(Math.max(1, long - left.length - right.length))}${right}`), '');
  }

  if (reads === 'embeddings') {
    if (verdict === 'cut') {
      const { text } = found, at = found.where === 'end' ? found.readCharacters : found.from;
      const before = text.slice(Math.max(0, at - 90), at).replace(/\s+/g, ' ').replace(/^\S*\s/, ''), after = text.slice(at, at + 90).replace(/\s+/g, ' ').replace(/\s\S*$/, '');
      say(found.where === 'end' ? 'This is where it stops:' : 'This is where it starts:'); out.push('');
      const [read, lost] = [(part) => pink(part), (part) => dim(part)];
      out.push(`    ${dim('…')}${(found.where === 'end' ? read : lost)(before)}${bold('|')}${(found.where === 'end' ? lost : read)(after)}${dim('…')}`, '');
      say(`The vector of the ${found.where === 'end' ? 'first' : 'last'} ${n(found.readCharacters)} characters and the vector of all ${n(found.characters)} are the same. So a search can never find what is in the other ${percent(1 - share(found))}.${found.read ? ` The server counted ${n(found.read)} tokens.` : ''}`);
      out.push('');
    } else if (verdict === 'all') { say(dim(`${n(found.words)} words, ${n(found.characters)} characters${found.read ? `, ${n(found.read)} tokens` : ''}. Without the last words, the vector is another one.`)); out.push(''); }
  } else {
    if (['all', 'cut', 'forgot'].includes(verdict)) {
      say(dim(found.read !== null ? `You sent about ${n(found.sent)} tokens, and the server counted ${n(found.read)}.${verdict === 'cut' ? ' It answered 200, as if nothing had happened.' : ''}` : `You sent about ${n(found.sent)} tokens. The server does not say how many it read.`)); out.push('');
    }
    const [last, next] = found.where === 'start' ? [found.marks.findLastIndex((each) => !each.found), found.marks.findIndex((each) => each.found)] : [found.marks.findLastIndex((each) => each.found), found.marks.findIndex((each) => !each.found)];
    if (verdict === 'cut' && found.readLines === null && found.where !== 'middle') { say(`It ${found.where === 'start' ? 'begins' : 'stops'} somewhere between line ${n(found.marks[Math.min(last, next)].line)} and line ${n(found.marks[Math.max(last, next)].line)}.`); out.push(''); }
    if (verdict !== 'refused' && (found.able || verdict === 'forgot')) {
      say('It was asked for the words of five lines:'); out.push('');
      for (const { line, words, found: yes } of found.marks) out.push(`    ${yes ? green('✓') : red('✗')} ${`line ${n(line)}`.padEnd(12)} ${yes ? words : dim(`${words}: it does not know`)}`);
      out.push('');
    } else if (verdict !== 'refused') { say(dim(`This model is too small to repeat what it reads, not even in a short text, so this is only what the server counted.${found.supposed ? ' Where it was cut is what this server does, and not something that we saw.' : ''}`)); out.push(''); }
    if (verdict === 'forgot') { say('This is not somebody cutting your text. Models get lost in long texts, and the small ones more. Send less, or put the important part at the beginning or at the end.'); out.push(''); }
    if (verdict === 'unclear') { say('The server does not say how many tokens it read, and the model did not know what it was asked. Try it with a bigger model.'); out.push(''); }
  }

  const help = cure(found);
  if (verdict === 'refused') {
    say(`${found.mine ? `Your text, of ${n(found.words)} words,` : `A text of about ${n(found.reads === 'chat' ? found.sent : found.tokens)} tokens`} does not fit, and the server answers with the error ${found.status}:`); out.push('');
    say(dim(found.message), '    '); out.push('');
    say('That is better than cutting it in silence. Look at what your app does with this error: many of them hide it.'); out.push('');
  }
  if (['cut', 'refused'].includes(verdict)) {
    if (help) {
      out.push(`  ${bold(verdict === 'cut' ? 'Who cuts it' : 'How much it reads')}`); say(help.says); out.push('', `  ${bold('The cure')}`); say(help.fix); out.push('');
      if (help.code) out.push(...help.code.split('\n').map((line) => (line ? `    ${line.startsWith('#') ? dim(line) : yellow(line)}` : '')), '');
      if (help.key === 'ollama' && reads === 'chat') { say(dim(`A bigger window takes more memory. If ${n(help.size)} is too much for your computer, send less.`)); out.push(''); }
      if (help.prove) { say('To see what happens before you change anything, add this to the command:'); out.push('', `    ${yellow(help.prove)}`, ''); }
      out.push(`  ${dim(help.read)}`, '');
    } else { say(reads === 'embeddings' ? `Cut your documents into pieces of ${n((found.readCharacters ?? 2000) * 0.9)} characters or less, or use a model that reads more.` : 'Look for a limit in what is between your app and the model: a library that shortens the history, a proxy, or the server of the model.'); out.push(''); }
  }
  return out.join('\n');
}

export const json = (found) => { const { said, text, reader, ...rest } = found; return JSON.stringify({ ...rest, share: share(found), reader: reader?.key ?? null }, null, 2); };
