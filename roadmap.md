# Current work
## Dec 14 requests
- [x] Remove the cockpit; dashboard is the staff home.
- [x] Bulk container invoices and packing list downloads.
- [ ] Broader clean, minimalist restyle of staff screens (scope to confirm).

## Approved duplicate-cargo cleanup
- [ ] Remove the four confirmed December 10 ND0068 duplicates only.
- [ ] Enforce normalized supplier tracking uniqueness across every write path without changing other historical cargo.
- [ ] Test rejection and verify original cargo and financial records remain intact.

## Safe parallel ERP and customer portal rebuild
- [ ] Build unified V2 staff workspaces: overview, receiving, loading, voyages, billing, counter, customers, delivery, sourcing, reports.
- [ ] Replace V2 live writes with clearly labeled in-memory rehearsal controls.
- [ ] Complete customer V2 with bookings, delivery, notifications, account and support views; keep all business writes disabled.
- [ ] Test staged calculations, role-based sections, non-mutating previews and customer invoice visibility.
- [ ] Verify browser behavior without writing business data; commit completed work.
- [ ] Enable real operational writes and cut over only after owner approval and signed-in end-to-end checks.
## Waiting on owner / external setup
- Visibly delivery activation: publish and configure the receiver in Visibly.
- Historical ambiguous container invoices: owner must confirm original container assignments.
- Confirm missing business details and Google review link.

## Speed Cargo parity (requested 2026-12-21)
- [x] Staff dashboard: loading and ETA calendars, warehouse intake totals, monthly container chart.

- [x] LCL order list, stock statistics with export, goods photos at receiving, Chinese–English goods name list.

## HTG008 recovery (2026-12-23)
- [x] Return the three confirmed ND0068 packages from cancelled SHP-E46DDB7F to CN warehouse availability; leave replacement SHP-791EE663 empty.
- [x] Void only unpaid draft INV-001079, retaining its lines and all payment history.
- [x] Verify cargo links, statuses, totals and customer exclusion of draft/void invoices.

## Rate card (2026-12-24)
- [x] Editable sea rate card by cargo category on the Rates screen; category picker at receiving; no automatic 0.1 CBM minimum; existing drafts and issued invoices untouched.
- [x] Website price: owner confirmed it stays $230/CBM (2026-12-24).
- [ ] Not yet tried signed in as staff (no staff sign-in available in checks).

## New Year customer greeting (2027-01-01)
- [x] Create and visually inspect the NDL 2027 customer flyer.
- [x] Render the approved 20-second motion-graphics video with the completed Sulafat voice-over and no music.
- [x] Check scene frames, 1080×1920 dimensions, 20-second duration, audio track and complete decoding; deliver the MP4. Audio was measured, not listened to; owner should play once with sound before sharing.
