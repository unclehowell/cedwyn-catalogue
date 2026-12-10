import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const worker = await readFile(new URL('../worker/bfe-catalogue.js', import.meta.url), 'utf8');

test('interactive record pages display separate source and proposition axes', () => {
  assert.match(app, /function sourceAssessmentHTML\(r\)/);
  assert.match(app, /source reliability \(A–F\) and information credibility \(1–6\)/);
  assert.match(app, /Source reliability/);
  assert.match(app, /Information credibility/);
  assert.match(app, /Source relationship/);
  assert.match(app, /source_relationship_basis/);
  assert.match(app, /Why this source relationship\/directness/);
  assert.match(app, /h \+= sourceAssessmentHTML\(r\)/);
});

test('assessment display explicitly distinguishes record screens from statement-level assessment', () => {
  assert.match(app, /Record-level screening only/);
  assert.match(app, /Specific statement \/ proposition/);
  assert.match(app, /Cannot be judged/);
  assert.match(app, /not .*false/);
});

test('assessment content is escaped before being inserted into the catalogue page', () => {
  assert.match(app, /var escText = function \(v\) \{ return esc\(String\(v == null \? '' : v\)\); \}/);
  assert.match(app, /escText\(a\.source_reliability_basis/);
  assert.match(app, /escText\(a\.information_credibility_basis/);
});

test('server-rendered no-JavaScript record pages show the same independent axes', () => {
  assert.match(worker, /function fallbackSourceAssessmentText\(r\)/);
  assert.match(worker, /Source assessment \(separate A-F \/ 1-6 axes\)/);
  assert.match(worker, /d\.source_assessments/);
  assert.match(worker, /source_reliability_basis/);
  assert.match(worker, /information_credibility_basis/);
  assert.match(worker, /source_relationship_basis/);
  assert.match(worker, /relationship\/directness basis/);
});
