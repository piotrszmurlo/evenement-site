# evenement24.com

Static website of Evenement, a housing developer in Krupniki near Białystok. Built with [Astro](https://astro.build) and [Tailwind CSS](https://tailwindcss.com), with content from [BaseHub](https://basehub.com), hosted on Cloudflare Pages.

## Setup

Requires Node 22.12+ and pnpm.

```bash
pnpm install
cp .env.example .env.local   # set BASEHUB_URL, or BASEHUB_TEAM and BASEHUB_REPO
pnpm dev                     # http://localhost:4321
```

On WSL, use `pnpm dev:wsl` if `pnpm dev` fails or the server is unreachable from Windows.

## Commands

| Command | What it does |
|---|---|
| `pnpm build` | Regenerate the BaseHub types and build the site into `dist/` |
| `pnpm preview` | Serve the built site |
| `pnpm check` | Type-check |
| `pnpm test` | Browser tests (Playwright), against a production build |
| `pnpm test:unit` | Formatting and contact form tests |
| `pnpm test:government-feed` | Government feed tests |
| `pnpm generate-government-feed` | Regenerate `public/otwarte-dane/` |

## Where things live

| What | Where |
|---|---|
| Investments, houses, prices, photos, developer contact details | BaseHub, loaded by `src/lib/content.ts` |
| Site name, taglines, SEO defaults | `src/config/brand.ts` |
| Menu links | `src/config/navigation.ts` |
| Colors, type scale, animations | `src/styles/theme.css` |
| Fonts, site URL | `astro.config.mjs` |
| Redirects and security headers | `public/_redirects`, `public/_headers` |
| Contact form | `src/components/InquiryForm.astro`, emailed by `functions/api/kontakt.ts` |
| dane.gov.pl price feed | `src/lib/government-export/`, described in `docs/government-data-feed.md` |

## Deployment

Cloudflare Pages builds every push to `main` with `npm run build` and publishes `dist/`. It needs `NODE_VERSION=22` and the BaseHub credentials. The contact form function also needs `CLOUDFLARE_ACCOUNT_ID`, `EMAIL_SENDING_TOKEN` (secret, Email Sending permission), `INQUIRY_SENDER` (an address on a domain enabled for Email Sending) and `INQUIRY_RECIPIENT` (a verified Email Routing destination address).

Visits are counted by Cloudflare Web Analytics, enabled under the Pages project's Metrics tab. Cloudflare adds its script during deployment, so it is not in this repo. The privacy policy describes what it collects.

A BaseHub webhook calls a Cloudflare deploy hook, so publishing content also rebuilds the site.

The `Generate Government Feed` GitHub Actions workflow runs daily and commits the refreshed feed to `main`.
