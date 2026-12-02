#!/usr/bin/env node
/**
 * Static site build for G-Sure Power Ltd.
 *
 * Zero dependencies. Composes every page in `src/pages` with the shared layout
 * and partials, fills in values from `src/data`, copies `public/` verbatim and
 * writes the result (plus sitemap.xml) to `dist/` — the folder Vercel serves.
 *
 * Template syntax
 *   {{site.email}}        value from src/data/site.json (dot path, arrays by index)
 *   {{page.title}}        value from the page's front matter
 *   {{> header}}          include src/partials/header.html
 *   {{@serviceCards}}     generated HTML block (see `blocks` below)
 */
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src");
const PUBLIC = path.join(ROOT, "public");
const DIST = path.join(ROOT, "dist");

const readJson = async (file) => JSON.parse(await readFile(path.join(SRC, "data", file), "utf8"));

const escapeHtml = (value) =>
  String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const lookup = (obj, dottedPath) =>
  dottedPath.split(".").reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);

/** Parses a simple `key: value` front-matter block delimited by `---` lines. */
function parsePage(source, file) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) throw new Error(`${file}: missing front matter`);
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx > 0) meta[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  for (const key of ["title", "description"]) {
    if (!meta[key]) throw new Error(`${file}: front matter is missing "${key}"`);
  }
  return { meta, body: match[2] };
}

async function loadPartials() {
  const dir = path.join(SRC, "partials");
  const partials = {};
  for (const file of await readdir(dir)) {
    if (file.endsWith(".html"))
      partials[path.basename(file, ".html")] = await readFile(path.join(dir, file), "utf8");
  }
  return partials;
}

function createBlocks(site, services) {
  const phoneLinks = site.phones.map((p) => `<a href="tel:${p.tel}">${escapeHtml(p.display)}</a>`).join("");

  const socialIcons = {
    facebook:
      "M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.87.24-1.46 1.49-1.46h1.6V4.46A21 21 0 0 0 14.27 4.3c-2.3 0-3.87 1.4-3.87 3.97v2.23H7.8v3h2.6V21h3.1z",
    instagram:
      "M12 7.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6zm0 7.9a3.1 3.1 0 1 1 0-6.2 3.1 3.1 0 0 1 0 6.2zm6.1-8.1a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0zM12 4.6c2.4 0 2.7 0 3.6.05 2.45.11 3.6 1.27 3.7 3.7.05.95.05 1.24.05 3.65s0 2.7-.05 3.65c-.11 2.43-1.24 3.6-3.7 3.7-.95.05-1.23.05-3.6.05s-2.7 0-3.65-.05c-2.46-.11-3.6-1.27-3.7-3.7C4.6 14.7 4.6 14.4 4.6 12s0-2.7.05-3.65c.11-2.43 1.25-3.6 3.7-3.7.95-.05 1.24-.05 3.65-.05zM12 3c-2.44 0-2.75 0-3.7.05C5 3.2 3.2 5 3.05 8.3 3 9.25 3 9.56 3 12s0 2.75.05 3.7c.15 3.27 1.96 5.1 5.25 5.25.95.04 1.26.05 3.7.05s2.75 0 3.7-.05c3.26-.15 5.1-1.96 5.25-5.25.04-.95.05-1.26.05-3.7s0-2.75-.05-3.7C20.8 5.04 18.98 3.2 15.7 3.05 14.75 3 14.44 3 12 3z",
    tiktok:
      "M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.6c.27 0 .53.04.77.12V9.77a5.7 5.7 0 1 0 4.91 5.63V9.01a7.34 7.34 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48z",
  };
  const socialLinks = site.social
    .map((s) => {
      const path = socialIcons[s.network.toLowerCase()];
      const label = escapeHtml(`${site.name} on ${s.network} (${s.handle})`);
      const icon = path
        ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${path}"/></svg>`
        : escapeHtml(s.network.slice(0, 2));
      return `<a class="social-link" href="${s.url}" target="_blank" rel="noopener noreferrer" aria-label="${label}" title="${escapeHtml(s.network)}">${icon}</a>`;
    })
    .join("");

  const serviceCards = services
    .map((s, i) => {
      const num = String(i + 1).padStart(2, "0");
      const mark = String.fromCharCode(65 + i);
      return `<article class="service-card service-detail">
          <span class="num">${num}</span>
          <div class="service-mark" aria-hidden="true">${mark}</div>
          <h3>${escapeHtml(s.title)}</h3>
          <p>${escapeHtml(s.summary)}</p>
          <a href="/contact?service=${s.slug}" class="text-link">Discuss this service <span>→</span></a>
        </article>`;
    })
    .join("\n        ");

  const serviceOptions = services
    .map(
      (s) => `<option value="${escapeHtml(s.title)}" data-slug="${s.slug}">${escapeHtml(s.title)}</option>`,
    )
    .join("\n              ");

  const businessId = `${site.url}/#business`;
  const websiteId = `${site.url}/#website`;

  // Schema.org graph shared by every page: the business and the website.
  const business = {
    "@type": "Electrician",
    "@id": businessId,
    name: site.name,
    legalName: site.legalName,
    description: site.summary,
    url: `${site.url}/`,
    logo: `${site.url}/assets/images/logo.webp`,
    image: `${site.url}${site.seo.defaultImage}`,
    email: site.email,
    telephone: site.phones[0].tel,
    foundingDate: site.company.foundingDate,
    identifier: { "@type": "PropertyValue", propertyID: "CAC RC Number", value: site.company.rcNumber },
    address: {
      "@type": "PostalAddress",
      streetAddress: site.address.street,
      addressLocality: site.address.locality,
      addressRegion: site.address.region,
      addressCountry: site.address.country,
    },
    areaServed: site.seo.areaServed.map((name) => ({ "@type": "Place", name })),
    contactPoint: site.phones.map((p) => ({
      "@type": "ContactPoint",
      telephone: p.tel,
      contactType: "customer service",
      areaServed: "NG",
      availableLanguage: ["en"],
    })),
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Electrical, power, security, safety and energy services",
      itemListElement: services.map((s) => ({
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: s.title,
          description: s.summary,
          url: `${site.url}/contact?service=${s.slug}`,
        },
      })),
    },
    sameAs: site.social.map((s) => s.url),
  };

  const website = {
    "@type": "WebSite",
    "@id": websiteId,
    url: `${site.url}/`,
    name: site.name,
    inLanguage: "en-NG",
    publisher: { "@id": businessId },
  };

  const jsonLdFor = (page) => {
    const graph = [business, website];
    const webPage = {
      "@type": page.schemaType || "WebPage",
      "@id": `${page.canonical}#webpage`,
      url: page.canonical,
      name: page.title,
      description: page.description,
      isPartOf: { "@id": websiteId },
      about: { "@id": businessId },
      inLanguage: "en-NG",
    };
    if (page.slug !== "index") {
      webPage.breadcrumb = { "@id": `${page.canonical}#breadcrumb` };
      graph.push({
        "@type": "BreadcrumbList",
        "@id": `${page.canonical}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${site.url}/` },
          { "@type": "ListItem", position: 2, name: page.breadcrumb || page.title, item: page.canonical },
        ],
      });
    }
    graph.push(webPage);
    // Escape "<" so content can never close the script tag early.
    const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
    return `<script type="application/ld+json">${json}</script>`;
  };

  return (page) => ({
    phoneLinks,
    socialLinks,
    serviceCards,
    serviceOptions,
    navLinks: site.nav
      .map((item) => {
        const attrs = [
          item.cta ? 'class="nav-cta"' : "",
          `href="${item.href}"`,
          item.id === page.nav ? 'aria-current="page"' : "",
        ]
          .filter(Boolean)
          .join(" ");
        return `<a ${attrs}>${escapeHtml(item.label)}</a>`;
      })
      .join("\n      "),
    robots:
      page.noindex === "true"
        ? '<meta name="robots" content="noindex, follow" />'
        : '<meta name="robots" content="index, follow, max-image-preview:large" />',
    verification: site.seo.googleSiteVerification
      ? `<meta name="google-site-verification" content="${escapeHtml(site.seo.googleSiteVerification)}" />`
      : "",
    scripts: ["main", ...(page.scripts ? page.scripts.split(",").map((s) => s.trim()) : [])]
      .map((name) => `<script src="/assets/js/${name}.js?v={{buildId}}" defer></script>`)
      .join("\n    "),
    jsonLd: page.noindex === "true" ? "" : jsonLdFor(page),
  });
}

function render(template, ctx, partials, depth = 0) {
  if (depth > 10) throw new Error("Partial include depth exceeded (circular include?)");
  return template
    .replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, name) => {
      if (!(name in partials)) throw new Error(`Unknown partial "${name}"`);
      return render(partials[name], ctx, partials, depth + 1);
    })
    .replace(/\{\{@(\w+)\}\}/g, (_, name) => {
      if (!(name in ctx.blocks)) throw new Error(`Unknown block "@${name}"`);
      return render(ctx.blocks[name], ctx, partials, depth + 1);
    })
    .replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, key) => {
      const value = lookup(ctx, key);
      if (value === undefined) throw new Error(`Unknown template value "${key}"`);
      return key === "content" ? value : escapeHtml(value);
    });
}

async function build() {
  const started = Date.now();
  const [site, services, partials, layout] = await Promise.all([
    readJson("site.json"),
    readJson("services.json"),
    loadPartials(),
    readFile(path.join(SRC, "layouts", "base.html"), "utf8"),
  ]);
  const blocksFor = createBlocks(site, services);
  const buildId = Date.now().toString(36);
  const year = new Date().getFullYear();

  await rm(DIST, { recursive: true, force: true });
  await mkdir(DIST, { recursive: true });
  await cp(PUBLIC, DIST, { recursive: true });

  const pageFiles = (await readdir(path.join(SRC, "pages"))).filter((f) => f.endsWith(".html"));
  const sitemapUrls = [];

  for (const file of pageFiles) {
    const slug = path.basename(file, ".html");
    const { meta, body } = parsePage(await readFile(path.join(SRC, "pages", file), "utf8"), file);
    const route = slug === "index" ? "/" : `/${slug}`;
    const page = { ...meta, slug, canonical: `${site.url}${route === "/" ? "/" : route}` };
    const ctx = { site, page, year, buildId, blocks: blocksFor(page) };

    const content = render(body, ctx, partials).replace("<main>", '<main id="content">');
    const html = render(layout, { ...ctx, content }, partials);
    await writeFile(path.join(DIST, file), html);

    if (meta.noindex !== "true") sitemapUrls.push(page.canonical);
  }

  const today = new Date().toISOString().slice(0, 10);
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .sort((a, b) => a.length - b.length)
  .map((loc) => `  <url><loc>${loc}</loc><lastmod>${today}</lastmod></url>`)
  .join("\n")}
</urlset>
`;
  await writeFile(path.join(DIST, "sitemap.xml"), sitemap);
  await writeFile(
    path.join(DIST, "robots.txt"),
    `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`,
  );

  console.log(`✓ Built ${pageFiles.length} pages to dist/ in ${Date.now() - started}ms`);
}

build().catch((err) => {
  console.error(`✗ Build failed: ${err.message}`);
  process.exit(1);
});
