# Civil Engineer Portfolio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A modern, minimal, static, trilingual (el/en/bg) portfolio site for a civil engineer: who he is, what he does, his projects, and how to contact him.

**Architecture:** Next.js App Router with `output: 'export'`. All routes live under `app/[locale]/` and are generated statically for `el`, `en`, `bg`. UI strings come from `messages/*.json`, profile data from `content/profile/*.json`, and projects from per-language Markdown files in `content/projects/<slug>/`. Data loaders in `lib/` run at build time and fail the build when content is incomplete.

**Tech Stack:** Next.js (latest, App Router, TypeScript), Tailwind CSS, `gray-matter`, `remark` + `remark-html`, Vitest (unit tests), Playwright (pre-installed; e2e checks against the built `out/`).

**Spec:** `docs/superpowers/specs/2026-12-15-civil-engineer-portfolio-design.md`

## Global Constraints

- Locales are exactly `["el", "en", "bg"]`; the default is `el`. Any other locale segment is a 404 (`dynamicParams = false`).
- `next.config` sets `output: 'export'`, `trailingSlash: true` and `images: { unoptimized: true }`.
- Font: Inter via `next/font/google`, subsets `["latin", "greek", "cyrillic"]`.
- Visual direction: light, minimal, a single accent (deep blueprint blue, e.g. `#1E3A8A`), neutral greys, sparing fine grid and measurement-label details. Motion only respects `prefers-reduced-motion`.
- No runtime network dependencies: placeholder images are local SVGs in `public/`.
- Contact is links only: `mailto:`, `tel:`, LinkedIn, optional Viber/WhatsApp. No form.
- Placeholder name: "Γιώργος Παπαδόπουλος" / "Georgios Papadopoulos" / "Георгиос Пападопулос".
- Every UI string exists in all 3 message files, with identical key sets.
- Next.js 15+ `params` is a Promise: `await params` in pages and layouts.

## Review Focus

1. **Switching language on a project detail page** should land on the same project in the new language, not on the home page. The test goes in Task 2 (`switchLocalePath`).
2. **A project missing one language file** should fail the build with a message naming the slug and locale. The test goes in Task 4.
3. **An unknown locale (`/de/`) or unknown slug** should return a 404, not an empty page. The e2e check goes in Task 7.
4. **Long Greek and Bulgarian words on a 375px screen** should wrap without horizontal scroll. The e2e check goes in Task 7 (`scrollWidth <= innerWidth`).
5. **Lightbox keyboard use:** Esc closes it, arrow keys move between images, and focus returns to the clicked thumbnail. The e2e check goes in Task 7.

---

### Task 1: Scaffold project

**Files:**
- Create: the Next.js app in `/home/user` (`create-next-app` with TypeScript, Tailwind, ESLint, App Router, no `src/`, import alias `@/*`), `next.config.ts`, `vitest.config.ts`, `.gitignore`
- Test: `lib/__tests__/smoke.test.ts`

**Interfaces:**
- Produces: the npm scripts `dev`, `build`, `lint`, `test` (`vitest run`) and `typecheck` (`tsc --noEmit`)

- [ ] **Step 1:** `git init` in `/home/user`. Scaffold with `npx create-next-app@latest . --ts --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm` (the existing `docs/` folder is fine; if the CLI refuses a non-empty dir, scaffold in the scratchpad and move the files in).
- [ ] **Step 2:** Install `gray-matter remark remark-html` and dev deps `vitest`. Add the `test` and `typecheck` scripts. Set the `next.config` options from Global Constraints. In `vitest.config.ts`, set the alias `@` → the project root.
- [ ] **Step 3:** Write a smoke test asserting `1 + 1 === 2`, and remove the create-next-app demo content.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: the test passes and `out/index.html` exists.
- [ ] **Step 5:** Commit: `chore: scaffold Next.js static site` (include `docs/`).

### Task 2: i18n core, layout shell, header/footer

**Files:**
- Create: `lib/i18n.ts`, `messages/{el,en,bg}.json`, `app/page.tsx`, `app/[locale]/layout.tsx`, `app/[locale]/page.tsx` (stub), `components/Header.tsx`, `components/LanguageSwitcher.tsx` (client), `components/Footer.tsx`
- Delete: `app/layout.tsx` if the per-locale layout owns `<html lang>`. Otherwise keep a minimal root layout and set `lang` in `[locale]/layout`. Pick one; per-locale `<html>` is preferred.
- Test: `lib/__tests__/i18n.test.ts`

**Interfaces:**
- Produces:
  - `export const locales = ["el","en","bg"] as const; export type Locale = typeof locales[number]; export const defaultLocale: Locale = "el";`
  - `isLocale(x: string): x is Locale`
  - `getDictionary(locale: Locale): Dictionary`, where `Dictionary` is `typeof import("@/messages/en.json")`
  - `switchLocalePath(pathname: string, to: Locale): string`
  - `localeLabels: Record<Locale, string>` = `{ el: "ΕΛ", en: "EN", bg: "БГ" }`
- Message keys (at least): `nav.{about,services,projects,contact}`, `hero.{ctaProjects,ctaContact}`, `about.title`, `services.title`, `projects.{title,all,viewAll,featured,back,next,prev}`, `project.{year,location,client,role,category,gallery}`, `contact.{title,lead,email,phone,linkedin}`, `footer.rights`, `meta.{siteTitle,siteDescription}`

- [ ] **Step 1: Write failing tests**

```ts
expect(switchLocalePath("/el/projects/bridge-rehab/", "bg")).toBe("/bg/projects/bridge-rehab/");
expect(switchLocalePath("/en/", "el")).toBe("/el/");
expect(switchLocalePath("/", "en")).toBe("/en/");
expect(isLocale("de")).toBe(false);
// all message files have identical key sets (flatten keys, compare sorted arrays el vs en vs bg)
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement `lib/i18n.ts` and the three message files with real translations.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Build the shell.
  - `[locale]/layout.tsx`: `generateStaticParams` → the locales; `dynamicParams = false`; Inter font; `<html lang={locale}>`; Header + `{children}` + Footer.
  - `app/page.tsx`: a client redirect to `/el/` (`useEffect` + `router.replace`), plus a `<meta http-equiv="refresh">` fallback and a visible link.
  - Header: name as the home link; nav anchors `#about #services` pointing at `/${locale}/#…`; a projects link; LanguageSwitcher using `usePathname` + `switchLocalePath`, marking the current locale with `aria-current`. On mobile the nav collapses to a menu button.
  - Footer: contact links (filled in Task 3) and `© {year} {name}`.
- [ ] **Step 6:** Run `npm run build`. Expected: `out/el/index.html`, `out/en/index.html` and `out/bg/index.html` exist. Commit: `feat: i18n routing and layout shell`.

### Task 3: Profile content and home page sections

**Files:**
- Create: `content/profile/common.json`, `content/profile/{el,en,bg}.json`, `lib/profile.ts`, `components/{Hero,About,Services,Contact}.tsx`, `public/profile/portrait.svg`
- Modify: `app/[locale]/page.tsx`, `components/Footer.tsx`
- Test: `lib/__tests__/profile.test.ts`

**Interfaces:**
- Consumes: `Locale` from Task 2
- Produces: `getProfile(locale: Locale): Profile`

```ts
type Profile = {
  name: string; title: string; tagline: string; bio: string[]; // paragraphs
  facts: { value: string; label: string }[];                   // e.g. "15+", "years of experience"
  services: { title: string; description: string }[];          // 4–6
  location: string;
  email: string; phone: string; linkedin: string; whatsapp?: string; viber?: string; photo: string; // from common.json
};
```

- [ ] **Step 1: Write failing tests:** `getProfile("bg").name === "Георгиос Пападопулос"`; for each locale, `services.length` is between 4 and 6 and `facts.length === profile(el).facts.length`; `email` is the same in every locale.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement the loader (it merges `common.json` with the locale file and throws `Missing profile field <field> for <locale>` on an empty required field). Write the placeholder content in all 3 languages. Services: structural design, construction supervision, building permits & licensing, renovation & seismic retrofit, technical consulting/reports. Facts include licensed TEE membership.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Build the home page in order: Hero (`#top`) → About (`#about`) → Services (`#services`) → a featured-projects placeholder slot (filled in Task 5) → Contact (`#contact`). Apply the visual direction. Use the frontend-design skill for typography and composition. Contact shows large tappable links. Footer reuses the contact links.
- [ ] **Step 6:** Run `npm run build && npm run lint && npm run typecheck`. Expected: all pass. Commit: `feat: profile content and home sections`.

### Task 4: Project content loader and placeholder projects

**Files:**
- Create: `lib/projects.ts`, `content/projects/<slug>/{el,en,bg}.md` for 6 slugs: `residential-thessaloniki`, `bridge-rehab`, `industrial-warehouse`, `neoclassical-renovation`, `road-upgrade`, `school-seismic-retrofit`; `public/projects/<slug>/{cover,1,2,3}.svg`
- Test: `lib/__tests__/projects.test.ts`, fixtures under `lib/__tests__/fixtures/projects/`

**Interfaces:**
- Consumes: `Locale`, `locales`
- Produces:

```ts
type ProjectMeta = { slug: string; title: string; year: number; location: string; client: string;
  role: string; category: string; cover: string; gallery: string[]; featured: boolean; summary: string };
type Project = ProjectMeta & { html: string };
getAllProjects(locale: Locale, dir?: string): ProjectMeta[]   // sorted by year desc, then slug
getFeaturedProjects(locale: Locale, dir?: string): ProjectMeta[]
getProject(locale: Locale, slug: string, dir?: string): Promise<Project>
getProjectSlugs(dir?: string): string[]
getCategories(locale: Locale, dir?: string): string[]         // unique, in first-seen order
```

`dir` defaults to `content/projects` and exists only so tests can point at fixtures.

- [ ] **Step 1: Write failing tests** (against fixtures):

```ts
expect(getAllProjects("en", FIX).map(p => p.slug)).toEqual(["b-2024", "a-2021"]); // year desc
expect(getFeaturedProjects("en", FIX).every(p => p.featured)).toBe(true);
expect((await getProject("el", "a-2021", FIX)).html).toContain("<p>");
expect(() => getAllProjects("bg", FIX_MISSING)).toThrow(/a-2021.*bg/);   // missing bg.md
expect(() => getAllProjects("en", FIX_BADFM)).toThrow(/year/);           // missing frontmatter field
// real content: every slug has 3 locales and every cover/gallery path exists under public/
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement with `fs` + `gray-matter` + `remark().use(html)`. Validation covers every `ProjectMeta` field and all 3 locale files for each slug, and the error message names the slug, locale and field.
- [ ] **Step 4:** Write the 6 projects with believable text in el, en and bg (3–4 paragraphs each; 3–4 featured). Make the SVG placeholders: blueprint-style line drawings or tinted gradients with the project's category label.
- [ ] **Step 5:** Run `npm test`. Expected: PASS. Commit: `feat: project content loader and placeholder projects`.

### Task 5: Projects list page and featured projects on home

**Files:**
- Create: `app/[locale]/projects/page.tsx`, `components/ProjectCard.tsx`, `components/ProjectGrid.tsx` (client, category filter)
- Modify: `app/[locale]/page.tsx` (featured section `#projects`)

**Interfaces:**
- Consumes: `getAllProjects`, `getFeaturedProjects`, `getCategories`, `getDictionary`
- Produces: `<ProjectCard project={ProjectMeta} locale={Locale} />` and `<ProjectGrid projects={ProjectMeta[]} categories={string[]} allLabel={string} locale={Locale} />`

- [ ] **Step 1:** Build ProjectCard: cover, title, `category · year · location`, linking to `/${locale}/projects/${slug}/`. Build ProjectGrid: filter buttons (`aria-pressed`, "All" first) and a filtered grid. The home page shows the featured cards plus a "View all projects" link.
- [ ] **Step 2:** Run `npm run build && npm run lint && npm run typecheck`. Expected: pass, and `out/bg/projects/index.html` contains a Bulgarian project title.
- [ ] **Step 3:** Commit: `feat: projects list and featured projects`.

### Task 6: Project detail page with gallery lightbox

**Files:**
- Create: `app/[locale]/projects/[slug]/page.tsx`, `components/Gallery.tsx` (client)

**Interfaces:**
- Consumes: `getProject`, `getAllProjects`, `getProjectSlugs`, `getDictionary`, `getProfile`
- Produces: static routes for every locale × slug; `dynamicParams = false`

- [ ] **Step 1:** In the page: `generateStaticParams` returns locales × slugs. The layout runs back link → title → fact strip (year, location, client, role, category with measurement-label styling) → cover → `html` body (Tailwind typography or hand styles) → Gallery → prev/next (by `getAllProjects` order, wrapping around) → contact call to action linking to `/${locale}/#contact`.
- [ ] **Step 2:** In Gallery: thumbnails are buttons. The lightbox is a `<dialog>` or `role="dialog" aria-modal`. Esc closes it, ←/→ navigate, focus is trapped while open and returns to the triggering thumbnail on close, and the body scroll is locked.
- [ ] **Step 3:** Run `npm run build && npm run lint && npm run typecheck`. Expected: pass, and 18 detail pages exist (`find out -path '*projects/*/index.html' | wc -l` → 18).
- [ ] **Step 4:** Commit: `feat: project detail page with gallery`.

### Task 7: SEO, README, end-to-end verification

**Files:**
- Create: `app/sitemap.ts`, `app/robots.ts`, `lib/seo.ts`, `README.md`, `e2e/site.spec.mjs` (a plain Playwright script run with node; no `@playwright/test` install needed)
- Modify: `generateMetadata` in the `[locale]` layout, home, projects and detail pages

**Interfaces:**
- Produces: `siteUrl` (from `NEXT_PUBLIC_SITE_URL`, default `https://example.com`) and `alternates(path: string): Metadata["alternates"]`, which returns `canonical` + `languages` for el, en, bg and `x-default` → el

- [ ] **Step 1:** Add metadata: per-locale title and description from `meta.*` and the project summary; Open Graph with the cover image; `alternates`. The sitemap (`export const dynamic = "force-static"`) lists every locale × page. Robots allows all.
- [ ] **Step 2:** README: how to run it, how to edit the profile, how to add a project (copy a folder, write 3 `.md` files, add images), how to deploy (`npm run build` → upload `out/`; Vercel/Netlify settings), and `NEXT_PUBLIC_SITE_URL`.
- [ ] **Step 3:** Write the e2e script. It serves `out/` (`npx serve out -l 4173`, in the background) and checks:
  - `/el/`, `/en/` and `/bg/` render the localized name.
  - On `/el/projects/bridge-rehab/`, clicking БГ lands on `/bg/projects/bridge-rehab/`.
  - `/de/` and `/en/projects/nope/` return 404.
  - On every page at 375px, `document.documentElement.scrollWidth <= innerWidth`.
  - Lightbox: a click opens it, ArrowRight changes the image, Escape closes it, and the focused element is the original thumbnail.
  - The category filter reduces the number of cards.
  - It saves screenshots (deviceScaleFactor 2) of home and project pages at desktop and mobile sizes to the scratchpad.
- [ ] **Step 4:** Run `npm test && npm run lint && npm run typecheck && npm run build && node e2e/site.spec.mjs`. Expected: all pass. Review the screenshots by eye for Greek and Cyrillic rendering and visual polish, and fix anything found.
- [ ] **Step 5:** Commit: `feat: SEO, README and e2e checks`.

---

## Change 1 tasks (spec "Change 1"). Execution order: 8, 9, then 5, 6, 7.

### Task 8: Hero blueprint-to-house animation

**Files:**
- Create: `components/HeroHouse.tsx` (client), `lib/motion.ts`
- Modify: `components/Hero.tsx`, `app/globals.css`, `messages/*.json` (`hero.replay`, `hero.drawingAlt`)
- Test: `lib/__tests__/motion.test.ts`

**Interfaces:**
- Produces: `prefersReducedMotion(): boolean` (SSR-safe, false on the server); `<HeroHouse replayLabel={string} alt={string} />`

- [ ] **Step 1:** Test `prefersReducedMotion()` returns false when `window` is undefined, and true when `matchMedia` reports `reduce`. Run it and see it fail, then implement and see it pass.
- [ ] **Step 2:** Build HeroHouse as an inline SVG (viewBox 800×600) with these phases, driven by CSS classes on a `data-phase` attribute: `sheet` → `draw` (stroke-dashoffset via `pathLength=1`) → `build` (a clip-path rect sweeping 0→100% width over the colour layer) → `done`. Under reduced motion, render with `done` immediately. Replay resets the phase.
- [ ] **Step 3:** Hero becomes two columns at lg (text 6/12, drawing 6/12); on mobile the drawing goes under the text.
- [ ] **Step 4:** `npm test && npm run build && npm run lint && npm run typecheck` all pass. Take Playwright screenshots at 300ms, 2s and 5s, plus one with reduced motion, and check by eye that the drawing ends as a coloured house. Commit.

### Task 9: Scroll animations and depth

**Files:**
- Create: `components/Reveal.tsx` (client), `components/CountUp.tsx` (client), `lib/count.ts`
- Modify: `components/{About,Services,Section,Hero}.tsx`, `app/globals.css`
- Test: `lib/__tests__/count.test.ts`

**Interfaces:**
- Produces: `parseCount(s: string): { value: number; prefix: string; suffix: string } | null`; `<Reveal as? delay? className?>`, which adds `data-revealed` once in view (IntersectionObserver, threshold 0.15, unobserves after the first reveal; reveals immediately under reduced motion or with no IntersectionObserver); `<CountUp text={string} />`, which animates when `parseCount` succeeds and otherwise renders the text.
- CSS: `.reveal` (fade and rise 24px), `.reveal-line` (scaleX 0→1), `.reveal-blueprint` (the image starts behind a blueprint overlay that wipes away), all keyed on `[data-revealed]`. The stagger is set with a `--d` custom property. With JS off, content stays visible (hidden styles only apply under `html.js`).

- [ ] **Step 1:** Tests: `parseCount("60+")` → `{value:60,prefix:"",suffix:"+"}`; `parseCount("15")` → value 15; `parseCount("TEE")` and `parseCount("КИИП")` → null. Run them and see them fail, then implement and see them pass.
- [ ] **Step 2:** Build Reveal and CountUp. Add `html.js` via an inline script in the layout. Apply them to section headings, bio paragraphs, fact cells (with CountUp), service rows (with a line draw), and the contact heading. Add a hero grid parallax (a translateY tied to scroll, rAF, disabled under reduced motion). Add the paper texture (an SVG noise data-URI at low opacity) and alternate section tones (About on concrete, Services on paper).
- [ ] **Step 3:** Run `npm test && npm run build && npm run lint && npm run typecheck`. Screenshot a scrolled page and check that the content is visible after scrolling and nothing is stuck hidden. Commit.

Task 5 uses `.reveal-blueprint` on project card images, and Task 7's e2e adds a check: after scrolling to the bottom, every `.reveal` element has `data-revealed`.
