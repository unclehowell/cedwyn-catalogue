'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

test('unfiltered catalogue defaults to source date while a query keeps relevance as primary sort', () => {
  assert.match(app, /sort = P\.get\('sort'\) \|\| \(q \? 'rel' : 'date-desc'\)/);
  assert.match(app, /if \(sort === 'rel' && q && b\.sc !== a\.sc\) return b\.sc - a\.sc/);
  assert.match(app, /if \(sort === 'date-desc'\) return byDate\(true\)/);
});

test('missing and unsafe dates sort after dated records in both directions', () => {
  assert.ok(app.includes('return /^\\d{4}(?:-\\d{2})?(?:-\\d{2})?$/'));
  assert.match(app, /if \(!ad && bd\) return 1;\s*if \(ad && !bd\) return -1/);
  assert.match(app, /if \(sort === 'date'\) return byDate\(false\)/);
  assert.match(app, /if \(sort === 'date-desc'\) return byDate\(true\)/);
});

test('title sorting is available in both directions with stable locale-aware comparison', () => {
  assert.match(app, /value="title">Sort: title \(A–Z\)/);
  assert.match(app, /value="title-desc">Sort: title \(Z–A\)/);
  assert.match(app, /localeCompare\(String\(b\.t \|\| ''\), 'en', \{ sensitivity: 'base', numeric: true \}\)/);
});

test('source-date labels continue to use record source metadata, not catalogue update timestamps', () => {
  assert.match(app, /function resDate\(it\) \{ if \(it\.r\) return recDate\(it\.r\)/);
  assert.doesNotMatch(app, /function resDate\(it\)[^\n]*it\.r\.updated/);
});
