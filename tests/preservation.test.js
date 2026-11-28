'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../preservation.js');
const fs = require('node:fs');
const path = require('node:path');
const liveData = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'preservation.json'), 'utf8'));

const data = {
  events: [
    { id: 'EV-2', date: '2026-06-03', is_request: true, recipients: [{ name: 'HM Land Registry', aliases: ['HM Land Registry', 'HMLR'] }] },
    { id: 'EV-1', date: '2026-05-29', is_request: true, recipients: [{ name: 'Glamorgan Archives', aliases: ['Glamorgan Archives'] }] },
    { id: 'EV-3', date: '2026-07-21', is_request: false, recipients: [{ name: 'ICO', aliases: ['Information Commissioner\'s Office', 'ICO'] }] }
  ],
  drafts: [{ institution: 'Historic England', aliases: ['Historic England'] }],
  record_overrides: { 'EV-0266': { event_ids: ['EV-1'], note: 'Conditional series scope.' } }
};

test('normalises Welsh diacritics and punctuation without changing display text', () => {
  assert.equal(P.normalise('Tŷ Mawr / Llandough-juxta-Penarth'), 'ty mawr llandough juxta penarth');
});

test('matches a longer repository label but does not match short acronym prefixes', () => {
  assert.equal(P.aliasMatches('Glamorgan Archives (P35)', 'Glamorgan Archives'), true);
  assert.equal(P.aliasMatches('BP Legal', 'BP'), false);
  assert.equal(P.aliasMatches('BP', 'BP'), true);
});

test('returns the earliest verified request for the record holder', () => {
  const m = P.match({ id: 'EV-1', kind: 'evidence', holder: 'HM Land Registry' }, data);
  assert.equal(m.first.event.id, 'EV-2');
  assert.equal(m.first.event.date, '2026-06-03');
});

test('keeps oversight correspondence but does not treat it as a direct preservation request', () => {
  const m = P.match({ id: 'EV-3', kind: 'evidence', holder: 'ICO' }, data);
  assert.equal(m.events.length, 1);
  assert.equal(m.first, null);
});

test('uses explicit record overrides and preserves their qualification note', () => {
  const m = P.match({ id: 'EV-0266', kind: 'evidence', holder: 'Glamorgan Archives' }, data);
  assert.equal(m.first.event.id, 'EV-1');
  assert.equal(m.override.note, 'Conditional series scope.');
});

test('shows a draft separately and never treats it as a sent request', () => {
  const m = P.match({ id: 'EV-4', kind: 'evidence', holder: 'Historic England' }, data);
  assert.equal(m.first, null);
  assert.equal(m.drafts.length, 1);
});

test('does not assign preservation coverage to an explicitly out-of-scope record', () => {
  const m = P.match({ id: 'EV-5', kind: 'evidence', holder: 'Glamorgan Archives', data: { scope: { disposition: 'out_of_scope' } } }, data);
  assert.equal(m.outOfScope, true);
  assert.equal(m.events.length, 0);
});

test('does not promote an unverified register-only recipient to the first evidenced request', () => {
  const d = {
    events: [
      { id: 'EV-early', date: '2026-05-29', is_request: true, recipients: [{ name: 'Heneb', aliases: ['Heneb'], request_verified: false }] },
      { id: 'EV-visible', date: '2026-10-21', is_request: true, recipients: [{ name: 'Heneb', aliases: ['Heneb'] }] }
    ],
    drafts: [],
    record_overrides: {}
  };
  const m = P.match({ id: 'EV-HENEB', kind: 'evidence', holder: 'Heneb' }, d);
  assert.equal(m.first.event.id, 'EV-visible');
  assert.equal(m.events.length, 2);
});

test('live preservation map has unique events and valid override references', () => {
  const ids = new Set(liveData.events.map(e => e.id));
  assert.equal(ids.size, liveData.events.length);
  for (const event of liveData.events) {
    assert.equal(event.email_id, event.id);
    assert.match(event.date, /^\\d{4}-\\d{2}-\\d{2}$/);
    assert.ok(event.recipients.length > 0);
    assert.ok(event.recipients.every(r => r.aliases && r.aliases.length));
  }
  for (const override of Object.values(liveData.record_overrides)) {
    for (const id of override.event_ids) assert.ok(ids.has(id), 'missing override event ' + id);
  }
});

test('live catalogue holders resolve to the expected earliest evidenced request', () => {
  const cases = [
    ['EV-0266', 'Glamorgan Archives', 'EV-1073'],
    ['EV-0059', 'HM Land Registry', 'EV-1094'],
    ['TEST-BP', 'BP', 'EV-1105'],
    ['TEST-BP-ARCHIVE', 'BP Archive', 'EV-1509'],
    ['TEST-HENEB', 'Heneb', 'EV-1786'],
    ['TEST-LOOSEMORES', 'Loosemores', 'EV-2054'],
    ['TEST-CPS', 'Crown Prosecution Service', 'EV-1768'],
    ['TEST-COMPANIES-HOUSE', 'Companies House', 'EV-2052']
  ];
  for (const [id, holder, expected] of cases) {
    const result = P.match({ id, kind: 'evidence', holder }, liveData);
    assert.equal(result.first && result.first.event.id, expected, holder);
  }
});

test('live ICO oversight enquiry is not promoted to a custodian preservation request', () => {
  const result = P.match({ id: 'TEST-ICO', kind: 'evidence', holder: 'ICO' }, liveData);
  assert.equal(result.first, null);
  assert.equal(result.events.some(x => x.event.id === 'EV-1213'), true);
});
