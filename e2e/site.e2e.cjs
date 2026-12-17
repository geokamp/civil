// End-to-end checks against the static build in out/.
// Run: npm run build && npm run e2e   (uses the machine's Playwright install)
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { execSync } = require("node:child_process");

function loadPlaywright() {
  try {
    return require("playwright");
  } catch {
    const root = execSync("npm root -g").toString().trim();
    return require(path.join(root, "playwright"));
  }
}
const { chromium } = loadPlaywright();

const OUT = path.join(__dirname, "..", "out");
const PORT = 4321;
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.E2E_SHOTS || "";
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain", ".xml": "application/xml", ".png": "image/png" };

// Minimal static host: /x/ → /x/index.html, unknown → 404.html with status 404 (as Netlify/Vercel do).
function serve() {
  return http
    .createServer((req, res) => {
      const url = decodeURIComponent(req.url.split("?")[0]);
      let file = path.join(OUT, url.endsWith("/") ? url + "index.html" : url);
      if (!file.startsWith(OUT)) file = "";
      if (file && fs.existsSync(file) && fs.statSync(file).isFile()) {
        res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
        return fs.createReadStream(file).pipe(res);
      }
      res.writeHead(404, { "content-type": types[".html"] });
      fs.createReadStream(path.join(OUT, "404.html")).pipe(res);
    })
    .listen(PORT);
}

const results = [];
let current = "";
async function check(name, fn) {
  current = name;
  try {
    await fn();
    results.push(["PASS", name]);
  } catch (e) {
    results.push(["FAIL", name, e.message]);
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// Distinct colours in an element screenshot, counted in the page (no PNG lib needed).
async function distinctColours(page, locator) {
  const b64 = (await locator.screenshot()).toString("base64");
  return page.evaluate(async (b64) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const c = new OffscreenCanvas(img.width, img.height);
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    const set = new Set();
    for (let i = 0; i < d.length; i += 16) set.add(((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3));
    return set.size;
  }, b64);
}
const panel = (p) => p.locator("[data-hero-model]");
// Colour make-up of the hero panel: how blue its top band is, and the share of garden-green pixels.
async function panelPalette(page) {
  const b64 = (await panel(page).screenshot()).toString("base64");
  return page.evaluate(async (b64) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const c = new OffscreenCanvas(img.width, img.height);
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    let blue = 0, n = 0, green = 0, all = 0;
    const band = Math.floor(img.height * 0.08) * img.width * 4;
    for (let i = 0; i < d.length; i += 16) {
      const [r, gr, b] = [d[i], d[i + 1], d[i + 2]];
      if (i < band) { blue += b - r; n++; }
      if (gr > r + 12 && gr > b + 6) green++;
      all++;
    }
    return { skyBlue: blue / n, green: green / all };
  }, b64);
}
// Summed colour difference of sampled pixels between two PNG screenshots (base64), computed in the page.
async function pixelDiff(page, a64, b64) {
  return page.evaluate(async ([a64, b64]) => {
    const load = async (b) => {
      const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b}`)).blob());
      const c = new OffscreenCanvas(img.width, img.height);
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      return g.getImageData(0, 0, img.width, img.height).data;
    };
    const [a, b] = [await load(a64), await load(b64)];
    let n = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i += 16) {
      n += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    }
    return n;
  }, [a64, b64]);
}
const shot = async (p) => (await panel(p).screenshot()).toString("base64");
async function waitAttr(p, name, value, timeout = 10000) {
  await p.waitForSelector(`[data-hero-model][${name}="${value}"]`, { timeout });
}
function getText(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (c) => (body += c));
      res.on("end", () => resolve(body));
    }).on("error", reject);
  });
}
function getBytes(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      const parts = [];
      res.on("data", (c) => parts.push(c));
      res.on("end", () => resolve({ status: res.statusCode, type: res.headers["content-type"] || "", body: Buffer.concat(parts) }));
    }).on("error", reject);
  });
}
// Width and height from a PNG header (IHDR), or null when the bytes are not a PNG.
function pngSize(buf) {
  if (buf.length < 24 || buf.toString("ascii", 1, 4) !== "PNG") return null;
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
}
// The lazily loaded chunk that holds three.js (found on disk in the build output).
function threeChunks() {
  const dir = path.join(OUT, "_next", "static", "chunks");
  const all = [];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : all.push(path.join(d, e.name))));
  walk(dir);
  return all.filter((f) => f.endsWith(".js") && fs.readFileSync(f, "utf8").includes("isWebGLRenderer")).map((f) => path.basename(f));
}

const names = { el: "Γιώργος", en: "Georgios" };
const pages = ["/el/", "/en/", "/el/projects/", "/en/projects/", "/en/projects/bridge-rehab/", "/el/projects/school-seismic-retrofit/"];

(async () => {
  const server = serve();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`[${current}] ${page.url()}: ${e.message.slice(0, 120)}`));

  for (const [l, n] of Object.entries(names)) {
    await check(`/${l}/ shows the localized name`, async () => {
      await page.goto(`${BASE}/${l}/`);
      assert((await page.locator("h1").innerText()).includes(n), `h1 lacks ${n}`);
    });
  }

  await check("root redirects to /el/", async () => {
    await page.goto(`${BASE}/`);
    await page.waitForURL(`${BASE}/el/`, { timeout: 5000 });
  });

  await check("switching language on a project page keeps the project", async () => {
    await page.goto(`${BASE}/el/projects/bridge-rehab/`);
    await page.locator('header a[hreflang="en"]').first().click();
    await page.waitForURL(`${BASE}/en/projects/bridge-rehab/`, { timeout: 5000 });
  });

  await check("headings and text use IBM Plex Sans, with Greek glyphs loaded", async () => {
    await page.goto(`${BASE}/el/`);
    await page.evaluate(() => document.fonts.ready);
    const fams = await page.evaluate(() => ["h1", "p", "nav a"].map((q) => getComputedStyle(document.querySelector(q)).fontFamily));
    for (const f of fams) assert(/IBM Plex Sans/i.test(f), `font-family: ${f}`);
    const loaded = await page.evaluate(async () => {
      await document.fonts.load('500 40px "IBM Plex Sans"', "Γιώργος");
      return [...document.fonts].some((f) => /IBM Plex Sans/i.test(f.family) && f.status === "loaded");
    });
    assert(loaded, "IBM Plex Sans did not load");
  });

  // Sections whose name runs bottom to top beside the content, drifting at its own speed.
  const wordSections = [
    { id: "about", el: "Σχετικά", en: "About" },
    { id: "services", el: "Υπηρεσίες", en: "Services" },
  ];
  // Distance between a section's vertical word and the section's top edge, with the section at a given spot on screen.
  async function wordOffset(p, id, sectionTopAt, settle = 150) {
    await p.evaluate(([id, at]) => {
      const s = document.getElementById(id);
      window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY - at, behavior: "instant" });
    }, [id, sectionTopAt]);
    await p.waitForTimeout(settle);
    const measure = () => p.evaluate((id) => {
      const w = document.querySelector(`#${id} [data-vertical-word]`).getBoundingClientRect().top;
      const top = document.getElementById(id).getBoundingClientRect().top;
      return w - top;
    }, id);
    // With a settle time, keep measuring until the title's fade-up has finished (position steady for 300 ms).
    let v = await measure();
    for (let i = 0; settle > 150 && i < 20; i++) {
      await p.waitForTimeout(300);
      const next = await measure();
      if (Math.abs(next - v) < 0.5) break;
      v = next;
    }
    return v;
  }

  for (const sec of wordSections) {
    await check(`${sec.id}: the word ${sec.el} is the section's only heading, reading bottom to top`, async () => {
      await page.goto(`${BASE}/el/`);
      const hs = page.locator(`#${sec.id} h2`);
      assert((await hs.count()) === 1, `${await hs.count()} h2 headings`);
      assert((await hs.textContent()).trim() === sec.el, `heading: ${await hs.textContent()}`);
      const w = page.locator(`#${sec.id} [data-vertical-word]`);
      assert((await w.count()) === 1, "no vertical word");
      assert((await w.getAttribute("aria-hidden")) === null, "heading hidden from screen readers");
      await w.scrollIntoViewIfNeeded();
      const box = await w.locator("[data-word-text]").boundingBox();
      assert(box && box.height > box.width * 2.5, `not vertical: ${JSON.stringify(box)}`);
      // Bottom to top: the first letter sits lower on screen than the last.
      const [first, last] = await w.evaluate((el) => {
        const node = el.querySelector("[data-word-text]").firstChild;
        const r = document.createRange();
        r.setStart(node, 0); r.setEnd(node, 1);
        const a = r.getBoundingClientRect().top;
        r.setStart(node, node.length - 1); r.setEnd(node, node.length);
        return [a, r.getBoundingClientRect().top];
      });
      assert(first > last, `first letter at ${first}, last at ${last}`);
      await page.goto(`${BASE}/en/`);
      assert((await page.locator(`#${sec.id} h2`).textContent()).trim() === sec.en, "English heading");
    });

    await check(`${sec.id}: on a phone the word is a normal, still section title`, async () => {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const p = await c.newPage();
      await p.goto(`${BASE}/el/`);
      const t = p.locator(`#${sec.id} [data-word-text]`);
      await t.scrollIntoViewIfNeeded();
      assert(await t.isVisible(), "title not shown on a phone");
      const box = await t.boundingBox();
      assert(box.width > box.height, `not horizontal: ${JSON.stringify(box)}`);
      // Wait out the title's fade-up (it replays when the title comes back into view).
      const a = await wordOffset(p, sec.id, 600, 1200);
      const b = await wordOffset(p, sec.id, 0, 1200);
      assert(Math.abs(a - b) < 1, `moved ${Math.abs(a - b).toFixed(1)}px on a phone`);
      await c.close();
    });

    await check(`${sec.id}: the vertical word moves at its own speed while scrolling`, async () => {
      await page.goto(`${BASE}/el/`);
      const a = await wordOffset(page, sec.id, 700);
      const b = await wordOffset(page, sec.id, 0);
      assert(Math.abs(a - b) > 40, `moved ${Math.abs(a - b).toFixed(1)}px relative to the heading`);
    });

    await check(`${sec.id}: the section clips the word so it never covers the next one`, async () => {
      await page.goto(`${BASE}/el/`);
      const o = await page.evaluate((id) => getComputedStyle(document.getElementById(id)).overflowY, sec.id);
      assert(o === "hidden" || o === "clip", `overflow-y: ${o}`);
    });
  }

  await check("vertical words still move after navigating from the projects page", async () => {
    await page.goto(`${BASE}/el/projects/`);
    await page.locator('header a[href="/el/#services"]').first().click();
    await page.waitForURL(/\/el\/(#services)?$/);
    for (const sec of wordSections) {
      await page.waitForSelector(`#${sec.id} [data-vertical-word]`);
      const a = await wordOffset(page, sec.id, 700);
      const b = await wordOffset(page, sec.id, 0);
      assert(Math.abs(a - b) > 40, `${sec.id} moved ${Math.abs(a - b).toFixed(1)}px relative to the heading`);
    }
  });

  await check("header marks the section in view as active", async () => {
    await page.goto(`${BASE}/en/`);
    await page.waitForTimeout(500);
    const active = () =>
      page.$$eval("header nav[data-section-nav] a[aria-current]", (as) => as.map((a) => a.getAttribute("href")).join(","));
    assert((await active()) === "", `at the top: ${await active()}`);
    for (const id of ["about", "services", "projects"]) {
      await page.evaluate((id) => {
        const el = document.getElementById(id);
        window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 100);
      }, id);
      const want = id === "projects" ? "/en/projects/" : `/en/#${id}`;
      await page.waitForFunction((w) => [...document.querySelectorAll("header nav[data-section-nav] a[aria-current]")].map((a) => a.getAttribute("href")).join(",") === w, want, { timeout: 3000 }).catch(() => {});
      assert((await active()) === want, `${id}: active is "${await active()}"`);
    }
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(400);
    assert((await active()) === "/en/#contact", `bottom: active is "${await active()}"`);
    const cls = await page.locator('header nav[data-section-nav] a[aria-current]').evaluate((a) => getComputedStyle(a).color);
    const idle = await page.locator('header nav[data-section-nav] a:not([aria-current])').first().evaluate((a) => getComputedStyle(a).color);
    assert(cls !== idle, "active link looks the same as the others");
    await page.goto(`${BASE}/en/projects/`);
    await page.waitForTimeout(300);
    assert((await page.locator('header nav a[aria-current="page"]').getAttribute("href")) === "/en/projects/", "projects page not marked");
  });

  await check("language switcher offers Greek and English only", async () => {
    await page.goto(`${BASE}/en/`);
    const langs = await page.locator("header a[hreflang]").evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("hreflang")))].sort());
    assert(JSON.stringify(langs) === '["el","en"]', `languages: ${langs}`);
    const html = await page.content();
    assert(!/[\u0400-\u04FF]/.test(html), "Cyrillic text on the page");
  });

  for (const url of pages) {
    await check(`${url} has a 1200x630 PNG link preview, site name and language`, async () => {
      await page.goto(BASE + url);
      const meta = (prop) => page.locator(`meta[property="${prop}"], meta[name="${prop}"]`).first().getAttribute("content", { timeout: 2000 }).catch(() => null);
      const img = await meta("og:image");
      assert(img, "no og:image");
      const local = BASE + new URL(img).pathname;
      const r = await getBytes(local);
      assert(r.status === 200, `og:image ${new URL(img).pathname} → ${r.status}`);
      const size = pngSize(r.body);
      assert(size && size[0] === 1200 && size[1] === 630, `og:image is not a 1200x630 PNG (${size})`);
      assert(await meta("og:site_name"), "no og:site_name");
      assert(await meta("og:locale"), "no og:locale");
      assert((await meta("twitter:card")) === "summary_large_image", "no large twitter card");
    });
  }

  await check("project link previews differ per project", async () => {
    const imgs = [];
    for (const url of ["/en/projects/bridge-rehab/", "/en/projects/school-seismic-retrofit/"]) {
      await page.goto(BASE + url);
      imgs.push(await page.locator('meta[property="og:image"]').getAttribute("content"));
    }
    assert(imgs[0] && imgs[0] !== imgs[1], `same image: ${imgs}`);
  });

  await check("404 page and root redirect have a title", async () => {
    for (const url of ["/nope/", "/"]) {
      const html = await getText(BASE + url);
      assert(/<title>[^<]+<\/title>/.test(html), `${url} has no <title>`);
    }
  });

  await check("home-screen icon for iPhone is a PNG", async () => {
    await page.goto(`${BASE}/en/`);
    const href = await page.locator('link[rel="apple-touch-icon"]').first().getAttribute("href", { timeout: 2000 }).catch(() => null);
    assert(href, "no apple-touch-icon link");
    const r = await getBytes(BASE + new URL(href, BASE).pathname);
    const size = pngSize(r.body);
    assert(r.status === 200 && size && size[0] === 180 && size[1] === 180, `apple icon: ${r.status} ${size}`);
  });

  await check("/favicon.ico exists", async () => {
    const r = await getBytes(`${BASE}/favicon.ico`);
    assert(r.status === 200 && r.body.length > 0, `status ${r.status}`);
  });

  for (const url of pages) {
    await check(`${url} headings do not skip a level`, async () => {
      await page.goto(BASE + url);
      const levels = await page.locator("h1, h2, h3, h4, h5, h6").evaluateAll((hs) => hs.map((h) => Number(h.tagName[1])));
      for (let i = 1; i < levels.length; i++) assert(levels[i] - levels[i - 1] <= 1, `levels ${levels.join(",")}`);
    });
  }

  await check("3D code loads only after the page has finished loading", async () => {
    const chunks = threeChunks();
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await c.newPage();
    // Hold back the fonts and images so the page's load event comes late.
    await p.route(/\.(woff2|svg)$/, async (r) => { await new Promise((res) => setTimeout(res, 1500)); await r.continue(); });
    let chunkAt = 0;
    p.on("request", (r) => { if (!chunkAt && chunks.some((n) => r.url().endsWith(n))) chunkAt = Date.now(); });
    await p.addInitScript(() => addEventListener("load", () => (window.__loadAt = Date.now())));
    await p.goto(`${BASE}/en/`);
    await waitAttr(p, "data-hero-model", "3d", 15000);
    const loadAt = await p.evaluate(() => window.__loadAt);
    assert(chunkAt && loadAt && chunkAt >= loadAt, `3D requested ${loadAt - chunkAt} ms before load`);
    await c.close();
  });

  for (const bad of ["/de/", "/bg/", "/bg/projects/bridge-rehab/", "/en/projects/nope/"]) {
    await check(`${bad} returns 404`, async () => {
      const r = await page.goto(BASE + bad);
      assert(r.status() === 404, `status ${r.status()}`);
      assert((await page.content()).includes("404"), "404 page not shown");
    });
  }

  await check("category filter reduces the cards", async () => {
    await page.goto(`${BASE}/en/projects/`);
    const all = await page.locator("[data-project-card]").count();
    await page.getByRole("button", { name: "Infrastructure" }).click();
    const some = await page.locator("[data-project-card]").count();
    assert(all === 6 && some === 2, `cards ${all} → ${some}`);
  });

  await check("lightbox: open, arrow, escape, focus returns", async () => {
    await page.goto(`${BASE}/en/projects/bridge-rehab/`);
    const thumb = page.locator("[data-gallery-thumb]").nth(0);
    await thumb.scrollIntoViewIfNeeded();
    await thumb.click();
    const a = await page.locator("[data-gallery-image]").getAttribute("src");
    await page.keyboard.press("ArrowRight");
    const b = await page.locator("[data-gallery-image]").getAttribute("src");
    assert(a !== b, "arrow did not change image");
    await page.keyboard.press("Escape");
    assert(!(await page.evaluate(() => document.querySelector("dialog").open)), "dialog still open");
    assert(await thumb.evaluate((el) => el === document.activeElement), "focus not returned");
  });

  await check("every reveal is shown when it is in view", async () => {
    for (const p of ["/en/", "/en/projects/", "/en/projects/bridge-rehab/"]) {
      await page.goto(BASE + p);
      const n = await page.locator("[class*='reveal-']").count();
      const hidden = [];
      for (let i = 0; i < n; i++) {
        const el = page.locator("[class*='reveal-']").nth(i);
        await el.evaluate((e) => e.scrollIntoView({ block: "center" }));
        try {
          await page.waitForFunction((e) => e.hasAttribute("data-revealed"), await el.elementHandle(), { timeout: 2000 });
        } catch {
          hidden.push(i);
        }
      }
      assert(hidden.length === 0, `${p}: reveals ${hidden.join(",")} stayed hidden`);
    }
  });

  await check("scroll reveals play again when scrolled back into view", async () => {
    await page.goto(`${BASE}/en/`);
    const el = page.locator("#services [class*='reveal-']").first();
    await el.scrollIntoViewIfNeeded();
    await page.waitForFunction((e) => e.hasAttribute("data-revealed"), await el.elementHandle(), { timeout: 3000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForFunction((e) => !e.hasAttribute("data-revealed"), await el.elementHandle(), { timeout: 3000 });
    await el.scrollIntoViewIfNeeded();
    await page.waitForFunction((e) => e.hasAttribute("data-revealed"), await el.elementHandle(), { timeout: 3000 });
  });

  await check("counters count again when scrolled back into view", async () => {
    await page.goto(`${BASE}/en/`);
    const counter = page.locator("#about dl .tabular-nums").first();
    await counter.scrollIntoViewIfNeeded();
    await page.waitForTimeout(2000);
    const final = await counter.textContent();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    await counter.scrollIntoViewIfNeeded();
    const seen = [];
    for (let i = 0; i < 15; i++) {
      seen.push(await counter.textContent());
      await page.waitForTimeout(60);
    }
    assert(seen.some((t) => t !== final), `stayed at ${final}: ${seen.join(" ")}`);
    await page.waitForTimeout(1500);
    assert((await counter.textContent()) === final, "did not finish at the final value");
  });

  await check("hero shows the blueprint sheet before 3D loads", async () => {
    const html = await getText(`${BASE}/en/`);
    assert(html.includes('data-hero-model="loading"'), "no loading state in static HTML");
    const i = html.indexOf("data-hero-model");
    assert(html.slice(i, i + 4000).includes("<svg"), "no blueprint sheet in the panel");
    assert(!html.includes("<canvas"), "canvas in static HTML");
  });

  await check("hero 3D model renders and finishes building", async () => {
    await page.goto(`${BASE}/en/`);
    await waitAttr(page, "data-hero-model", "3d");
    await page.waitForTimeout(2500);
    const n = await distinctColours(page, panel(page));
    assert(n > 40, `only ${n} colours`);
    await waitAttr(page, "data-build", "done", 9000);
  });

  await check("hero: soft sky above the house, and a garden once it is built", async () => {
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await c.newPage();
    await p.goto(`${BASE}/en/`);
    await waitAttr(p, "data-hero-model", "3d");
    const early = await panelPalette(p);
    assert(early.green < 0.002, `garden before the build: ${(early.green * 100).toFixed(2)}% green`);
    await waitAttr(p, "data-build", "done", 12000);
    const done = await panelPalette(p);
    assert(done.skyBlue > 8, `sky not blue: ${done.skyBlue.toFixed(1)}`);
    assert(done.green > 0.02, `no garden: ${(done.green * 100).toFixed(2)}% green`);
    await c.close();
  });

  await check("hero model turns after the build", async () => {
    await waitAttr(page, "data-build", "done", 9000);
    const a = await shot(page);
    await page.waitForTimeout(1500);
    assert(a !== (await shot(page)), "model did not move");
  });

  await check("scroll animations keep working after a language switch", async () => {
    await page.goto(`${BASE}/el/`);
    await page.locator('header a[hreflang="en"]').first().click();
    await page.waitForURL(`${BASE}/en/`, { timeout: 5000 });
    await page.waitForTimeout(500);
    assert(await page.evaluate(() => document.documentElement.classList.contains("js")), "html.js lost after switch");
  });

  await check("content becomes visible when the scripts fail to load", async () => {
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx2.route("**/_next/static/**/*.js", (r) => r.abort());
    const q = await ctx2.newPage();
    await q.goto(`${BASE}/en/projects/bridge-rehab/`);
    await q.waitForTimeout(5500);
    const op = await q.locator("h1").evaluate((el) => {
      let o = 1;
      for (let n = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
      return o;
    });
    assert(op > 0.99, `h1 opacity ${op}`);
    await ctx2.close();
  });

  await check("lightbox closes when clicking the dark area", async () => {
    await page.goto(`${BASE}/en/projects/bridge-rehab/`);
    const thumb = page.locator("[data-gallery-thumb]").nth(0);
    await thumb.scrollIntoViewIfNeeded();
    await thumb.click();
    await page.mouse.click(12, 790);
    await page.waitForTimeout(150);
    assert(!(await page.evaluate(() => document.querySelector("dialog").open)), "dialog still open");
  });

  await check("no block elements inside buttons", async () => {
    for (const p of ["/en/", "/en/projects/bridge-rehab/"]) {
      await page.goto(BASE + p);
      const n = await page.evaluate(() => document.querySelectorAll("button div, button p, button h3").length);
      assert(n === 0, `${p}: ${n}`);
    }
  });

  await check("counters never show the final number before counting", async () => {
    await page.goto(`${BASE}/en/`);
    await page.waitForTimeout(300);
    const first = await page.evaluate(async () => {
      const dd = document.querySelectorAll("#about dd")[1];
      const vis = (el) => { let o = 1; for (let n = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o; };
      // Bring the counter just below the fold, then scroll it in slowly, as a reader would.
      window.scrollTo(0, dd.getBoundingClientRect().top + window.scrollY - window.innerHeight + 5);
      await new Promise((r) => setTimeout(r, 200));
      for (let i = 0; i < 400; i++) {
        window.scrollBy(0, 2);
        await new Promise((r) => requestAnimationFrame(r));
        if (vis(dd) > 0.3) return dd.textContent;
      }
      return "never visible";
    });
    assert(first !== "60+" && first !== "never visible", `first visible value ${first}`);
  });

  await check("footer year follows the visitor's clock", async () => {
    const ctx3 = await browser.newContext();
    await ctx3.addInitScript(() => {
      const Real = Date;
      Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.UTC(2031, 0, 2)])); } static now() { return Real.UTC(2031, 0, 2); } };
    });
    const q = await ctx3.newPage();
    await q.goto(`${BASE}/en/`);
    await q.waitForTimeout(800);
    const text = await q.locator("footer").innerText();
    assert(text.includes("2031"), "footer year not updated");
    await ctx3.close();
  });

  const mobile = await browser.newContext({ viewport: { width: 375, height: 812 }, reducedMotion: "reduce" });
  const m = await mobile.newPage();
  await check("no horizontal scroll at 375px", async () => {
    for (const p of pages) {
      await m.goto(BASE + p);
      const over = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert(over <= 0, `${p} overflows by ${over}px`);
    }
  });

  await check("mobile menu: focus moves in, Esc closes and returns focus", async () => {
    await m.goto(`${BASE}/en/`);
    const toggle = m.locator('button[aria-controls="mobile-menu"]');
    await toggle.click();
    assert(await m.evaluate(() => !!document.activeElement?.closest("#mobile-menu")), "focus not in menu");
    await m.keyboard.press("Escape");
    assert((await m.locator("#mobile-menu").count()) === 0, "menu still open");
    assert(await toggle.evaluate((el) => el === document.activeElement), "focus not returned");
  });

  await check("reduced motion: the vertical words do not move", async () => {
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
    const p = await c.newPage();
    await p.goto(`${BASE}/el/`);
    // Measure against the headings in their final place (shown as soon as the page's script runs).
    for (const sec of wordSections) await p.waitForSelector(`#${sec.id} h2[data-revealed]`);
    for (const sec of wordSections) {
      const a = await wordOffset(p, sec.id, 700);
      const b = await wordOffset(p, sec.id, 0);
      assert(Math.abs(a - b) < 1, `${sec.id} moved ${Math.abs(a - b).toFixed(1)}px`);
    }
    await c.close();
  });

  await check("reduced motion: content visible at once", async () => {
    await m.goto(`${BASE}/el/`);
    await m.waitForTimeout(300);
    const hidden = await m.$$eval("[class*='reveal-']", (els) => els.filter((e) => !e.hasAttribute("data-revealed")).length);
    assert(hidden === 0, `${hidden} hidden`);
  });

  await check("reduced motion: hero model finished and still", async () => {
    await m.goto(`${BASE}/en/`);
    // The 3D code starts after the page's load event plus up to 1.5 s of idle time.
    await waitAttr(m, "data-hero-model", "3d", 6000);
    await waitAttr(m, "data-build", "done", 3000);
    const a = await shot(m);
    await m.waitForTimeout(1000);
    assert(a === (await shot(m)), "model moved");
    assert((await m.locator("figure button", { hasText: /replay/i }).count()) === 0, "replay shown");
  });

  await check("no WebGL: hero shows the flat house", async () => {
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await c.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        if (/webgl/.test(type)) return null;
        return orig.call(this, type, ...rest);
      };
    });
    const p = await c.newPage();
    await p.goto(`${BASE}/en/`);
    await waitAttr(p, "data-hero-model", "fallback");
    assert((await panel(p).locator("svg").count()) > 0, "no svg");
    assert((await panel(p).locator("canvas").count()) === 0, "canvas present");
    assert(((await panel(p).getAttribute("aria-label")) || "").length > 0, "no aria-label");
    await c.close();
  });

  await check("3D code failing to load shows the flat house", async () => {
    const chunks = threeChunks();
    assert(chunks.length > 0, "no three.js chunk in the build");
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await c.newPage();
    await p.route((u) => chunks.some((n) => u.pathname.endsWith(n)), (r) => r.abort());
    await p.goto(`${BASE}/en/`);
    await waitAttr(p, "data-hero-model", "fallback");
    await c.close();
  });

  await check("desktop: dragging the model rotates it", async () => {
    // Fake clock: the sway only advances when we say so, so only the drag can move the model.
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await c.newPage();
    await p.clock.install();
    await p.goto(`${BASE}/en/`);
    await waitAttr(p, "data-hero-model", "3d");
    await p.clock.runFor(7000);
    await waitAttr(p, "data-build", "done", 5000);
    // The installed clock still runs in real time until paused: leave room for a slow round trip.
    await p.clock.pauseAt((await p.evaluate(() => Date.now())) + 1000);
    const box = await panel(p).boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await p.mouse.move(cx, cy);
    await p.clock.runFor(17);
    const a = await shot(p);
    await p.clock.runFor(17);
    const noise = await pixelDiff(p, a, await shot(p));
    await p.mouse.down();
    await p.mouse.move(cx + 200, cy, { steps: 10 });
    await p.mouse.up();
    await p.clock.runFor(17);
    const moved = await pixelDiff(p, a, await shot(p));
    assert(moved > 5 * noise + 1000, `drag changed ${moved} (noise ${noise})`);
    await c.close();
  });

  await check("touch: no drag, no auto-rotate, page still scrolls", async () => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const p = await c.newPage();
    await p.goto(`${BASE}/en/`);
    await panel(p).scrollIntoViewIfNeeded();
    await waitAttr(p, "data-build", "done", 12000);
    assert((await panel(p).getAttribute("data-interactive")) === "false", "interactive on touch");
    const a = await shot(p);
    await p.waitForTimeout(1500);
    assert(a === (await shot(p)), "model moved on touch");
    const box = await panel(p).boundingBox();
    await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await p.evaluate(() => window.scrollTo(0, 0));
    const before = await p.evaluate(() => window.scrollY);
    await p.mouse.move(box.x + box.width / 2, 200);
    await p.mouse.wheel(0, 400);
    await p.waitForTimeout(300);
    assert((await p.evaluate(() => window.scrollY)) > before, "page did not scroll");
    await c.close();
  });

  await check("hero model builds again when scrolled back into view", async () => {
    await page.goto(`${BASE}/en/`);
    await waitAttr(page, "data-build", "done", 12000);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);
    await page.evaluate(() => window.scrollTo(0, 0));
    const t0 = Date.now();
    await waitAttr(page, "data-build", "playing", 3000);
    await waitAttr(page, "data-build", "done", 12000);
    assert(Date.now() - t0 > 4500, "build did not restart from zero");
  });

  await check("hero has no caption or replay button under the model", async () => {
    await page.goto(`${BASE}/en/`);
    const fig = page.locator("figure:has([data-hero-model])");
    assert((await fig.locator("figcaption").count()) === 0, "caption still shown");
    assert((await fig.locator("button").count()) === 0, "button still shown");
  });

  await check("language switches dispose the 3D renderer", async () => {
    const msgs = [];
    const onMsg = (m) => msgs.push(m.text());
    page.on("console", onMsg);
    await page.goto(`${BASE}/el/`);
    await waitAttr(page, "data-hero-model", "3d");
    for (const l of ["en", "el", "en", "el", "en"]) {
      await page.locator(`header a[hreflang="${l}"]`).first().click();
      await page.waitForURL(`${BASE}/${l}/`, { timeout: 5000 });
      await waitAttr(page, "data-hero-model", "3d");
    }
    page.off("console", onMsg);
    const bad = msgs.filter((t) => /too many active webgl contexts/i.test(t));
    assert(bad.length === 0, bad[0]);
    const canvases = await page.evaluate(() => document.querySelectorAll("canvas").length);
    assert(canvases === 1, `${canvases} canvases`);
  });

  await check("lost WebGL context falls back to the flat house", async () => {
    await page.goto(`${BASE}/en/`);
    await waitAttr(page, "data-hero-model", "3d");
    await page.evaluate(() => {
      const cv = document.querySelector("[data-hero-model] canvas");
      const gl = cv.getContext("webgl2") || cv.getContext("webgl");
      gl.getExtension("WEBGL_lose_context").loseContext();
    });
    await waitAttr(page, "data-hero-model", "fallback", 5000);
  });

  await check("phone: canvas fits the 4:3 panel", async () => {
    const c = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const p = await c.newPage();
    await p.goto(`${BASE}/en/`);
    await waitAttr(p, "data-hero-model", "3d");
    const [cv, pn] = await p.evaluate(() => {
      const r = (e) => e.getBoundingClientRect();
      const host = document.querySelector("[data-hero-model]");
      return [r(host.querySelector("canvas")), r(host)].map((b) => ({ w: b.width, h: b.height }));
    });
    assert(Math.abs(cv.w - pn.w) <= 1 && Math.abs(cv.h - pn.h) <= 1, `canvas ${cv.w}x${cv.h} vs panel ${pn.w}x${pn.h}`);
    assert(Math.abs(cv.h / cv.w - 0.75) <= 0.01, `ratio ${cv.h / cv.w}`);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert(!overflow, "horizontal overflow");
    await c.close();
  });

  await check("blueprint sheet fades out when the 3D model appears", async () => {
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await c.addInitScript(() => {
      window.__fade = null;
      new MutationObserver(() => {
        const el = document.querySelector('[data-hero-model="3d"]');
        if (!el || window.__fade) return;
        window.__fade = "pending";
        setTimeout(() => {
          const svg = el.querySelector(".house-sheet");
          window.__fade = svg ? Number(getComputedStyle(svg.parentElement).opacity) : -1;
        }, 200);
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-hero-model"] });
    });
    const p = await c.newPage();
    await p.goto(`${BASE}/en/`);
    await p.waitForFunction(() => typeof window.__fade === "number", null, { timeout: 10000 });
    const o = await p.evaluate(() => window.__fade);
    assert(o > 0.05 && o < 0.99, `sheet opacity 200 ms after 3D appeared: ${o} (-1 = removed at once)`);
    await c.close();
  });

  if (SHOTS) {
    const d = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    for (const [pg, tag] of [[d, "desktop"], [p, "mobile"]]) {
      for (const [url, n] of [["/el/", "home-el"], ["/en/projects/", "projects-en"], ["/en/projects/bridge-rehab/", "project-en"]]) {
        await pg.goto(BASE + url);
        await pg.waitForTimeout(4500);
        await pg.screenshot({ path: path.join(SHOTS, `${n}-${tag}.png`) });
      }
    }
  }

  // Regression: the <head> script's text once came from a "use client" module, so the RSC payload
  // pointed at a JS chunk instead of carrying the text. When that chunk was late, <head> suspended
  // during hydration and React threw #418 (about 1 load in 90, most on /en/projects/).
  await check("the <head> script is inline text in the RSC payload, not a client reference", async () => {
    const html = await getText(`${BASE}/en/projects/`);
    assert(/\\"__html\\":\\"document\.documentElement\.classList/.test(html), "head script __html is not inline text");
  });

  await check("/en/projects/ loads 30 times without a page error", async () => {
    const p = await ctx.newPage();
    const errs = [];
    p.on("pageerror", (e) => errs.push(e.message.slice(0, 160)));
    for (let i = 0; i < 30; i++) {
      await p.goto(`${BASE}/en/projects/`);
      await p.mouse.wheel(0, 600);
      await p.waitForTimeout(150);
    }
    await p.close();
    assert(errs.length === 0, `${errs.length} error(s): ${errs.join("; ")}`);
  });

  await check("no page script errors", async () => assert(errors.length === 0, errors.join("; ")));

  await browser.close();
  server.close();
  for (const r of results) console.log(r.join("  "));
  const failed = results.filter((r) => r[0] === "FAIL").length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})();
