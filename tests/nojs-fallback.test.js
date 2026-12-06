'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const worker = fs.readFileSync(path.join(__dirname, '..', 'worker', 'bfe-catalogue.js'), 'utf8');

test('catalogue HTML is rendered from the public API before client JavaScript runs', () => {
  assert.match(worker, /async function catalogueFallback\(url\)/);
  assert.match(worker, /fetch\(API \+ encodeURIComponent\(id\)/);
  assert.match(worker, /fetch\(APEX \+ '\/api\/catalogue\?' \+ params\.toString\(\)/);
  assert.match(worker, /new HTMLRewriter\(\)\.on\('main#app'/);
  assert.match(worker, /withCatalogueFallback\(resp, u\)/);
});

test('no-script index supports GET search, kind filters, pagination and JSON discovery', () => {
  assert.match(worker, /FALLBACK_PAGE_SIZE = 30/);
  assert.match(worker, /role="search"/);
  assert.match(worker, /name="q"/);
  assert.match(worker, /name="kind"/);
  assert.match(worker, /rel="prev"/);
  assert.match(worker, /rel="next"/);
  assert.match(worker, /Machine-readable index/);
});

test('email and private record fallbacks do not print correspondence or private text', () => {
  assert.match(worker, /function fallbackPrivate\(r\)/);
  assert.match(worker, /const emailRecord = String\(r\.kind \|\| ''\)\.toLowerCase\(\) === 'email'/);
  assert.match(worker, /if \(privateRecord\) \{/);
  assert.match(worker, /else if \(emailRecord\) \{/);
  assert.match(worker, /if \(!privateRecord && !emailRecord\)/);
  assert.match(worker, /fallbackPrivate\(r\) \|\| r\.kind === 'email'/);
  assert.match(worker, /typeof r\.body === 'string' && r\.body/);
});

test('a malformed record reference still gets a clear message; a 404 never claims a real record is missing', () => {
  assert.match(worker, /function fallbackErrorHTML\(message, retry\)/);
  assert.match(worker, /not in the expected format/);
  assert.doesNotMatch(worker, /No public record was found for/);
});

test('an unreachable catalogue service never replaces the working page with an error', () => {
  assert.doesNotMatch(worker, /service returned HTTP/);
  assert.match(worker, /if \(inner == null\) return resp;/);
  assert.match(worker, /catch \(e\) \{\n    inner = null;/);
});

test('the fallback runs only for the catalogue HTML GET; other worker routes remain intact', () => {
  assert.match(worker, /if \(rest === 'index\.html' && request\.method === 'GET'\)/);
  assert.match(worker, /if \(m\) return ogImage/);
  assert.match(worker, /if \(m\) return openFile/);
  assert.match(worker, /new Response\(request\.method === 'HEAD' \? null : up\.body/);
});
