import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const root = resolve(import.meta.dirname, '..');
const artifacts = resolve(root, 'artifacts');
await mkdir(resolve(artifacts, 'tmp'), { recursive: true });
process.env.TEMP = resolve(artifacts, 'tmp');
process.env.TMP = process.env.TEMP;
const context = await chromium.launchPersistentContext(resolve(artifacts, 'browser-profile'), {
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, viewport: { width: 1440, height: 1000 },
  args: ['--disable-crash-reporter', '--no-first-run']
});
const page = await context.newPage();
const origin = process.env.TEST_URL || 'http://127.0.0.1:4173';
const errors = [], failedRequests = [], externalRequests = [], checks = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('response', (response) => { if (response.status() >= 400) failedRequests.push(response.status() + ' ' + response.url()); });
page.on('request', (request) => { if (!request.url().startsWith(origin)) externalRequests.push(request.url()); });
function pass(message) { checks.push(message); console.log('PASS', message); }
try {
  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('h1').count(), 1);
  assert.equal(await page.locator('html').getAttribute('lang'), 'hr');
  assert.ok(await page.locator('meta[name=description]').getAttribute('content'));
  await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].forEach((script) => JSON.parse(script.textContent)));
  pass('Croatian semantics, metadata and valid JSON-LD');
  assert.equal(await page.locator('#price-value').textContent(), '500 – 800 €');
  await page.locator('#calc-area').fill('200');
  assert.equal(await page.locator('#price-value').textContent(), '1.000 – 1.600 €');
  await page.locator('#calc-service').selectOption('decor');
  assert.equal(await page.locator('#price-value').textContent(), '5.000 – 9.000 €');
  await page.locator('#use-estimate').click();
  assert.equal(await page.locator('#service').inputValue(), 'Dekorativne tehnike');
  assert.match(await page.locator('#message').inputValue(), /200 m²/);
  pass('Calculator updates area, rates and prefills quote');
  await page.locator('[data-filter=apartman]').click();
  assert.equal(await page.locator('.project-card:visible').count(), 1);
  await page.locator('.project-card:visible').click();
  assert.ok(await page.locator('#project-dialog').isVisible());
  assert.match(await page.locator('#dialog-title').textContent(), /dobro došli/);
  await page.keyboard.press('Escape');
  assert.ok(!await page.locator('#project-dialog').isVisible());
  await page.locator('[data-filter=all]').click();
  assert.equal(await page.locator('.project-card:visible').count(), 3);
  pass('Project filters, accessible modal and Escape');
  await page.locator('#name').fill('Demo <img src=x onerror=alert(1)>');
  await page.locator('#phone').fill('099 123 4567');
  await page.locator('#location').fill('Split');
  await page.locator('input[name=privacy]').check();
  await page.evaluate(() => { window.__piturOpened = []; window.open = (url) => { window.__piturOpened.push(url); return null; }; });
  await page.locator('#quote-form [type=submit]').click();
  assert.match(await page.locator('.form-status').textContent(), /Poruka je spremna za WhatsApp/);
  const whatsappUrl = new URL(await page.locator('.form-status a').getAttribute('href'));
  assert.equal(whatsappUrl.pathname, '/14038277772');
  assert.ok(whatsappUrl.searchParams.get('text').includes('Demo <img src=x onerror=alert(1)>'));
  assert.deepEqual(await page.evaluate(() => window.__piturOpened), [whatsappUrl.href]);
  assert.equal(await page.locator('.form-status img').count(), 0);
  const persisted = await page.evaluate(() => JSON.stringify(localStorage));
  assert.ok(!persisted.includes('099 123') && !persisted.includes('Demo <img'));
  pass('WhatsApp handoff has encoded details, popup fallback and no PII storage');
  await page.locator('footer .cookie-settings').click();
  assert.ok(await page.locator('#consent-dialog').isVisible());
  await page.locator('#consent-analytics').check();
  await page.locator('#consent-save').click();
  let consent = await page.evaluate(() => JSON.parse(localStorage.getItem('pitur_consent_v1')));
  assert.equal(consent.analytics, true);
  assert.equal(consent.marketing, false);
  await page.locator('footer .cookie-settings').click();
  await page.locator('#consent-reject').click();
  consent = await page.evaluate(() => JSON.parse(localStorage.getItem('pitur_consent_v1')));
  assert.equal(consent.analytics, false);
  pass('Granular consent saves and rejects; no tracking requests in demo');
  const links = await page.locator('a').evaluateAll((elements) => [...new Set(elements.map((a) => a.getAttribute('href')).filter((href) => href?.startsWith('/') && !href.startsWith('/#')))]);
  for (const href of links) {
    const response = await page.request.get(origin + href);
    assert.equal(response.status(), 200, href);
  }
  const anchors = await page.locator('a[href^="#"]').evaluateAll((elements) => elements.map((a) => a.getAttribute('href').slice(1)));
  for (const id of anchors) assert.ok(await page.locator('[id="' + id + '"]').count(), 'Missing anchor ' + id);
  pass('All homepage routes and anchors resolve');
  const reports = [];
  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.screenshot({ path: resolve(artifacts, 'desktop.png'), fullPage: true });
  await page.screenshot({ path: resolve(artifacts, 'desktop-fold.png') });
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    assert.equal(overflow, false, 'Horizontal overflow at ' + width);
    if (width === 390) {
      await page.locator('.menu-toggle').click();
      assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'), 'true');
      await page.locator('#main-nav a').first().click();
      assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'), 'false');
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: resolve(artifacts, 'mobile.png'), fullPage: true });
    }
  }
  pass('No horizontal overflow at 5 widths; mobile navigation works');
  await page.setViewportSize({ width: 1440, height: 1000 });
  reports.push({ path: '/', result: await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze() });
  for (const path of ['/usluge/bojanje-stanova/', '/usluge/gletanje-zidova/', '/usluge/dekorativne-tehnike/', '/usluge/uredenje-apartmana/', '/privatnost/']) {
    await page.goto(origin + path, { waitUntil: 'networkidle' });
    assert.equal(await page.locator('h1').count(), 1, path);
    assert.ok((await page.locator('link[rel=canonical]').getAttribute('href')).endsWith(path));
    await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].forEach((script) => JSON.parse(script.textContent)));
    if (path.includes('bojanje') || path.includes('privatnost')) reports.push({ path, result: await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze() });
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, path);
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
  pass('All service and privacy pages: metadata, schema and mobile layout');
  const violations = reports.flatMap(({ path, result }) => result.violations.map((v) => ({ path, id: v.id, impact: v.impact, description: v.description, nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })) })));
  await writeFile(resolve(artifacts, 'accessibility.json'), JSON.stringify(violations, null, 2));
  assert.equal(errors.length, 0, errors.join('\n'));
  assert.equal(failedRequests.length, 0, failedRequests.join('\n'));
  assert.equal(externalRequests.length, 0, externalRequests.join('\n'));
  pass('Zero browser errors, broken asset requests or third-party network requests');
  const missing = await page.request.get(origin + '/not-a-real-page');
  assert.equal(missing.status(), 404);
  pass('Custom 404 returns correct HTTP status');
  const significant = violations.filter((v) => ['critical', 'serious'].includes(v.impact));
  console.log('ACCESSIBILITY', JSON.stringify(violations.map((v) => ({ path: v.path, id: v.id, impact: v.impact, count: v.nodes.length }))));
  assert.equal(significant.length, 0, 'Accessibility issues; see artifacts/accessibility.json');
  pass('No serious or critical automated WCAG accessibility violations');
  await writeFile(resolve(artifacts, 'qa-results.json'), JSON.stringify({ checks, errors, failedRequests, externalRequests, accessibility: violations, timestamp: new Date().toISOString() }, null, 2));
} finally { await context.close(); }
