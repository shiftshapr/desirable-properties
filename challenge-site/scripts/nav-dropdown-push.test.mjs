/**
 * Headless check: every header dropdown opens visibly and its links can be clicked,
 * with and without the Canopi push sidebar open (html.canopi-embed-push-open).
 *
 * Bug (5 Dec 2026): with the sidebar open, .site-header-nav gets overflow-x: auto, which also
 * clips overflow-y, so the dropdown panels opened inside the nav but could not be seen.
 *
 * Run: BASE_URL=http://localhost:3000 node scripts/nav-dropdown-push.test.mjs
 * (defaults to staging)
 */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'https://staging.desirableproperties.org';

async function checkMenus(page, label) {
  const buttons = await page.$$('nav[aria-label=Main] button[aria-haspopup=menu][aria-label]');
  assert.ok(buttons.length >= 4, `${label}: expected header dropdowns, found ${buttons.length}`);
  for (const button of buttons) {
    const name = await button.getAttribute('aria-label');
    await button.click();
    await page.waitForSelector('ul[role=menu] a', { timeout: 5000 });
    const hit = await page.evaluate(() => {
      const link = document.querySelector('ul[role=menu] a');
      const r = link.getBoundingClientRect();
      const el = document.elementFromPoint(r.left + 10, r.top + r.height / 2);
      return Boolean(el && (el === link || link.contains(el)));
    });
    assert.ok(hit, `${label}: "${name}" opened but its first link is hidden or covered`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
  }
  return buttons.length;
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle', timeout: 90_000 });
    const plain = await checkMenus(page, 'sidebar closed');

    await page.evaluate(() => {
      document.documentElement.classList.add('canopi-embed-push-open');
      document.documentElement.setAttribute('data-canopi-embed-host', '1');
      document.body.style.marginRight = '400px';
    });
    const pushed = await checkMenus(page, 'sidebar open');

    // A click on a menu link must navigate (the outside-click handler must not close it first).
    await page.click('nav[aria-label=Main] button[aria-label="About menu"]');
    const href = await page.getAttribute('ul[role=menu] a', 'href');
    await page.click('ul[role=menu] a');
    await page.waitForURL((url) => url.pathname === href.split('#')[0], { timeout: 30_000 });

    // Workgroups > "Collaborate pages" (/workgroups#workgroups) must scroll even when the address
    // already ends in that hash; the router treats that click as no change (15 Dec 2026).
    await page.goto(`${BASE_URL}/workgroups#workgroups`, { waitUntil: 'networkidle', timeout: 90_000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.click('nav[aria-label=Main] button[aria-label="Workgroups menu"]');
    await page.locator('ul[role=menu] a', { hasText: 'Collaborate pages' }).click();
    await page.waitForFunction(
      () => Math.abs(document.getElementById('workgroups').getBoundingClientRect().top) < 120,
      null,
      { timeout: 5000 },
    );

    console.log(`ok: ${plain} dropdowns with sidebar closed, ${pushed} with sidebar open; About > ${href} navigates; Collaborate pages scrolls on /workgroups#workgroups`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
