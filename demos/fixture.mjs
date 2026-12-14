import { fileURLToPath } from 'node:url';

/** Serve only the three built files inside the browser. No server or network is needed. */
export async function loadPlayer(page) {
  const assets = new Map([['/', 'index.html'], ['/main.js', 'main.js'], ['/styles.css', 'styles.css']]);
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    const file = assets.get(url.pathname);
    if (url.origin !== 'http://drift.test' || !file) return route.abort();
    return route.fulfill({ path: fileURLToPath(new URL('../artifacts/videos/drift/app/browser/' + file, import.meta.url)) });
  });
  await page.goto('http://drift.test/');
  await page.locator('.art[data-placement="docked"]').waitFor();
  await page.locator('[portalWidgetSlot="lower"] .transport').waitFor();
  await page.evaluate(() => { window.initialNodes = document.querySelectorAll('.art, .transport'); });
}

/** End each guided step only after the move finishes and both original elements are still mounted. */
export async function checkPlayer(page, notes, upper) {
  await page.waitForFunction(({ notes, upper }) => {
    const art = document.querySelector('.art');
    const slot = document.querySelector(notes ? '.thumb' : '.sleeve');
    if (!slot || !art || !document.querySelector('[portalWidgetSlot="' + (upper ? 'upper' : 'lower') + '"] .transport')) return false;
    const rect = art.getBoundingClientRect();
    const dest = slot.getBoundingClientRect();
    return ['x','y','width','height'].every(key => Math.abs(rect[key] - dest[key]) < 1) &&
      !document.querySelector('.transport').getAnimations().length && !!document.querySelector('header .save') === notes;
  }, { notes, upper });
  const issues = await page.evaluate(() => {
    const issues = [];
    if (window.initialNodes.length !== 2 || [...window.initialNodes].some(node => !node.isConnected)) issues.push('remounted');
    for (const element of document.querySelectorAll('button, .art, .transport, h1, textarea')) {
      if (!element.checkVisibility()) continue;
      const r = element.getBoundingClientRect();
      if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) issues.push(element.outerHTML.slice(0, 60));
    }
    const layout = window.inspectShellLayout();
    return [...issues, ...layout.overlaps];
  });
  if (issues.length) throw Error('Layout: ' + JSON.stringify(issues));
}
