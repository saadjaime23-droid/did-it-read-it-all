// Servers that behave like the real ones: they count tokens, and each one cuts in its own way.
import http from 'node:http';

/** One token for each word or sign. It is not how they do it, but it is as regular. */
export const tokens = (text) => text.match(/[a-z]+|\d|[^\sa-z\d]/gi) ?? [];
const HEAD = 6;

/** A model that only knows what is left of the text. */
export function repeat(text, asked) {
  return asked.map((line) => { const [, words] = new RegExp(`Line ${line}\\. The two words of this line are (\\w+ \\w+)\\.`).exec(text) ?? []; return `${line}: ${words ?? 'not there'}`; }).join('\n');
}
const askedFor = (text) => (/Copy the first sentence of ([^.]*?), exactly/.exec(text)?.[1].match(/\d+/g) ?? []).map(Number);

/** Keeps the place of each token, to cut the text and not a list of words. */
function keep(text, limit, side) {
  const all = [...text.matchAll(/[a-z]+|\d|[^\sa-z\d]/gi)];
  if (all.length <= limit) return { text, count: all.length };
  if (side === 'end') return { text: text.slice(0, all[limit].index), count: limit };
  if (side === 'middle') { const half = Math.floor(limit / 2); return { text: `${text.slice(0, all[half].index)} … ${text.slice(all[all.length - half].index)}`, count: limit }; }
  return { text: text.slice(all[all.length - limit].index), count: limit };
}

/** A vector that depends on every word that it reads, and on its place. */
export function vector(text) {
  const out = Array(32).fill(0);
  tokens(text.toLowerCase()).forEach((word, at) => { let hash = 7; for (const letter of word) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0; hash = (hash * 2654435761 + at * 97) >>> 0; out[hash % 32] += 1 + (hash % 7) / 10; });
  const size = Math.hypot(...out) || 1; return out.map((each) => each / size);
}

const read = async (req) => { let text = ''; for await (const piece of req) text += piece; return text ? JSON.parse(text) : {}; };

/** kind: ollama, llamacpp, openrouter, silent (it cuts and does not count), app, tei, strict, small (a model that cannot repeat), thinker (it spends the first tokens thinking) */
export async function pretend(kind, { limit = 4096, side = 'start', noise = 0 } = {}) {
  const calls = [];
  const app = http.createServer(async (req, res) => {
    const body = await read(req), say = (json, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(json)); };
    calls.push({ path: req.url, method: req.method, body, headers: req.headers });
    if (kind === 'ollama') {
      if (req.url === '/api/version') return say({ version: '0.99.0' });
      if (req.url === '/api/ps') return say({ models: [{ name: 'tiny:latest', model: 'tiny:latest', context_length: limit }] });
      if (req.url === '/api/show') return say({ capabilities: ['completion'], model_info: { 'llama.context_length': 131072 }, parameters: '' });
      if (req.url === '/api/tags') return say({ models: [{ name: 'tiny:latest' }, { name: 'other:latest' }] });
      if (body.model !== 'tiny') return say({ error: `model '${body.model}' not found` }, 404);
      const window = body.options?.num_ctx ?? limit;
      if (req.url === '/api/embed') {
        const { text, count } = keep(body.input, window, 'end');
        if (body.truncate === false && tokens(body.input).length > window) return say({ error: 'the input length exceeds the context length' }, 400);
        return say({ model: body.model, embeddings: [vector(text)], prompt_eval_count: count });
      }
      // One message that does not fit: the last half of the window, as Ollama does since June 2026.
      const all = body.messages.map(({ content }) => content).join('\n'), fits = tokens(all).length <= window - HEAD, { text, count } = keep(all, fits ? window : Math.floor(window / 2) - HEAD, 'start');
      return say({ message: { role: 'assistant', content: repeat(text, askedFor(all)) }, prompt_eval_count: count + HEAD });
    }
    if (kind === 'tei') {
      if (req.url === '/info') return say({ model_id: 'x', model_type: { embedding: { pooling: 'mean' } }, max_input_length: limit, version: '1.9.0', auto_truncate: true });
      if (req.url === '/embed') return say([vector(keep(body.inputs, limit, side).text).map((each, i) => each + noise * Math.sin(calls.length * 7 + i))]);
      return say({ error: 'Not found' }, 404);
    }
    if (kind === 'app' && req.url === '/api/chat') {
      const { text } = keep(body.message, limit, side), said = repeat(text, askedFor(body.message));
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      for (const piece of said.match(/[\s\S]{1,3}/g)) res.write(`data: ${JSON.stringify({ text: piece })}\n\n`);
      return res.end('data: [DONE]\n\n');
    }
    if (req.url === '/v1/embeddings') { if (tokens(body.input).length > limit) return say({ error: { message: `This model's maximum context length is ${limit} tokens, however you requested ${tokens(body.input).length} tokens` } }, 400); return say({ data: [{ embedding: vector(body.input) }], usage: { prompt_tokens: tokens(body.input).length } }); }
    if (/\/chat\/completions$/.test(req.url)) {
      if (kind === 'strict' && 'max_tokens' in body) return say({ error: { message: "Unsupported parameter: 'max_tokens' is not supported with this model. Use 'max_completion_tokens' instead." } }, 400);
      const all = body.messages.map(({ content }) => content).join('\n'), whole = tokens(all).length;
      if (['llamacpp', 'strict'].includes(kind) && whole > limit) return say({ error: { code: 400, message: 'the request exceeds the available context size, try increasing it', type: 'exceed_context_size_error' } }, 400);
      const { text, count } = keep(all, limit, side);
      return say({ choices: [{ message: { role: 'assistant', content: kind === 'thinker' && !(body.max_tokens > 2000) ? '' : kind === 'small' ? 'red house red house red house' : repeat(text, askedFor(all)) } }], ...(kind === 'silent' ? {} : { usage: { prompt_tokens: count } }) });
    }
    if (kind === 'llamacpp' && req.url === '/props') return say({ default_generation_settings: { n_ctx: limit }, total_slots: 4, build_info: 'b9999' });
    say({ error: 'Not found' }, 404);
  });
  await new Promise((done) => app.listen(0, '127.0.0.1', done));
  return { base: `http://127.0.0.1:${app.address().port}`, calls, close: () => new Promise((done) => { app.closeAllConnections(); app.close(done); }) };
}
