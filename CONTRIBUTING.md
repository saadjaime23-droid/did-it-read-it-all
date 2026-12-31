# Contributing

Issues and pull requests are welcome in English or Spanish.

```sh
npm test            # nothing to install, no model needed
npm run build       # the website, in site/
node .github/scripts/real.mjs ollama   # with a real Ollama (llama3.2:1b, all-minilm, nomic-embed-text)
```

## Where things are

| | |
|---|---|
| [`src/paper.js`](src/paper.js) | The text that we send, with two words in each line |
| [`src/doors.js`](src/doors.js) | How to ask each server, and where its answer and its count are |
| [`src/chat.js`](src/chat.js) | The two witnesses: what the server counted and what the model can repeat |
| [`src/embeddings.js`](src/embeddings.js) | Looks for the last word that changes the vector |
| [`src/server.js`](src/server.js) | Who is answering, and what it says about its window |
| [`src/readers.js`](src/readers.js) | What each one does with a text that does not fit, and the cure |

## Add somebody who cuts

Add it to `src/readers.js` and, in Spanish, to `web/readers.es.js`. It needs what it does when you change nothing, the line that fixes it, and a link to its own documentation. If you can, paste what this tool says about it: that is worth more than any manual.

## The one rule

Say only what was measured. When the only witness is the count of the server, say so.
