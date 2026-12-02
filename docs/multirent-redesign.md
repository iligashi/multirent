# MultiRent frontend redesign

Everything carries the MultiRent design: the admin, platform administration, staff sign-in and
the storefront. The storefront takes its name and contact details from `lib/brand.ts`: the name is
MultiRent, and the contact details are the store's. Once the API serves each company's branding,
the storefront takes them from there instead.

## What is where

| Surface | Brand | Styling |
| --- | --- | --- |
| `/admin/**`, `/staff/**` | MultiRent | Tokens in `app/globals.css` (`primary`, `canvas`, `card`, `ink`, `ink-muted`, `line`, `ok`, `caution`, `danger`), Inter via `next/font`, kit in `components/app` |
| `/(public)/**` | `lib/brand.ts` (MultiRent for now) | Light storefront tokens in `app/globals.css`, on the same palette and font; the accent is `--brand-accent` (MultiRent blue by default), which a company's checked branding can override through `components/layout/BrandStyle` |

- **Component kit** (`components/app`): `Button`, `Card`/`CardHeader`, `PageHeader`, `StatusBadge`,
  `EmptyState`/`ErrorState`/`LoadingState`, `Notice`, `Field` + `controlClass`, `MultiRentLogo`,
  `AuthFrame`. `components/ui` stays the storefront's.
- **Admin shell** (`components/admin/AdminShell.tsx`): the company's admin, platform
  administration and the user's own account are separate navigation groups. The company switcher
  and the support-session indicator sit in the sidebar, and the session banner stays on every
  page. What shows follows the permissions the API returns; the API still checks every request.
  The notification bell was removed: it had no backend and showed a permanent unread dot.
- **Metadata**: the root default is MultiRent. The admin and staff layouts are `noindex`. The
  storefront layout sets the company's title with `absolute`, so the platform's title template
  never reaches it.

## Tenant branding

`lib/branding.ts` takes a `TenantBranding` and only lets through what it has checked:

- colors must be `#rrggbb`;
- an accent too light for white text (contrast under 3:1) is ignored;
- logos must be `https:` or a path on this site.

It returns CSS variables, never CSS text, so a company's settings cannot inject styles.

**Not done yet: the data.** The API has no public endpoint for a storefront's branding, so
`BrandStyle` gets none and the MultiRent defaults apply.
The next step is an API endpoint that returns the branding of the storefront resolved from the
request host (the API already resolves it; the client never sends a company id). Then:

- the storefront layout passes the branding to `BrandStyle`;
- `generateMetadata` takes the title from the same data;
- `lib/brand.ts` becomes the fallback rather than the source.

## Left as is on purpose

- **Repository, package and API project names**, and the `nexora-language` local-storage key
  (renaming it would reset every user's language).
- **The authenticator label for two-factor sign-in.** It is set by the API
  (`StaffMfaEndpoints.Issuer = "NexoraRent"`). Changing it to MultiRent only affects new setups and
  is an API change.

## Rollback

The change is frontend-only and keeps every API call as it was. Reverting the PR restores the
previous look. Everything is frontend-only.

## Storefront

- **Navbar**: shows which page you are on and a link to your bookings. It closes on Escape and
  works with the keyboard.
- **Footer**: contact details and opening hours come from `lib/brand.ts`. The `#` social links,
  privacy and terms links are removed because they led nowhere, and so is the agency credit.
- **Car cards**: show whether the car is available, its category and specs, the price per day,
  and a rating only when the car has reviews.
- **Home page**:
  - the search sends you to the fleet page with your filters;
  - featured cars and locations come from the API;
  - the made-up counters (30+ cars, 500+ customers) are removed under the no-mock-data rule.
- **Text**: "Nexora" is removed from the storefront copy, and the WhatsApp and phone links now
  come from `lib/brand.ts` with their text encoded.
