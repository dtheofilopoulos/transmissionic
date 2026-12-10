// Browser checks against a running Transmission serving this build:
// no script errors, lists that line up, and no serious accessibility problems,
// on desktop and phone, light and dark.
//
//   UI_URL=http://127.0.0.1:9091/transmission/web/ node tests/ui/check.mjs
//   (UI_USER / UI_PASS when Transmission asks for a login; SHOTS=dir for screenshots)
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'fs';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const ALIGN = readFileSync(new URL('./align.js', import.meta.url), 'utf8');
const URL_ = process.env.UI_URL || 'http://127.0.0.1:9091/transmission/web/';
const SHOTS = process.env.SHOTS || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

// Known and accepted, all from Ionic's own components or a deliberate choice:
// the toggle's inner focusable element, the checkbox's ARIA on its host,
// ion-list's header among its items; zoom is limited on purpose (iOS would
// zoom into every text field otherwise).
const AXE_ACCEPTED = new Set(['nested-interactive', 'aria-conditional-attr', 'aria-required-children', 'meta-viewport']);

const problems = [];
const note = (where, what) => { problems.push(`${where}: ${what}`); console.log(`  ✗ ${what}`); };

async function audit(page, where) {
  const align = await page.evaluate(`(${ALIGN}
)()`);
  align.forEach((a) => note(where, a));
  await page.evaluate(AXE);
  const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations
    .filter((x) => x.impact === 'serious' || x.impact === 'critical')
    .map((x) => ({ id: x.id, n: x.nodes.length, ex: x.nodes[0]?.target.join(' ') })));
  v.filter((x) => !AXE_ACCEPTED.has(x.id)).forEach((x) => note(where, `a11y ${x.id} (${x.n}×, e.g. ${x.ex})`));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${where.replace(/[^a-z0-9]+/gi, '-')}.png` });
}

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
for (const [device, viewport, mobile] of [['desktop', { width: 1280, height: 800 }, false], ['phone', { width: 390, height: 844 }, true]]) {
  for (const scheme of ['light', 'dark']) {
    const where = `${device} ${scheme}`;
    console.log(`• ${where}`);
    const ctx = await browser.newContext({
      viewport, isMobile: mobile, hasTouch: mobile, colorScheme: scheme, bypassCSP: true,
      httpCredentials: process.env.UI_USER ? { username: process.env.UI_USER, password: process.env.UI_PASS || '' } : undefined,
    });
    // No calls to GitHub from CI
    await ctx.route('https://api.github.com/**', (r) => r.fulfill({ status: 404, body: '{}' }));
    const page = await ctx.newPage();
    page.on('pageerror', (e) => note(where, `script error: ${e.message}`));
    await page.goto(URL_, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await audit(page, `${where} list`);

    // Side menu (a pane on desktop, a drawer on phones)
    if (mobile) { await page.locator('ion-menu-button').first().click(); await page.waitForTimeout(700); }
    await audit(page, `${where} menu`);

    // Settings and About, from the icons in the list's header
    if (mobile) { await page.keyboard.press('Escape'); await page.locator('ion-menu-button').first().click({ trial: true }).catch(() => {}); }
    if (mobile && (await page.locator('ion-menu.show-menu').count())) { await page.locator('ion-backdrop').first().click({ force: true }); await page.waitForTimeout(700); }
    for (const name of ['Settings', 'About']) {
      await page.locator(`ion-button.${name.toLowerCase()}-toggle`).first().click();
      await page.waitForTimeout(1200);
      await audit(page, `${where} ${name.toLowerCase()}`);
      await page.locator('ion-modal ion-back-button').first().click();
      await page.waitForTimeout(800);
    }
    // The NAS helper's pages, from Settings → On the NAS, when it offers them
    for (const name of ['RSS feeds', 'Sorting & cleanup', 'Backups']) {
      await page.locator('ion-button.settings-toggle').first().click();
      await page.waitForTimeout(1000);
      const item = page.locator('ion-modal ion-item', { hasText: name }).first();
      if (!(await item.count())) { await page.locator('ion-modal ion-back-button').first().click(); await page.waitForTimeout(800); continue; }
      await item.scrollIntoViewIfNeeded();
      await item.click();
      await page.waitForTimeout(2000);
      await audit(page, `${where} ${name.toLowerCase()}`);
      for (const _ of [0, 1]) { await page.locator('ion-modal ion-back-button').last().click().catch(() => {}); await page.waitForTimeout(800); }
    }
    await ctx.close();
  }
}
await browser.close();

if (problems.length) {
  console.log(`\n${problems.length} problem(s)`);
  process.exit(1);
}
console.log('\nAll checks passed');
