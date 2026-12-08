# ArtSpace

ArtSpace is a marketplace where African artists show and sell their work, take commissions and run events, and where collectors discover, buy and collect it.

This repository is the **frontend**, and every part of it can be clicked through. The app has no backend yet. Accounts, orders, messages, bookings and uploads are all stored in the browser (localStorage) using demo data, so the whole app can be used end to end without a server.

## Running it

You need Node.js 20.9 or later. Development used Node 22. The app reads its keys from `.env.local`: run `npx vercel env pull .env.local` once (the project is linked to `seunorijis-projects/art-space`).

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

- **Next.js 14** (App Router) with TypeScript in strict mode.
- **Tailwind CSS** with the ArtSpace design tokens, set in `tailwind.config.ts`:
  - background `#14110D`, accent `#CC6B45`, gold `#DDA94A`
  - Archivo for headings, Manrope for body text
- **Radix UI** for dialogs and dropdown menus, and **lucide-react** for icons.
- **zustand** stores, saved to localStorage, one per area of the app (see `store/`).
- **React Query** is set up but not used yet. It's ready for the backend.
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
lib/                 demo data and helpers (artworks, events, drops, share, formatting)
content/             terms and privacy policy (Markdown)
data/artworks.json   artwork images used as placeholders (made by scripts/fetch-artworks.mjs)
docs/                design reference
```

How the app works without a backend:
- Each store calls `persist` with `skipHydration` and is reloaded from localStorage in `components/providers.tsx`.
- Anything that reads saved data waits for `useHasMounted()`, so the server and browser render the same markup.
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

## Backend so far

- **Sign-in:** Clerk. Pages and server actions check the account type themselves (`lib/auth.ts`); `proxy.ts` only attaches the session.
- **Database:** Neon Postgres. Tables are created by plain SQL files in `db/migrations`. Every request runs as the restricted `app_user` role with row-level security, so people can only change their own rows (`lib/db.ts`).
- **Profiles and posts:** every account gets a profile with a username, generated from their name the first time it's needed. Usernames are unique and lowercase, enforced by the database. Collectors manage theirs at `/collector/profile`; artists in Edit profile on the portfolio page. Anyone's profile and posts are public at `/u/<username>`.
- **Artist details:** discipline, location, availability, social links and cover photo are saved with the profile.
- **Artworks:** artists add works in two steps at `/dashboard/portfolio/new` (the work, then price and creative process) and edit them from the portfolio. Drafts are visible only to the artist. A work listed for sale needs a price and a Proof-of-Craft video, which plays publicly on the work's page at `/works/<id>`. Published works for sale appear first in the collector marketplace, ahead of the sample works, and on the artist's public profile.
- **Photos:** post photos upload from the browser straight to the public Blob store, with a short-lived token from `/api/uploads/post-image` that only allows images under 8 MB (or, for artists, videos under 200 MB) in the person's own folder. Photos are resized and stripped of location data first.

## Not done yet: needs a backend

- **Most data stays on one device.** Likes, saves, comments, orders, the cart, messages, commissions, bookings, notifications, settings and verification uploads are still in localStorage.
- **Sample content is mixed in.** The marketplace, Discover, feed and analytics still show sample works and numbers. Remove them before launch.
- **Payments are stand-ins.** Nothing is charged:
  - checkout
  - escrow
  - commission milestones
  - ticket sales
  - artist payouts
- **No emails are sent.** Reminders and notifications never leave the app.
- **Works don't have their own pages.** There is no public page for a single work, so share links point to list pages.
- **Publishing a work doesn't save it.**

## Proposed backend

This plan hasn't been started yet, and it needs approval first.

| Need | Proposed |
|------|----------|
| Hosting and API | Vercel, using Next.js route handlers and server actions in this same repository |
| Database | Postgres from the Vercel Marketplace (for example Neon), with the Drizzle ORM |
| Accounts and roles | Clerk from the Vercel Marketplace, with artist and collector roles |
| Images, videos and ID documents | Vercel Blob. Artwork is public; verification documents are private. Files upload straight from the browser |
| Payments, escrow and payouts | Paystack for naira, and Stripe Connect for USD and GBP. Both are connected-account setups that can hold funds and pay out to many sellers |
| Email | Resend: order, quote, ticket and drop-reminder emails |
| Scheduled and background jobs | Vercel Schedules and Queues: drop reminders, releasing escrow, payouts |
| Live messages | Start by checking for new messages every few seconds; switch to WebSockets later |
| Error tracking | Sentry |
