'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'worker/bfe-catalogue.js'), 'utf8');

function loadTitleHelper(source) {
  const start = source.indexOf('function displayTitle(r)');
  assert.notEqual(start, -1, 'displayTitle helper exists');
  const opening = source.indexOf('{', start);
  assert.notEqual(opening, -1, 'displayTitle helper opens');
  let depth = 0;
  let closing = -1;
  for (let i = opening; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) { closing = i; break; }
    }
  }
  assert.notEqual(closing, -1, 'displayTitle helper closes');
  return vm.runInNewContext('(' + source.slice(start, closing + 1) + ')');
}

test('short titles remain unchanged', () => {
  const title = 'Western Mail, 26 March 1925: John Williams’s claim';
  assert.equal(loadTitleHelper(app)({ title }), title);
  assert.equal(loadTitleHelper(worker)({ title }), title);
});

test('long titles with a descriptive prefix use that prefix as the display title', () => {
  const title = 'Western Mail search-result snippets, 1925–1939: “damages in respect of losses by dogs worrying sheep was claimed by Mr. John Williams, Great House Farm, Llandough”';
  const expected = 'Western Mail search-result snippets, 1925–1939…';
  assert.equal(loadTitleHelper(app)({ title }), expected);
  assert.equal(loadTitleHelper(worker)({ title }), expected);
});

test('long titles without a separator are shortened at a word boundary', () => {
  const title = 'A'.repeat(15) + ' ' + 'catalogue '.repeat(30);
  for (const source of [app, worker]) {
    const display = loadTitleHelper(source)({ title });
    assert.ok(display.length <= 93, 'display title is at most 93 characters');
    assert.ok(display.endsWith('…'), 'shortened title indicates omission');
    assert.ok(!/\\s…$/.test(display), 'ellipsis does not follow a broken word');
  }
});

test('interactive catalogue cards, links and record heading use the short title', () => {
  assert.match(app, /rt: shortTitle, t: r\\.id \\+ ': ' \\+ shortTitle/);
  assert.match(app, /displayTitle\\(d\\.item\\)/);
  assert.match(app, /esc\\(displayTitle\\(r\\)\\)/);
  assert.match(app, /row\\('Full catalogue title', r\\.title, r\\.id\\)/);
});

test('server-rendered no-script record page has a short heading and retains full title in details', () => {
  assert.match(worker, /q\\(id\\) \\+ ': ' \\+ q\\(displayTitle\\(r\\)\\)/);
  assert.match(worker, /\\['Full catalogue title', r\\.title \\|\\| ''\\]/);
  assert.match(worker, /let title = displayTitle\\(\\{ title: e \\? e\\[0\\] : 'Record ' \\+ id \\}\\)/);
});
