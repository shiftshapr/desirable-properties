/**
 * Headless check: clicking "Current session" in the header shows a loading sign at once, on desktop (This week menu,
 * with and without the Canopi push sidebar) and on a phone (mobile menu), even when the session page is slow.
 *
 * Bug (15 Dec 2026): the session page is rendered per request; the click left the old page on screen for seconds
 * with no sign anything was happening, so the link looked dead.
 *
 * Run: BASE_URL=http://localhost:3000 node scripts/current-session-click.test.mjs  (defaults to staging)
 * SHOTS=/some/dir saves screenshots of the loading sign.
 */
import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';

const BASE_URL = process.env.BASE_URL || 'https://staging.desirableproperties.org';
const SHOTS = process.env.SHOTS || '';
const SLOW_MS = 4000;
const LOADING = '[data-nav-progress], [data-session-loading]';

/** Hold every request for the session page (document and router fetches) for SLOW_MS, like a slow server. */
async function slowSessionPages(page) {
  await page.route(/\/events\/[^/?#]+(\?|$)/, async (route) => {
    await new Promise((r) => setTimeout(r, SLOW_MS));
    await route.continue();
  });
}

async function currentSessionHref(page) {
  return page.evaluate(() => {
    const a = [...document.querySelectorAll('a')].find((el) => el.textContent.trim() === 'Current session');
    return a ? a.getAttribute('href') : null;
  });
}

async function expectLoadingThenPage(page, href, label) {
  const t0 = Date.now();
  await page.waitForSelector(LOADING, { state: 'visible', timeout: 1500 });
  const shown = Date.now() - t0;
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${label}-loading.png` });
  await page.waitForURL((url) => url.pathname === href, { timeout: 60000 });
  await page.waitForSelector('#session-page-header', { timeout: 60000 });
  await page.waitForSelector('[data-nav-progress]', { state: 'detached', timeout: 5000 });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${label}-loaded.png` });
  console.log(`${label}: loading sign after ${shown} ms, then ${href}`);
  assert.ok(shown < 1500, `${label}: no loading sign within 1.5 s`);
}

const browser = await chromium.launch();
try {
  for (const sidebar of [false, true]) {
    const label = `desktop${sidebar ? '-sidebar-open' : ''}`;
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${BASE_URL}/about`, { waitUntil: 'networkidle', timeout: 120000 });
    if (sidebar) await page.evaluate(() => document.documentElement.classList.add('canopi-embed-push-open'));
    await slowSessionPages(page);
    await page.click('nav[aria-label=Main] button[aria-label="This week menu"]');
    await page.waitForSelector('ul[role=menu] a', { timeout: 5000 });
    const href = await currentSessionHref(page);
    assert.ok(href, `${label}: no Current session link in the This week menu`);
    await page.click('ul[role=menu] a:text-is("Current session")');
    await expectLoadingThenPage(page, href, label);
    await page.close();
  }

  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  await page.goto(`${BASE_URL}/about`, { waitUntil: 'networkidle', timeout: 120000 });
  await slowSessionPages(page);
  await page.click('button[aria-label="Open menu"]');
  const link = page.locator('#site-mobile-nav a:text-is("Current session")');
  await link.waitFor({ state: 'visible', timeout: 5000 });
  const href = await link.getAttribute('href');
  await link.click();
  await expectLoadingThenPage(page, href, 'mobile');
  await ctx.close();
  console.log('ok');
} finally {
  await browser.close();
}
