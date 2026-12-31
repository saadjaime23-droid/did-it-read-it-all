import { chat } from './chat.js';
import { DOORS, doorOf, looksLikeEmbeddings, own } from './doors.js';
import { embeddings } from './embeddings.js';
import { READERS, readerFor } from './readers.js';
import { server } from './server.js';

export { DOORS, READERS, chat, doorOf, embeddings, looksLikeEmbeddings, own, server };

/**
 * { url, model, headers, tokens, text, changes: ['options.num_ctx=16384'], body: a template with {{text}}, patience }
 * Says if everything that is sent gets read: verdict is all, cut, refused, forgot or unclear.
 */
export async function investigate(options, hooks = {}) {
  const key = options.body ? null : doorOf(options.url), door = options.body ? own(options.body) : DOORS[key];
  if (!door) throw new Error(`I do not know how to talk to ${options.url}. For an app of your own, add --body '{"message":"{{text}}"}'.`);
  const all = { ...options, door, headers: { ...door.headers, ...options.headers } };
  const result = door.reads === 'embeddings' ? await embeddings(all, hooks) : await chat(all, hooks);
  // Afterwards, because a server only knows the size of the window when the model is open.
  const who = door.own ? { key: null } : await server(options.url, { model: options.model, headers: options.headers });
  const reader = readerFor(who.key, door.reads, options.model), out = { ...result, door: key, tokens: options.tokens ?? 10000, server: who, reader };
  // The count says that it was cut, and the model could not tell us where. Then it is where this server always cuts.
  if (out.verdict === 'cut' && !out.where && reader?.cuts) Object.assign(out, { where: reader.cuts, supposed: true });
  return out;
}
