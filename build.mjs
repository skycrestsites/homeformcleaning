// Builds the static site from _src/ with no dependencies.
//   node build.mjs
// Edit the header and footer once in _src/partials and page bodies in _src/pages,
// then rebuild. Everything deployable is written to dist/:
// dist/index.html, dist/<slug>/index.html (so URLs match the original site:
// /standard-cleaning, /deep-cleaning, /hiring, ...), dist/assets, sitemap.xml, robots.txt.
//
// The cleaning checklists live in _src/data/checklists.json and are rendered
// wherever a page says {{checklist:<key>}}.
//
// SEO: titles, descriptions, social images and structured data (JSON-LD)
// for every page are set in the `pages` array and `schemaFor()` below.

import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const SRC = join(DIR, "_src");
const OUT = join(DIR, "dist");

/* ------------------------------------------------------------------ */
/* Business details: used in metadata and structured data             */
/* ------------------------------------------------------------------ */
const SITE = "https://www.homeformcleaning.com";
const BRAND = "HomeForm Cleaning";
const EMAIL = "brayden@homeformcleaning.com";
const PHONE_CIN = "+1-513-647-9050";
const PHONE_AZ = "+1-602-759-9323";
const AREA = "Cincinnati, OH & Phoenix, AZ";
const OG = "/assets/images/og-image.jpg";

const CITIES = [
  {
    name: "Cincinnati",
    state: "OH",
    region: "Ohio",
    county: "Hamilton County",
    wiki: "https://en.wikipedia.org/wiki/Cincinnati",
    geo: { latitude: 39.1031, longitude: -84.512 },
  },
  {
    name: "Phoenix",
    state: "AZ",
    region: "Arizona",
    county: "Maricopa County",
    wiki: "https://en.wikipedia.org/wiki/Phoenix,_Arizona",
    geo: { latitude: 33.4484, longitude: -112.074 },
  },
];

const SERVICES = {
  "standard-cleaning": {
    name: "Standard Cleaning",
    serviceType: "Recurring house cleaning",
    description:
      "Regular weekly, bi-weekly or monthly home cleaning for well-kept homes: beds made, surfaces dusted, kitchens and bathrooms disinfected, floors vacuumed and mopped.",
  },
  "deep-cleaning": {
    name: "Deep Cleaning",
    serviceType: "Deep house cleaning",
    description:
      "A full home reset: detail cleaning of every crack and crevice, soaked and scrubbed bathrooms, wiped baseboards, wall stains removed and every room disinfected.",
  },
  "move-in-and-move-out": {
    name: "Move-In / Move-Out Cleaning",
    serviceType: "Move-in and move-out cleaning",
    description:
      "A thorough top-to-bottom clean for homes between occupants, including cabinet and fridge interiors, baseboards, wall stains, interior windows and disinfected surfaces.",
  },
  "vacation-rental-airbnb": {
    name: "Vacation Rental (Airbnb) Cleaning",
    serviceType: "Airbnb and short-term rental turnover cleaning",
    description:
      "Fast, thorough turnover cleaning for Airbnb and vacation rental hosts: fresh linens, restocked essentials, sanitized kitchens and bathrooms, damage checks and completion photos.",
  },
};

const pages = [
  {
    slug: "home",
    out: "index.html",
    path: "/",
    title: "House & Airbnb Cleaning in Cincinnati & Phoenix | HomeForm",
    description:
      "Premier residential & Airbnb cleaning in Cincinnati, OH and Phoenix, AZ. Standard, deep, move-in/move-out and turnover cleans. Book your clean today.",
    image: OG,
    preload: "/assets/images/home/hero-poster.webp",
  },
  {
    slug: "service-overview",
    out: "service-overview/index.html",
    path: "/service-overview",
    crumb: "Service Overview",
    title: "Cleaning Services in Cincinnati & Phoenix | HomeForm Cleaning",
    description:
      "Which cleaning do you need? Compare HomeForm's standard, heavy-duty, deep, move-in/move-out and Airbnb cleaning in Cincinnati and Phoenix, matched to your home.",
    image: OG,
  },
  {
    slug: "standard-cleaning",
    out: "standard-cleaning/index.html",
    path: "/standard-cleaning",
    crumb: "Standard Cleaning",
    title: "Standard House Cleaning in Cincinnati & Phoenix | HomeForm",
    description:
      "Weekly, bi-weekly or monthly house cleaning in Cincinnati and Phoenix. See our full standard cleaning checklist for kitchens, bedrooms, bathrooms and living areas.",
    image: "/assets/images/home/living-room.webp",
  },
  {
    slug: "deep-cleaning",
    out: "deep-cleaning/index.html",
    path: "/deep-cleaning",
    crumb: "Deep Cleaning",
    title: "Deep Cleaning Services in Cincinnati & Phoenix | HomeForm",
    description:
      "Deep house cleaning in Cincinnati and Phoenix: a full home reset that gets every crack and crevice. See the complete deep cleaning checklist and book online.",
    image: "/assets/images/home/kitchen.webp",
  },
  {
    slug: "move-in-and-move-out",
    out: "move-in-and-move-out/index.html",
    path: "/move-in-and-move-out",
    crumb: "Move-In / Move-Out Cleaning",
    title: "Move-In / Move-Out Cleaning in Cincinnati & Phoenix | HomeForm",
    description:
      "Move-in and move-out cleaning in Cincinnati and Phoenix. Inside cabinets and the fridge, baseboards, wall stains and every surface disinfected for a fresh start.",
    image: "/assets/images/home/game-room.webp",
  },
  {
    slug: "vacation-rental-airbnb",
    out: "vacation-rental-airbnb/index.html",
    path: "/vacation-rental-airbnb",
    crumb: "Vacation Rental (Airbnb) Cleaning",
    title: "Airbnb Cleaning in Cincinnati & Phoenix | HomeForm Cleaning",
    description:
      "Airbnb turnover cleaning for hosts in Cincinnati and Phoenix. Fresh linens, restocked essentials, damage checks and completion photos, as-needed or on a schedule.",
    image: "/assets/images/home/bathroom.webp",
  },
  {
    slug: "hiring",
    out: "hiring/index.html",
    path: "/hiring",
    crumb: "Hiring",
    title: "Cleaning Jobs in Cincinnati & Phoenix ($25–$30/hr) | HomeForm",
    description:
      "Join the HomeForm provider team. Earn $25–$30/hour cleaning homes on your own schedule, with quality clients, quick payments and a supportive community.",
    image: OG,
  },
  {
    slug: "privacy",
    out: "privacy/index.html",
    path: "/privacy",
    crumb: "Privacy Policy",
    title: "Privacy Policy, Terms & Cookie Policy | HomeForm Cleaning",
    description:
      "How HomeForm Cleaning collects, uses and protects your personal information, plus our terms of service and cookie policy.",
    image: OG,
  },
];

/* ------------------------------------------------------------------ */
/* Structured data                                                     */
/* ------------------------------------------------------------------ */
const areaServed = CITIES.map((c) => ({
  "@type": "City",
  name: `${c.name}, ${c.state}`,
  containedInPlace: { "@type": "AdministrativeArea", name: `${c.county}, ${c.region}` },
  sameAs: c.wiki,
}));

const business = {
  "@type": ["LocalBusiness", "HomeAndConstructionBusiness"],
  "@id": `${SITE}/#business`,
  name: BRAND,
  alternateName: "HomeForm",
  slogan: "The Premier Provider for Airbnb & Residential Cleaning",
  description:
    "HomeForm Cleaning is a residential and Airbnb cleaning company serving Cincinnati, Ohio and Phoenix, Arizona with standard, deep, move-in/move-out and vacation rental cleaning.",
  url: `${SITE}/`,
  logo: `${SITE}/assets/images/logo-mark.webp`,
  image: [`${SITE}${OG}`, `${SITE}/assets/images/home/kitchen.webp`],
  telephone: PHONE_CIN,
  email: EMAIL,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Cincinnati",
    addressRegion: "OH",
    postalCode: "45202",
    addressCountry: "US",
  },
  geo: { "@type": "GeoCoordinates", ...CITIES[0].geo },
  areaServed,
  contactPoint: [
    { "@type": "ContactPoint", contactType: "customer service", telephone: PHONE_CIN, areaServed: "US-OH", availableLanguage: "English" },
    { "@type": "ContactPoint", contactType: "customer service", telephone: PHONE_AZ, areaServed: "US-AZ", availableLanguage: "English" },
  ],
  department: {
    "@type": "LocalBusiness",
    "@id": `${SITE}/#phoenix`,
    name: `${BRAND} (Phoenix, AZ)`,
    telephone: PHONE_AZ,
    email: EMAIL,
    url: `${SITE}/`,
    image: `${SITE}${OG}`,
    address: { "@type": "PostalAddress", addressLocality: "Phoenix", addressRegion: "AZ", addressCountry: "US" },
    areaServed: areaServed[1],
  },
  founder: [
    { "@type": "Person", name: "Brayden Martin", email: EMAIL },
    { "@type": "Person", name: "Cristian Lawless", email: "cristian@homeformcleaning.com" },
  ],
  knowsAbout: ["House cleaning", "Deep cleaning", "Move-in and move-out cleaning", "Airbnb turnover cleaning", "Vacation rental cleaning"],
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Cleaning services",
    itemListElement: Object.entries(SERVICES).map(([slug, s]) => ({
      "@type": "Offer",
      itemOffered: { "@type": "Service", name: s.name, url: `${SITE}/${slug}` },
    })),
  },
};

const website = {
  "@type": "WebSite",
  "@id": `${SITE}/#website`,
  url: `${SITE}/`,
  name: BRAND,
  publisher: { "@id": `${SITE}/#business` },
};

// Every answer is taken from the original site's own copy.
const HOME_FAQ = [
  [
    "What areas does HomeForm Cleaning serve?",
    "HomeForm Cleaning serves Cincinnati, Ohio and Phoenix, Arizona. Call our Cincinnati line at (513) 647-9050 or our Arizona line at (602) 759-9323.",
  ],
  [
    "Which cleaning service is right for my home?",
    "It depends on where your home is starting from. Standard Cleaning is for homes that are already well-maintained. A Heavy Duty Standard Cleaning is a one-time refresh for built-up dust and light grime. Deep Cleaning is a full reset, and our Session-Based Deep Cleaning is a full-day restoration for homes that have gone a long time without professional care. Moving? Choose Move-In / Move-Out Cleaning. Hosting? Choose Vacation Rental (Airbnb) Cleaning.",
  ],
  [
    "How often can I schedule cleanings?",
    "We offer weekly, bi-weekly or monthly cleanings. Vacation rental cleanings can also be booked as needed, around your booking calendar.",
  ],
  [
    "Do you clean Airbnbs and vacation rentals?",
    "Yes. Our Vacation Rental Cleaning turns your property over quickly and thoroughly between stays: sanitizing kitchens, restocking essentials, replacing linens, scrubbing bathrooms and inspecting for any damages or missing items.",
  ],
  [
    "Are your cleaners insured, and what products do you use?",
    "Our cleaners are experienced and insured, and our skilled team uses eco-friendly products and proven techniques to ensure quality.",
  ],
  [
    "What is your cancellation policy?",
    "All appointments cancelled within 24 hours of the scheduled time are subject to a $100 cancellation fee.",
  ],
  [
    "When is payment due?",
    "Full payment is due upon completion of your cleaning unless otherwise arranged.",
  ],
];

function schemaFor(page) {
  const graph = [business, website];
  const pageUrl = SITE + page.path;

  graph.push({
    "@type": "WebPage",
    "@id": `${pageUrl}#webpage`,
    url: pageUrl,
    name: page.title,
    description: page.description,
    isPartOf: { "@id": `${SITE}/#website` },
    about: { "@id": `${SITE}/#business` },
    primaryImageOfPage: SITE + page.image,
    inLanguage: "en-US",
  });

  if (page.crumb) {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: page.crumb, item: pageUrl },
      ],
    });
  }

  const svc = SERVICES[page.slug];
  if (svc) {
    graph.push({
      "@type": "Service",
      "@id": `${pageUrl}#service`,
      name: `${svc.name} in ${AREA}`,
      serviceType: svc.serviceType,
      description: svc.description,
      url: pageUrl,
      image: SITE + page.image,
      provider: { "@id": `${SITE}/#business` },
      areaServed,
      availableChannel: {
        "@type": "ServiceChannel",
        serviceUrl: `${pageUrl}#book`,
        servicePhone: { "@type": "ContactPoint", telephone: PHONE_CIN },
      },
    });
  }

  if (page.slug === "home") {
    graph.push({
      "@type": "FAQPage",
      mainEntity: HOME_FAQ.map(([q, a]) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    });
  }

  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 2).replace(/</g, "\\u003c");
}

/* ------------------------------------------------------------------ */
/* Templating                                                          */
/* ------------------------------------------------------------------ */
const read = (p) => readFileSync(join(SRC, p), "utf8");
const CHECKLISTS = JSON.parse(read("data/checklists.json"));

function includePartials(html, depth = 0) {
  if (depth > 5) throw new Error("Partial include depth exceeded");
  const next = html.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, name) => read(`partials/${name}.html`));
  return next === html ? html : includePartials(next, depth + 1);
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttr = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const CHECK = `<svg class="tick" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10"/><path d="m5.8 10.4 2.7 2.7 5.7-6"/></svg>`;

function itemHtml(item) {
  if (typeof item === "string") return `<li>${CHECK}<span>${esc(item)}</span></li>`;
  const sub = item.sub.map((s) => `<li>${esc(s)}</li>`).join("");
  return `<li>${CHECK}<span>${esc(item.text)}<ul class="sub">${sub}</ul></span></li>`;
}

const countItems = (groups) => groups.reduce((n, g) => n + g.items.length, 0);

// Checklist accordion: native <details>, so it works without JavaScript.
function checklist(key) {
  const sections = CHECKLISTS[key];
  if (!sections) throw new Error(`Unknown checklist "${key}"`);
  const body = sections
    .map((sec, i) => {
      const n = countItems(sec.groups);
      const groups = sec.groups
        .map(
          (g) =>
            `${g.title ? `<h4 class="acc-group">${esc(g.title)}</h4>` : ""}<ul class="checks">${g.items.map(itemHtml).join("")}</ul>`
        )
        .join("\n");
      return `        <details class="acc"${i === 0 ? " open" : ""}>
          <summary><span class="acc-title">${esc(sec.title)}</span><span class="acc-count">${n} ${n === 1 ? "task" : "tasks"}</span><span class="acc-icon" aria-hidden="true"></span></summary>
          <div class="acc-body">
${groups}
          </div>
        </details>`;
    })
    .join("\n");
  return `<div class="checklist" data-checklist>
        <div class="checklist-tools"><button type="button" class="link-btn" data-expand-all aria-pressed="false">Expand all</button></div>
${body}
      </div>`;
}

const faq = () =>
  HOME_FAQ.map(
    ([q, a], i) => `        <details class="faq-item"${i === 0 ? " open" : ""}>
          <summary><span>${esc(q)}</span><span class="acc-icon" aria-hidden="true"></span></summary>
          <p>${esc(a)}</p>
        </details>`
  ).join("\n");

function render(page, body) {
  let html = read("layout.html").replace("{{content}}", body);
  html = includePartials(html);
  html = html
    .replace(/\{\{checklist:(\w+)\}\}/g, (_, key) => checklist(key))
    .replace("{{faq}}", faq)
    .replace("{{schema}}", () => schemaFor(page))
    .replace(
      "{{preload}}",
      page.preload ? `  <link rel="preload" as="image" href="${page.preload}" fetchpriority="high">` : ""
    )
    .replaceAll("{{title}}", escapeAttr(page.title))
    .replaceAll("{{description}}", escapeAttr(page.description))
    .replaceAll("{{canonical}}", SITE + page.path)
    .replaceAll("{{og_image}}", SITE + page.image)
    .replaceAll("{{slug}}", page.slug)
    .replaceAll("{{robots}}", page.noindex ? "noindex, follow" : "index, follow, max-image-preview:large")
    .replaceAll("{{year}}", String(new Date().getFullYear()));

  // On a service page, the "other services" cards leave out the page itself
  html = html.replace(new RegExp(`\\s*<li class="svc-card[^"]*" data-card="${page.slug}">[\\s\\S]*?</li><!-- /card -->`), "");

  // Mark the current page in the desktop and mobile navs
  html = html.replaceAll(`data-nav="${page.slug}"`, `data-nav="${page.slug}" aria-current="page"`);
  // ...and the Services folder when one of its pages is open
  if (SERVICES[page.slug] || page.slug === "service-overview") html = html.replaceAll('data-folder="services"', 'data-folder="services" data-active');

  const leftover = html.match(/\{\{[^}]*\}\}/);
  if (leftover) throw new Error(`Unreplaced token ${leftover[0]} in ${page.slug}`);
  return html;
}

/* ------------------------------------------------------------------ */
/* Build                                                               */
/* ------------------------------------------------------------------ */
// Empty dist/ rather than deleting it, so a local server running inside it keeps working
mkdirSync(OUT, { recursive: true });
for (const entry of readdirSync(OUT)) rmSync(join(OUT, entry), { recursive: true, force: true });
cpSync(join(DIR, "assets"), join(OUT, "assets"), { recursive: true });

for (const page of pages) {
  const outPath = join(OUT, page.out);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, render(page, read(`pages/${page.slug}.html`)));
  console.log(`built dist/${page.out}`);
}

writeFileSync(
  join(OUT, "404.html"),
  render(
    {
      slug: "not-found",
      path: "/404",
      title: `Page Not Found | ${BRAND}`,
      description: "This page could not be found.",
      image: OG,
      noindex: true,
    },
    read("pages/404.html")
  )
);

const today = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages
  .map(
    (p) =>
      `  <url><loc>${SITE}${p.path}</loc><lastmod>${today}</lastmod><priority>${p.slug === "home" ? "1.0" : SERVICES[p.slug] || p.slug === "service-overview" ? "0.9" : "0.5"}</priority></url>`
  )
  .join("\n")}
</urlset>
`;
writeFileSync(join(OUT, "sitemap.xml"), sitemap);
writeFileSync(join(OUT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync(
  join(OUT, "site.webmanifest"),
  JSON.stringify(
    {
      name: BRAND,
      short_name: "HomeForm",
      start_url: "/",
      display: "browser",
      background_color: "#ffffff",
      theme_color: "#0d4f85",
      icons: [{ src: "/assets/images/favicon-192.png", sizes: "192x192", type: "image/png" }],
    },
    null,
    2
  )
);
console.log("built dist/404.html, sitemap.xml, robots.txt, site.webmanifest, copied assets/");
