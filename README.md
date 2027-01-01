# Purple Fireflies

A community mutual-aid website for programs such as food justice in Athens County, OH, built with Next.js and deployed on Cloudflare Workers.

**Mission:** Foster an inclusive community where everyone feels safe, respected, and empowered to thrive. We work with grassroots leaders to inspire action, inform neighbors, and create lasting change.

## Pages

| Route | Description |
|---|---|
| `/` | Home page with mission and core values |
| `/about` | About page - Purple Fireflies' founding story and the origin of the name |
| `/programs` | Programs overview |
| `/programs/meal-delivery` | Meal Delivery program info |
| `/programs/meal-delivery/delivery-signup` | Meal recipient signup form |
| `/programs/meal-delivery/volunteer-signup` | Driver volunteer signup form |
| `/programs/legal-observers` | Legal Observers program info |
| `/programs/legal-observers/signup` | Legal Observer signup form |
| `/programs/legal-observers/request` | Coverage request form |
| `/programs/springfield-neighbors` | Springfield Neighbors donation info (listed on `/community` as a collaboration; route kept for QR codes and shared links) |
| `/programs/sponsor-a-pet` | Sponsor a Pet Program info, transparency totals, and published pets (with an **Adoptable** badge when marked) |
| `/programs/sponsor-a-pet/[slug]` | One pet profile with photos, needs list, sponsorship progress, and an **Adoptable** badge |
| `/programs/sponsor-a-pet/apply` | Public intake form for the Sponsor a Pet Program (owner consent waiver e-sign) |
| `/programs/winter-food-drive` | Winter Food Drive and Christmas Dinner program info (Love Light Movement partnership), including acceptable donations |
| `/programs/winter-food-drive/donate` | Weekly donation request list with pledge form |
| `/programs/winter-food-drive/volunteer` | Winter Food Drive kitchen volunteer signup (any date, 5 slots per role) |
| `/programs/winter-food-drive/christmas-dinner` | Christmas Dinner details, acceptable donations list, RSVP card for attendees (with optional donation checkbox), and Donate card for non-attendees (pickup or meet up) |
| `/events` | Upcoming and past community events |
| `/community` | Community groups Purple Fireflies collaborates with (Athens County Food Info, Love Light Movement, Springfield Neighbors) |
| `/news` | Combined "News & Updates" page: news articles plus newsletter archive, with embedded subscribe form (`#newsletters` anchor) |
| `/newsletters` | Redirects to `/news#newsletters`; detail pages at `/newsletters/[slug]` still render |
| `/donate` | Donations page (embedded Givebutter campaigns: General Donation and Community Pets) |
| `/contact` | Get Involved page — 7 volunteer branch cards, signup process, FAQ |
| `/login` | Sign in (admins and volunteers) |
| `/admin` | Admin dashboard |
| `/admin/users` | Admin user management (roles: admin full access, meal coordinator meal-delivery only, content editor events/news only, reports viewer read-only reports, pet coordinator community pets only, winter meals coordinator winter food drive only; volunteer approval, password reset, resend invite) |
| `/admin/programs` | Programs management: active and archived program tables with admin Archive/Reactivate actions |
| `/admin/programs/meal-delivery` | Meal delivery CRUD + driver assignment, frozen meal weeks/requests, partner drop-offs |
| `/admin/programs/legal-observers` | Legal observer signups and coverage requests |
| `/admin/programs/community-pets` | Community Pet Fund roster, needs, expenses, and publish gate |
| `/admin/programs/winter-food-drive` | Winter Food Drive donation weeks, requests, and pledge ledger; volunteer days and kitchen volunteer signups; Christmas Dinner RSVPs |
| `/api/givebutter/webhook` | Givebutter webhook receiver (signature-authenticated, POST only) |
| `/admin/events` | Events CRUD |
| `/admin/news` | News articles CRUD |
| `/admin/newsletters` | Newsletter compose, preview, send (admin), drafts (content editor); Subscribers tab lists subscribers with status filters, counts, and admin CRUD (create/edit/delete, tags) |
| `/admin/volunteer-interests` | General volunteer interest submissions from `/contact`, with status/interest filters and Mark as Contacted/Matched actions |
| `/volunteer` | Volunteer portal (sign-ins only) |

## Features

- **Program Lifecycle** - Admin-managed active/archived status for Meal Delivery, Legal Observers, Community Pets, and Winter Food Drive (migration `0057`, `programs` table). A static registry in `app/lib/programs.ts` stores both admin and public labels, type (long-term/seasonal), descriptions, icons, routes, and role access; D1 stores only `status` and `archived_at`. The admin desktop nav and mobile sidebar group programs under a **Programs** dropdown with Active and Archived groups, role-filtered access, and an All Programs link for admins. `/admin/programs` lists active and archived programs in separate `DataTable`s with Open and admin-only Archive/Reactivate actions behind a confirmation modal; archiving keeps all admin data and access unchanged. The public navbar Programs dropdown, `/programs`, home page "What we do" cards, and `/donate` Community Pets campaign show active programs only; archived programs move to Past Programs on `/programs` (`#past-programs`), keep their pages and subpages live with an ended banner, and hide forms/CTAs while public submit actions reject submissions server-side. Springfield Neighbors is listed under Community instead of Programs, keeping its existing route. The home page Community and Volunteer cards are removed
- **Meal Delivery Signup** — Public form for requesting meal delivery with date slot availability and vegan/GF options; prevents duplicate signups for the same person and date; admins can close any upcoming delivery day early, routing new signups to the waitlist even before the 15-meal cap is reached; admins can apply more than the standard 2 meals per signup (up to 10 per meal type, 20 total) from the admin panel while the public form keeps the 1-2 meal limit; the admin Delivery Days table lists all 7 weekdays for the next 4 weeks so admins can schedule signups and driver volunteers on any day, while the public recipient form remains limited to Wednesdays and Thursdays and unavailable dates are controlled only by admin-closed delivery dates (`closed_delivery_dates`) and the Blackout Dates table (`blackout_delivery_dates`) (Wednesday and Thursday driver emails include the pickup location — for Wednesdays that is the Episcopal Church on the first Wednesday of the month and the UCM pickup, like Thursday, on all other Wednesdays; emails for non-Wed/Thu days use a generic pickup message since those days have no fixed schedule yet)
- **Frozen Meal Requests** - Holiday frozen meal plate requests with admin week management and date assignment (migration `0049`). Assigning a date also requires a Morning or Afternoon window, stored on `meal_signups.delivery_window`, which filters the matching frozen drivers in Meal Signups and appears in confirmations, lookup, and scheduled request rows. The public `/programs/meal-delivery/delivery-signup` form has Hot Meals and Frozen Meals sections: hot signups still need 1-2 meals and one or more available dates, while frozen requests take 1-10 plates for one or more open frozen service weeks. Frozen requests are stored pending in `frozen_meal_requests` with a per-week capacity (default 100 plates) and one active request per participant per week; no email is sent at submission time. Admins manage frozen service weeks and pending/scheduled requests from the new **Frozen Meals** tab under Meal Delivery: add/edit/open/close/delete empty weeks (each week is labeled automatically by its Monday-Sunday date range), add/edit/delete pending requests (including phone requests), duplicate a request to another frozen week (copying the participant, plate count, and comments), assign a delivery date, and cancel scheduled requests. Assigning a date creates a linked `meal_signups` row with `meal_kind = 'frozen'`, marks the request scheduled, sends the existing confirmation email worded as frozen plates, and flows through normal driver assignments and reminders; admin-created requests and assignments can exceed the 100-plate weekly cap while public signups stop at capacity. Cancelling a scheduled frozen request deletes its linked signup, and deleting a linked signup marks the request cancelled. Signup lookup shows pending frozen requests with "delivery date pending" and scheduled frozen dates. The Waitlist conversion modal offers Hot Signup or Frozen Request (plates default from regular plus vegan quantities, week defaults from the waitlist date). Meal Signups displays counted meal-type badges (Regular, Vegan / GF, and Frozen) in the Meals column, and Delivery Days counts include assigned frozen meals. Blackout dates live in `blackout_delivery_dates` (seeded with Dec 23, 24, 30, and 31, 2026), are managed from the Delivery Days tab with optional reasons, are hidden from the public meal and driver signup forms including the waitlist option, and are rejected server-side while admin hot signups on blackout dates remain allowed
- **Partner Meal Drop-offs** - Bulk frozen meal drop-offs at fixed partner locations (starting with NAMI Athens), tracked against admin-managed frozen service weeks (migration `0056`). Admins manage partner locations (name, address, contact info, notes; deletion is blocked while drop-offs reference them) and drop-offs (location, frozen week, date within that week, flat plate quantity, comments) from the **Partner Drop-offs** tab under Meal Delivery. Each location can have only one drop-off per frozen week; a per-row **Duplicate** action copies a drop-off into another week, shifting the date to the same weekday and rejecting an existing entry. Partner plates count toward the frozen week's `plates_requested` capacity, which reduces public remaining capacity and the admin Frozen Meals total, and shows in a separate **Partner** column in the Frozen Meals weeks table. Saving or duplicating an entry that would exceed the week's capacity shows a confirmation warning first, and over-capacity weeks display in red. Partner meals are included in the Admin Dashboard total meals delivered and 30-day meal signups and appear in their own **Partner** column in Meal Breakdown and Monthly Totals reports (with totals including them); they do not affect hot-meal daily caps, driver assignments, unassigned signups, coverage gaps, or This Week's Deliveries. Deleting a frozen week with partner drop-offs is blocked.
- **Driver Volunteer Signup** — Public form for volunteers to sign up for delivery dates, time slots, and regions (migration `0058`). A rolling 30-day week-grid picker offers the fixed hot-meal runs on Wednesdays (12:00 PM) and Thursdays (5:00 PM) plus frozen-meal morning and afternoon slots on Monday, Tuesday, Thursday, Friday, and Sunday (not Wednesday or Saturday); Admin-closed delivery dates and Blackout Dates are omitted from the grid and rejected for every slot; there are no hardcoded holidays. Each selected date+slot is stored on `driver_volunteers.delivery_slot` (`hot`, `frozen_morning`, `frozen_afternoon`, or legacy/admin `any`), and duplicates are reported per date+slot. New volunteers start with driver status **Active** and liability **Not Signed**; the form ends with a required **Liability Waiver** e-signature section (full waiver text, certification bullets, driver's license/vehicle/emergency-contact fields, typed signature, acknowledgment checkbox) shown only to drivers who have not signed yet — signing records a `waiver_signatures` row (migration `0034`) and sets the liability flag, and the admin Driver Volunteers table shows the signed date under the Liability badge. Lookup and the volunteer portal show each signup's slot
- **Get Involved Branches** - The `/contact` page lists volunteer interest areas (communication/newsletter/social media, collaboration outreach, tech support, pet program, fundraising, flyers and zines, recruitment). You do not have to choose one. The seven Ways to Help cards double as the signup control in a two-step wizard: step 1 has you tap all that interest you (or choose "Not sure yet, let's talk") and click "Next: your details"; step 2 collects name, email, phone, rough time commitment, and an optional note, with Back and Change interests links that keep your typed details. Submissions are zod-validated, rate-limited, stored in D1 (migration `0048`), confirmed by email, and triaged at `/admin/volunteer-interests` with status filters and Mark as Contacted/Matched actions. Meal program help routes to the program page. Phone and email are shown in larger type in the bottom "Contact Us Directly" block. The old "Get in Touch" card section and the 3-step "what happens after you sign up" strip are gone; direct email and phone calls remain available at the bottom of the page. Public page heroes now lead with the heading alone, with the decorative category chips removed across the site
- **Volunteer Portal** — `/volunteer` portal where signed-in volunteers view and cancel their signups, update contact info, and see assigned deliveries; accounts are auto-created from the volunteer form with an emailed temporary password and require admin approval
- **Signup Lookup** — Modal to look up existing signups by email
- **Driver Reminder Emails** — Admin dashboard action to email drivers their delivery assignments for a selected date and email the coordinator a summary; supports sending the summary email only via a checkbox
- **Events** — Public `/events` page showing upcoming events and a collapsible past events section; clicking an event opens a dedicated detail page (`/events/[slug]`) rendering rich-text content (Quill editor, including images); events can be saved as drafts or published; admin CRUD at `/admin/events` (slug, short description, rich-text body, status)
- **News & Updates** — Public `/news` page combines news articles and newsletter issues under a shared "News & Updates" hero with an embedded subscribe form; `/newsletters` redirects to `/news#newsletters` and detail pages remain at `/newsletters/[slug]`; navbar and footer collapse to a single "News & Updates" link; footer subscribe block is half-width and centered; admin CRUD remains at `/admin/news` and `/admin/newsletters`
- **Newsletter** — In-house newsletter system: double opt-in subscribers, rich-text compose with Quill (headings, formatting, lists, images uploaded to R2 via `MEDIA_BUCKET`), an optional file attachment per issue (up to 10 MB, stored in R2, sent with test and subscriber emails, and downloadable on the public issue page; migration `0055`), send to all or tag segments, one-click unsubscribe, public `/newsletters` archive, featured latest on home; admin at `/admin/newsletters` (admin sends, content editors draft/preview); migration `0038`
- **About Page** — Public `/about` page telling the Purple Fireflies story in prose: community helping community, the November 2025 founding (SNAP pause, the Link family's November Grocery Buddy feeding 150 households, and the transportation barrier that led to the Meal Program), the Pet Program origin, and the "Why the name Purple Fireflies?" section (purple as a color that belongs to no group, fireflies tied to the first Ohio summer). Linked from the Navbar (desktop and mobile, between Donate and Get Involved) and the Footer links (same position); simple prose page, no DB. Also fixed the root metadata placeholder description in `app/layout.tsx`
- **Community** — Public `/community` page listing the groups Purple Fireflies collaborates with: Athens County Food Info (a directory of free food programs across Athens County), Love Light Movement (a volunteer group serving free meals across Athens and Meigs counties), and Springfield Neighbors (a community collaboration with an internal link to `/programs/springfield-neighbors`, kept at that route for existing QR codes and shared links). Cards are rendered from a `partners` array at the top of `app/community/page.tsx`, so adding a group is appending one object; external groups link in a new tab with `rel="noopener noreferrer"`, and the page closes with a Get Involved CTA back to `/contact`. Linked from the Navbar (desktop and mobile, between Events and Donate) and the Footer; static page, no DB
- **Legal Observers Program** — Public program page (`/programs/legal-observers`) explaining what Legal Observers do, who can become one, Know Your Rights info, and NLG resources; observer signup form and coverage request form; admin panel at `/admin/programs/legal-observers` with tabbed views for signups and requests; the Coverage Requests tab groups requester and event info like the meal tables and adds admin-only **Status** (pending/working/fulfilled/partial/unable/cancelled badge with filter) and **Internal Notes** (expandable), edited via a modal; D1 storage via migrations `0029` + `0032`
- **Community Pet Fund (admin)** - Admin roster at `/admin/programs/community-pets` for the neighbors' pet sponsorship program: a shared `DataTable` of pets with thumbnail, species, status badge, raised versus goal, spent total, published state, and owner-consent state, plus Edit, Publish/Unpublish, and Delete actions. The create/edit modal writes name, slug (auto-generated from the name), species, breed, age, sex, tagline, bio, story, dynamic needs rows (label, cost, one-time or monthly), goal, Givebutter campaign code and URL, sort order, owner consent date and note, publish state, and an **Adoptable** flag that adds a green heart badge to the public card and profile without changing sponsorship status. **Publishing is rejected server-side** unless an owner consent date and a Givebutter campaign code are both recorded, so disabling the checkbox in the UI is not the gate. Campaign codes are verified against Givebutter on save and on publish: a **Verify campaign** button writes the canonical code, URL, and goal back onto the pet, a mismatched code blocks save with the list of available campaigns, and the admin table shows a Verified/Not found badge per pet so stale codes are visible without running a refresh. A donation whose campaign code matches no pet now emails `ADMIN_EMAIL` instead of being silently acknowledged. Per-pet expenses (description, amount, vendor, date) can be recorded and deleted from the same modal, which is what the public page will use to show raised versus spent. Photos upload from the same modal: the browser resizes the image to a 1600px longest edge and converts it to WebP before sending, the server accepts JPEG, PNG, or WebP up to 8 MB, and objects are stored in the private `MEDIA_BUCKET` R2 bucket under `animals/<animalId>/<uuid>.<ext>`. They are served by `GET /api/media/[...key]` with `Cache-Control: public, max-age=31536000, immutable`, and removing a photo deletes both the R2 object and the row. The Sponsors tab is a read-only donor ledger. D1 storage via migration `0035`
- **Community Pet Fund sponsors tab (admin)** - The Sponsors tab at `/admin/programs/community-pets` is a donor ledger over `animal_sponsorships` joined to each pet, newest first, with date, animal, donor name, donor email, amount, recurring cadence, and status columns. A totals strip shows total raised (succeeded gifts only), the refunded total, and the gift count, so refunds stay visible in the table but are excluded from the raised figure. Filter by animal and by status. A **Refresh from Givebutter** button (shown when `GIVEBUTTER_API_KEY` is set) pulls each campaign's `raised` and `donors` into the cached `animals` columns and revalidates the admin and public pages; it fetches every campaign before writing, so a failed request leaves the last known totals intact. Donor email never leaves admin code
- **Community Pet Fund Givebutter capture** - `POST /api/givebutter/webhook` receives Givebutter webhook deliveries for `transaction.succeeded`, `refund.created`, and `plan.failed`. The only authentication is the shared signing secret Givebutter sends verbatim in a `Signature` header, compared in constant time; a missing `GIVEBUTTER_WEBHOOK_SECRET` returns 500, a missing or wrong signature 401, and malformed JSON 400. `transaction.succeeded` is attributed to a pet by its Givebutter campaign code (case-insensitive), stores the transaction as `gb_transaction_id`, converts dollars to integer cents, and only increments the supporter count when it is that donor's first gift to the pet, so a monthly plan does not add a supporter every month. A gift whose campaign code matches no pet is acknowledged and ignored rather than polluting the pet ledger. `refund.created` marks a full refund as `refunded` and subtracts it from the cached totals, or shrinks `amount_cents` for a partial refund. `plan.failed` emails `ADMIN_EMAIL` (falling back to `info@purplefireflies.org`) and does not email the donor. Every delivery is claimed in `givebutter_events` before processing, and a claim is released if processing throws so the retry still runs; `animal_sponsorships.gb_transaction_id` is UNIQUE as a second line of defence, making replays a no-op. The first gift to a pet also sends a thank-you email with the current tax-status copy and the surplus policy; mail failures are logged and never fail the webhook. Cached totals are authoritative from the next refresh.
- **Springfield Neighbors** — Public page (`/programs/springfield-neighbors`, listed under Community rather than Programs) describing the mutual aid donation drive in Springfield: donations are collected at drop-off spots in Athens (Little Wings Thrift Store and United Campus Ministries) and a volunteer drives them to Springfield weekly. Includes the full list of shelf-stable pantry staples to donate, a Walmart eGift card purchase link (emailed to springfield_neighbors@proton.me), and an email contact CTA; static page, no DB
- **Community Pet Fund** - Public program page (`/programs/sponsor-a-pet`) explaining the fund: what it is, who qualifies, the three-step flow (a neighbor applies, the board approves a vendor payment, neighbors sponsor), and a transparency block with total raised, total paid to clinics and suppliers, and how many pets have been helped, all computed from D1. The page also offers a general pet fund donation option for visitors who cannot pick just one pet, supporting food for all pets in the program and outdoor shelters for colony cats. Published pets appear in a grid with a cover photo (or an initial-letter tile), tagline or species, and progress toward the goal, and each card links to a profile at `/programs/sponsor-a-pet/<slug>` with a photo gallery and alt text, bio, story, a needs list with real costs and cadence, and `AnimalProgress` (raised of goal, supporter count, raised versus spent, clamped at 100%, with an "any amount helps" state when a pet has no goal), plus an expense list showing recorded fund expenses (label, amount, vendor, date) and a total spent row. A pet marked **Adoptable** in the admin form shows a green **Adoptable** badge on its card and profile hero. The surplus policy is stated in its own block and the donor-privacy note appears on every pet page. Pet profiles render `generateMetadata` with a per-pet title, description, and OG image. The donation form is embedded on the pet page: `GivebutterWidget` loads Givebutter's widget library once for the org's account and renders `<givebutter-giving-form campaign="<code>">`, so a donor gives any amount, one time or monthly, without leaving the page, and the widget's own goal bar stays off because `AnimalProgress` is the source of progress. If the library is blocked or fails to register its element, the block says so and links to the campaign page instead of leaving an empty box. The donation widget is flag-gated: `COMMUNITY_PETS_DONATIONS_ENABLED` off renders a "sponsorship opens soon" block with a contact link and no donation UI, and the tax line renders from `NONPROFIT_STATUS` instead of hardcoded text. The pages read cached D1 totals, never the Givebutter API
- **Winter Food Drive Donations** — Weekly donation request lists published by admins (item, target quantity, unit, notes) with public pledge signups that update requested/pledged/remaining quantities in real time; donors pledge multiple items in one cart-style submission with required contact info; participant upsert with `donor` program tag; confirmation email to donor and coordinator notification; admin week/request CRUD with close/reopen and pledge ledger with cancel/adjust; migration `0043` plus `participant_programs` join table; role `winter_meals_coordinator`
- **Winter Meal Volunteers** — Kitchen volunteer signups for Winter Food Drive: admin creates volunteer days on any date with arrival time, location, and 5 slots per role (cooking/cleaning/packing), close/reopen a whole day or a single role; public page lists upcoming days with arrival details, remaining slots, and a signup form for individuals or sponsor groups (group name, contact person, headcount) with server-side capacity enforcement (sum of headcounts <= 5 per role/day); auto-creates volunteer account with temp password email and auto-approves; confirmation email to volunteer and coordinator notification; volunteer portal lists and cancels kitchen volunteer signups; admin tabs for Volunteer Days (all added days listed on the main tab with status and remaining slots, plus the Show Calendar modal) and Volunteer Signups; migration `0045`
- **Christmas Dinner RSVP** - The Winter Food Drive page is retitled "Winter Food Drive and Christmas Dinner" with separate Food Drive and Christmas Dinner sections. The Acceptable Donations section notes that all donations will be given to Love Light to be available at their Chauncey location, the Light House. The Christmas Dinner section has a Details heading with The Plains United Methodist Church (3 N Plains Rd, The Plains, OH 45780) and "5:00pm - 7:00pm" above Acceptable Donations, and describes the Christmas Day meal, inviting people to build community through food and noting good food, toys, and jackets donated by the community and available from the Love Light Movement, cookies from Purple Fireflies, bringing donations to put under the tree, a note inviting kitchen volunteers to sign up via a link to `/programs/winter-food-drive/volunteer`, and pickup arrangement on the 23rd or 24th for those who cannot attend, and lists acceptable donations (toiletries, socks, blankets, sleeping bags, backpacks, hand warmers, jackets, gloves, beanies), and notes all clothes should be in good condition and gently used. The public subpage at `/programs/winter-food-drive/christmas-dinner` repeats the donation list and shows two separate card forms: an RSVP card for people coming to the event collecting email, adults, children, and an optional Bringing Donations checkbox into `christmas_dinner_rsvps` (migration `0051`), and a Donate card for people not coming collecting email, phone number, and either Request pickup (requires their address) or Want to meet up (coordinator follows up to coordinate pickup location, date, and time) into `christmas_dinner_donations` (migrations `0052`, `0053`, and `0054`). Both forms are rate limited, searchable by email through LookupModal, and listed on Christmas Dinner RSVPs and Christmas Dinner Donations tabs in the admin Winter Food Drive page.
- **Admin Panel** — JWT-authenticated dashboard with role-based access (full `admin`, `meal_coordinator` limited to meal delivery, `content_editor` limited to events/news, `reports_viewer` read-only reports, `pet_coordinator` limited to Community Pets); CRUD tables for meal signups, driver volunteers, events, news articles, and admin users; the Meal Signups table defaults to the last 90 days and offers an on-demand date-range loader for older records without fetching all history; driver assignment management, with Mel (`admin@purplefireflies.org`) and Michael (`qwexer@purplefireflies.org`) always available in the Assigned Driver dropdown for every delivery date (assigning one ensures a date-specific driver volunteer row on demand); the Assigned Driver dropdown lists only date-matched drivers whose slot fits the signup (hot, frozen morning, frozen afternoon, or legacy `any`), and the Delivery Signups tab shows each driver's slot; a Delivery Days tab lists upcoming Wed/Thu dates with signup counts and Close/Reopen toggles; an **Info Changes** tab lists an audit log of changes to meal delivery requestors' contact and address information (including the previous value) so mistyped addresses can be recovered; a read-only **Delivery Signups** tab shows each driver + delivery date (last 90 days) with the meal recipients already assigned to them, via expandable rows with name, phone, address, meals, and comments; the Waitlist tab uses the same column format as the Meal Signups table (combined requester with address, meal quantities, delivery date + weekday, status, comments, and pinned actions); admins can add waitlist entries directly via a full participant form (name, email, phone, address, delivery date, meals, contact method, comments, internal notes); all three admin tables (meal signups, driver volunteers, waitlist) support a **Duplicate** action that copies an entry to a new delivery date via a modal with date picker; the Driver Volunteers tab groups signups by person (one row per volunteer with name, email, phone, Signal status, a **Status** toggle, a **Liability** checkbox with the waiver signed date shown under the badge for in-app signatures, and a # of distinct days count) and opens a modal listing each date and delivery time slot they've signed up for, with per-day Edit, Duplicate, and Add Day actions (sortable columns, newest delivery date first by default); each volunteer row also has an **Edit Info** button opening a modal to view and edit the full participant record (name, email, phone, address, contact method, internal notes, bag #, driver status, liability) plus a read-only view of the signed liability waiver details (signer, license, vehicle, emergency contact, IP); the table defaults to showing only **Active** drivers (filter can be changed to include Inactive via the Status column filter); each volunteer row also has an editable per-volunteer **Bag #** field, and **Driver Liability** (signed/not signed) and **Driver Status** (active/inactive) are stored once on the participant, not per delivery day; every Delivery column (Meal Signups, Delivery Signups, Waitlist) filters by relative preset (Today, This Week, Next Week, future or past) or by one exact date picked from a native date input, with a Clear control to reset
- **Authentication** — Email/password login with bcrypt, JWT sessions, HTTP-only cookies

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript 6
- **Styling:** Tailwind CSS 4
- **Deployment:** Cloudflare Workers via OpenNext Cloudflare
- **Database:** Cloudflare D1 (SQLite)
- **Media:** Cloudflare R2 (`MEDIA_BUCKET`) for newsletter images and Community Pet Fund photos
- **Auth:** bcryptjs + jose (JWT)
- **Validation:** Zod
- **Tables:** @tanstack/react-table

## Getting Started

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the result.

### Environment Variables

- `SESSION_SECRET` — Required. Set in `.dev.vars` for local development.
- `SPRINGFIELD_BOXES_DELIVERED` — Running total of boxes delivered by Springfield Neighbors volunteers, shown in the hero stats strip on `/programs/springfield-neighbors`. Manually maintained — bump it in `wrangler.toml` under `[vars]` (production) and `[previews.vars]` (preview). Anything that isn't a non-negative integer renders as `0`.
- `COMMUNITY_PETS_DONATIONS_ENABLED` - `"true"` shows the Community Pet Fund sponsor block on pet pages; anything else (including a missing var) renders the "sponsorship opens soon" block with no donation UI. `true` in both production and preview.
- `NONPROFIT_STATUS` - `state_only` (default) renders the "registered Ohio nonprofit corporation, gifts are not currently tax-deductible" line; `501c3` renders the deductible line. Any other value falls back to `state_only`.
- `GIVEBUTTER_API_KEY` - Givebutter API key (Settings > API). When set, the admin Sponsors tab shows **Refresh from Givebutter**, which copies campaign totals into D1. When unset the button is hidden and the rest of the site is unaffected.
- `GIVEBUTTER_WIDGET_ACCOUNT_ID` - Givebutter Widgets account ID (Dashboard > Settings > Integrations). The pet page loads Givebutter's embed library from `https://widgets.givebutter.com/latest.umd.cjs?acct=<id>&p=other` and renders `<givebutter-giving-form campaign="<code>">`, so the donation form lives on our page. Public by nature: it is visible in the script URL. When empty, or when a pet has no campaign code, the sponsor block shows the campaign link instead of an empty form. A plain `[vars]` entry, not a secret.
- `COMMUNITY_PETS_GENERAL_FUND_CAMPAIGN_CODE` - Optional. Givebutter campaign code for the general pet fund (food for all pets, outdoor shelters for colony cats). When set (and donations are enabled), the main Community Pet Fund page shows a "Donate to the general pet fund" section. Set to `QXB4GF` (the "Sponsor a Pet" campaign) to enable it.
- `COMMUNITY_PETS_GENERAL_FUND_CAMPAIGN_URL` - Optional. Givebutter campaign URL for the general pet fund, used as a fallback link.
- `GIVEBUTTER_WEBHOOK_SECRET` - Signing secret from the Givebutter webhook subscription. Givebutter sends it verbatim in a `Signature` header on every delivery; the receiver compares it in constant time. When unset the webhook returns 500 and records nothing. Worker Previews do not inherit production secrets, so set secrets twice: `npx wrangler secret put GIVEBUTTER_WEBHOOK_SECRET` for production, and `npx wrangler preview base-config secret put GIVEBUTTER_WEBHOOK_SECRET` for new previews. Base preview secrets only apply to previews created after the command; use `npx wrangler preview secret put NAME --name <branch>` to update an existing preview.
- `ADMIN_EMAIL` - Optional internal alert address for failed Givebutter plans. Falls back to `info@purplefireflies.org`.
- `EMAIL_FROM` - Sender address for meal delivery and other transactional emails (e.g. `Mel <mel@purplefireflies.org>`).
- `NEWSLETTER_FROM` - Sender address for newsletter subscription confirmations and issues. Defaults to `PF Admin <admin@purplefireflies.org>` so newsletters come from a different address than meal delivery emails.

### Local development against preview Cloudflare bindings

By default `npm run dev` runs against a local (miniflare) emulation of the bindings. To run the Next.js dev server locally while pointing the D1/KV/R2 bindings at the **preview** Cloudflare resources instead:

```bash
npm run dev:preview
```

This uses `wrangler.preview.toml`, whose bindings point at the preview D1/KV/R2
resources with `remote = true` (the production `wrangler.toml` is never touched).
`NEXT_DEV_WRANGLER_ENV=preview npm run dev` is still accepted for backwards
compatibility.

The preview bindings in `wrangler.toml` have `remote = true`, so the dev server keeps running on your machine but reads/writes the preview D1 database, KV namespace, and R2 bucket. Requires an authenticated wrangler session (`npx wrangler whoami`).

For the built worker, use:

```bash
npm run cf:build
npx opennextjs-cloudflare preview --env preview
```

## Deployment

This project uses Cloudflare Workers Builds. Push to `main` and Cloudflare builds with `npm run cf:build` and deploys with `npx wrangler deploy` to the production Worker. Every other branch builds a Worker Preview with `npx wrangler preview`.

Previews run on the same Worker as production, on their own branch URL, with the bindings in the `[previews]` block of `wrangler.toml`:

- D1: `purple-fireflies-db-preview`
- KV: `purple-fireflies-preview-kv`
- R2: `purple-fireflies-media-preview`

`[previews]` does not inherit the top-level config, so every binding a preview needs must also be listed there. There is no `[env.preview]`; never run `wrangler deploy --env preview`, because that is how the production Worker previously ended up bound to the preview resources.

- Build command: `npm run cf:build`
- Preview command (Workers Builds): `npx wrangler preview`
- Preview secrets: previews do not inherit production secrets. Set each one with `npx wrangler preview base-config secret put NAME`; the base config only applies to previews created afterwards, so use `npx wrangler preview secret put NAME --name <branch>` for an existing branch
- Database migrations (production): `npx wrangler d1 execute purple-fireflies-db --remote --file=migrations/XXXX_name.sql`
- Database migrations (preview): `npx wrangler d1 migrations apply PREVIEW_DB --remote --config wrangler.preview-migrations.toml`
- R2 buckets: `purple-fireflies-media` (production) and `purple-fireflies-media-preview` (preview), both bound as `MEDIA_BUCKET`. The buckets are private; images are only reachable through the Worker at `/newsletter-images/[...key]` and `/api/media/[...key]`.
- Givebutter webhook: create one subscription in the Givebutter dashboard pointing at `https://<domain>/api/givebutter/webhook` with the events `transaction.succeeded`, `refund.created`, and `plan.failed`. Givebutter sends the subscription's signing secret in a `Signature` header; the same value goes on the Worker as `GIVEBUTTER_WEBHOOK_SECRET`. While the feature is on a branch, point the subscription at the preview URL, then switch the URL at launch. `transaction.succeeded` does not fire for CSV imports, so use **Refresh from Givebutter** after an import.
- Volunteer account backfill (after deploying the volunteer portal): `node scripts/backfill-volunteer-accounts.mjs --preview` generates SQL + temp passwords for recent volunteers without an account (see script header for usage; defaults to `--days 14 --status active`)

## Testing

End-to-end tests live in `e2e/` and run with [Playwright](https://playwright.dev).

### Setup (one time)

```bash
npx playwright install chromium
```

### Local database + seed

Tests run against the local (miniflare) D1 database. Apply migrations and seed an admin user before running:

```bash
npx wrangler d1 migrations apply purple-fireflies-db --local
node -e "const b=require('bcryptjs'); console.log(b.hashSync('Admin123!',12));"  # use the hash below
npx wrangler d1 execute purple-fireflies-db --local --command="INSERT OR REPLACE INTO users (email, name, password_hash, role, status) VALUES ('admin@purplefireflies.org', 'Admin', '<hash>', 'admin', 'active');"
```

Admin credentials used by the tests: `admin@purplefireflies.org` / `Admin123!`.

### Run

```bash
npm run test:e2e          # headless
npm run test:e2e:ui       # interactive UI
npm run test:e2e:headed   # headed browser
```

Playwright starts `npm run dev -- -p 3001` automatically (port 3001 is used because 3000 is often occupied). Set `PLAYWRIGHT_BASE_URL` to run against an already-running server or a preview deployment.

### Conventions

- Put specs in `e2e/*.spec.ts`; shared helpers in `e2e/fixtures/`.
- Reuse `loginAsAdmin` from `e2e/fixtures/auth.ts` for authenticated admin tests.
- Prefer role/label locators (`getByRole`, `getByLabel`) over CSS selectors.
- Keep tests independent: each test should set up its own data or rely on the seeded baseline.
- Do not point tests at production bindings; use local or preview only.

## Design Choices

### Color Palette

| Role | Color | Hex Code | Usage |
|------|-------|----------|-------|
| Background | Cream | `#faf8f0` | Page background |
| Foreground | Near Black | `#111827` | Primary text |
| Card | White | `#FFFFFF` | Card backgrounds |
| Primary | Purple | `#7C3AED` | Branding, primary actions |
| Accent | Amber | `#F59E0B` | Secondary actions |
| Text Secondary | Gray | `#6B7280` | Secondary text |
| Complementary | Green | `#43ab00` | Complementary to purple |
| Analogous 1 | Blue | `#1300ab` | Analogous to purple |
| Analogous 2 | Magenta | `#ab0098` | Analogous to purple |
| Triad 1 | Orange | `#ab6800` | Triadic with purple |
| Triad 2 | Teal | `#00ab68` | Triadic with purple |

### Typography

| Type | Font Family | Source |
|------|-------------|--------|
| Sans-serif | Geist Sans | `next/font/google` |
| Monospace | Geist Mono | `next/font/google` |
| Fallback | Arial, Helvetica, sans-serif | System |

### Design System

- **Framework:** Tailwind CSS 4 with CSS custom properties
- **Component Structure:** Next.js App Router with shared layout (Navbar, Footer)
- **Pages:** Home, Programs (meal delivery signup + volunteer signup, legal observers signup + coverage request), Donate, Contact, Admin (dashboard, users, programs)
