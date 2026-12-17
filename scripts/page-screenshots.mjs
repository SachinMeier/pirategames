// Screenshot the page at two revisions: the full page, plus each card whose
// catalogue entry or thumbnail changed. The page renders with its own scripts,
// so requests are limited to the revision's files and the Google Fonts hosts.
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
import { mkdir, readFile, realpath } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';

const [before, after, output] = process.argv.slice(2);
if (!output) throw new Error('Usage: node scripts/page-screenshots.mjs BEFORE AFTER OUTPUT');

const ORIGIN = 'http://pirategames.test';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon',
};

// Read a file of the revision. Reject paths that leave the revision folder.
async function read(root, path) {
  const file = await realpath(join(root, path));
  if (!file.startsWith(root + sep)) throw new Error(`Outside the revision: ${path}`);
  return { file, body: await readFile(file) };
}

async function open(browser, dir) {
  const root = await realpath(dir);
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (FONT_HOSTS.includes(url.hostname)) return route.continue();
    if (url.origin !== ORIGIN) return route.abort();
    try {
      const path = decodeURIComponent(url.pathname);
      const { file, body } = await read(root, path.endsWith('/') ? `${path}index.html` : path);
      await route.fulfill({ body, contentType: TYPES[extname(file)] ?? 'application/octet-stream' });
    } catch {
      await route.fulfill({ status: 404, body: '' });
    }
  });
  await page.mouse.move(0, 0);
  await page.goto(`${ORIGIN}/`);
  await page.waitForFunction(() =>
    Array.isArray(window.GAMES) && document.querySelectorAll('#grid .card').length === window.GAMES.length);
  // Thumbnails load lazily. Load all of them before the full-page capture.
  await page.evaluate(async () => {
    await Promise.all([...document.images].map(img => {
      img.loading = 'eager';
      return img.decode().catch(() => {});
    }));
    await document.fonts.ready;
  });

  // One fingerprint per card: the catalogue entry and the thumbnail bytes.
  const cards = new Map();
  const games = await page.evaluate(() => JSON.parse(JSON.stringify(window.GAMES)));
  for (const [index, game] of games.entries()) {
    if (!/^[a-z0-9-]+$/.test(game.id ?? '')) continue;
    const hash = createHash('sha256').update(JSON.stringify(game));
    if (game.thumb) hash.update(await read(root, game.thumb).then(f => f.body, () => 'missing'));
    cards.set(game.id, { index, hash: hash.digest('hex') });
  }
  return { page, cards };
}

const browser = await chromium.launch();
try {
  const sides = { before: await open(browser, before), after: await open(browser, after) };
  const ids = new Set([...sides.before.cards.keys(), ...sides.after.cards.keys()]);
  const changed = [...ids].filter(id =>
    sides.before.cards.get(id)?.hash !== sides.after.cards.get(id)?.hash);
  for (const [side, { page, cards }] of Object.entries(sides)) {
    await mkdir(join(output, side), { recursive: true });
    // The sea background is fixed to the viewport, so a fullPage capture leaves
    // the lower part blank. Grow the viewport to the document height instead.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: 1280, height });
    await page.screenshot({ path: join(output, side, 'page.png') });
    for (const id of changed) {
      const card = cards.get(id);
      if (!card) continue; // Added or removed game
      await page.locator('#grid .card').nth(card.index)
        .screenshot({ path: join(output, side, `card-${id}.png`) });
    }
  }
  console.log(changed.length ? `Changed cards: ${changed.join(', ')}` : 'No changed cards');
} finally {
  await browser.close();
}
