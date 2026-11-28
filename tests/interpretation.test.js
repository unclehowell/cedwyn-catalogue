'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const pages = JSON.parse(fs.readFileSync(path.join(root, 'pages.json'), 'utf8'));
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

test('authored interpretation coverage remains present and non-empty', () => {
  const entries = Object.entries(pages).filter(([, value]) =>
    value && Object.prototype.hasOwnProperty.call(value, 'interpretation')
  );

  const evidence = entries.filter(([id]) => id.startsWith('EV-')).length;
  const forensic = entries.filter(([id]) => id.startsWith('FA-')).length;

  assert.ok(entries.length >= 207, `Expected at least 207 authored interpretations; found ${entries.length}`);
  assert.ok(evidence >= 143, `Expected at least 143 evidence interpretations; found ${evidence}`);
  assert.ok(forensic >= 64, `Expected at least 64 forensic-assessment interpretations; found ${forensic}`);

  for (const [id, value] of entries) {
    const interpretation = value.interpretation;
    assert.ok(interpretation, `${id} has an empty interpretation`);

    if (typeof interpretation === 'string') {
      assert.ok(interpretation.trim(), `${id} has a blank interpretation string`);
      continue;
    }

    assert.ok(Array.isArray(interpretation.sections) && interpretation.sections.length > 0,
      `${id} has no interpretation sections`);

    const hasContent = interpretation.sections.some(section =>
      (section.h || '').trim() ||
      (Array.isArray(section.p) && section.p.join(' ').trim()) ||
      (Array.isArray(section.li) && section.li.join(' ').trim())
    );
    assert.ok(hasContent, `${id} has no readable interpretation content`);
  }
});

test('record pages retain the clearly labelled metadata fallback', () => {
  assert.match(app, /function autoInterp\(r\)\s*\{/);
  assert.match(app, /it = autoInterp\(r\)/);
  assert.match(app, /Provisional catalogue reading/);
  assert.match(app, /not a substitute for source examination/i);
});

test('archived-source pages retain their clearly labelled source fallback', () => {
  assert.match(app, /function sourceInterpBlock\(/);
  assert.match(app, /sourceInterpBlock\(it,\s*sourceExtra,\s*held,\s*orig\)/);
  assert.match(app, /Provisional source reading/);
  assert.match(app, /not a substitute for reading the source itself/i);
});

test('the old empty interpretation placeholder cannot silently return', () => {
  assert.doesNotMatch(app, /Interpretation not yet added\./);
});
