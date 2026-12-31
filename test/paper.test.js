import assert from 'node:assert/strict';
import { test } from 'node:test';
import { found, paper, places, question } from '../src/paper.js';

test('each line has its number and its own two words', () => {
  const { lines, marks } = paper(400, 'a');
  assert.equal(lines.length, 400);
  assert.deepEqual(marks.map(({ line }) => line), [1, 101, 201, 300, 400]);
  for (const { line, words } of marks) assert.ok(lines[line - 1].startsWith(`Line ${line}. `) && lines[line - 1].includes(` ${words}.`));
});

test('the words of the five places are nowhere else, even in a text with more lines than words', () => {
  const { lines, marks } = paper(9000, 'b'), text = lines.join('\n');
  for (const { words } of marks) assert.equal(text.split(words).length, 2, words);
});

test('another test has other words, and the same one has the same', () => {
  assert.deepEqual(paper(50, 'x'), paper(50, 'x'));
  assert.notDeepEqual(paper(50, 'x').marks, paper(50, 'y').marks);
});

test('it finds the words however the model writes them, and not inside another word', () => {
  const marks = [{ line: 1, words: 'copper falcon' }, { line: 9, words: 'red onion' }];
  assert.deepEqual(found('**Line 1:** Copper-Falcon\n9 → "red_onion".', marks).map((mark) => mark.found), [true, true]);
  assert.deepEqual(found('1: copper falcons\n9: not there', marks).map((mark) => mark.found), [false, false]);
  assert.deepEqual(found(null, marks).map((mark) => mark.found), [false, false]);
});

test('the question says the lines and not the words', () => {
  const { marks } = paper(80, 'c'), text = question(marks);
  for (const { line, words } of marks) { assert.ok(text.includes(String(line))); assert.ok(!text.includes(words)); }
  assert.deepEqual(places(3), [0, 1, 2]);
});
