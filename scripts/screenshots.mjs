// Takes the README screenshots from a built site.
// Usage: node scripts/screenshots.mjs http://localhost:8000 docs/screenshots
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [url = 'http://localhost:8000', out = 'docs/screenshots'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const errors = [];

async function page(opts) {
  const p = await browser.newPage(opts);
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await p.goto(url);
  await p.waitForSelector('#headline:not(:empty)');
  await p.waitForTimeout(1200);
  return p;
}

const desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const d = await page(desk);
await d.screenshot({ path: `${out}/overview.png` });
await d.addStyleTag({ content: 'nav{position:static!important}' });
for (const [id, name] of [['#estimate', 'forecast'], ['#model', 'model'], ['#states', 'states'], ['#climate', 'season-rain']]) {
  await d.locator(id).screenshot({ path: `${out}/${name}.png` });
}

const dark = await page({ ...desk, colorScheme: 'dark' });
await dark.addStyleTag({ content: 'nav{position:static!important}' });
await dark.locator('#model').screenshot({ path: `${out}/model-dark.png` });

const phone = await page({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true });
await phone.screenshot({ path: `${out}/phone.png` });

await browser.close();
if (errors.length) { console.error(errors); process.exit(1); }
console.log(`screenshots written to ${out}`);
