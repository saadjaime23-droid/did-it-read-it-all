export const SITE = 'https://saadjaime23-droid.github.io/did-it-read-it-all/';
export const REPO = 'https://github.com/saadjaime23-droid/did-it-read-it-all';

export const en = {
  title: 'did-it-read-it-all: is your AI reading everything that you send it?',
  description: 'Many models and embeddings cut a long text in silence and answer as if they had read all of it. This finds where they stop reading, who cuts it, and what to write to fix it.',
  heading: ['Is your AI reading ', 'everything that you send it?'],
  lead: 'When a text does not fit, many programs cut it and say nothing. The answer looks normal. It is about a text that nobody read whole.',
  copy: 'Copy', copied: 'Copied', other: 'Español',
  desk: {
    title: 'What gets read', who: 'What reads it', send: 'How much you send', pages: ['page', 'pages'], first: 'Your instructions', last: 'Your question', document: 'Start of the document', end: 'End of the document',
    read: 'Highlighted: what it reads.', about: 'A page is 250 words, some 333 tokens.',
    readers: [
      { name: 'Ollama, normal graphics card', window: 4096, keeps: 0.5, cuts: 'start' },
      { name: 'Ollama, 24 to 48 GB of video memory', window: 32768, keeps: 0.5, cuts: 'start' },
      { name: 'OpenRouter, a model of 8,192 tokens', window: 8192, cuts: 'middle' },
      { name: 'Chroma, as it comes', window: 256, cuts: 'end' },
      { name: 'Embeddings of Cohere v3', window: 512, cuts: 'end' },
      { name: 'Embeddings of Google Vertex', window: 2048, cuts: 'end' },
      { name: 'Embeddings of OpenAI', window: 8192, cuts: 'no' },
    ],
    say: {
      all: 'It fits. It reads all of it.',
      start: 'It never sees the first %. Your instructions were there, and the answer does not mention it.',
      middle: 'It never sees % in the middle, and the answer does not mention it.',
      end: 'It only reads the first %. Whatever comes after that can never be found by a search.',
      no: 'It says no: the text is too long. You get an error, and that is better than half an answer.',
    },
    parts: { none: 'few lines', lines: '% lines' },
  },
  ask: { heading: 'Ask yours', text: 'With a name (ollama, lmstudio, openai, openrouter…) or with an address. You need Node.js and nothing else.', out: 'This is Ollama on a computer without a graphics card, with everything as it comes:' },
  how: {
    heading: 'How it knows',
    steps: [
      ['When you talk to the model', 'It sends numbered lines. Each one has two words that nobody can guess: line 92, orange pumpkin. Then it asks for five of those lines, from the first to the last, and compares the tokens that it sent with the ones that the server says it read. Two witnesses.'],
      ['When you search with embeddings', 'It makes the vector of the whole text, and the vector of only the first half. If they are the same, the second half was never read. It repeats this until it finds the exact word where the reading stops. No guessing.'],
    ],
    file: 'With embeddings it can also use a text of yours. It shows you the last word that it read:',
  },
  who: { heading: 'What each one does', text: 'All of it is in their own documentation, though not in large letters.', quiet: 'and says nothing', starts: 'cuts the beginning', middle: 'takes the middle out', end: 'cuts the end', no: 'says no', cure: 'The cure', chat: 'To talk', embeddings: 'To search' },
  own: { heading: 'Your own app', text: 'Your app also has a say: a library that shortens the history, a proxy, a limit that somebody put there two years ago. Test it from the outside. Put {{text}} where it gets what people write:' },
  foot: 'Free and open source, under the MIT license.', code: 'See the code on GitHub', made: 'Made in Mexico by Jaime Saad.',
};

export const es = {
  title: 'did-it-read-it-all: ¿tu IA está leyendo todo lo que le mandas?',
  description: 'Muchos modelos y embeddings cortan los textos largos en silencio y contestan como si los hubieran leído completos. Esto encuentra dónde dejan de leer, quién corta y qué escribir para arreglarlo.',
  heading: ['¿Tu IA está leyendo ', 'todo lo que le mandas?'],
  lead: 'Cuando un texto no cabe, muchos programas lo cortan y no dicen nada. La respuesta se ve normal. Habla de un texto que nadie leyó completo.',
  copy: 'Copiar', copied: 'Copiado', other: 'English',
  desk: {
    title: 'Lo que sí se lee', who: 'Quién lo lee', send: 'Cuánto le mandas', pages: ['página', 'páginas'], first: 'Tus instrucciones', last: 'Tu pregunta', document: 'Inicio del documento', end: 'Fin del documento',
    read: 'Marcado: lo que lee.', about: 'Una página son 250 palabras, unos 333 tokens.',
    readers: [
      { name: 'Ollama, tarjeta gráfica normal', window: 4096, keeps: 0.5, cuts: 'start' },
      { name: 'Ollama, de 24 a 48 GB de video', window: 32768, keeps: 0.5, cuts: 'start' },
      { name: 'OpenRouter, un modelo de 8,192 tokens', window: 8192, cuts: 'middle' },
      { name: 'Chroma, como viene', window: 256, cuts: 'end' },
      { name: 'Embeddings de Cohere v3', window: 512, cuts: 'end' },
      { name: 'Embeddings de Google Vertex', window: 2048, cuts: 'end' },
      { name: 'Embeddings de OpenAI', window: 8192, cuts: 'no' },
    ],
    say: {
      all: 'Cabe. Lo lee todo.',
      start: 'Nunca ve lo primero: %. Ahí estaban tus instrucciones, y la respuesta no lo menciona.',
      middle: 'Nunca ve % de en medio, y la respuesta no lo menciona.',
      end: 'Solo lee lo primero: %. Lo que viene después nunca se podrá encontrar en una búsqueda.',
      no: 'Dice que no: el texto es demasiado largo. Te da un error, y eso es mejor que media respuesta.',
    },
  },
  ask: { heading: 'Pregúntale al tuyo', text: 'Con un nombre (ollama, lmstudio, openai, openrouter…) o con una dirección. Necesitas Node.js y nada más.', out: 'Esto es Ollama en una computadora sin tarjeta gráfica, con todo como viene:' },
  how: {
    heading: 'Cómo lo sabe',
    steps: [
      ['Cuando hablas con el modelo', 'Le manda renglones numerados. Cada uno tiene dos palabras que nadie puede adivinar: renglón 92, orange pumpkin. Luego le pide cinco, del primero al último, y compara los tokens que mandó con los que el servidor dice que leyó. Dos testigos.'],
      ['Cuando buscas con embeddings', 'Hace el vector del texto completo y el vector de solo la primera mitad. Si son iguales, la segunda mitad nunca se leyó. Lo repite hasta encontrar la palabra exacta donde deja de leer. Sin adivinar.'],
    ],
    file: 'Con embeddings también puede usar un texto tuyo. Te enseña la última palabra que leyó:',
  },
  who: { heading: 'Qué hace cada uno', text: 'Todo está en su propia documentación, aunque no en letras grandes.', quiet: 'y no dice nada', starts: 'corta el principio', middle: 'quita lo de en medio', end: 'corta el final', no: 'dice que no', cure: 'El remedio', chat: 'Para platicar', embeddings: 'Para buscar' },
  own: { heading: 'Tu propia app', text: 'Tu app también opina: una librería que acorta la conversación, un proxy, un límite que alguien puso hace dos años. Pruébala desde afuera. Pon {{text}} donde recibe lo que la gente escribe:' },
  foot: 'Libre y de código abierto, con licencia MIT.', code: 'Ver el código en GitHub', made: 'Hecho en México por Jaime Saad.',
};
