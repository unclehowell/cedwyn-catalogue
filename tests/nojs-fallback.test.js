'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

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


test('EV-2375 resolves from the central index and public email part without using the API', async () => {
  const start = worker.indexOf("const CORE_EMAILS = 'https://raw.githubusercontent.com/unclehowell/bucklerfamily-estate/main/data/core/records/emails/'");
  const end = worker.indexOf('async function catalogueFallback(url)', start);
  assert.ok(start >= 0 && end > start, 'central email resolver is present');
  const resolverSource = worker.slice(start, end) + '\\ncoreEmailRecord;';
  const requests = [];
  const lookup = vm.runInNewContext(resolverSource, {
    fetch: async url => {
      requests.push(String(url));
      if (String(url).endsWith('/index.json')) {
        return {
          ok: true,
          json: async () => ({ records: [['EV-2375', '2026-12-01T13:55:59Z', 's', ['Welsh Government / Cadw'], '', 'Cadw — record of meeting', 'gt-test', 0, 27, 0, 'gm-test', '', 0, 0]] })
        };
      }
      if (String(url).endsWith('/emails-27.json')) {
        return {
          ok: true,
          json: async () => ({ records: [{
            id: 'EV-2375',
            public: true,
            kind: 'email',
            title: 'Email to Welsh Government / Cadw (1 December 2026)',
            date: { display: '1 December 2026', sort: '2026-12-01' },
            description: 'Sent email to Welsh Government / Cadw, catalogued from public mailbox metadata.',
            provenance: { holder: 'Family mailbox (Gmail); metadata capture', reference: 'gm-test' },
            transcript_status: 'not yet transcribed',
            email: { direction: 'sent', datetime: '2026-12-01T13:55:59Z', institutions: [{ name: 'Welsh Government / Cadw' }], subject: 'Cadw — record of meeting' },
            related: []
          }] })
        };
      }
      throw new Error('unexpected source URL: ' + url);
    }
  });
  const result = await lookup('EV-2375');
  assert.equal(result.item.id, 'EV-2375');
  assert.equal(result.item.title, 'Email to Welsh Government / Cadw (1 December 2026)');
  assert.equal(result.item.kind, 'email');
  assert.equal(result.item.body, null, 'server-rendered view must not carry email body text');
  assert.deepEqual(requests, [
    'https://raw.githubusercontent.com/unclehowell/bucklerfamily-estate/main/data/core/records/emails/index.json',
    'https://raw.githubusercontent.com/unclehowell/bucklerfamily-estate/main/data/core/records/emails/emails-27.json'
  ]);
});

test('central email resolver never serves a core record unless public is true', async () => {
  const start = worker.indexOf("const CORE_EMAILS = 'https://raw.githubusercontent.com/unclehowell/bucklerfamily-estate/main/data/core/records/emails/'");
  const end = worker.indexOf('async function catalogueFallback(url)', start);
  const resolverSource = worker.slice(start, end) + '\\ncoreEmailRecord;';
  const lookup = vm.runInNewContext(resolverSource, {
    fetch: async url => ({
      ok: true,
      json: async () => String(url).endsWith('/index.json')
        ? { records: [['EV-9999', '', 's', [], '', '', '', 0, 1, 0, '', '', 0, 0]] }
        : { records: [{ id: 'EV-9999', public: false, title: 'Private email', email: {} }] }
    })
  });
  assert.equal(await lookup('EV-9999'), null);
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
