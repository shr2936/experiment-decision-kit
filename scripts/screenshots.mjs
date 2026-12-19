// Regenerates docs/images/. Needs the preview server: `npm run build && npm run preview`.
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://localhost:8161';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1.5 });
await page.goto(url);
const shot = (locator, name) => locator.screenshot({ path: `docs/images/${name}.png` });
const readout = page.locator('#results');

await shot(page.locator('section').first(), 'planner');
await page.getByRole('button', { name: 'Example: run 2 (fixed)' }).click();
const top = await page.locator('.verdict').boundingBox();
const figure = await page.locator('figure').boundingBox();
await page.screenshot({
  path: 'docs/images/readout.png',
  fullPage: true,
  clip: { x: top.x, y: top.y - 8, width: top.width, height: figure.y + figure.height - top.y + 16 },
});
await page.getByRole('button', { name: 'Example: run 1 (crash bug)' }).click();
await shot(readout.locator('.verdict'), 'srm-verdict');
await shot(page.locator('#experiment'), 'form');
await browser.close();
