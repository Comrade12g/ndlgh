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
- Invoice PDF generation separates document creation from browser download and reads payment instructions from BUSINESS, so account details stay centralized and can be verified without modifying billing.
- Customer password reset sends a one-time SMS code (hashed in password_reset_codes, 15 min, 5 tries); the password changes only when the code is confirmed, so strangers can't lock customers out.
- has_role/is_staff answer only for the caller (admins and server excepted); JSON-LD built from stored content must escape `<` as \u003c.
- Sales commission: customers are credited via sales_referrals when a sales role creates them; get_sales_commission computes $5 per CBM shipped (parcels loaded or later) so payouts derive from package status, not stored totals.
- Invoices are USD-only, enforced by a DB trigger (fn_invoice_usd_only); auto drafts stay editable in the invoice dialog until staff issue them.
