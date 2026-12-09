# Pouchd

Rate and log snus, nicotine pouches and caffeine pouches.

**iOS leaves out snus.** To stay clear of App Store guideline 1.4.3 (tobacco), the iOS app hides every snus product, check-in and filter, and its texts only mention nicotine and caffeine pouches; a `tobacco` flavour shows as "Classic". Android, the web and the database keep snus. The switch is `src/data/platform-catalog.ts` (data) and `src/i18n/ios.ts` (texts). Keep App Store metadata (name, subtitle, description, keywords, screenshots) free of snus and tobacco too.
Built with Expo (React Native) for iOS and Android, in Swedish and English.

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go** on your phone. With no `.env` file the app runs in **demo mode**
with a small sample catalog kept in memory.

- **Liquid Glass**: on iOS 26 you get the native glass tab bar (it shrinks on scroll and keeps search as a separate tab), glass navigation headers, and `GlassView` buttons and chips (`src/components/glass-surface.tsx`). On Android the same components fall back to Material surfaces.
- **iOS builds without a Mac**: `npx eas-cli@latest build -p ios` builds in the cloud. App Store submission also runs through EAS (`eas submit`).

## Supabase

1. Create a project at supabase.com. In the SQL editor, run the files in `supabase/migrations/` in order, then `supabase/seed.sql`. The images migration also creates the `checkin-photos` and `profile-images` storage buckets and their access rules; the likes/comments migration adds `checkin_likes` and `checkin_comments`, and the friendships migration adds `friendships` (requests that the other person accepts; the feed shows only you and your friends).
2. `cp .env.example .env` and fill in the project URL and anon key.
3. Set up sign-in (below).

## Catalog

The product catalog lives in `supabase/catalog.csv`, one row per product and strength. After editing it, run `npm run build-seed` to regenerate `supabase/seed.sql` and the demo-mode copy `src/data/catalog.generated.json`, then run that file in the Supabase SQL editor. Re-running it updates existing products in place. The whole catalog (snus portions, nicotine pouches, nicotine-free pouches with `nicotine_free` and strength 0, and caffeine pouches) comes from Snusbolaget's product pages (December 2026): facts only (name, strength per pouch, format, flavour), with the page in the `source` column. Loose snus, chewing tobacco, make-your-own kits, mixpacks and bundles are left out. Re-running the seed also removes products that are no longer in the catalog, unless someone has checked in to them.

## Product photos

Products show their own picture. Each product uses, in order: an official photo (uploaded with the script below, or by the brand itself, see below); a freely licensed photo linked in `catalog.csv` (`image_url`, with `image_credit` and `image_credit_url`, shown under the photo as licences like CC BY-SA require); its brand's logo; otherwise our own tile with the brand name. Check-in photos never stand in for the product's picture: they stay on the check-ins.

To add official photos, put them in `product-images/` named after the product (`zyn-cool-mint.jpg`, or `zyn-cool-mint-6.jpg` for one strength), add `SUPABASE_SERVICE_ROLE_KEY` to `.env`, then run `npm run upload-product-images` (add `-- --dry-run` to check the names first). Only use images you have the right to use: a manufacturer's press kit, their permission, or your own photos.

Linked free images (today only the Skruf logo) are hotlinked from Wikimedia, which rate-limits busy clients. Before launch, copy them into the `product-images` bucket (keeping the credit).

## Brands, logos and brand claims

Every brand has a row in `brands` (created automatically when a product with a new brand is added). Without a photo, a product shows its brand's logo on a white tin, or else our own tile: the brand name on a tin in the flavour's colour.

- **Free logos**: `supabase/brands.csv` lists logos under a free licence (e.g. public-domain text logos on Wikimedia Commons), with the credit shown under the logo. Run `npm run build-seed` after editing it. Don't add logos that aren't freely licensed: they belong to the brand, which can upload them itself.
- **Brand claims**: on a product page, "Do you represent …?" lets a company claim its brand. Claims land in `brand_claims` with status `pending`. Check the person really works there (e.g. an email on the company's domain), then approve in the SQL editor:
  ```sql
  select public.approve_brand_claim('<claim id>');
  ```
  To reject one, set `status = 'rejected'`; the person can then send a new claim. Approved members get a verified badge on the brand and can replace their own brand's product photos and logo from the product page, and nothing else (`set_product_image` / `set_brand_logo` check membership).

In demo mode, claims are approved on the spot so you can try the brand tools.

## Sign-in

The flow is: age gate → sign in → pick a username → app.

Which buttons the sign-in screen shows comes from `EXPO_PUBLIC_SIGN_IN_METHODS` in `.env` (`apple`, `google`, `email`, comma-separated; unset shows all, and so does demo mode). It's `apple,google` for now: email codes need custom SMTP before the template can include `{{ .Token }}`. Where no shown method is available (Android and the web with Apple only), the screen says sign-in is iOS-only for now. Profile → Account has **Sign out** and **Delete account** (the App Store requires account deletion).

**Apple** (iOS only, using the native sheet). Apple requires it on iOS because Google sign-in is offered.
1. In the Apple Developer portal, enable *Sign in with Apple* on the App ID `app.pouchd`.
2. In Supabase → Authentication → Providers → Apple, enable it and add these Client IDs: `app.pouchd`, plus `host.exp.Exponent` while you test in Expo Go.

**Google** (iOS and Android, using a browser sheet through Supabase OAuth).
1. In Google Cloud Console, create an OAuth client of type *Web application*. Add the Supabase callback URL shown on the Google provider page as an authorized redirect URI.
2. In Supabase → Authentication → Providers → Google, paste the client ID and secret.
3. In Supabase → Authentication → URL Configuration, set the Site URL to `pouchd://` and add these redirect URLs:
   - `pouchd://**` (the real app)
   - `exps://*.on.expo.app/**` and `exp://*.on.expo.app/**` (Expo Go with `npx expo start --tunnel`; the tunnel address changes every start, and it's `exps://`). Plain `exp://**` doesn't match, and LAN addresses like `exp://192.168.x.x:8081` were rejected even when listed, so use the tunnel.
   - `http://localhost:8081/**` (the web preview)

   If the return address isn't on the list, Supabase sends the browser to the Site URL instead, and the sign-in sheet just keeps loading. In development the app logs the address it uses (`[auth] Google redirect: …`).
4. While the consent screen is in testing mode, only the Google accounts listed as test users can sign in. Publish it before launch.

**Email** (all platforms, passwordless): the user enters their email, gets a 6-digit code and types it in. The first sign-in creates the account.
1. In Supabase → Authentication → Providers → Email, keep it enabled. Passwords aren't used, so "Confirm email" doesn't matter for this flow.
2. In Authentication → Email Templates, edit **Magic Link** so it shows the code, e.g. `<p>Din kod till Pouchd: <strong>{{ .Token }}</strong></p>`. Without `{{ .Token }}` users only get a link, which the app doesn't use. Set the code length to 6 digits (Authentication → Providers → Email → *Email OTP Length*).
3. Before launch, set up your own SMTP server (Authentication → SMTP Settings). Supabase's built-in sender only allows a few emails per hour.

**Names**: onboarding asks for first and last name. The full name is stored privately in `profile_names` (only the user can read it), and everyone else sees "Ella P." (`profiles.display_name`, set by a database trigger; users can't write it directly). Names from Apple or Google fill in the form.

**Account deletion** goes through the `delete-account` Edge Function. For Sign in with Apple users, the app asks for Face ID once to get a fresh authorization code. The function exchanges that code with Apple and revokes the token, then deletes the user. No Apple tokens are ever stored.
1. In the Apple Developer portal → Keys, create a key with *Sign in with Apple* enabled and download the `.p8` file.
2. Set the secrets and deploy (with the [Supabase CLI](https://supabase.com/docs/guides/cli)):
   ```bash
   supabase secrets set APPLE_TEAM_ID=XXXXXXXXXX APPLE_KEY_ID=XXXXXXXXXX APPLE_CLIENT_ID=app.pouchd APPLE_PRIVATE_KEY="$(cat AuthKey_XXXXXXXXXX.p8)"
   supabase functions deploy delete-account
   ```
3. In Expo Go, Apple issues codes for Expo's bundle ID, so revocation can't succeed there. In a **development** Supabase project only, set `APPLE_REVOCATION_OPTIONAL=true` to let deletes through anyway. Never set it in production.

Tests: `deno test supabase/functions/delete-account`.

In demo mode (no `.env`), every button signs you in locally so you can try the whole flow, and any 6-digit email code works.

## Privacy policy

The privacy policy lives in `src/i18n/{sv,en}.ts` under `privacy` and shows in the app (Profile → Privacy policy, and linked from onboarding). It describes what the app stores today: if you add analytics, crash reporting, location or another service, update it. Before launch, set `DATA_CONTROLLER` and `SUPPORT_EMAIL` in `src/constants/legal.ts`. App Store Connect also needs it at a public URL.

## Moderation

App Store guideline 1.2 requires terms, reporting and blocking for apps with user content; all three are built in (migration `20261208000000_safety.sql`). New users must tick "I accept the terms" during onboarding (stored in `profiles.terms_accepted_at`). The terms text lives in `src/i18n/{sv,en}.ts` under `terms`; set your support address in `src/constants/legal.ts` before launch.

Users can report check-ins, comments and profiles, but can't read reports. Review them in the Supabase SQL editor (service role), ideally within 24 hours as the terms promise:

```sql
select * from reports where status = 'open' order by created_at;
-- remove what breaks the rules, then close the report
delete from checkins where id = '<target_id>';          -- or checkin_comments
update reports set status = 'resolved' where id = '<report id>';
```

Blocking hides the other person's check-ins and comments from you, ends any friendship, and stops them from commenting on, liking or friending you (enforced in RLS via `is_blocked_between`).

## Layout

| Path | What |
|---|---|
| `src/app/` | Screens (Expo Router): feed, search, profile tabs, product page, new check-in (`check-in/new/[productId]`), check-in page with likes and comments (`check-in/[id]`), other people's profiles (`user/[id]`), friends and requests (`friends`), report (`report`), blocked users (`blocked`), terms (`terms`), age gate |
| `src/components/` | UI pieces (glass surface, star rating, cards, avatar, + Check in button) |
| `src/lib/` | Image picking: camera/library chooser, resizing and compression before upload |
| `src/data/` | Types, repository interface, Supabase and demo implementations |
| `src/i18n/` | `en.ts` / `sv.ts` strings; language follows the system or the in-app setting |
| `supabase/` | Database schema, row-level security and seed |

The sample catalog in `src/data/seed.ts` and `supabase/seed.sql` contains **placeholder** strengths and descriptions. Verify them before launch.
