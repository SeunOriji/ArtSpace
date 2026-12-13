# ArtSpace

ArtSpace is a marketplace where African artists show and sell their work, take commissions and run events, and where collectors discover, buy and collect it.

The app is a Next.js site with its backend in the same repository: Clerk for accounts, Neon Postgres for data, and Vercel Blob for photos, videos and verification documents. Everything people do in the signed-in areas is saved to the database. Online payment is the main piece still missing (see "Not done yet").

## Running it

You need Node.js 20.9 or later. Development used Node 22. The app reads its keys from `.env.local`: run `npx vercel env pull .env.local` once (the project is linked to `seunorijis-projects/art-space`).

Uploading verification documents uses the private Blob store, which signs in with the `VERCEL_OIDC_TOKEN` in `.env.local`. That token expires (the current one on 9 December 2026). When verification uploads start failing locally, run `npx vercel env pull .env.local` again to get a fresh one.

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npx tsc --noEmit   # type check
npm run build      # production build (stop the dev server first)
npm run db:migrate # apply new files in db/migrations to the database
```

To try the app, sign up at `/sign-up`, then choose **artist** or **collector** on the next screen to see that side of the app.

## Tech stack

- **Next.js 16** (App Router, Turbopack, `proxy.ts`) with React 19 and TypeScript in strict mode.
- **Clerk** for sign-in, **Neon Postgres** (`@neondatabase/serverless`) for data, **Vercel Blob** for files.
- **Tailwind CSS** with the ArtSpace design tokens, set in `tailwind.config.ts`:
  - background `#14110D`, accent `#CC6B45`, gold `#DDA94A`
  - Archivo for headings, Manrope for body text
- **Radix UI** for dialogs and dropdown menus, and **lucide-react** for icons.
- **zustand** stores, one per area of the app (see `store/`). Most now load from and save to the server; the cart stays in the browser until checkout.
- **react-markdown** renders the terms and privacy pages from `content/*.md`.

## Project layout

```
app/
  (auth)/            sign-in, sign-up
  (platform)/
    dashboard/       artist area: home, portfolio, feed, marketplace, commissions,
                     events, messages, analytics, notifications, settings, verification
    collector/       collector area: discover, marketplace, drops, events, messages,
                     saved, collection, commissions
    artists, pricing, discover, marketplace, events   public pages (the last three send
                     signed-in users to their own area)
  about, contact, privacy, terms
components/          UI, grouped by area (dashboard/, collector/, layout/, sections/, ui/)
store/               zustand stores (auth, cart, orders, commissions, messages, profile, …)
hooks/               shared hooks (sign-out, countdown, has-mounted, query params, collection)
app/actions/         server actions: interactions, messages, commissions, orders, events, account
lib/                 database queries (*-db.ts, feed, listings, artist-home, artist-analytics), helpers
db/migrations/       SQL migrations, applied in order by npm run db:migrate
content/             terms and privacy policy (Markdown)
data/artworks.json   showcase images for the public landing page only (made by scripts/fetch-artworks.mjs)
docs/                design reference
```

How the stores stay in step with the server:
- `components/providers.tsx` resets every store when the signed-in account changes, loads likes, saves, bookings, settings and verification on sign-in, and refreshes messages, commissions, orders and notifications every 30 seconds while the tab is visible.
- Store actions update the screen at once, call a server action, and undo the change if the server refuses. They return an error message to show, or null.
- Signing out (`hooks/use-sign-out.ts`) wipes all personal data from the browser.

## History

### Before the review (July–November 2026)

These are Seun's first nine commits, from "first commit" up to the change that added the privacy policy and terms.

**Public site**
- Landing page.
- Pricing page.
- Artist sign-up landing page.
- Privacy policy and terms pages.

**Sign-in**
- Mock sign-in and sign-up with an artist or collector role.
- A role guard for each area.

**Artist dashboard**
- Home, with stats, an activity feed and a getting-started checklist.
- Portfolio, with work cards, likes, comments and sharing.
- Upload-work form, with a Proof-of-Craft video check.
- Feed.
- Marketplace, with a cart.
- Commissions: incoming requests, sending quotes, milestones and commission settings.
- Events listing.
- Messages.
- Analytics, with report export.
- Notifications.

**Collector area**
- Discover page.
- Marketplace, with cart and checkout.

### Review and completion (December 2026, with Claude Code)

Every change below is its own commit on the `cleanup/review-fixes` branch.

**Cleanup and fixes**
- Moved naira formatting and the initials helper, which several files had their own copies of, into `lib/utils`.
- Checked form input properly, and connected the Submit event form to a page.
- Made sign-out clear personal data, and showed the signed-in user's name.
- Removed unused code and dependencies.
- Made messages, events and the drop countdown reusable, so the collector area could use them.
- Gave works the same ids on Discover and in the Marketplace, so a save in one place shows up in the other.

**New collector pages**
- Events and Messages.
- Saved.
- My Collection, with certificates of authenticity.
- Drops, with countdowns and reminders.
- My Commissions: accept or decline quotes, and approve each stage of the work.

**New artist pages**
- Verification: upload an ID, a studio photo and a Proof-of-Craft video, then submit for review.
- Settings: account details, payout preference, commission availability, notifications and plan.
- About and Contact pages, which replaced the "Coming soon" pages.
- A full "Why ArtSpace" page for artists.
- Footer links that now go to real pages.

**Buttons that did nothing before and now work**
- Share buttons. They use the device share sheet when there is one, and otherwise copy the link.
- Search in the top bar and on Discover.
- Message links. They now start a conversation if there isn't one yet.
- New message: pick an artist or ArtSpace Support.
- "View artwork" on the landing page.
- Changing the delivery address in the cart.
- Quote "Save as draft" and "Preview as buyer".
- Event tickets, RSVPs and bookings, in an event details window. The calendar view now works too.
- The "More options" menu on feed posts: copy link, message the artist, report.
- Edit profile: it now saves, including avatar and cover photos, and the portfolio header shows the changes.
- Portfolio sorting: newest, oldest, price, most liked.
- Process shots on the upload form.

**Checks**
- The type check and lint pass.
- Every internal link goes to a page that exists.

## Backend

**How data is protected**
- Every request runs inside a transaction as the restricted `app_user` role, with the signed-in user's id set for row-level security (`asUser` in `lib/db.ts`; `asViewer` for signed-out visitors). People can only read and change what the policies allow.
- Server actions check sign-in and input themselves, and price orders on the server.
- `profiles` grants columns one by one, so private ones (`settings`) stay hidden. A new profiles column needs its own `grant select`.
- Each table's rules were tested with temporary accounts, which were then deleted.

**What's stored** (migrations `001`–`016`)
- **Profiles and posts:** usernames, display names, bios, photos, artist details and posts. Anyone's profile and posts are public at `/u/<username>`.
- **Artworks:** drafts are private; a work for sale needs a price and a Proof-of-Craft video. Each published work has a page at `/works/<id>`.
- **Likes, saves, comments and reports** on works. Saves are private; the comment's author or the artist can delete a comment.
- **Messages:** one conversation per pair of people, with read receipts and shared works. The page checks for new messages every 8 seconds.
- **Commissions:** request → quote → accepted → deposit → sketch approval → making → delivery. Each step is guarded so only the right person can take it.
- **Orders:** checkout makes one order per artist, priced on the server with promo codes from `lib/pricing.ts`. The artist confirms payment, ships, and the buyer confirms delivery. Editions sold are counted, and a sold work can't be paid for twice.
- **Events:** artists host exhibitions, fairs, workshops and talks, listed at once or kept as drafts, with an optional banner, ticket tiers and capacity. Collectors RSVP or reserve a tier, up to the capacity. An online event's link is shown only to the host and people who booked.
- **Notifications:** built from the activity itself (likes, comments, sales, order updates, commission requests and quotes), with a read marker.
- **Settings:** email choices and payout preference. Artists set them at `/dashboard/settings`, collectors at `/collector/settings`.
- **Timed drops:** an artist can give an edition for sale a release time. Until then it shows under Coming soon on Drops with a countdown, can't be added to an order (checked on the server), and collectors can ask to be emailed. The email schedule sends those reminders once the drop is out, within about half an hour.
- **Following:** anyone signed in can follow an artist from their profile, which shows the follower count. Discover and the artist Feed have Everyone and Following tabs. Artists are emailed when someone first follows them, and followers when an artist they follow first lists a work.
- **Emails:** each email is first written to `email_outbox`, then sent after the response through Resend (`lib/email.ts`, with the notices in `lib/notify.ts`). People get emails for new orders, payment, shipping, delivery and cancellation; commission requests, quotes and each step; comments on their work; messages (at most once an hour per conversation); event bookings and cancellations; and verification decisions. Each person's settings are respected, and the same notice is never queued twice. Every 15 minutes `/api/cron/email` (a Vercel Schedule in `vercel.json`) retries anything that failed, up to 5 tries.
- **Verification:** ID and studio photo in the private Blob store, plus a work with a Proof-of-Craft video. Staff review requests at `/staff/verification`: they see the documents (streamed from the private store to staff only, never cached) and the video, then verify or reject with a note the artist sees. Verified artists get a badge on their profile and events, and an email either way. Staff are the Clerk user ids in `STAFF_USER_IDS` (comma-separated), plus anyone with the admin role; everyone else gets a 404.
- **Staff area (`/staff`):** an overview, the reports queue, verification review, and (owners only) a Team page. Everyone who isn't staff gets a 404. Owners are the Clerk user ids in `STAFF_USER_IDS` (or a profile with the admin role); they add and remove moderators by username on the Team page, with a log of who changed what. Moderators handle reports and verification only. Staff can't decide a report or a verification about themselves or from themselves. Every time staff open an ID document it's written to `document_access_log`.
- **Reports and enforcement:** people report an artwork, profile, post, comment or private message from where they see it (`components/report/report-dialog.tsx`); rights holders without an account use `/copyright`, which counts by network address and emails a receipt. Reports are stored by the server only (`reports`, closed to `app_user`) and shown most urgent first: 12 hours for threats, doxxing, intimate images, sexual coercion, stalking and child safety, 48 for copyright, 72 for the rest. Confirming a violation (`lib/moderate.ts`) hides the content (`hidden_at`) and applies the next step from Terms 13.4: a 7-day limit (no commenting or messaging), then a 30-day suspension, then removal. Three copyright notices in 12 months removes the account, and "zero tolerance" removes at once and bans the person in Clerk. Account standing lives in `profiles.status` and is enforced in row-level security (restrictive policies using `can_talk` and `can_make`), so a restricted account's writes fail at the database, and hidden, suspended or removed content drops out of every public read. The person gets a written notice that ignores their email settings, and the reporter hears the outcome. The rules and wording are in `lib/moderation.ts`.
- **Rate limits:** `lib/rate-limit.ts` caps how often each person can comment, message, report, follow, post, order, book, request commissions and upload (the `rate_hits` table).
- **Blocking:** people block from a profile and manage the list in Settings. A block is enforced in row-level security (`blocks`, `has_blocked`, `blocked_by`): the blocked person can't see the blocker's work, posts, events or comments, and can't follow, commission or message them. The blocked person isn't told.
- **Appeals:** `/appeal` (signed in) files an appeal once per decision within 14 days. Staff decide at `/staff/appeals`; the person who made the original decision can't. Upholding reverses it (`lib/appeals.ts`): the strike stops counting, hidden content returns, standing is recalculated and a removed account is unbanned in Clerk. Appeals from removed people arrive by email and staff record them on the same page.
- **Counter-notices:** `/counter-notice` (signed in) after a copyright takedown. It's emailed to the claimant, and the scheduled job (`/api/cron/email`) puts the work back after 14 days unless staff recorded court proceedings (`lib/counter-notice.ts`).
- **Account security:** Settings has a Secure my account button that signs the person out of every device. Artists and staff can be required to use 2-step sign-in: turn it on in the Clerk dashboard first, then set `REQUIRE_2FA=true` in Vercel. When someone is removed, their unshipped orders are cancelled and the buyers told.

**Pages built from real data**
- Artist home: setup steps, the last 7 days' likes, comments, orders and earnings, the latest works and recent activity.
- Analytics: likes, comments, works sold and revenue for 7, 30 or 90 days or all time, compared with the period before, plus a CSV or PDF export.
- Discover and the artist Feed: the newest published works and posts from everyone, or only from artists you follow, and the artists with the most published work.
- Marketplace (both areas), Saved, Collection, Sales, Drops (limited editions on sale now, and timed drops coming soon), Events, Messages, Commissions and Notifications.

**Files**
- Photos upload from the browser straight to the public Blob store, using a short-lived token from `/api/uploads/image`. Only images under 8 MB (or, for artists, videos under 200 MB) can be uploaded, and only into the person's own folder (`posts/`, `avatars/`, `covers/`, `works/`, `events/`). Photos are resized and stripped of location data first.
- Verification documents go to the private store through `/api/verification/upload` (4 MB max, artists only).

## Not done yet

- **Online payment.** Nothing is charged. Checkout creates orders "awaiting payment" and the artist confirms payment once it reaches them. Commission deposits and event tickets work the same way. Connecting Paystack (naira) and Stripe Connect (USD/GBP) needs a provider account, which hasn't been set up.
- **Email sending is off until a Resend key is added.** Set `RESEND_API_KEY` and `EMAIL_FROM` (an address on a domain verified in Resend) in Vercel, plus `CRON_SECRET` (any random string of 16+ characters) to lock the retry route. Without the key, emails are queued and marked "skipped" (and printed to the terminal in development), so nothing old is sent when it's turned on.
- **Staff accounts.** Add your Clerk user id to `STAFF_USER_IDS` in Vercel to open `/staff`, then add moderators from its Team page.
- **Mature Content:** artists tick "Mature Content" on a work or post. The database hides it from everyone except its owner and people who confirmed they are 18+ in Settings (`adult_confirmations`, `sees_mature`), so signed-out visitors and link previews never receive it. Anyone can report work or a post as "should be marked Mature"; staff confirm it in the reports queue, which marks it (a warning the first time, a Terms 13.4 violation from the second time within 12 months).
- **Terms promises not built yet.** Everything that depends on payments (Escrow, refunds, payouts). The terms say payments aren't live yet.
- **Views and visitor locations** aren't tracked, so analytics leaves them out.
- **Cancelled events** disappear from the listing. The people who booked are emailed.
- **Unused files.** Replaced profile photos are deleted, but files from abandoned uploads (and possibly from deleted works and posts) can stay in Blob storage.
- **Showcase images.** The public landing page's hero and featured works still use the sample images in `data/artworks.json`.

## Next steps

| Need | Proposed |
|------|----------|
| Payments, escrow and payouts | Paystack for naira, and Stripe Connect for USD and GBP. Needs accounts set up by the owner |
| Email | Add a Resend account and key (the sending code is done) |
| Scheduled jobs | The email schedule exists; add event reminders the day before, and cleaning up unused uploads |
| Live messages | Checking every few seconds works for now; switch to WebSockets later |
| Error tracking | Sentry |
