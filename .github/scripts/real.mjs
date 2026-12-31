// The real ones, with real models. What they do is what we say that they do.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { investigate } from '../../src/index.js';
import { share, terminal } from '../../src/report.js';

const which = process.argv[2], notes = [];
const look = async (name, options, check) => {
  const start = Date.now();
  try {
    const found = await investigate({ seed: 'real', patience: 900000, ...options }), line = `${found.verdict}${found.where ? ` (${found.where})` : ''}, sent ${found.sent ?? found.words}, read ${found.read}, ${found.readWords ?? found.readLines} of ${found.words ?? found.lines}, able ${found.able}, window ${found.server.window}, max ${found.server.max}, version ${found.server.version}, ${Math.round((Date.now() - start) / 1000)} s`;
    console.log(terminal(found, { width: 92 }));
    notes.push(`::notice title=${name}::${line}. marks ${(found.marks ?? []).map((each) => (each.found ? 'y' : 'n')).join('')} control ${(found.control ?? []).map((each) => (each.found ? 'y' : 'n')).join('')}`);
    if (options.keep) fs.writeFileSync(options.keep, terminal(found, { color: true, width: 88 }));
    try { check(found); } catch (error) { process.exitCode = 1; notes.push(`::error title=${name}::${error.message.replace(/\n/g, ' ')} SAID ${String(found.said ?? found.message ?? '').slice(0, 300).replace(/\n/g, ' | ')}`); }
  } catch (error) { process.exitCode = 1; notes.push(`::error title=${name}::${error.message.replace(/\n/g, ' ')}`); }
};
const cut = (where) => (found) => { assert.equal(found.verdict, 'cut'); assert.equal(found.where, where); }, all = (found) => assert.equal(found.verdict, 'all'), no = (found) => assert.equal(found.verdict, 'refused');

if (which === 'ollama') {
  const base = 'http://localhost:11434', model = process.env.MODEL ?? 'llama3.2:1b';
  // On this machine there is no graphics card, so this is the window that Ollama chooses by itself.
  await look('Ollama, as it comes', { url: `${base}/api/chat`, model, tokens: 10000, keep: 'ollama.txt' }, (found) => { cut('start')(found); assert.ok(Math.abs(found.read - found.server.window / 2) < 10); });
  await look('Ollama, a text that almost fits', { url: `${base}/api/chat`, model, tokens: 4400 }, (found) => { cut('start')(found); assert.ok(Math.abs(found.read - found.server.window / 2) < 10); });
  await look('Ollama, like OpenAI', { url: `${base}/v1/chat/completions`, model, tokens: 6000 }, cut('start'));
  await look('Ollama, a better model', { url: `${base}/api/chat`, model: 'qwen2.5:3b', tokens: 6000, keep: 'ollama3.txt' }, cut('start'));
  await look('Ollama, with the cure', { url: `${base}/api/chat`, model, tokens: 6000, changes: ['options.num_ctx=8192'] }, (found) => { assert.ok(['all', 'forgot'].includes(found.verdict), found.verdict); assert.ok(found.read > found.sent * 0.95); }); // Everything arrives. A model this small can still get lost in it.
  await look('Ollama, all-minilm', { url: `${base}/api/embed`, model: 'all-minilm', keep: 'minilm.txt', tokens: 2000 }, cut('end'));
  await look('Ollama, all-minilm, told to complain', { url: `${base}/api/embed`, model: 'all-minilm', tokens: 2000, changes: ['truncate=false'] }, no);
  await look('Ollama, nomic-embed-text', { url: `${base}/api/embed`, model: 'nomic-embed-text', tokens: 12000 }, cut('end'));
} else if (which === 'tei') {
  await look('Text Embeddings Inference 1.9', { url: 'http://localhost:8081/embed', tokens: 2000 }, (found) => { cut('end')(found); assert.equal(found.server.key, 'tei'); });
  await look('Text Embeddings Inference 1.9, like OpenAI', { url: 'http://localhost:8081/v1/embeddings', model: 'x', tokens: 2000 }, cut('end'));
  await look('Text Embeddings Inference 1.9, --auto-truncate false', { url: 'http://localhost:8082/embed', tokens: 2000 }, no);
} else if (which === 'llamacpp') {
  await look('llama.cpp', { url: 'http://localhost:8080/v1/chat/completions', model: 'x', tokens: 6000 }, (found) => { no(found); assert.equal(found.server.key, 'llamacpp'); });
  await look('llama.cpp, a text that fits', { url: 'http://localhost:8080/v1/chat/completions', model: 'x', tokens: 3000 }, all);
}
console.log(notes.join('\n'));
