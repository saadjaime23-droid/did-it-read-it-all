import assert from 'node:assert/strict';
import { test } from 'node:test';
import { investigate } from '../src/index.js';
import { share, terminal } from '../src/report.js';
import { pretend } from './pretend.js';

const with_ = async (kind, options, work) => { const server = await pretend(kind, options); try { return await work(server); } finally { await server.close(); } };

test('Ollama throws away the beginning, and we say how much, why and how to cure it', () => with_('ollama', {}, async ({ base }) => {
  const found = await investigate({ url: `${base}/api/chat`, model: 'tiny', seed: 's' });
  assert.equal(found.verdict, 'cut'); assert.equal(found.where, 'start'); assert.equal(found.read, 2048); assert.equal(found.proof, 'both');
  assert.ok(Math.abs(share(found) - 0.19) < 0.03, String(share(found)));
  assert.deepEqual(found.marks.map((mark) => mark.found), [false, false, false, false, true]);
  assert.deepEqual([found.server.key, found.server.window, found.server.max], ['ollama', 4096, 131072]);
  const text = terminal(found);
  assert.match(text, /never saw 8\d% of what you sent/); assert.match(text, /only the last half/); assert.match(text, /window of 4,096 tokens/); assert.match(text, /OLLAMA_CONTEXT_LENGTH=16384/); assert.match(text, /--set options\.num_ctx=16384/);
}));

test('the cure can be tried without changing anything', () => with_('ollama', {}, async ({ base }) => {
  const found = await investigate({ url: `${base}/api/chat`, model: 'tiny', seed: 's', changes: ['options.num_ctx=16384'] });
  assert.equal(found.verdict, 'all'); assert.equal(found.proof, 'both');
}));

test('a server that says no is not one that cuts', () => with_('llamacpp', {}, async ({ base }) => {
  const found = await investigate({ url: `${base}/v1/chat/completions`, model: 'x', seed: 's' });
  assert.equal(found.verdict, 'refused'); assert.equal(found.server.slots, 4);
  assert.match(terminal(found), /exceeds the available context size/);
}));

test('without a count, what the model can repeat is enough', async () => {
  for (const [side, where] of [['start', 'start'], ['middle', 'middle'], ['end', 'end']]) await with_('silent', { side }, async ({ base }) => {
    const found = await investigate({ url: `${base}/v1/chat/completions`, model: 'x', seed: 's' });
    // When the end is cut, the second question is lost too. The first one is still there.
    assert.equal(found.verdict, 'cut', side); assert.equal(found.where, where); assert.equal(found.proof, 'words'); assert.equal(found.readLines, null);
    assert.doesNotThrow(() => terminal(found));
  });
});

test('your own app, with an answer that comes in pieces', () => with_('app', {}, async ({ base }) => {
  const found = await investigate({ url: `${base}/api/chat`, body: '{"message":"{{text}}"}', seed: 's' });
  assert.equal(found.verdict, 'cut'); assert.equal(found.where, 'start');
  assert.match(terminal(found), /begins somewhere between line \d+ and line \d+/);
}));

test('a model that cannot repeat anything is judged by the count, and we say so', () => with_('small', { limit: 99999 }, async ({ base }) => {
  const found = await investigate({ url: `${base}/v1/chat/completions`, model: 'x', seed: 's' });
  assert.equal(found.verdict, 'all'); assert.equal(found.proof, 'count'); assert.equal(found.able, false);
  assert.match(terminal(found), /too small to repeat/);
  assert.ok(!found.supposed);
}));

test('the new models of OpenAI want max_completion_tokens', () => with_('strict', { limit: 99999 }, async ({ base, calls }) => {
  const found = await investigate({ url: `${base}/v1/chat/completions`, model: 'x', seed: 's' });
  assert.equal(found.verdict, 'all');
  assert.equal(calls.filter(({ body }) => 'max_tokens' in body).length, 1);
}));

test('--tokens is about what gets sent', () => with_('small', { limit: 999999 }, async ({ base, calls }) => {
  for (const tokens of [2000, 50000]) { const found = await investigate({ url: `${base}/v1/chat/completions`, model: 'x', tokens, seed: 's' }); assert.ok(Math.abs(found.read - tokens) < tokens * 0.05, `${tokens}: ${found.read}`); }
  assert.ok(calls.length);
}));

test('a model that does not exist is an error, not a verdict', () => with_('ollama', {}, ({ base }) => assert.rejects(investigate({ url: `${base}/api/chat`, model: 'nobody' }), { status: 404 })));

test('a model that thinks first gets more room', () => with_('thinker', { limit: 4096 }, async ({ base }) => {
  const found = await investigate({ url: `${base}/v1/chat/completions`, model: 'x', seed: 's' });
  assert.equal(found.verdict, 'cut'); assert.equal(found.able, true); assert.equal(found.where, 'start');
}));
