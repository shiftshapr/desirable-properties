#!/usr/bin/env node
// Render every SVG in a folder to a PNG beside it, and check each one for text that overlaps other text or runs
// off the card. Exits 1 if any figure has a problem, so "check overlaps before sending" is a command, not a hope.
//
//   node render_png.js DIR [--scale 2] [--check-only]
//
// Loads the style's fonts from Google Fonts (Bricolage Grotesque for food-1). Needs Playwright (preinstalled in
// cloud sessions: require('playwright') works from any directory).
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--'));
const scale = Number(args.includes('--scale') ? args[args.indexOf('--scale') + 1] : 2);
const checkOnly = args.includes('--check-only');
if (!dir) {
  console.error('usage: node render_png.js DIR [--scale 2] [--check-only]');
  process.exit(2);
}
const FONTS =
  'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700;12..96,800&display=block';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: scale, viewport: { width: 1200, height: 800 } });
  let bad = 0;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.svg')).sort()) {
    const svg = fs.readFileSync(path.join(dir, f), 'utf8');
    await page.setContent(
      `<html><head><link rel="stylesheet" href="${FONTS}"><style>body{margin:0;background:transparent}</style></head><body>${svg}</body></html>`,
      { waitUntil: 'networkidle' },
    );
    await page.evaluate(() => document.fonts.ready);
    const fontOk = await page.evaluate(() => document.fonts.check('800 20px "Bricolage Grotesque"'));
    const issues = await page.evaluate(() => {
      const svg = document.querySelector('svg');
      const card = svg.getBoundingClientRect();
      const boxes = [...svg.querySelectorAll('tspan')].map((t) => ({ t: t.textContent, r: t.getBoundingClientRect() }));
      const out = [];
      const pad = 2;
      for (const b of boxes) {
        if (!b.t.trim()) continue;
        if (b.r.left < card.left + 8 || b.r.right > card.right - 8 || b.r.bottom > card.bottom - 4)
          out.push(`off the card: "${b.t}"`);
      }
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i].r, c = boxes[j].r;
          const ox = Math.min(a.right, c.right) - Math.max(a.left, c.left);
          const oy = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
          if (ox > pad && oy > pad + 3 && boxes[i].t.trim() && boxes[j].t.trim())
            out.push(`overlap: "${boxes[i].t}" / "${boxes[j].t}"`);
        }
      return out;
    });
    if (!fontOk) issues.push('display font did not load (rendered with a fallback; widths will differ)');
    if (issues.length) {
      bad++;
      console.log(`✗ ${f}\n    ${issues.join('\n    ')}`);
    } else console.log(`✓ ${f}`);
    if (!checkOnly)
      await (await page.$('svg')).screenshot({ path: path.join(dir, f.replace(/\.svg$/, '.png')), omitBackground: true });
  }
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
