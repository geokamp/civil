# Civil engineer portfolio

A static website in Greek and English, built with Next.js. It shows who he is, what he does, his projects, and how to get in touch. All the text and images are placeholders, meant to be replaced.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000 → redirects to /el/
```

Checks:

```bash
npm test             # content and helper tests
npm run lint && npm run typecheck
npm run build        # writes the static site to out/
npm run e2e          # browser checks against out/ (uses the installed Playwright)
```

## Change the content

All the text lives in `content/` and `messages/`, so you never need to edit the page code.

| What | Where |
|------|-------|
| Name, title, tagline, bio, facts, services | `content/profile/el.json`, `en.json` |
| Email, phone, LinkedIn, WhatsApp, Viber, portrait | `content/profile/common.json` (shared by all languages) |
| Portrait image | `public/profile/` (then update `photo` in `common.json`) |
| Buttons, menu and labels | `messages/el.json`, `en.json` |
| Logo | `components/Logo.tsx` (vector, traced from the supplied artwork); files in `public/brand/` |

Leave out `whatsapp` or `viber` in `common.json` to hide them.

## Add a project

1. Copy one of the folders in `content/projects/`, for example `content/projects/bridge-rehab/`, and give it a new name. The folder name becomes the address: `/en/projects/<folder-name>/`.
2. Edit its two files, `el.md` and `en.md`. The part between the `---` lines holds the facts; the text below it is the description.

   ```yaml
   title: "Pedestrian bridge rehabilitation in Serres"
   year: 2023
   location: "Serres"
   client: "Municipality of Serres"
   role: "Rehabilitation design"
   category: "Infrastructure"
   cover: /projects/bridge-rehab/cover.jpg
   gallery:
     - /projects/bridge-rehab/1.jpg
     - /projects/bridge-rehab/2.jpg
   featured: true        # shown on the home page (3–4 projects look best)
   summary: "One sentence shown under the title."
   ```

   `year`, `cover`, `gallery` and `featured` must be the same in both languages. `cover` and gallery entries can be local paths under `public/projects/` or direct image URLs (not webpage URLs). Projects in the same category must use exactly the same category text in a given language, or the filter shows them as separate categories.
3. Put the images in `public/projects/<folder-name>/`. Landscape photos at about 1600×1067 px (3:2) work best. Use JPG for photos.

If a language file or a field is missing, `npm run build` stops and names the project, language and field.

## Publish

The site is plain static files in `out/` after `npm run build`.

- **Vercel or Netlify:** connect the repository; build command `npm run build`, output folder `out`.
- **Any web host:** upload the contents of `out/`. Set the host to serve `404.html` for unknown addresses.
- On a custom host, cache `/_next/static/` for a year (its file names change with every build) and turn on HTTPS.

Set the site's real address before building, so search engines and link previews get the right links:

```bash
NEXT_PUBLIC_SITE_URL=https://www.your-domain.gr npm run build
```

## How it's built

- `app/[locale]/` holds the pages, generated for `el` and `en`. `/` redirects to `/el/`.
- `lib/projects.ts` reads and checks the project files; `lib/profile.ts` reads the profile; `lib/i18n.ts` handles the languages and the language switcher.
- The hero is a live three.js model of a two-storey house on a corner plot that builds itself: plan, concrete frame, walls, then the two tiled mono-pitch roofs (tall block and back wing) and white balcony frames, glazing and railings, and finally the plot (wall and railing, lawn, patio, trees, pavement and road). The house's dimensions and colours sit at the top of `components/hero3d/house.ts`; its render, roof tiles, asphalt, timber and lawn are drawn in code in `components/hero3d/textures.ts` (no image files); the sky, lighting and camera are in `components/hero3d/scene.ts`, and the build timing is in `lib/build-timeline.ts`. When a browser can't show 3D, the flat drawing from `components/HeroHouse.tsx` shows instead.
- Link previews (the picture shown when the site is shared on Facebook, LinkedIn or Viber) are drawn at build time from the profile and project texts: `lib/og.tsx` draws them, and each page's image is its `og.png` (for example `/el/og.png`). The iPhone home-screen icon (`app/apple-touch-icon.png/`) and `app/favicon.ico` come from the logo in `app/icon.svg`; if the logo changes, regenerate `favicon.ico` too.
- `components/Reveal.tsx` and the `.reveal-*` styles run the scroll animations. Visitors who turned off animations in their system settings see everything at once.
