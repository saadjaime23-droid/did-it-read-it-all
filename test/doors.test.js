import assert from 'node:assert/strict';
import { test } from 'node:test';
import { complaint, set, tooLong } from '../src/ask.js';
import { DOORS, PLACES, doorOf, looksLikeEmbeddings, own, stream } from '../src/doors.js';
import { READERS, readerFor } from '../src/readers.js';
import { distance } from '../src/embeddings.js';

test('it knows each way to talk by its address', () => {
  const cases = { 'https://api.openai.com/v1/chat/completions': 'openai', 'https://api.openai.com/v1/responses': 'responses', 'https://api.anthropic.com/v1/messages': 'anthropic', 'http://localhost:11434/api/chat': 'ollama', 'http://localhost:11434/api/generate': 'generate', 'http://localhost:11434/api/embed': 'ollamaEmbed', 'http://localhost:11434/api/embeddings': 'ollamaEmbeddings', 'http://localhost:1234/v1/embeddings': 'embeddings', 'http://localhost:8080/embed': 'tei', 'https://api.cohere.com/v2/embed': 'cohere', 'https://api.pinecone.io/embed': 'pinecone', 'http://localhost:8000/v1/completions': 'completions', 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash:generateContent?key=1': 'gemini', 'https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent': 'geminiEmbed' };
  for (const [url, door] of Object.entries(cases)) assert.equal(doorOf(url), door, url);
  assert.equal(doorOf('https://my.app/ask'), null);
  for (const place of Object.values(PLACES)) for (const kind of ['chat', 'embeddings']) if (place[kind]) assert.equal(DOORS[doorOf(place.base + place[kind].replace('{model}', 'x'))]?.reads, kind, place.name + kind);
});

test('each door can read its own answer', () => {
  assert.equal(DOORS.openai.answer({ choices: [{ message: { content: '1: a b', reasoning_content: 'hm' } }] }), '1: a b\nhm');
  assert.equal(DOORS.responses.answer({ output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: '1: a b' }] }] }), '1: a b');
  assert.equal(DOORS.anthropic.answer({ content: [{ type: 'text', text: '1: a b' }] }), '1: a b');
  assert.equal(DOORS.anthropic.count({ usage: { input_tokens: 5, cache_read_input_tokens: 100 } }), 105);
  assert.equal(DOORS.gemini.answer({ candidates: [{ content: { parts: [{ text: '1: a b' }] } }] }), '1: a b');
  assert.equal(DOORS.ollama.count({}), null);
  assert.deepEqual(DOORS.cohere.vector({ embeddings: { float: [[1, 2]] } }), [1, 2]);
  assert.deepEqual(DOORS.tei.vector([[1, 2]]), [1, 2]);
  assert.equal(DOORS.tei.vector({ error: 'x' }), null);
});

test('an app of your own gets the text where you say', () => {
  const door = own('{"messages":[{"role":"user","content":"Hi: {{text}}"}],"n":1}');
  assert.deepEqual(door.body({ system: 'S', user: 'U' }), { messages: [{ role: 'user', content: 'Hi: S\n\nU' }], n: 1 });
  assert.throws(() => own('{"message":"hello"}'), /\{\{text\}\}/);
  assert.throws(() => own('{message: "{{text}}"}'), /not JSON/);
});

test('an answer that comes little by little is put together', () => {
  assert.equal(stream('data: {"choices":[{"delta":{"content":"cop"}}]}\n\ndata: {"choices":[{"delta":{"content":"per falcon"}}]}\n\ndata: [DONE]\n\n'), 'copper falcon');
  assert.equal(stream('event: x\ndata: cop\n\ndata: per\n\n'), 'copper');
  assert.equal(stream('{"response":"cop"}\n{"response":"per"}\n'), 'copper');
  assert.equal(stream('Just text.\nIn two lines.'), null);
  assert.equal(stream('{"answer":"one"}'), null);
});

test('--set changes something deep in the request', () => {
  assert.deepEqual(set({ model: 'x', options: { a: 1 } }, ['options.num_ctx=16384', 'truncate=false', 'plugins=[{"id":"y"}]', 'word=hello']), { model: 'x', options: { a: 1, num_ctx: 16384 }, truncate: false, plugins: [{ id: 'y' }], word: 'hello' });
  assert.throws(() => set({}, ['nothing']), /name and a value/);
});

test('it can tell "too long" from other complaints', () => {
  for (const message of ["This model's maximum context length is 8192 tokens", 'the request exceeds the available context size, try increasing it', 'Input validation error: `inputs` must have less than 512 tokens. Given: 900', 'prompt is too long: 210000 tokens > 200000 maximum']) assert.ok(tooLong({ status: 400, json: { error: { message } }, text: '' }), message);
  assert.ok(!tooLong({ status: 401, json: { error: { message: 'Invalid token' } }, text: '' }));
  assert.ok(!tooLong({ status: 400, json: { error: { message: 'Invalid model' } }, text: '' }));
  // They speak of tokens and of exceeding, and none of them is about a long text.
  for (const message of ['Invalid API token', 'Organization spend limit exceeded', "Unsupported parameter: 'max_tokens'", 'context deadline exceeded']) assert.ok(!tooLong({ status: 400, json: { error: { message } }, text: '' }), message);
  assert.equal(complaint({ json: { detail: [{ msg: 'x' }] }, text: '' }), '[{"msg":"x"}]');
});

test('everything that we say about a reader has where to read it', () => {
  for (const each of READERS) { assert.ok(/^https:\/\//.test(each.read), each.name); assert.ok([null, 'start', 'middle', 'end'].includes(each.cuts)); assert.equal(each.quiet, each.cuts !== null, each.name); }
  assert.equal(readerFor('ollama', 'embeddings', 'all-minilm').key, 'ollama');
  assert.equal(readerFor(null, 'embeddings', 'sentence-transformers/all-MiniLM-L6-v2').key, 'minilm');
  assert.equal(readerFor(null, 'chat', 'x'), null);
  for (const name of ['nomic-embed-text', 'all-minilm', 'BAAI/bge-small-en-v1.5', 'voyage-4', 'intfloat/e5-base']) assert.ok(looksLikeEmbeddings(name), name);
  for (const name of ['llama3.2', 'gpt-6.1-terra', 'qwen3:0.6b', 'gemma3:4b']) assert.ok(!looksLikeEmbeddings(name), name);
});

test('the distance between two vectors', () => {
  assert.equal(distance([1, 0], [2, 0]), 0);
  assert.equal(distance([1, 0], [0, 1]), 1);
});
