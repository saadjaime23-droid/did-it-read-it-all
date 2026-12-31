import assert from 'node:assert/strict';
import { test } from 'node:test';
import { investigate } from '../src/index.js';
import { terminal } from '../src/report.js';
import { pretend, tokens } from './pretend.js';

const with_ = async (kind, options, work) => { const server = await pretend(kind, options); try { return await work(server); } finally { await server.close(); } };

test('it finds the exact word where a model stops reading', () => with_('tei', { limit: 256, side: 'end' }, async ({ base }) => {
  const found = await investigate({ url: `${base}/embed`, model: 'x' });
  assert.equal(found.verdict, 'cut'); assert.equal(found.where, 'end');
  assert.ok(tokens(found.text.slice(0, found.readCharacters)).length >= 256 && tokens(found.text.slice(0, found.readCharacters)).length <= 258);
  assert.equal(found.server.cuts, true);
  assert.match(terminal(found), /only reads the first \d+ words/);
  assert.match(terminal(found), /auto-truncate/);
}));

test('some cut the beginning', () => with_('tei', { limit: 256, side: 'start' }, async ({ base }) => {
  const found = await investigate({ url: `${base}/embed`, model: 'x' });
  assert.equal(found.where, 'start');
  assert.ok(Math.abs(tokens(found.text.slice(found.from)).length - 256) <= 3);
}));

test('one that reads everything', () => with_('tei', { limit: 999999, side: 'end' }, async ({ base }) => {
  const found = await investigate({ url: `${base}/embed`, model: 'x' });
  assert.equal(found.verdict, 'all'); assert.ok(found.calls <= 6);
}));

test('vectors that are never twice the same do not fool it', async () => {
  await with_('tei', { limit: 512, side: 'end', noise: 1e-5 }, async ({ base }) => { const found = await investigate({ url: `${base}/embed`, model: 'x' }); assert.equal(found.verdict, 'cut'); assert.ok(Math.abs(tokens(found.text.slice(0, found.readCharacters)).length - 512) < 6); });
  await with_('tei', { limit: 99999, side: 'end', noise: 1e-5 }, async ({ base }) => { const found = await investigate({ url: `${base}/embed`, model: 'x' }); assert.equal(found.verdict, 'all'); });
});

test('your own text, and what is not read of it', () => with_('ollama', { limit: 40 }, async ({ base }) => {
  const text = `${'The shop opens at nine and closes at six. '.repeat(8)}The password of the safe is marzipan.`;
  const found = await investigate({ url: `${base}/api/embed`, model: 'tiny', text });
  assert.equal(found.verdict, 'cut'); assert.equal(found.read, 40); assert.ok(!found.text.slice(0, found.readCharacters).includes('marzipan'));
}));

test('Ollama says no if you ask it to', () => with_('ollama', {}, async ({ base }) => {
  const found = await investigate({ url: `${base}/api/embed`, model: 'tiny', changes: ['truncate=false'] });
  assert.equal(found.verdict, 'refused'); assert.match(terminal(found), /exceeds the context length/);
}));

test('OpenAI says no', () => with_('openai', { limit: 8192 }, async ({ base }) => {
  assert.equal((await investigate({ url: `${base}/v1/embeddings`, model: 'text-embedding-3-small', tokens: 12000 })).verdict, 'refused');
}));

test('a model that talks has no vectors', () => with_('small', {}, ({ base }) => assert.rejects(investigate({ url: `${base}/api/embed`, model: 'x' }), /404/)));
