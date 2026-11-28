'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../preservation.js');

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
