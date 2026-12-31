<div align="center">

# did-it-read-it-all

**¿Tu IA está leyendo todo lo que le mandas?**

Cuando un texto no cabe, muchos programas lo cortan y no dicen nada. La respuesta se ve normal. Habla de un texto que nadie leyó completo. Esto encuentra dónde deja de leer, quién corta y qué escribir para arreglarlo.

[**Mira qué se pierde**](https://saadjaime23-droid.github.io/did-it-read-it-all/es/) · [English](README.md)

![Treinta páginas. Un marcador rosa pasa sobre las que sí se leen. Ollama pierde las primeras 24, un modelo chico de OpenRouter pierde lo de en medio, y Chroma solo lee tres cuartas partes de la primera página](docs/demo.es.gif)

</div>

```sh
npx github:saadjaime23-droid/did-it-read-it-all ollama llama3.2
```

Necesitas Node.js 20 o más nuevo. No instala nada más, y lo que manda va solo a la dirección que tú escribes.

![La respuesta: No. Nunca vio el 80% de lo que mandaste. El servidor contó 2,048 tokens de 9,993 y contestó 200. No sabe las palabras de los primeros renglones. Ollama abrió el modelo con una ventana de 4,096 tokens, y el modelo puede leer 131,072](docs/report.svg)

## Por qué pasa

- **Ollama** abre cada modelo con una ventana que depende de tu tarjeta gráfica, no del modelo. Con menos de 24 GB de memoria de video son [4,096 tokens](https://docs.ollama.com/context-length), unas 12 páginas. Si un mensaje no cabe, se queda [solo con la última mitad de eso](https://github.com/ollama/ollama/pull/16856), unas 6 páginas, y tira el principio, que es donde están tus instrucciones.
- **El modelo que Chroma usa si no dices otro** lee [256 tokens](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2). Si partes tus documentos en pedazos de 1,000 caracteres o más, el final de cada pedazo no está en el vector, y ninguna búsqueda lo va a encontrar.
- **Text Embeddings Inference** decía que no a los textos largos hasta la versión 1.8. Desde la 1.9 [los corta](https://github.com/huggingface/text-embeddings-inference/pull/829). Actualizas, nada se rompe, y tu búsqueda empeora.
- **Cohere, Voyage, Vertex AI y Pinecone** cortan el final de un texto largo si no les pides un error. [Aquí están todos, con la línea que lo arregla](https://saadjaime23-droid.github.io/did-it-read-it-all/es/#ollama-chat).

Ninguno rompe nada. Ese es el problema.

## Pregúntale al tuyo

```sh
npx github:saadjaime23-droid/did-it-read-it-all <dónde> <modelo>
```

| `<dónde>` | |
|---|---|
| `ollama` `lmstudio` `llamacpp` `vllm` `tei` | En tu computadora, en su puerto de siempre |
| `openai` `anthropic` `gemini` `openrouter` `mistral` `groq` `deepseek` `together` `cohere` `voyage` `jina` `pinecone` | Con la llave que está en el entorno, como `OPENAI_API_KEY` |
| `http://192.168.1.20:8000/v1` | Cualquier servidor que hable como OpenAI |
| `https://my.app/api/chat` | Tu propia app: mira más abajo |

Manda unos 10,000 tokens. Pon lo que tu app manda de verdad con `--tokens 50000`. En un servicio que cobra, cada prueba cuesta lo que cuestan esos tokens, y nada más.

### Embeddings, con tu propio texto

```sh
npx github:saadjaime23-droid/did-it-read-it-all ollama nomic-embed-text --file notas.md
```

Te enseña la última palabra que se leyó, dentro de tu texto.

### Tu propia app

El límite también puede estar en tu código: una librería que acorta la conversación, un proxy, un número que alguien escribió hace dos años. Pruébala desde afuera, con `{{text}}` en el lugar de lo que la gente escribe:

```sh
npx github:saadjaime23-droid/did-it-read-it-all https://my.app/api/chat --body '{"message": "{{text}}"}'
```

### Prueba el remedio

`--set` cambia algo en la petición, así ves si funciona antes de tocar tu código:

```sh
npx github:saadjaime23-droid/did-it-read-it-all ollama llama3.2 --set options.num_ctx=16384
```

## Cómo lo sabe

**Cuando hablas con un modelo hay dos testigos.** Manda renglones numerados, y cada uno tiene dos palabras que nadie puede adivinar: *line 92, orange pumpkin*. Luego le pide al modelo que copie cinco renglones, del primero al último. Y compara los tokens que mandó con los que el servidor dice que leyó. Si el modelo es tan chico que no puede repetir nada, lo nota antes con un texto corto, se fía solo de la cuenta y lo dice.

**Con embeddings hay una prueba.** Hace el vector del texto completo y el vector de solo la primera mitad. Si son iguales, la segunda mitad nunca se leyó. Lo repite hasta encontrar la palabra exacta donde deja de leer.

## En tus pruebas

El código de salida es 0 si lee todo, 1 si no, y 2 si nadie lo puede saber. Así, esto detiene la publicación el día que una actualización empiece a cortar:

```yaml
- run: npx github:saadjaime23-droid/did-it-read-it-all http://localhost:8080/embed --tokens 2000
```

`--json` imprime todo lo que vio.

## Lo que no ve

- Si el modelo *entendió*. Un texto se puede leer completo y contestar mal. Si todo llegó pero el modelo no encuentra algunos renglones, también lo dice: ese es otro problema, con otro remedio.
- Las conversaciones largas. Esas se cortan por mensajes, primero los más viejos, y esto manda un solo mensaje largo.
- Con embeddings, un corte de menos del 3% al final del texto.
- Lo que un servicio hace por dentro con tu texto antes de contar los tokens.

Cada cambio se prueba con el Ollama, el llama.cpp y el Text Embeddings Inference de verdad, con modelos de verdad.

[Contribuye](CONTRIBUTING.md) · [Cambios](CHANGELOG.md) · MIT © Jaime Saad
