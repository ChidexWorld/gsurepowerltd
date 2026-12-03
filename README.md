# G-Sure Power Ltd — Website

Marketing website for **G-Sure Power Ltd**: electrical, solar, inverter, security, fire-safety, automation and
energy services in Onitsha, Anambra State, Nigeria.

It is a static site with a small, dependency-free build step, plus one serverless function for the
enquiry form. It is set up to deploy on **Vercel** with no extra configuration.

## Project structure

```
.
├── api/
│   └── contact.js          # POST /api/contact: emails form enquiries (Vercel serverless function)
├── public/                 # Copied as-is into the build
│   ├── assets/
│   │   ├── css/styles.css
│   │   ├── js/main.js      # Mobile nav + service pre-selection
│   │   ├── js/form.js      # Contact form submission
│   │   ├── images/
│   │   └── videos/
│   └── favicon.png
├── src/
│   ├── data/
│   │   ├── site.json       # Company details: phones, email, address, socials, nav
│   │   └── services.json   # The 15 service lines (services page + contact form dropdown)
│   ├── layouts/base.html   # <head>, SEO/Open Graph meta, page shell
│   ├── partials/           # header, footer, brand, brand-strip
│   └── pages/              # One file per page (front matter + <main> content)
├── scripts/build.mjs       # Builds src/ + public/ into dist/, generates sitemap.xml and robots.txt
├── legacy/hostinger/       # Old Hostinger/PHP version, kept for reference (not deployed)
├── vercel.json             # Build settings, clean URLs, security and cache headers
└── .env.example            # Environment variables for the contact form
```

## Common edits

| To change…                                 | Edit                                    |
| ------------------------------------------ | --------------------------------------- |
| Phone numbers, email, address, social links | `src/data/site.json`                    |
| Services (add, remove, reword)             | `src/data/services.json`                |
| Header / footer                            | `src/partials/header.html`, `footer.html` |
| Page content                               | `src/pages/<page>.html`                 |
| Styles                                     | `public/assets/css/styles.css`          |

Details changed in `site.json` and `services.json` update on every page when the site is rebuilt.

### Template syntax (used in `src/`)

| Syntax              | Meaning                                                        |
| ------------------- | -------------------------------------------------------------- |
| `{{site.email}}`    | Value from `site.json` (array items by index: `site.phones.0.tel`) |
| `{{page.title}}`    | Value from the page's front matter                             |
| `{{> header}}`      | Include `src/partials/header.html`                             |
| `{{@serviceCards}}` | Generated block (`serviceCards`, `serviceOptions`, `phoneLinks`, `socialLinks`, `navLinks`) |

Each page starts with front matter:

```
---
title: Services | G-Sure Power Ltd
description: Explore all 15 services from G-Sure Power Ltd…
nav: services          # which menu item to highlight (optional)
scripts: form          # extra scripts from /assets/js (optional, comma-separated)
noindex: true          # keep out of search engines and the sitemap (optional)
---
```

The build stops with a clear error if a page uses a value, partial or block that doesn't exist.

## Local development

Requires Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:3000, rebuilds on save, runs /api/contact locally
npm run build      # outputs to dist/
npm run dev:vercel # optional: Vercel's own local environment (asks you to log in to Vercel)
```

To test the contact form locally, copy `.env.example` to `.env.local` and configure either Resend or
SMTP. Run `npm run dev:vercel` so the `/api/contact` serverless function is available locally. Use
another port with `PORT=4000 npm run dev` for the static development server when the API is not needed.

## Deploying to Vercel

1. Push this folder to a GitHub, GitLab or Bitbucket repository.
2. In Vercel, select **Add New → Project** and import the repository. Leave the settings as they are:
   `vercel.json` already sets the build command (`npm run build`) and the output directory (`dist`).
3. Under **Settings → Environment Variables**, add the contact-form variables (see below).
4. Deploy. Then add `www.gsurepowerltd.com` under **Settings → Domains** and update the DNS records as
   Vercel instructs.

Or deploy from the terminal: `npx vercel` (preview) / `npx vercel --prod` (production).

### Contact form email

The form posts to `/api/contact`, which sends the enquiry through Resend when `RESEND_API_KEY` is set,
or through SMTP otherwise. The customer's email address is set as *Reply-To*, so the company can reply
to them directly.

Resend is recommended for Vercel deployments. Create an API key at <https://resend.com/api-keys> and
add it to the Vercel project's environment variables. For production sending, verify the domain in
Resend and set `MAIL_FROM` to an address on that domain. Until a domain is verified, the default
`onboarding@resend.dev` sender can only deliver to the email address used to create the Resend account.

| Variable     | Example                   | Notes                                       |
| ------------ | ------------------------- | ------------------------------------------- |
| `CONTACT_TO` | `gsurepowerltd@gmail.com` | Inbox that receives enquiries               |
| `RESEND_API_KEY` | `re_...`              | Resend API key; takes precedence over SMTP   |
| `MAIL_FROM`  | `website@gsurepowerltd.com` | Optional sender; required for a verified Resend domain |
| `SMTP_HOST`  | `smtp.gmail.com`          | `smtp.hostinger.com` for a Hostinger mailbox |
| `SMTP_PORT`  | `465`                     | 465 (SSL) or 587 (STARTTLS)                 |
| `SMTP_USER`  | `gsurepowerltd@gmail.com` | SMTP login                                  |
| `SMTP_PASS`  | `xxxx xxxx xxxx xxxx`     | For Gmail, use an **App password**          |
|             |                           | SMTP is used only when `RESEND_API_KEY` is not set |

**Gmail:** turn on 2-Step Verification for the account, then create an App password at
<https://myaccount.google.com/apppasswords> and use it as `SMTP_PASS`. Your normal password will not work.

If `CONTACT_TO` and a complete Resend or SMTP configuration are missing, the form tells visitors to call
or WhatsApp instead. Sending failures are logged by the Vercel function.

## What Vercel provides

- **Clean URLs:** `/about` instead of `/about.html`. Old `.html` links redirect automatically.
- **Custom 404:** `dist/404.html`.
- **Security headers and long-lived caching** for images and video. CSS and JS links are cache-busted on every build.
- **SEO:** a canonical URL, Open Graph tags, `LocalBusiness` structured data on the home page, and a sitemap
  that's regenerated on every build.

## SEO

Built in, on every page:

- A title and meta description in each page's front matter, written for local searches such as
  "solar installation Onitsha".
- A canonical URL, Open Graph and Twitter/X tags with a 1200×630 share image
  (`public/assets/images/og-image.jpg`), an Apple touch icon and a web manifest.
- Schema.org structured data: an `Electrician` business (address, phones, CAC number, area served, all 15
  services, social profiles), plus `WebSite`, page type and breadcrumbs.
- `width`/`height` on every image, so the layout doesn't shift as images load (a Core Web Vitals factor).
- `sitemap.xml` and `robots.txt`, regenerated on every build. The 404 page is `noindex`.

SEO settings live under `seo` in `src/data/site.json`.

### After launch

1. **Google Search Console:** add the property for `https://www.gsurepowerltd.com`. To verify it, choose the
   *HTML tag* method and paste only the `content` value into `seo.googleSiteVerification`, then redeploy.
   Then submit `https://www.gsurepowerltd.com/sitemap.xml`.
2. **Google Business Profile:** create or claim one for the Onitsha address, with the same name, address and
   phone number as the website. This has the biggest impact on local "near me" searches.
3. **One domain:** in Vercel → Domains, add both `gsurepowerltd.com` and `www.gsurepowerltd.com`, and set the
   bare domain to redirect to `www` (the canonical URLs use `www`).
4. Check structured data with <https://search.google.com/test/rich-results>, and share previews with
   <https://developers.facebook.com/tools/debug/>.

## Company information

G-SURE POWER LTD — CAC registration no. 9619160 — incorporated 17 June 2026 as a private company limited by
shares under the Companies and Allied Matters Act 2020.

Content rules kept from the original brief: only real, supplied photographs; no invented testimonials, project
values or client names; "Finger Smart Door Locks" (not a door bell).
