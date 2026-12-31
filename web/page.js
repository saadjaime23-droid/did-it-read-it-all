import { READERS } from '../src/readers.js';
import esReaders from './readers.es.js';
import { REPO, SITE, en, es } from './text.js';

const html = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const RUN = 'npx github:saadjaime23-droid/did-it-read-it-all';

export function page(lang, report) {
  const t = lang === 'es' ? es : en, d = t.desk, w = t.who, base = lang === 'es' ? '../' : '', here = lang === 'es' ? `${SITE}es/` : SITE;
  const act = { start: w.starts, middle: w.middle, end: w.end };
  const reader = (each) => {
    const [name, says, fix] = lang === 'es' ? esReaders[`${each.key} ${each.reads}`] : [each.name, each.says, each.fix];
    return `<details id="${each.key}-${each.reads}"><summary><span class="name">${html(name)}</span><span class="cut" data-cuts="${each.cuts ?? (each.key === 'lmstudio' ? 'depends' : 'no')}"><i aria-hidden="true"></i>${each.cuts ? `${act[each.cuts]} ${w.quiet}` : each.key === 'lmstudio' ? (lang === 'es' ? 'depende' : 'it depends') : w.no}</span></summary><p>${html(says)}</p><p><b>${w.cure}.</b> ${html(fix)}</p>${each.code ? `<pre tabindex="0"><code>${html(each.code)}</code></pre>` : ''}<p class="read"><a href="${each.read}">${new URL(each.read).hostname.replace(/^www\./, '')}</a></p></details>`;
  };
  const command = (id, text) => `<div class="command"><pre tabindex="0"><code id="${id}">${html(text)}</code></pre><button type="button" data-copy="${id}">${t.copy}</button></div>`;
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t.title}</title>
<meta name="description" content="${html(t.description)}">
<meta name="theme-color" content="#ffffff">
<link rel="canonical" href="${here}">
<link rel="alternate" hreflang="en" href="${SITE}">
<link rel="alternate" hreflang="es" href="${SITE}es/">
<link rel="alternate" hreflang="x-default" href="${SITE}">
<meta property="og:type" content="website">
<meta property="og:title" content="${html(t.heading.join(''))}">
<meta property="og:description" content="${html(t.description)}">
<meta property="og:url" content="${here}">
<meta property="og:image" content="${SITE}social-preview.png">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="640">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${base}icon.svg" type="image/svg+xml">
<link rel="preload" href="${base}fonts/literata.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}style.css">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'did-it-read-it-all', description: t.description, url: here, applicationCategory: 'DeveloperApplication', operatingSystem: 'Linux, macOS, Windows', offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' }, author: { '@type': 'Person', name: 'Jaime Saad', url: 'https://github.com/saadjaime23-droid' } })}</script>
</head>
<body>
<nav><b>did-it-read-it-all</b><a href="${REPO}">GitHub</a><a href="${lang === 'es' ? '../' : 'es/'}" hreflang="${lang === 'es' ? 'en' : 'es'}" lang="${lang === 'es' ? 'en' : 'es'}">${t.other}</a></nav>
<main>
<header><h1><span class="read">${t.heading[0].trim()}</span> ${t.heading[1]}</h1><p>${t.lead}</p></header>
<section class="desk" aria-label="${d.title}">
  <form class="choose">
    <fieldset><legend>${d.who}</legend>${d.readers.map(({ name }, i) => `<label><input type="radio" name="reader" value="${i}"${i ? '' : ' checked'}><span>${name}</span></label>`).join('')}</fieldset>
    <div class="amount"><label for="pages">${d.send}</label><output id="amount" for="pages"></output><input type="range" id="pages" min="1" max="120" value="30"></div>
  </form>
  <div class="sheets"><p id="verdict" role="status"></p><canvas id="sheets" aria-hidden="true"></canvas><p class="legend"><span class="read">${d.read}</span> ${d.about}</p></div>
</section>
<section class="ask"><h2>${t.ask.heading}</h2><p>${t.ask.text}</p>${command('command', `${RUN} ollama llama3.2`)}<p>${t.ask.out}</p><pre class="terminal" tabindex="0">${report}</pre></section>
<section class="how"><h2>${t.how.heading}</h2><div class="ways">${t.how.steps.map(([title, text]) => `<div><h3>${title}</h3><p>${text}</p></div>`).join('')}</div><p>${t.how.file}</p>${command('file', `${RUN} ollama nomic-embed-text --file ${lang === 'es' ? 'notas' : 'notes'}.md`)}</section>
<section class="who"><h2>${w.heading}</h2><p>${w.text}</p><div class="kinds">${['chat', 'embeddings'].map((kind) => `<div><h3>${w[kind]}</h3>${READERS.filter((each) => each.reads === kind).map(reader).join('')}</div>`).join('')}</div></section>
<section class="own"><h2>${t.own.heading}</h2><p>${t.own.text}</p>${command('own', `${RUN} https://my.app/api/chat \\\n  --body '{"message": "{{text}}"}'`)}</section>
</main>
<footer><p>${t.foot} <a href="${REPO}">${t.code}</a></p><p>${t.made}</p></footer>
<script type="application/json" id="words">${JSON.stringify({ copy: t.copy, copied: t.copied, desk: d }).replace(/</g, '\\u003c')}</script>
<script type="module" src="${base}app.js"></script>
</body>
</html>
`;
}

export const sitemap = (date) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${['', 'es/'].map((path) => `<url><loc>${SITE}${path}</loc><lastmod>${date}</lastmod><xhtml:link rel="alternate" hreflang="en" href="${SITE}"/><xhtml:link rel="alternate" hreflang="es" href="${SITE}es/"/></url>`).join('\n')}
</urlset>
`;
