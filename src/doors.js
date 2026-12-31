// The ways to talk to a model. Each one says how to ask, where the answer is and where they say how many tokens they read.
const talk = (system, user) => [{ role: 'system', content: system }, { role: 'user', content: user }];
const first = (...values) => values.find((value) => typeof value === 'number' && value > 0) ?? null;
const join = (...parts) => parts.flat().filter((part) => typeof part === 'string').join('\n');

export const DOORS = {
  openai: {
    path: /\/chat\/completions\/?$/, reads: 'chat',
    body: ({ model, system, user, room }) => ({ model, messages: talk(system, user), max_tokens: room, stream: false }),
    answer: (json) => { const message = json.choices?.[0]?.message ?? {}; return join(message.content, message.reasoning_content, message.reasoning, Array.isArray(message.content) ? message.content.map(({ text }) => text) : []); },
    count: (json) => first(json.usage?.prompt_tokens),
  },
  responses: {
    path: /\/responses\/?$/, reads: 'chat',
    body: ({ model, system, user, room }) => ({ model, instructions: system, input: user, max_output_tokens: room, store: false }),
    answer: (json) => join((json.output ?? []).flatMap(({ content }) => (content ?? []).map(({ text }) => text))),
    count: (json) => first(json.usage?.input_tokens),
  },
  anthropic: {
    path: /\/v1\/messages\/?$/, reads: 'chat', headers: { 'anthropic-version': '2023-06-01' },
    body: ({ model, system, user, room }) => ({ model, system, messages: [{ role: 'user', content: user }], max_tokens: room }),
    answer: (json) => join((json.content ?? []).map(({ text }) => text)),
    count: ({ usage }) => (usage ? (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0) || null : null),
  },
  gemini: {
    path: /:generateContent$/, reads: 'chat',
    body: ({ system, user, room }) => ({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { maxOutputTokens: room } }),
    answer: (json) => join((json.candidates?.[0]?.content?.parts ?? []).map(({ text }) => text)),
    count: (json) => first(json.usageMetadata?.promptTokenCount),
  },
  ollama: {
    path: /\/api\/chat\/?$/, reads: 'chat',
    body: ({ model, system, user, room }) => ({ model, messages: talk(system, user), stream: false, options: { num_predict: room, temperature: 0 } }),
    answer: (json) => join(json.message?.content, json.message?.thinking),
    count: (json) => first(json.prompt_eval_count),
  },
  generate: {
    path: /\/api\/generate\/?$/, reads: 'chat',
    body: ({ model, system, user, room }) => ({ model, system, prompt: user, stream: false, options: { num_predict: room, temperature: 0 } }),
    answer: (json) => join(json.response, json.thinking),
    count: (json) => first(json.prompt_eval_count),
  },
  completions: {
    path: /\/completions\/?$/, reads: 'chat',
    body: ({ model, system, user, room }) => ({ model, prompt: `${system}\n\n${user}\n\nAnswer:\n`, max_tokens: room, stream: false }),
    answer: (json) => join(json.choices?.[0]?.text),
    count: (json) => first(json.usage?.prompt_tokens),
  },
  embeddings: {
    path: /\/embeddings\/?$/, reads: 'embeddings',
    body: ({ model, text }) => ({ model, input: text }),
    vector: (json) => json.data?.[0]?.embedding ?? json.embedding,
    count: (json) => first(json.usage?.prompt_tokens, json.usage?.total_tokens),
  },
  ollamaEmbed: {
    path: /\/api\/embed\/?$/, reads: 'embeddings',
    body: ({ model, text }) => ({ model, input: text }),
    vector: (json) => json.embeddings?.[0],
    count: (json) => first(json.prompt_eval_count),
  },
  ollamaEmbeddings: {
    path: /\/api\/embeddings\/?$/, reads: 'embeddings',
    body: ({ model, text }) => ({ model, prompt: text }),
    vector: (json) => json.embedding, count: () => null,
  },
  cohere: {
    path: /\/v[12]\/embed\/?$/, reads: 'embeddings',
    body: ({ model, text }) => ({ model, texts: [text], input_type: 'search_document', embedding_types: ['float'] }),
    vector: (json) => json.embeddings?.float?.[0] ?? json.embeddings?.[0],
    count: (json) => first(json.meta?.billed_units?.input_tokens),
  },
  pinecone: {
    path: /pinecone\.io\/embed\/?$/, reads: 'embeddings', headers: { 'X-Pinecone-Api-Version': '2025-10' },
    body: ({ model, text }) => ({ model, parameters: { input_type: 'passage' }, inputs: [{ text }] }),
    vector: (json) => json.data?.[0]?.values, count: (json) => first(json.usage?.total_tokens),
  },
  geminiEmbed: {
    path: /:embedContent$/, reads: 'embeddings',
    body: ({ text }) => ({ content: { parts: [{ text }] } }),
    vector: (json) => json.embedding?.values, count: () => null,
  },
  tei: {
    path: /\/embed\/?$/, reads: 'embeddings',
    body: ({ text }) => ({ inputs: text }),
    vector: (json) => (Array.isArray(json?.[0]) ? json[0] : null), count: () => null,
  },
};
const ORDER = ['openai', 'responses', 'anthropic', 'gemini', 'geminiEmbed', 'ollamaEmbeddings', 'ollamaEmbed', 'pinecone', 'cohere', 'embeddings', 'ollama', 'generate', 'completions', 'tei'];

/** The door that an address opens, or null. */
export const doorOf = (url) => { const bare = url.replace(/[?#].*$/, ''); return ORDER.find((key) => DOORS[key].path.test(bare)) ?? null; };

/** For an app of your own: {{text}} is where the text goes, and the answer is whatever comes back. */
export function own(template) {
  if (!template.includes('{{text}}')) throw new Error('The body needs {{text}} in the place where your app gets what people write.');
  const fill = (value, text) => (typeof value === 'string' ? value.split('{{text}}').join(text) : Array.isArray(value) ? value.map((each) => fill(each, text)) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, each]) => [key, fill(each, text)])) : value);
  let shape; try { shape = JSON.parse(template); } catch { throw new Error('The body is not JSON.'); }
  return { reads: 'chat', own: true, body: ({ system, user }) => fill(shape, `${system}\n\n${user}`), answer: (json, text) => stream(text) ?? text, count: () => null };
}

const PIECES = [(json) => json.choices?.[0]?.delta?.content, (json) => json.choices?.[0]?.text, (json) => json.delta?.text, (json) => json.delta, (json) => json.message?.content, (json) => json.textDelta, (json) => json.response, (json) => json.content, (json) => json.text, (json) => json.token, (json) => json.answer, (json) => json.output];

/** The words of an answer that came little by little, together again. Null if it did not come so. */
export function stream(text) {
  const lines = String(text).split(/\r?\n/), sse = lines.some((line) => /^data:/.test(line));
  if (!sse && !(lines.filter(Boolean).length > 1 && lines.filter(Boolean).every((line) => /^\s*\{.*\}\s*$/.test(line)))) return null;
  return lines.map((line) => {
    if (sse && !/^data:/.test(line)) return '';
    const part = sse ? line.slice(5).replace(/^ /, '') : line;
    if (part === '[DONE]') return '';
    try { const json = JSON.parse(part); if (typeof json === 'string') return json; for (const look of PIECES) { const piece = look(json); if (typeof piece === 'string') return piece; } return ''; } catch { return part; }
  }).join('');
}

const cloud = (name, base, env, more = {}) => ({ name, base, env, ...more });
/** Names, so that nobody has to remember addresses. */
export const PLACES = {
  ollama: { name: 'Ollama', base: 'http://localhost:11434', chat: '/api/chat', embeddings: '/api/embed', local: true },
  lmstudio: { name: 'LM Studio', base: 'http://localhost:1234', chat: '/v1/chat/completions', embeddings: '/v1/embeddings', local: true },
  llamacpp: { name: 'llama.cpp', base: 'http://localhost:8080', chat: '/v1/chat/completions', embeddings: '/v1/embeddings', local: true },
  vllm: { name: 'vLLM', base: 'http://localhost:8000', chat: '/v1/chat/completions', embeddings: '/v1/embeddings', local: true },
  tei: { name: 'Text Embeddings Inference', base: 'http://localhost:8080', chat: null, embeddings: '/embed', local: true },
  openai: cloud('OpenAI', 'https://api.openai.com', 'OPENAI_API_KEY', { chat: '/v1/chat/completions', embeddings: '/v1/embeddings' }),
  anthropic: cloud('Anthropic', 'https://api.anthropic.com', 'ANTHROPIC_API_KEY', { chat: '/v1/messages', header: 'x-api-key' }),
  gemini: cloud('Gemini', 'https://generativelanguage.googleapis.com', 'GEMINI_API_KEY', { chat: '/v1beta/models/{model}:generateContent', embeddings: '/v1beta/models/{model}:embedContent', header: 'x-goog-api-key' }),
  openrouter: cloud('OpenRouter', 'https://openrouter.ai', 'OPENROUTER_API_KEY', { chat: '/api/v1/chat/completions', embeddings: '/api/v1/embeddings' }),
  mistral: cloud('Mistral', 'https://api.mistral.ai', 'MISTRAL_API_KEY', { chat: '/v1/chat/completions', embeddings: '/v1/embeddings' }),
  groq: cloud('Groq', 'https://api.groq.com', 'GROQ_API_KEY', { chat: '/openai/v1/chat/completions' }),
  deepseek: cloud('DeepSeek', 'https://api.deepseek.com', 'DEEPSEEK_API_KEY', { chat: '/chat/completions' }),
  together: cloud('Together', 'https://api.together.xyz', 'TOGETHER_API_KEY', { chat: '/v1/chat/completions', embeddings: '/v1/embeddings' }),
  cohere: cloud('Cohere', 'https://api.cohere.com', 'COHERE_API_KEY', { embeddings: '/v2/embed' }),
  voyage: cloud('Voyage', 'https://api.voyageai.com', 'VOYAGE_API_KEY', { embeddings: '/v1/embeddings' }),
  jina: cloud('Jina', 'https://api.jina.ai', 'JINA_API_KEY', { embeddings: '/v1/embeddings' }),
  pinecone: cloud('Pinecone', 'https://api.pinecone.io', 'PINECONE_API_KEY', { embeddings: '/embed', header: 'Api-Key' }),
};
export const looksLikeEmbeddings = (model) => /embed|minilm|mpnet|\bbge|\be5\b|\bgte|arctic|voyage|sentence-|ada-002/i.test(model ?? '');
