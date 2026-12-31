// What each one does with a text that does not fit. Everything here is in their documentation: "read" is where.
// cuts: start, middle, end, or null if it says no with an error. quiet: it answers 200 as if nothing had happened.
export const READERS = [
  {
    key: 'ollama', reads: 'chat', name: 'Ollama', cuts: 'start', quiet: true, window: 4096, keeps: 0.5,
    says: 'It opens each model with a window that depends on your graphics card: 4,096 tokens with less than 24 GB of video memory, 32,768 from 24 to 48, and 262,144 from there on, or what the model can read if that is less. A model that can read 131,072 opens with 4,096 on a normal card. When a conversation does not fit, it drops the oldest messages. When one message alone does not fit, it keeps only the last half of the window. In both cases it answers as if nothing had happened.',
    fix: 'Open the window for everybody, or make a model that already has it. The address /v1/chat/completions does not listen to num_ctx, so apps that use it need one of these two.',
    code: 'OLLAMA_CONTEXT_LENGTH=16384 ollama serve\n\n# or a model with a bigger window\nprintf \'FROM llama3.2\\nPARAMETER num_ctx 16384\\n\' > Modelfile\nollama create llama3.2-16k -f Modelfile',
    read: 'https://docs.ollama.com/context-length',
  },
  {
    key: 'lmstudio', reads: 'chat', name: 'LM Studio', cuts: null, quiet: false, window: 4096,
    says: 'The size of the window is chosen when the model is loaded, and many are loaded with 4,096. What happens after that depends on the "context overflow policy": stop, keep the last part, or take the middle out.',
    fix: 'Load the model with more context, in the app or with the command, and look at the policy in the settings of the model.',
    code: 'lms load my-model --context-length 16384',
    read: 'https://lmstudio.ai/docs/typescript/api-reference/llm-prediction-config-input',
  },
  {
    key: 'llamacpp', reads: 'chat', name: 'llama.cpp', cuts: null, quiet: false, window: null,
    says: 'It says no, with error 400: the request exceeds the available context size. Look at how many slots it has. With --parallel 4 and without a shared memory, each request only gets a quarter of --ctx-size.',
    fix: 'Give it more context, or fewer slots.',
    code: 'llama-server -m model.gguf --ctx-size 16384 --parallel 1',
    read: 'https://github.com/ggml-org/llama.cpp/tree/master/tools/server',
  },
  {
    key: 'vllm', reads: 'chat', name: 'vLLM', cuts: null, quiet: false, window: null,
    says: 'It says no, with error 400, when the text and the answer do not fit in --max-model-len. It only cuts if you ask for it with truncate_prompt_tokens. truncation_side says which part goes.',
    fix: 'Raise the limit when you start it, if the model and the memory allow it.',
    code: 'vllm serve my-model --max-model-len 32768',
    read: 'https://docs.vllm.ai/en/stable/serving/online_serving/',
  },
  {
    key: 'openrouter', reads: 'chat', name: 'OpenRouter', cuts: 'middle', quiet: true, window: 8192,
    says: 'With models of 8,192 tokens or less, it takes the middle out of what you send until it fits, without telling you. With bigger ones it only does it if you ask, and otherwise it says no.',
    fix: 'Turn it off, and you will get an error instead of an answer about half of your text.',
    code: '"plugins": [{ "id": "context-compression", "enabled": false }]',
    read: 'https://openrouter.ai/docs/guides/features/message-transforms',
  },
  {
    key: 'openai', reads: 'chat', name: 'OpenAI', cuts: null, quiet: false, window: null,
    says: 'It says no, with error 400. In the Responses API, "truncation": "auto" makes it drop the oldest part of the conversation instead. If you did not write that line, look for it in the library that you use.',
    fix: 'Leave truncation in "disabled", and shorten the conversation yourself, where you can see what is lost.',
    code: '"truncation": "disabled"',
    read: 'https://developers.openai.com/api/reference/resources/responses/methods/create',
  },
  {
    key: 'ollama', reads: 'embeddings', name: 'Ollama', cuts: 'end', quiet: true, window: null,
    says: 'It cuts the end of a text that does not fit and gives you a vector of the rest, because "truncate" is true unless you say otherwise.',
    fix: 'Ask it for an error instead, and make your pieces smaller than what the model reads.',
    code: '"truncate": false',
    read: 'https://docs.ollama.com/api/embed',
  },
  {
    key: 'minilm', reads: 'embeddings', name: 'all-MiniLM-L6-v2 (the default one in Chroma)', cuts: 'end', quiet: true, window: 256, model: /minilm-l6/i,
    says: 'It reads 256 tokens, some 190 words. Sentence Transformers cuts the rest without a word, and so do the programs that use it. Many people cut their documents into pieces of 1,000 characters or more, and the end of each piece cannot be found.',
    fix: 'Cut your documents into pieces of 256 tokens or less, or use a model that reads more.',
    code: 'model.max_seq_length   # how much it reads\nlen(model.tokenizer(text)["input_ids"])   # how much you send',
    read: 'https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2',
  },
  {
    key: 'tei', reads: 'embeddings', name: 'Text Embeddings Inference (Hugging Face)', cuts: 'end', quiet: true, window: null,
    says: 'Until version 1.8 it said no to a text that was too long. Since 1.9 it cuts it and says nothing, because --auto-truncate became true. An update is enough to lose the end of your documents.',
    fix: 'Start it with the old behavior.',
    code: 'text-embeddings-router --model-id BAAI/bge-small-en-v1.5 --auto-truncate false',
    read: 'https://github.com/huggingface/text-embeddings-inference/pull/829',
  },
  {
    key: 'cohere', reads: 'embeddings', name: 'Cohere', cuts: 'end', quiet: true, window: null,
    says: 'It cuts the end, because "truncate" is END unless you say otherwise. The models of version 3 read 512 tokens, and the newer ones read much more.',
    fix: 'Ask it for an error instead.',
    code: '"truncate": "NONE"',
    read: 'https://docs.cohere.com/reference/embed',
  },
  {
    key: 'voyage', reads: 'embeddings', name: 'Voyage', cuts: 'end', quiet: true, window: 32000,
    says: 'It cuts what does not fit, because "truncation" is true unless you say otherwise. Its models read a lot, so it happens less.',
    fix: 'Ask it for an error instead.',
    code: '"truncation": false',
    read: 'https://docs.voyageai.com/reference/embeddings-api',
  },
  {
    key: 'vertex', reads: 'embeddings', name: 'Google Vertex AI', cuts: 'end', quiet: true, window: 2048,
    says: 'With gemini-embedding-001 and text-embedding-005 each text is limited to 2,048 tokens, and "any excess is silently truncated". That is how their own page says it.',
    fix: 'Turn it off. When you leave it on, look at statistics.truncated in the answer.',
    code: '"parameters": { "autoTruncate": false }',
    read: 'https://docs.cloud.google.com/vertex-ai/generative-ai/docs/embeddings/get-text-embeddings',
  },
  {
    key: 'pinecone', reads: 'embeddings', name: 'Pinecone', cuts: 'end', quiet: true, window: null,
    says: 'Most of the models that it hosts cut the end, because "truncate" is END. multilingual-e5-large reads 507 tokens, and llama-text-embed-v2 reads 2,048.',
    fix: 'Ask it for an error instead.',
    code: '"parameters": { "input_type": "passage", "truncate": "NONE" }',
    read: 'https://docs.pinecone.io/reference/api/latest/inference/generate-vectors',
  },
  {
    key: 'openai', reads: 'embeddings', name: 'OpenAI', cuts: null, quiet: false, window: 8192,
    says: 'It says no, with error 400, to a text of more than 8,192 tokens. If your library does not complain, it is the one that cuts.',
    fix: 'Cut the text yourself, into pieces, and keep a vector of each one.',
    code: null,
    read: 'https://developers.openai.com/cookbook/examples/embedding_long_inputs/',
  },
];

export const readerFor = (key, reads, model) => READERS.find((each) => each.key === key && each.reads === reads) ?? READERS.find((each) => each.reads === reads && each.model?.test(model ?? '')) ?? null;
