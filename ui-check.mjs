// Run from the Huginn repo root after the web app is running:
//   npm i -D playwright && npx playwright install chromium
//   BASE_URL=http://localhost:3000 node scripts/ui-check.mjs
// Or point BASE_URL at the live site. Output: docs/ui-checks/*.png and docs/UI_CHECKLIST.md
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const pages = ["/", "/markets", "/live", "/portfolio", "/for-markets", "/legal", "/this-page-does-not-exist"];
const sizes = [
  [360, 780], [390, 844], [430, 932], [844, 390], [768, 1024], [834, 1194],
  [1024, 768], [1280, 800], [1440, 900], [1920, 1080],
];

mkdirSync("docs/ui-checks", { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
const rows = [];

for (const [w, h] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: w < 1024 });
  const page = await ctx.newPage();
  for (const path of pages) {
    const name = `${path === "/" ? "home" : path.slice(1).replace(/\W+/g, "-")}-${w}x${h}`;
    const problems = [];
    try {
      await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 30000 });
      const r = await page.evaluate(() => {
        const out = { overflow: document.documentElement.scrollWidth > window.innerWidth + 1, small: [], clipped: [] };
        const vw = window.innerWidth;
        for (const el of document.querySelectorAll("a,button,[role=button],input,select,textarea")) {
          const b = el.getBoundingClientRect();
          if (b.width === 0 || b.height === 0) continue;
          if ((b.height < 44 || b.width < 44) && !el.closest("p")) out.small.push((el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 30));
          if (b.right > vw + 1 || b.left < -1) out.clipped.push((el.textContent || el.tagName).trim().slice(0, 30));
        }
        const wrapBtn = [...document.querySelectorAll("header button, header a")].filter((e) => e.getBoundingClientRect().height > 56).map((e) => e.textContent.trim().slice(0, 20));
        out.wrapBtn = wrapBtn;
        return out;
      });
      if (r.overflow) problems.push("horizontal scroll");
      if (r.clipped.length) problems.push(`clipped: ${[...new Set(r.clipped)].slice(0, 4).join(", ")}`);
      if (r.wrapBtn.length) problems.push(`header control wraps: ${r.wrapBtn.join(", ")}`);
      if (r.small.length) problems.push(`small tap targets: ${[...new Set(r.small)].slice(0, 4).join(", ")}`);
      await page.screenshot({ path: `docs/ui-checks/${name}.png`, fullPage: true });
    } catch (e) {
      problems.push(`load failed: ${String(e).slice(0, 80)}`);
    }
    rows.push(`| ${path} | ${w}x${h} | ${problems.length ? "FAIL" : "PASS"} | ${problems.join("; ")} |`);
  }
  await ctx.close();
}
await browser.close();
writeFileSync("docs/UI_CHECKLIST.md", `# UI checklist\n\nBase: ${BASE}\n\n| Page | Size | Result | Problems |\n| --- | --- | --- | --- |\n${rows.join("\n")}\n`);
console.log(rows.join("\n"));
console.log(rows.some((r) => r.includes("FAIL")) ? "\nSome checks failed. Fix and re-run." : "\nAll checks passed.");
