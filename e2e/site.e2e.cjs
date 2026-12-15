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
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain", ".xml": "application/xml" };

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
async function check(name, fn) {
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

const names = { el: "Γιώργος", en: "Georgios", bg: "Георгиос" };
const pages = ["/el/", "/en/", "/bg/", "/el/projects/", "/bg/projects/", "/en/projects/bridge-rehab/", "/bg/projects/school-seismic-retrofit/"];

(async () => {
  const server = serve();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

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
    await page.locator('header a[hreflang="bg"]').first().click();
    await page.waitForURL(`${BASE}/bg/projects/bridge-rehab/`, { timeout: 5000 });
  });

  for (const bad of ["/de/", "/en/projects/nope/"]) {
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

  await check("every reveal is shown after scrolling", async () => {
    for (const p of ["/en/", "/en/projects/", "/en/projects/bridge-rehab/"]) {
      await page.goto(BASE + p);
      for (let i = 0; i < 30; i++) {
        await page.mouse.wheel(0, 400);
        await page.waitForTimeout(60);
      }
      await page.waitForTimeout(600);
      const hidden = await page.$$eval("[class*='reveal-']", (els) => els.filter((e) => !e.hasAttribute("data-revealed")).length);
      assert(hidden === 0, `${p}: ${hidden} hidden`);
    }
  });

  await check("hero drawing ends as the coloured house", async () => {
    await page.goto(`${BASE}/en/`);
    await page.waitForTimeout(4600);
    const clip = await page.locator(".house-colour").evaluate((el) => getComputedStyle(el).clipPath);
    const nums = (clip.match(/-?[\d.]+/g) || []).map(Number);
    assert(clip === "none" || (clip.startsWith("inset") && nums.every((n) => n === 0)), `clip ${clip}`);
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

  await check("reduced motion: house finished and content visible at once", async () => {
    await m.goto(`${BASE}/bg/`);
    await m.waitForTimeout(300);
    const clip = await m.locator(".house-colour").evaluate((el) => getComputedStyle(el).clipPath);
    const nums = (clip.match(/-?[\d.]+/g) || []).map(Number);
    assert(clip === "none" || nums.every((n) => n === 0), `clip ${clip}`);
    const hidden = await m.$$eval("[class*='reveal-']", (els) => els.filter((e) => !e.hasAttribute("data-revealed")).length);
    assert(hidden === 0, `${hidden} hidden`);
  });

  if (SHOTS) {
    const d = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    for (const [pg, tag] of [[d, "desktop"], [p, "mobile"]]) {
      for (const [url, n] of [["/el/", "home-el"], ["/bg/projects/", "projects-bg"], ["/en/projects/bridge-rehab/", "project-en"]]) {
        await pg.goto(BASE + url);
        await pg.waitForTimeout(4500);
        await pg.screenshot({ path: path.join(SHOTS, `${n}-${tag}.png`) });
      }
    }
  }

  await check("no page script errors", async () => assert(errors.length === 0, errors.join("; ")));

  await browser.close();
  server.close();
  for (const r of results) console.log(r.join("  "));
  const failed = results.filter((r) => r[0] === "FAIL").length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})();
