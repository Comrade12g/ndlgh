<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Marketing photo URLs and responsive variants are centralized in src/assets/gallery/index.ts; downloaded replacements use Lovable asset pointers so media stays outside the repository.
- Visibly uses the verified /api/public/receive-article server route and isolated blog_posts storage; public reads use a publishable client with RLS so existing business storage remains untouched.
- Blog HTML is sanitized server-side before storage and rendering, preserving safe link target/rel attributes while removing executable content.
- The customer portal renders the shared ContainerBookings form and list; the staff menu links to the existing containers route for all staff, matching its existing access policy.
- Public container booking validates any supplied session and derives signed-in ownership server-side; guest requests use separate staff-only storage, while staff booking uses authenticated RLS and an explicit staff check.
- Dashboard CBM totals use paginated RLS-protected package reads and shared cargo-stage calculations, so imported volumes are included without changing billing.
- Invoice PDF generation separates pure document creation from async branded browser download, uses shared print-theme tokens and BUSINESS payment instructions, and only cleans identifiers in presentation so stored billing stays unchanged.
- Customer password reset sends a one-time SMS code (hashed in password_reset_codes, 15 min, 5 tries); the password changes only when the code is confirmed, so strangers can't lock customers out.
- has_role/is_staff answer only for the caller (admins and server excepted); JSON-LD built from stored content must escape `<` as \u003c.
- Sales commission: customers are credited via sales_referrals when a sales role creates them; get_sales_commission computes $5 per CBM shipped (parcels loaded or later) so payouts derive from package status, not stored totals.
- Container billing is enforced in PostgreSQL: prepare_container_invoices preserves reviewed draft prices, excludes already issued cargo and never issues automatically; intake no longer creates invoices, so warehouse-only cargo stays unbilled.
- Draft edits and payments use atomic authenticated database RPCs; payment request IDs are persisted as receipt IDs to prevent duplicate retry charges.
- Cargo collection is checked against a paid invoice and a single shipment assignment in the database, not the customer's global balance; counter releases retain an audit record.
- Legacy invoices remain financially unchanged and expose billing_review_reason for ambiguous assignments; never silently split issued invoices or overwrite payment history.
- PortalVoyages groups customer-scoped RLS cargo by shipment; shared invoice-download reads persisted lines and voyage details for staff and customer PDFs.
- First-shipment outreach shares one audience/export panel between Admin Messages and Customer Service; only admins broadcast SMS, and the authorized private role-roster lookup excludes non-customer accounts while cargo/contact reads remain under caller RLS.
- New portal is /portal (classic kept at /portal-classic, /portal-v2 redirects); the ops cockpit /dashboard and /v2-loading write live data with the same RLS as classic screens, which stay as fallback. Shared stage logic is in src/lib/cargo-pipeline.ts.
- Container departure skips unmatched/other-container cargo when preparing drafts instead of blocking status changes; customs manifest CSV lives in src/lib/customs-manifest.ts and flags unmatched parcels.
- The pitch deck at /deck is a registry of 1920x1080 slide components in src/components/deck/slides.tsx styled by the --slide-* tokens in src/styles.css; unconfirmed figures stay as visible [CONFIRM] markers so investors never see invented numbers.
