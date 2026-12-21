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
- [ ] Owner to choose next: Chinese–English goods name dictionary, LCL order list by customer, stock statistics with exports, goods photos at receiving.
