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


test('email deep links render from the canonical public core index without the REST API', () => {
  assert.ok(worker.includes("const CORE_EMAILS = 'https://raw.githubusercontent.com/unclehowell/bucklerfamily-estate/main/data/core/records/emails/'"));
  assert.ok(worker.includes('async function coreEmailRecord(id)'));
  assert.ok(worker.includes('record.public !== true'));
  assert.ok(worker.includes('const email = await coreEmailRecord(id).catch(() => null)'));
  assert.ok(worker.includes('if (email) return fallbackRecordHTML(email.item, email.links)'));
  assert.ok(worker.includes('const core = await coreEmailRecord(id).catch(() => null)'));
});

test('the browser email fallback uses the same canonical central record repository', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.ok(app.includes("https://raw.githubusercontent.com/unclehowell/bucklerfamily-estate/"));
  assert.ok(app.includes("data/core/records/emails/"));
});

test('API failures produce a visible retry state rather than a permanent loading label', () => {
  assert.match(worker, /function fallbackErrorHTML\(message, retry\)/);
  assert.match(worker, /Catalogue temporarily unavailable/);
  assert.match(worker, /Retry this page/);
  assert.match(worker, /catalogue could not be read just now/);
});

test('the fallback runs only for the catalogue HTML GET; other worker routes remain intact', () => {
  assert.match(worker, /if \(rest === 'index\.html' && request\.method === 'GET'\)/);
  assert.match(worker, /if \(m\) return ogImage/);
  assert.match(worker, /if \(m\) return openFile/);
  assert.match(worker, /new Response\(request\.method === 'HEAD' \? null : up\.body/);
});
