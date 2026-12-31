<div align="center">

# did-it-read-it-all

**Is your AI reading everything you send it?**

When a text does not fit, many programs cut it and say nothing. The answer looks normal. It is based on a text that was never read in full. This finds where the reading stops, who cuts it, and what to write to fix it.

[**See what gets lost**](https://saadjaime23-droid.github.io/did-it-read-it-all/) · [Español](README.es.md)

![Thirty pages. A pink marker goes over the ones that get read. Ollama loses the first 24, a small model on OpenRouter loses the middle, and Chroma only reads three quarters of the first page](docs/demo.gif)

</div>

```sh
npx github:saadjaime23-droid/did-it-read-it-all ollama llama3.2
```

You need Node.js 20 or newer. It installs nothing else, and what it sends goes only to the address you give it.

![The answer: No. It never saw 80% of what you sent. The server counted 2,048 tokens of 9,993 and answered 200. It does not know the words of the first lines. Ollama opened the model with a window of 4,096 tokens, and the model itself can read 131,072](docs/report.svg)

## Why this happens

- **Ollama** opens every model with a window that depends on your graphics card, not on the model. With less than 24 GB of video memory it is [4,096 tokens](https://docs.ollama.com/context-length), about 12 pages. If one message does not fit, it keeps [only the last half of that](https://github.com/ollama/ollama/pull/16856), about 6 pages, and drops the beginning, where your instructions are.
- **The model that Chroma uses by default** reads [256 tokens](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2). If you split your documents into chunks of 1,000 characters or more, the end of each chunk is not in the vector, and no search will find it.
- **Text Embeddings Inference** rejected long texts until version 1.8. Since 1.9 it [cuts them](https://github.com/huggingface/text-embeddings-inference/pull/829). You update, nothing breaks, and your search gets worse.
- **Cohere, Voyage, Vertex AI and Pinecone** cut the end of a long text unless you ask for an error. [All of them are here, with the line that fixes it](https://saadjaime23-droid.github.io/did-it-read-it-all/#ollama-chat).

None of them breaks anything. That is the problem.

## Ask yours

```sh
npx github:saadjaime23-droid/did-it-read-it-all <where> <model>
```

| `<where>` | |
|---|---|
| `ollama` `lmstudio` `llamacpp` `vllm` `tei` | On your computer, at their usual port |
| `openai` `anthropic` `gemini` `openrouter` `mistral` `groq` `deepseek` `together` `cohere` `voyage` `jina` `pinecone` | With the key from the environment, such as `OPENAI_API_KEY` |
| `http://192.168.1.20:8000/v1` | Any server that talks like OpenAI |
| `https://my.app/api/chat` | Your own app: see below |

It sends about 10,000 tokens. Put what your app really sends with `--tokens 50000`. With a paid API, each run costs only what those tokens cost.

### Embeddings, with your own text

```sh
npx github:saadjaime23-droid/did-it-read-it-all ollama nomic-embed-text --file notes.md
```

It shows you the last word that was read, inside your text.

### Your own app

The limit can also be in your code: a library that shortens the history, a proxy, a number that somebody wrote two years ago. Test it from the outside, with `{{text}}` where the user's input goes:

```sh
npx github:saadjaime23-droid/did-it-read-it-all https://my.app/api/chat --body '{"message": "{{text}}"}'
```

### Try the cure

`--set` changes something in the request, so you can see if it works before you touch your code:

```sh
npx github:saadjaime23-droid/did-it-read-it-all ollama llama3.2 --set options.num_ctx=16384
```

## How it knows

**When you talk to a model, there are two witnesses.** It sends numbered lines, and each one has two words that nobody can guess: *line 92, orange pumpkin*. Then it asks the model to copy five lines, from the first to the last. And it compares the tokens it sent with the count that the server reports. If the model is too small to repeat anything, it notices that with a short text first, trusts only the count, and says so.

**With embeddings there is a proof.** It makes the vector of the whole text and the vector of only the first half. If they are the same, the second half was never read. It repeats this until it finds the exact word where the reading stops.

## In your tests

The exit code is 0 if it reads everything, 1 if it does not, and 2 if nobody can tell. So this fails the build the day an update starts cutting:

```yaml
- run: npx github:saadjaime23-droid/did-it-read-it-all http://localhost:8080/embed --tokens 2000
```

`--json` prints everything that it saw.

## What it does not see

- Whether the model *understood*. A model can read a text in full and still answer badly. If everything arrived but the model does not find some lines, it says that too. It is a different problem, and it needs a different fix.
- Long conversations. Those are cut message by message, oldest first, and this sends one long message.
- A cut of less than 3% at the end of a text, with embeddings.
- What a service does inside with your text before it counts the tokens.

It is tested on every change against the real Ollama, llama.cpp and Text Embeddings Inference, with real models.

[Contribute](CONTRIBUTING.md) · [Changes](CHANGELOG.md) · MIT © Jaime Saad
