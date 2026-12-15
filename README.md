# Civil engineer portfolio

A static website in Greek, English and Bulgarian, built with Next.js. It shows who he is, what he does, his projects, and how to get in touch. All the text and images are placeholders, meant to be replaced.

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
| Name, title, tagline, bio, facts, services | `content/profile/el.json`, `en.json`, `bg.json` |
| Email, phone, LinkedIn, WhatsApp, Viber, portrait | `content/profile/common.json` (shared by all languages) |
| Portrait image | `public/profile/` (then update `photo` in `common.json`) |
| Buttons, menu and labels | `messages/el.json`, `en.json`, `bg.json` |
| Logo | `components/Logo.tsx` (vector, traced from the supplied artwork); files in `public/brand/` |

Leave out `whatsapp` or `viber` in `common.json` to hide them.

## Add a project

1. Copy one of the folders in `content/projects/`, for example `content/projects/bridge-rehab/`, and give it a new name. The folder name becomes the address: `/en/projects/<folder-name>/`.
2. Edit its three files, `el.md`, `en.md` and `bg.md`. The part between the `---` lines holds the facts; the text below it is the description.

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

   `year`, `cover`, `gallery` and `featured` must be the same in all three languages. Projects in the same category must use exactly the same category text in a given language, or the filter shows them as separate categories.
3. Put the images in `public/projects/<folder-name>/`. Landscape photos at about 1600×1067 px (3:2) work best. Use JPG for photos.

If a language file or a field is missing, `npm run build` stops and names the project, language and field.

## Publish

The site is plain static files in `out/` after `npm run build`.

- **Vercel or Netlify:** connect the repository; build command `npm run build`, output folder `out`.
- **Any web host:** upload the contents of `out/`. Set the host to serve `404.html` for unknown addresses.

Set the site's real address before building, so search engines and link previews get the right links:

```bash
NEXT_PUBLIC_SITE_URL=https://www.your-domain.gr npm run build
```

## How it's built

- `app/[locale]/` holds the pages, generated for `el`, `en` and `bg`. `/` redirects to `/el/`.
- `lib/projects.ts` reads and checks the project files; `lib/profile.ts` reads the profile; `lib/i18n.ts` handles the languages and the language switcher.
- The hero is a live three.js model that builds itself: plan, concrete frame, walls, roof. The house's dimensions and colours sit at the top of `components/hero3d/house.ts`, and the build timing is in `lib/build-timeline.ts`. When a browser can't show 3D, the flat drawing from `components/HeroHouse.tsx` shows instead.
- `components/Reveal.tsx` and the `.reveal-*` styles run the scroll animations. Visitors who turned off animations in their system settings see everything at once.
