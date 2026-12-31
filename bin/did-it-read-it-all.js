#!/usr/bin/env node
import fs from 'node:fs';
import { PLACES, looksLikeEmbeddings } from '../src/doors.js';
import { doorOf, investigate } from '../src/index.js';
import { json, terminal } from '../src/report.js';
import { send } from '../src/ask.js';

const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const HELP = `
  Is your AI reading everything you send it?

  did-it-read-it-all <where> <model>          a model that you talk to
  did-it-read-it-all <where> <model> --embeddings   a model that makes vectors, for searching

  <where> is a name or an address:
    ${Object.keys(PLACES).join(', ')}
    http://localhost:8000/v1    https://my.app/api/chat

  --tokens 10000      How much to send. Put as much as your app sends
  --file notes.md     With embeddings: your own text, to see where it stops reading
  --body '{"message":"{{text}}"}'   For an app of your own: what it gets, with {{text}} in its place
  --set options.num_ctx=16384       Change something in the request, to try a cure
  -H "Authorization: Bearer …"      A header. For the names above, the key comes from the environment
  --patience 900      Seconds to wait for each answer
  --json              Print everything as JSON
  --version  --help

  Examples
    did-it-read-it-all ollama llama3.2
    did-it-read-it-all ollama nomic-embed-text --file notes.md
    did-it-read-it-all openai gpt-6.1-terra --tokens 50000
    did-it-read-it-all https://my.app/api/chat --body '{"message":"{{text}}"}'

  Exit code: 0 it reads all of it, 1 it does not, 2 nobody knows.
`;

const stop = (message) => { console.error(`\n  ${String(message).split('\n').join('\n  ')}\n`); process.exit(2); };
const words = process.argv.slice(2), plain = [], headers = {}, changes = [], own = { tokens: 10000, patience: 900 };
if (!words.length || words.includes('--help') || words.includes('-h')) { console.log(HELP); process.exit(words.length ? 0 : 2); }
if (words.includes('--version')) { console.log(version); process.exit(0); }
for (let i = 0; i < words.length; i++) {
  const [name, inline] = /^--\w+=/.test(words[i]) ? [words[i].slice(0, words[i].indexOf('=')), words[i].slice(words[i].indexOf('=') + 1)] : [words[i]], value = () => inline ?? words[++i] ?? stop(`${name} needs something after it.`);
  if (name === '--tokens') own.tokens = Number(value().replace(/[,_]/g, '')); else if (name === '--patience') own.patience = Number(value());
  else if (name === '--file') own.file = value(); else if (name === '--body') own.body = value(); else if (name === '--model') own.model = value();
  else if (name === '--set') changes.push(value());
  else if (name === '-H' || name === '--header') { const header = value(), at = header.indexOf(':'); if (at < 1) stop(`"${header}" is not a header.`); headers[header.slice(0, at).trim()] = header.slice(at + 1).trim(); }
  else if (name === '--embeddings') own.embeddings = true; else if (name === '--chat') own.embeddings = false; else if (name === '--json') own.json = true;
  else if (name.startsWith('-')) stop(`I do not know ${name}. Try --help.`); else plain.push(name);
}
if (!(own.tokens >= 1000)) stop('--tokens needs a number, from 1000 up.');
if (!(own.patience > 0)) stop('--patience needs a number of seconds.');
const [where, model = own.model ?? null] = plain;
if (!where) stop('Which one? Try --help.');

let url = where, place = PLACES[where.toLowerCase().replace(/[.\- ]/g, '')];
const vectors = own.embeddings ?? (own.file !== undefined || (place && !place.chat) || looksLikeEmbeddings(model));
if (place) {
  let { base } = place;
  if (place === PLACES.ollama && process.env.OLLAMA_HOST) { base = process.env.OLLAMA_HOST.replace(/\/$/, ''); if (!/^https?:/.test(base)) base = `http://${base}`; base = base.replace('//0.0.0.0', '//localhost'); if (!/:\d+$/.test(base) && base.startsWith('http://')) base += ':11434'; }
  const path = vectors ? place.embeddings : place.chat;
  if (!path) stop(vectors ? `${place.name} has no models of embeddings that I know.` : `${place.name} only makes vectors.`);
  if (place.env) { const key = process.env[place.env]; if (key && !Object.keys(headers).length) headers[place.header ?? 'Authorization'] = place.header ? key : `Bearer ${key}`; else if (!key && !Object.keys(headers).length) stop(`There is no key. Put it in ${place.env}.`); }
  url = base + path.replace('{model}', model ?? '');
} else {
  if (!/^https?:\/\//.test(url)) { if (/^[\w-]+$/.test(url)) stop(`"${url}" is not a name that I know. They are: ${Object.keys(PLACES).join(', ')}.`); url = `http://${url}`; }
  try { new URL(url); } catch { stop(`"${where}" is not an address.`); }
  // An address without a path, or only with /v1: the rest is always the same.
  if (!own.body && !doorOf(url)) { const { pathname, port } = new URL(url); if (/^\/(v1\/?)?$/.test(pathname)) { const root = url.replace(/\/(v1\/?)?$/, ''); url = port === '11434' && pathname === '/' ? root + (vectors ? '/api/embed' : '/api/chat') : `${root}/v1/${vectors ? 'embeddings' : 'chat/completions'}`; } }
}

if (!own.body && !doorOf(url)) stop(`I do not know how to talk to ${url}.\nFor an app of your own, say what it gets: --body '{"message":"{{text}}"}'`);

/** What there is, when somebody does not say the model. */
async function choices() {
  const { origin } = new URL(url), names = [];
  for (const path of ['/api/tags', '/v1/models']) { try { const { json: list } = await send(origin + path, { method: 'GET', headers, patience: 4000 }); names.push(...(list?.models ?? list?.data ?? []).map((each) => each.name ?? each.id).filter(Boolean)); } catch { /* It is not there. */ } if (names.length) break; }
  return names;
}
const needs = !own.body && !/\/embed$/.test(url) && !/:\w+Content$/.test(url);
if (!model && (needs || place)) { if (place !== PLACES.tei) { const names = await choices(); stop(`Which model? Put its name at the end.${names.length ? `\nThere are: ${names.slice(0, 20).join(', ')}` : ''}`); } }

let text = null;
if (own.file) { try { text = fs.readFileSync(own.file === '-' ? 0 : own.file, 'utf8'); } catch { stop(`There is no file ${own.file}.`); } }
const live = process.stderr.isTTY && !own.json, color = process.stdout.isTTY ? !process.env.NO_COLOR : Boolean(process.env.FORCE_COLOR && process.env.FORCE_COLOR !== '0');
const STEPS = { short: 'Sending a few lines', control: 'Seeing if it can repeat what it reads', big: `Sending ${text ? 'all of it' : `about ${own.tokens.toLocaleString('en-US')} tokens`}`, again: 'Sending it again', search: 'Looking for the last word that it reads' };
let label = '', start = Date.now(), ticker = null;
const draw = () => process.stderr.write(`\r\x1b[2K  ${label} ${Math.round((Date.now() - start) / 1000)} s`), quiet = () => { clearInterval(ticker); if (live) process.stderr.write('\r\x1b[2K'); };
try {
  const found = await investigate({ url, model, headers, changes, text, tokens: own.tokens, body: own.body, patience: own.patience * 1000 }, { onStep: (step) => { if (!live) return; if (label !== STEPS[step]) start = Date.now(); label = STEPS[step]; clearInterval(ticker); ticker = setInterval(draw, 250); draw(); } });
  quiet();
  console.log(own.json ? json(found) : terminal(found, { color, width: process.stdout.columns ?? 88 }));
  process.exitCode = { all: 0, cut: 1, refused: 1, forgot: 1, unclear: 2 }[found.verdict];
} catch (error) {
  quiet();
  const why = { ENOTFOUND: 'There is no such address.', ECONNREFUSED: `Nobody answers there. Is ${place?.name ?? 'the server'} on?`, ECONNRESET: 'The connection was closed without an answer.', PATIENCE: `${error.message} A big text can take long in a small computer: try --patience 3600, or fewer --tokens.` }[error.code ?? error.errors?.[0]?.code];
  const names = error.status === 404 && model ? await choices() : [];
  stop(`${why ?? error.message}\n${url}${names.length ? `\nThere are: ${names.slice(0, 20).join(', ')}` : ''}`);
}
