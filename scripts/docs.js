#!/usr/bin/env node
// Draws docs/report.svg from docs/report.txt, which is what the tests with the real Ollama print.
// To make the text again: node bin/did-it-read-it-all.js ollama llama3.2:1b > docs/report.txt, with FORCE_COLOR=1.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), text = fs.readFileSync(`${root}/docs/report.txt`, 'utf8');
const COLORS = { 1: '#ffffff', 2: '#a9abb9', 31: '#ff9d9d', 32: '#8fe3a6', 33: '#ffd98a', 35: '#ff8fd0' }, W = 8.43, H = 21;
const lines = text.replace(/^\n+|\s+$/g, '').split('\n'), wide = Math.max(...lines.map((line) => line.replace(/\x1b\[\d+m/g, '').length));
const safe = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;');
let body = '';
lines.forEach((line, row) => {
  let column = 0, code = '0';
  for (const part of line.split(/(\x1b\[\d+m)/)) {
    const change = /^\x1b\[(\d+)m$/.exec(part);
    if (change) { code = change[1]; continue; }
    if (!part) continue;
    const fill = COLORS[code] ?? '#ededf2', y = 30 + row * H;
    // The strip is drawn, because each font gives the blocks another size.
    if (/^█+$/.test(part)) body += `<rect x="${(24 + column * W).toFixed(1)}" y="${y - 13}" width="${(part.length * W).toFixed(1)}" height="17" fill="${fill}"/>`;
    else if (/^░+$/.test(part)) body += `<rect x="${(24 + column * W).toFixed(1)}" y="${y - 13}" width="${(part.length * W).toFixed(1)}" height="17" fill="#3a3b47"/>`;
    else if (part.trim()) body += `<text x="${(24 + (column + part.search(/\S/)) * W).toFixed(1)}" y="${y}" textLength="${(part.trim().length * W).toFixed(1)}" fill="${fill}"${code === '1' ? ' font-weight="700"' : ''}>${safe(part.trim())}</text>`;
    column += part.length;
  }
});
const width = Math.ceil(48 + wide * W), height = 40 + lines.length * H;
fs.writeFileSync(`${root}/docs/report.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="14"><rect width="100%" height="100%" fill="#15151a"/>${body}</svg>\n`);
