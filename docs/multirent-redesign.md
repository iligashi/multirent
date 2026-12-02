# MultiRent frontend redesign

MultiRent is the platform. The admin, platform administration and staff sign-in carry its brand.
A storefront carries its company's brand, never MultiRent's: the Nexora Rent a Car storefront is
one company's store.

## What is where

| Surface | Brand | Styling |
| --- | --- | --- |
| `/admin/**`, `/staff/**` | MultiRent | Tokens in `app/globals.css` (`primary`, `canvas`, `card`, `ink`, `ink-muted`, `line`, `ok`, `caution`, `danger`), Inter via `next/font`, kit in `components/app` |
| `/(public)/**` | The company's | Storefront tokens in `app/globals.css`; the accent comes from `--brand-accent`, set by `components/layout/BrandStyle` from `lib/branding.ts` |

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
`BrandStyle` gets none and the defaults apply. The defaults are this storefront's current look.
The next step is an API endpoint that returns the branding of the storefront resolved from the
request host (the API already resolves it; the client never sends a company id). Then:

- the storefront layout passes the branding to `BrandStyle`;
- `generateMetadata` takes the title from the same data;
- the hardcoded "Nexora" in `Navbar`, `Footer`, `components/ui/Logo` and the home and contact
  pages comes from the branding too.

## Left as is on purpose

- **Repository, package and API project names**, and the `nexora-language` local-storage key
  (renaming it would reset every user's language).
- **The authenticator label for two-factor sign-in.** It is set by the API
  (`StaffMfaEndpoints.Issuer = "NexoraRent"`). Changing it to MultiRent only affects new setups and
  is an API change.

## Rollback

The change is frontend-only and keeps every API call as it was. Reverting the PR restores the
previous look. The tokens are additive, and the storefront accent defaults to its old value.
