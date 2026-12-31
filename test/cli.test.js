import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { pretend } from './pretend.js';

const BIN = fileURLToPath(new URL('../bin/did-it-read-it-all.js', import.meta.url));
const run = (args, env = {}, input = '') => new Promise((done) => { const child = spawn(process.execPath, [BIN, ...args], { env: { ...process.env, OPENAI_API_KEY: '', ...env } }); let out = '', err = ''; child.stdout.on('data', (piece) => { out += piece; }); child.stderr.on('data', (piece) => { err += piece; }); child.on('close', (code) => done({ code, out, err })); child.stdin.end(input); });

test('the command, with names and with addresses', async () => {
  const server = await pretend('ollama'), OLLAMA_HOST = server.base.replace('http://', '');
  try {
    const cut = await run(['ollama', 'tiny'], { OLLAMA_HOST });
    assert.equal(cut.code, 1); assert.match(cut.out, /No\. It never saw \d+% of what you sent/); assert.equal(cut.err, '');
    assert.equal((await run(['ollama', 'tiny', '--set', 'options.num_ctx=16384'], { OLLAMA_HOST })).code, 0);
    assert.match((await run(['ollama', 'tiny', '--embeddings', '--tokens=6,000'], { OLLAMA_HOST })).out, /only reads the first/);
    const json = JSON.parse((await run([`${server.base}/api/chat`, 'tiny', '--json'])).out);
    assert.equal(json.verdict, 'cut'); assert.equal(json.reader, 'ollama'); assert.ok(json.share < 0.45);
    const file = await run(['ollama', 'tiny', '--file', '-'], { OLLAMA_HOST }, 'one two three four five six seven eight nine ten eleven');
    assert.equal(file.code, 0); assert.match(file.out, /reads until the last word/);
  } finally { await server.close(); }
});

test('it helps when something is missing', async () => {
  const server = await pretend('ollama'), OLLAMA_HOST = server.base;
  try {
    const which = await run(['ollama'], { OLLAMA_HOST });
    assert.equal(which.code, 2); assert.match(which.err, /There are: tiny:latest, other:latest/);
    assert.match((await run(['ollama', 'nobody'], { OLLAMA_HOST })).err, /model 'nobody' not found[\s\S]*There are: tiny/);
  } finally { await server.close(); }
  assert.match((await run(['ollama', 'x'], { OLLAMA_HOST: 'http://127.0.0.1:9' })).err, /Is Ollama on\?/);
  assert.match((await run(['openai', 'gpt-5'])).err, /Put it in OPENAI_API_KEY/);
  assert.match((await run(['banana', 'x'])).err, /not a name that I know/);
  assert.match((await run(['http://localhost:1/ask'])).err, /--body/);
  assert.equal((await run(['--help'])).code, 0);
  assert.match((await run(['--version'])).out, /^\d+\.\d+\.\d+/);
});

test('whoever only makes vectors does not need to be told', async () => {
  assert.match((await run(['tei'], {})).err + '', /Is Text Embeddings Inference on\?|The server said no|no vector/);
  assert.match((await run(['jina', 'jina-clip-v2'])).err, /Put it in JINA_API_KEY/);
});

test('the key goes in its header, and is never printed', async () => {
  const server = await pretend('small', { limit: 99999 });
  try {
    const { out, err } = await run([`${server.base}/v1`, 'x', '-H', 'Authorization: Bearer secret-123']);
    assert.ok(server.calls.some(({ headers }) => headers.authorization === 'Bearer secret-123'));
    assert.ok(!(out + err).includes('secret-123'));
  } finally { await server.close(); }
});
