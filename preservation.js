/* cedwyn-catalogue v0.22.0 — record-level preservation coverage matching.
   Display-only: this module never edits central catalogue records or sends correspondence. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CedwynPreservation = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function normalise(value) {
    var s = String(value == null ? '' : value);
    if (typeof s.normalize === 'function') s = s.normalize('NFKD');
    return s.replace(/[\\u0300-\\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\\s+/g, ' ');
  }
  function aliasMatches(value, alias) {
    var v = normalise(value), a = normalise(alias);
    if (!v || !a) return false;
    if (v === a) return true;
    // Longer aliases may prefix/suffix a repository label (e.g. "Glamorgan Archives (P35)").
    // Short acronyms such as BP, TNA and SWP must match exactly to avoid false positives.
    return a.length >= 4 && (v.indexOf(a + ' ') === 0 || v.slice(-(a.length + 1)) === ' ' + a || v.indexOf(' ' + a + ' ') >= 0);
  }
  function holderValues(record) {
    if (!record) return [];
    var d = record.data || {}, p = d.provenance || record.provenance || {};
    return [record.holder, d.repository, d.holder, d.custodian, d.archive, p.holder, record.custodian]
      .filter(Boolean).map(normalise).filter(Boolean);
  }
  function outOfScope(record) {
    var d = record && record.data || {}, s = d.scope || record && record.scope || {};
    var disposition = typeof s === 'string' ? s : (s && s.disposition) || '';
    return /out of scope|excluded|not in scope|outside scope/.test(normalise(disposition));
  }
  function matchingRecipients(record, event) {
    var values = holderValues(record), recipients = event && event.recipients || [];
    return recipients.filter(function (recipient) {
      var aliases = recipient.aliases && recipient.aliases.length ? recipient.aliases : [recipient.name];
      return aliases.some(function (alias) { return values.some(function (value) { return aliasMatches(value, alias); }); });
    });
  }
  function match(record, data) {
    var empty = { events: [], first: null, drafts: [], override: null, outOfScope: false, hasHolder: false };
    if (!record || record.kind === 'email') return empty;
    if (outOfScope(record)) return Object.assign({}, empty, { outOfScope: true });
    data = data || {};
    var values = holderValues(record), events = (data.events || []).map(function (event) {
      var recipients = matchingRecipients(record, event);
      return recipients.length ? { event: event, recipients: recipients } : null;
    }).filter(Boolean);
    var override = (data.record_overrides || {})[record.id] || null;
    if (override && Array.isArray(override.event_ids)) {
      override.event_ids.forEach(function (id) {
        if (events.some(function (x) { return x.event.id === id; })) return;
        var event = (data.events || []).filter(function (x) { return x.id === id; })[0];
        if (event) events.push({ event: event, recipients: [{ name: 'Record-specific link', aliases: [], evidence: 'record_override', scope_note: override.note }] });
      });
    }
    events.sort(function (a, b) {
      return String(a.event.date || '').localeCompare(String(b.event.date || '')) || String(a.event.id).localeCompare(String(b.event.id));
    });
    var first = events.filter(function (entry) {
      return entry.event.is_request !== false && entry.recipients.some(function (r) { return r.request_verified !== false; });
    })[0] || null;
    var drafts = (data.drafts || []).filter(function (draft) {
      var aliases = draft.aliases && draft.aliases.length ? draft.aliases : [draft.institution];
      return aliases.some(function (alias) { return values.some(function (value) { return aliasMatches(value, alias); }); });
    });
    return { events: events, first: first, drafts: drafts, override: override, outOfScope: false, hasHolder: values.length > 0 };
  }
  return { normalise: normalise, aliasMatches: aliasMatches, holderValues: holderValues, outOfScope: outOfScope, match: match };
});
