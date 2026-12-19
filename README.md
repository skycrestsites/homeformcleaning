# HomeForm Cleaning

A hand-coded static rebuild of the Squarespace site at homeformcleaning.com. It keeps the same pages, URLs, copy, images, brand colours and fonts. The layout has been refined: it is cleaner, mobile-first, and adds local SEO metadata for Cincinnati, OH and Phoenix, AZ.

## Run it locally

```bash
npm run dev        # builds, then serves at http://localhost:8080 with a working quote form
```

`npm run dev` runs `dev-server.mjs`, which serves `dist/` the way Vercel does and runs the quote form's function at `/api/quote`. For the form to send locally, copy `.env.example` to `.env.local` and fill in the key (see "Quote form" below). Links are root-relative (`/deep-cleaning`, `/assets/...`), so open the pages through a server, not by double-clicking the files.

## Editing

| What | Where |
| --- | --- |
| Top contact bar, header, nav, mobile menu | `_src/partials/header.html` |
| Footer | `_src/partials/footer.html` |
| Shared sections (service cards, "why us" band, reviews, quote form, sidebar booking card, mobile call bar) | `_src/partials/*.html` (the quote form is in `book.html`) |
| Quote form emails (recipients, wording, fields) | `api/quote.js` |
| Page content | `_src/pages/<page>.html` |
| Cleaning checklists (all four services) | `_src/data/checklists.json` |
| Page titles, meta descriptions, social images, FAQ | `pages` array and `HOME_FAQ` in `build.mjs` |
| Business details used in structured data (phones, cities, founders, services) | constants at the top of `build.mjs` |
| Styles and design tokens | `assets/css/styles.css` (the `:root` variables at the top) |
| Menu, dropdown, hero video, checklist "Expand all", scroll reveals, reviews loader, quote form submit | `assets/js/main.js` |

After you edit anything, run `node build.mjs`. It rebuilds the deployable site into `dist/`: `index.html`, `<page>/index.html`, `404.html`, `sitemap.xml`, `robots.txt`, `site.webmanifest` and a copy of `assets/`. `dist/` is generated and isn't committed, so make edits in `_src/` and `assets/`, never in `dist/`.

`{{checklist:standard}}` (also `deep`, `move`, `airbnb`) renders that service's checklist from the JSON file as an accordion. Each item is either a string or `{ "text": "...", "sub": ["...", "..."] }` for nested sub-items.

## Quote form

The booking section's quote form replaces the original site's Fillout embed. It keeps Fillout's questions: name, phone, email, "How soon are you looking for a clean?" and "Are you looking for a recurring service?". It adds location (Cincinnati or Phoenix), service, address/ZIP and notes. On a service page, that service is pre-selected.

When someone submits it, the browser posts to `/api/quote`, a Vercel serverless function (`api/quote.js`). The function:

1. Validates every field again on the server, with a honeypot and a basic rate limit against spam.
2. Emails the request to **brayden@homeformcleaning.com** through Resend. Reply-To is set to the customer, so replying in the inbox answers them directly.
3. Sends the customer a short "Thank you! We will reach out to you ASAP" confirmation.

Emails are sent from `HomeForm Cleaning <quotes@skycrestmarketing.net>`, because `skycrestmarketing.net` is the domain verified in the Resend account. To send from `@homeformcleaning.com` instead, verify that domain in Resend and set `QUOTE_FROM_EMAIL`.

**Environment variables.** Set these in Vercel → Project → Settings → Environment Variables, and in `.env.local` for local testing. Never commit them.

| Variable | Value |
| --- | --- |
| `RESEND_API_KEY` | The Resend API key (`re_...`). Required. |
| `QUOTE_TO_EMAIL` | Inbox for quote requests. Defaults to `brayden@homeformcleaning.com`; comma-separate to add more. |
| `QUOTE_FROM_EMAIL` | Optional sender on a Resend-verified domain. |

Redeploy after adding or changing them. If the key is missing, the form tells visitors it isn't configured and shows both phone numbers.

To test without emailing the client, run `QUOTE_TO_EMAIL=delivered@resend.dev npm run dev` and submit with `delivered@resend.dev` as the customer email. Resend accepts that address as a sandbox recipient.

## Third-party pieces carried over from the original

- **Reviews:** the Elfsight widget `401943c9-730c-40c4-9a6d-2e256d4a92e3`. Its script loads only when the reviews section scrolls near, to keep the first load fast.
- **Analytics:** Google Tag Manager container `GTM-K5C2RV89`, in `_src/layout.html`.
- **Hiring applications:** the Google Form linked from `/hiring`.

## SEO

Every page gets:

- A unique title and meta description that name Cincinnati and Phoenix.
- A canonical URL.
- Open Graph and Twitter card tags, with a 1200×630 share image (`assets/images/og-image.jpg`).
- Geo meta tags.
- JSON-LD structured data.

The structured data includes:

- A `LocalBusiness` on every page:
  - Cincinnati, OH 45202 address.
  - Phoenix location as a `department`.
  - Both phone numbers as contact points.
  - Service area: Cincinnati (Hamilton County) and Phoenix (Maricopa County).
  - Both founders.
  - An offer catalogue of the four services.
- `BreadcrumbList` on inner pages.
- `Service` on the four service pages.
- `FAQPage` on the home page. Every FAQ answer is taken from the original site's own copy.

The build also writes `sitemap.xml` and `robots.txt`.

## Before going live

1. **Add the environment variables** listed under "Quote form" in Vercel, then submit one real test request and check that it arrives in Brayden's inbox (and not in spam).
2. **Deploy.** Vercel is already configured: `vercel.json` sets the build command to `node build.mjs` and the output directory to `dist`. It also:
   - Redirects the old Squarespace URLs: `/vacation-rental` and `/services` go to the real pages, and `/home` and `/cart` go to `/`.
   - Sets cache headers for `/assets`.

   On another host, use the same build command and set the publish directory to `dist`.
3. **Point the domain** `www.homeformcleaning.com` at the new host once you're happy, then submit `https://www.homeformcleaning.com/sitemap.xml` in Google Search Console.
4. **Keep the Google Business Profile(s) consistent.** Name, phones and service areas should match the site.
5. **Optional:**
   - **Suburbs.** If the client serves specific suburbs (for example Mason, Blue Ash or Northern Kentucky; Scottsdale, Tempe or Mesa), add them to `CITIES` in `build.mjs` and to the service-area section on the home page. They were left out because the current site doesn't name them.
   - **Hours.** If there are set business hours, add `openingHoursSpecification` to `business` in `build.mjs`.

## Design reference (measured from the original)

- **Fonts:** Manrope for headings (the hero mixes regular and bold weights, as on the original) and Poppins for body text and buttons. Buttons are weight 600 with a 10px radius.
- **Colours:**

  | Role | Value |
  | --- | --- |
  | Accent / navy (header button, borders, links) | `#0d4f85` |
  | Dark accent (top bar, gradients) | `#032d50` |
  | Light accent | `#c1d5e3` |
  | Button blue | `#1b7fd0` |
  | Footer | black to navy gradient |

- **Signature pieces kept from the original:**
  - The looping cleaning video behind a navy overlay in the hero.
  - Curved section dividers.
  - The navy-bordered photo collage.
  - The navy "Our Services" band.
  - The four-icon "why us" band over the game-room photo.
  - The founders section.
  - The dirtiness-scale guidance (now drawn as meters and a 1–10 scale).
  - The footer layout, with the cancellation policy and contact block.

## Changed from the old site

- **Duplicate page:** `/vacation-rental` was a copy of the home page that the home page's "Vacation Rental (Airbnb)" button pointed to. Every link now goes to `/vacation-rental-airbnb`, and the old URL redirects there.
- **Headings:** the Move-In / Move-Out and Airbnb pages both had the H1 "Home Cleaning Services". They now say what each page is, which is better for search.
- **Wording:**
  - The deep cleaning intro said "deep cleaning cleaning package". It now says "deep cleaning package".
  - The move-in/out intro no longer offers "weekly, bi-weekly, or monthly cleanings".
- **Booking form:** the Fillout embed is replaced by the site's own quote form. It keeps the same questions and emails requests straight to the business (see "Quote form").
- **New sections built only from existing facts:**
  - A top contact bar.
  - A service-area section.
  - A home-page FAQ.
  - A sticky booking card beside each checklist.
  - "Explore our other services" cards.
  - A mobile call / book bar.
