// Who is answering, and what it says about how much it can read. All of it is optional: many servers say nothing.
import { send } from './ask.js';

const KNOWN = { 'api.openai.com': 'openai', 'api.anthropic.com': 'anthropic', 'generativelanguage.googleapis.com': 'gemini', 'openrouter.ai': 'openrouter', 'api.cohere.com': 'cohere', 'api.voyageai.com': 'voyage', 'api.jina.ai': 'jina', 'api.pinecone.io': 'pinecone', 'api.mistral.ai': 'mistral', 'integrate.api.nvidia.com': 'nvidia' };
export const hostOf = (url) => { const { hostname } = new URL(url); return KNOWN[hostname] ?? (/aiplatform\.googleapis\.com$/.test(hostname) ? 'vertex' : /openai\.azure\.com$|\.services\.ai\.azure\.com$/.test(hostname) ? 'openai' : null); };

const number = (value) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null);
const same = (a, b) => { const clean = (name) => String(name ?? '').toLowerCase().replace(/:latest$/, ''); return clean(a) === clean(b); };

/** { key, name, version, window (what it was opened with), max (what the model can do), slots, cuts } */
export async function server(url, { model, headers = {} } = {}) {
  const known = hostOf(url), { origin } = new URL(url);
  const get = async (path, body) => { try { const answer = await send(origin + path, { method: body ? 'POST' : 'GET', body, headers, patience: 4000 }); return answer.status === 200 ? answer.json : null; } catch { return null; } };
  if (known === 'openrouter') {
    const list = await get('/api/v1/models'), one = list?.data?.find(({ id }) => id === model);
    return { key: known, window: number(one?.top_provider?.context_length ?? one?.context_length), max: number(one?.context_length) };
  }
  if (known) return { key: known, window: null, max: null };
  const [version, info, props, studio, models] = await Promise.all([get('/api/version'), get('/info'), get('/props'), get('/api/v0/models'), get('/v1/models')]);
  if (version?.version && !studio) {
    const [running, about] = await Promise.all([get('/api/ps'), get('/api/show', { model })]);
    const here = running?.models?.find(({ name, model: other }) => same(name, model) || same(other, model)), details = about?.model_info ?? {};
    return { key: 'ollama', version: version.version, window: number(here?.context_length), max: number(details[Object.keys(details).find((name) => name.endsWith('.context_length'))]), fixed: number(/^num_ctx\s+(\d+)/m.exec(about?.parameters ?? '')?.[1]), can: about?.capabilities ?? [] };
  }
  if (studio?.data) { const one = studio.data.find(({ id }) => same(id, model)); return { key: 'lmstudio', window: number(one?.loaded_context_length), max: number(one?.max_context_length) }; }
  if (props?.default_generation_settings) return { key: 'llamacpp', version: props.build_info, window: number(props.default_generation_settings.n_ctx), max: number(models?.data?.[0]?.meta?.n_ctx_train), slots: number(props.total_slots) };
  if (info?.max_input_length && info.model_type && !info.max_total_tokens) return { key: 'tei', version: info.version, window: number(info.max_input_length), max: number(info.max_input_length), cuts: info.auto_truncate ?? null };
  if (info?.max_input_tokens ?? info?.max_input_length) return { key: 'tgi', version: info.version, window: number(info.max_input_tokens ?? info.max_input_length), max: null };
  const one = models?.data?.find(({ id }) => same(id, model)) ?? models?.data?.[0];
  if (one?.max_model_len) return { key: 'vllm', window: number(one.max_model_len), max: null };
  return { key: null, window: number(one?.context_length ?? one?.context_window ?? one?.max_context_length), max: null };
}
