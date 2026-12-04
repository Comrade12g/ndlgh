# Roadmap
## First-shipment outreach (Dec 2026)
- [x] Add live no-cargo customer list, WhatsApp links and CSV export for Customer Service and Admin Messages
- [x] Add admin SMS review, unique-phone selection, progress, stop control and delivery logging
- [x] Verify audience rules, signed-in CSV export and reminder review without sending real SMS (temporary test account)
## Invoice document redesign (Dec 2026)
- [x] Official letterhead, readable supplier tracking, compact voyage details and payment/total summary
- [x] PDF visual QA: actual INV-001036 fits one page; long invoices and browser logo/download checked; stray tracking quotes and separator wrapping corrected
- [ ] Verify signed-in invoice-list download (owner has no matching app account; additional test access previously declined)
## Guest and staff container bookings
- [x] Add secure guest booking requests without changing existing customer bookings
- [x] Add public booking page and staff booking form
- [x] Verify guest submission, staff booking and signed-in public booking tracking; schema tests pass
## Monitoring fixes (Nov 2026)
- [x] Restore customer container booking and staff menu access (build verified)
- [x] Verify booking submission and tracking while signed in
- [x] Verify existing Cookie settings reopens the banner and allows analytics rejection
## Visibly blog
- [x] Create isolated blog storage and secure article receiver
- [x] Add blog listing, article pages, navigation and sitemap entries
- [x] Verify webhook, article rendering, pagination and mobile layout
- [ ] Activate Visibly delivery (owner publishes website and enters https://www.ndlgh.com/api/public/receive-article in Visibly)
## Real photography
- [x] Replace eight mismatched gallery photos with licensed stock and optimized variants
- [x] Add honest location imagery and an About photograph
- [x] Verify photo loading and small-screen layout
- [x] Automatic SMS to customers via BulkSMS Ghana (sender NDL)
- [x] Admin message log dashboard (balance, failures, retry, WhatsApp backup)
- [ ] Double-click guard on "Load package(s)"
- [ ] Publish latest fixes to live site

- [x] Air cargo: WP Guangzhou hub, $20/$25 per kg, Accra arrival intake + SMS, portal air mark

## SEO brief (Oct 2026)
- [x] Business config file, robots.txt, homepage title/H1/meta, keyword tags removed
- [x] Fake reviews + unverified counters removed
- [x] China lane full copy + FAQ/breadcrumb schema; all lane + page titles/descriptions
- [ ] Other lane pages full original copy
- [ ] Hide "Not available" warehouse cards; About page team/licence [CONFIRM]
- [x] 8 new guides + Article schema + guide↔lane links
- [ ] Prerendering of public pages
- [ ] Google review button (needs review link)
- [x] Social handles site-wide (footer, contact, about, schema sameAs, llms.txt)
- [ ] Confirm: Accra warehouse address, FCL/express transit, clearance days

## Cargo workflow rebuild (Nov 2026)
- [x] Phase 1: Front counter (search mark → ready parcels, balance, payment, release + gate pass)
- [ ] Phase 2: Keyboard-only China intake scanner (L×W×H → CBM, label print)
- [ ] Phase 3: Container loading with live CBM gauge + manifest export
- [ ] Phase 4: One-click arrival → bulk billing + SMS
- [x] Simplify staff menu into 4 workspaces (Cargo, Customers, Money, Admin)

## Arrival list (Nov 2026)
- [x] Accra arrival list upload/paste updates customer portal, optional SMS, no auto invoices

## Container billing and portal (Dec 2026)
- [x] Container-scoped editable USD drafts, safe legacy review and issue validation
- [x] Voyage details in invoices and PDF; shipment manifest and customer billing list
- [x] Shipment-focused portal with cargo, issued invoices, PDF and receipts
- [x] Atomic invoice payments and container-specific paid-cargo release
- [x] Verify unit and rollback-only database rules; inspect invoice list at 712px
- [ ] Full signed-in issue → payment → release and customer portal visual checks (additional test-account access declined)
- [ ] Review existing ambiguous container assignments (owner must confirm the correct historical voyages)
