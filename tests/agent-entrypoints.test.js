'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const index = JSON.parse(fs.readFileSync(path.join(root, 'agent-index.json'), 'utf8'));
const guide = fs.readFileSync(path.join(root, 'llms.txt'), 'utf8');

test('machine index uses only supported catalogue routes', () => {
  const tabs = ['all', 'web', 'images', 'videos', 'pdf', 'tbd', 'news', 'emails', 'books', 'blog'];
  for (const [tab, url] of Object.entries(index.browser.tabs)) {
    assert.ok(tabs.includes(tab), 'unsupported tab: ' + tab);
    const parsed = new URL(url);
    assert.equal(parsed.searchParams.get('tab'), tab);
    assert.equal(parsed.pathname, '/catalogue/');
  }
  const newest = new URL(index.browser.newest);
  assert.equal(newest.searchParams.get('tab'), 'all');
  assert.equal(newest.searchParams.get('sort'), 'new');
  assert.equal(index.api.kind_filter_supported_by_browser, false);
});

test('plain-text guide does not advertise unsupported filter or sort URLs', () => {
  assert.doesNotMatch(guide, /https:\/\/bucklerfamily\.estate\/catalogue\/\?kind=/);
  assert.doesNotMatch(guide, /https:\/\/bucklerfamily\.estate\/catalogue\/\?sort=new(?:\s|$)/);
  assert.match(guide, /\?tab=all&sort=new/);
  assert.match(guide, /does not currently support a `\?kind=` filter/);
});
