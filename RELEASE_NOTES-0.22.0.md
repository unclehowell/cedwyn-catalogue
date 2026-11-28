# Release notes — Cedwyn catalogue 0.22.0

Date: 28 November 2026  
App version: 0.22.0  
Cloudflare Worker version: 2.3.0

## What changed

- Added a Record preservation panel to every non-email record page.
- The panel shows the earliest located sent preservation-related request matching the record's holder. The date is a button; selecting it opens a modal with the public-safe email record(s) from the catalogue's Emails segment.
- The modal includes later notices and follow-ups, recipient evidence, scope notes, and a link to open each email record in the Emails segment. It uses native accessible dialog behaviour: Escape to close, focus restoration and backdrop close.
- Added explicit distinctions between formal preservation notices, litigation holds, preservation consideration, retention requests, enquiries, oversight referrals and drafts. Drafts are never represented as sent.
- The first-request audit corrected several dates in the existing Preservation Register: Cadw 17 May (EV-1047), Loosemores 26 May (EV-2054), HM Land Registry 3 June (EV-1094), South Wales Police 7 June (EV-1104), and Wales Office 29 August (EV-1367).
- BP email EV-1105 (7 June) mentions a 15 May notice, but the original 15 May message was not located in the connected Sent mailbox. The app therefore shows 7 June as the earliest verified BP request and flags 15 May as unverified.
- EV-0266 / N13886486 (P35/11–29) is conditionally linked to Glamorgan Archives' 29 May request EV-1073. The request only covers minute entries concerning Great House Farm / Tŷ Mawr; it does not establish that the entire minutes series is in scope.
- A13532569 is explicitly treated as an archive-level authority/repository identifier, not an individual hospital record or a separate preservation request.
- Added a preview selector: query parameter emails=preservation-staged loads the companion email archive branch while the central email-backfill PR is pending.

## Data and privacy

- Four sent emails were recovered into the central email archive as EV-2051–EV-2054. Six existing emails (EV-1516, EV-1922, EV-1926, EV-1933, EV-1940 and EV-1947) received public-safe transcript backfills. EV-1516 is the 28 September multi-recipient notice; its sender email address is redacted and one original attachment is not reproduced.
- The Treescene and earlier Loosemores messages use public-safe extracts; five Treescene attachments and all original mailbox data remain in Gmail. No original email or attachment was altered.
- No emails were sent by this change. No central evidence record was edited in cedwyn-catalogue.
- All 46 email records linked from the preservation map now have public-safe transcripts in the staged email archive. The holder-level audit remains partial. A missing match is an audit gap, not proof that no request exists; recipient and item-level scope qualifications are retained in preservation.json.

## Verification

The 11 unit tests cover normalization, holder matching, draft/oversight distinctions, unverified recipients, record overrides and the live preservation map. Run them with Node's built-in test runner:

    node --test tests/preservation.test.js

Manual acceptance checks:
1. Open ?id=EV-0266&emails=preservation-staged; verify the 29 May date and the conditional series-scope qualification.
2. Select the date; verify the modal shows EV-1073's public-safe email and an email-segment link.
3. Open ?id=EV-0059&emails=preservation-staged; verify the 3 June HMLR request EV-1094.
4. Open a record held by BP Archive; verify 28 September is distinct from the 7 June BP corporate request.
5. Open an unmatched and a draft-only holder; verify neither is shown as a sent preservation request.
6. Verify Escape, close button, backdrop close, mobile scroll and focus restoration.

## Release status

This is a branch/PR release candidate. It has not been merged or deployed. The companion email-data PR must be merged before the production app switches to the central main email archive.
