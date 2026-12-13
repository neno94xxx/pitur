import { readFile, readdir, stat, mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const html = await readFile(resolve(dist, 'index.html'), 'utf8');
const js = await readFile(resolve(dist, 'app.js'), 'utf8');
const configuration = await readFile(resolve(dist, 'site-config.js'), 'utf8');
const availabilityScript = await readFile(resolve(dist, 'availability.js'), 'utf8');
const checks = [];
function pass(message) { checks.push(message); console.log('PASS', message); }
async function files(folder) {
  const entries = await readdir(folder, { withFileTypes: true });
  return (await Promise.all(entries.map((entry) => entry.isDirectory() ? files(resolve(folder, entry.name)) : resolve(folder, entry.name)))).flat();
}
for (const file of (await files(dist)).filter((file) => file.endsWith('.html'))) {
  const text = await readFile(file, 'utf8');
  const dom = new JSDOM(text, { url: 'https://pitur.hr/' });
  const document = dom.window.document;
  assert.equal(document.documentElement.lang, 'hr', file);
  assert.equal(document.querySelectorAll('h1').length, 1, file);
  assert.ok(document.title.length > 15, file);
  assert.ok(document.querySelector('meta[name=description]').content.length > 50, file);
  assert.ok(document.querySelector('link[rel=canonical]').href.startsWith('https://pitur.hr/'), file);
  assert.match(document.querySelector('meta[name=robots]').content, /noindex/, file);
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) JSON.parse(script.textContent);
  for (const link of document.querySelectorAll('a[href^="https://wa.me/"]')) {
    assert.equal(new URL(link.href).pathname, '/14038277772', 'WhatsApp destination in ' + file);
    assert.ok(!link.getAttribute('aria-label')?.includes('demo broj'), file);
  }
  assert.ok(!text.includes('385990000000'), 'Obsolete demo phone in ' + file);
  for (const input of document.querySelectorAll('input[pattern]')) new RegExp(input.pattern, 'v');
  const ids = [...document.querySelectorAll('[id]')].map((node) => node.id);
  assert.equal(new Set(ids).size, ids.length, 'Duplicate IDs in ' + file);
  for (const image of document.images) {
    assert.ok(image.hasAttribute('alt') && image.hasAttribute('width') && image.hasAttribute('height'), file);
  }
  for (const item of document.querySelectorAll('[href], [src]')) {
    const target = item.getAttribute('href') || item.getAttribute('src');
    if (!target || !target.startsWith('/') && !target.startsWith('#')) continue;
    if (target.startsWith('#')) { assert.ok(document.getElementById(target.slice(1)), 'Missing anchor ' + target + ' in ' + file); continue; }
    const url = new URL(target, 'https://pitur.hr');
    let targetFile = resolve(dist, '.' + url.pathname);
    if ((await stat(targetFile)).isDirectory()) targetFile = resolve(targetFile, 'index.html');
    await stat(targetFile);
    if (url.hash) {
      const targetDom = new JSDOM(await readFile(targetFile, 'utf8'));
      assert.ok(targetDom.window.document.getElementById(url.hash.slice(1)), 'Missing cross-page anchor ' + target);
      targetDom.window.close();
    }
  }
  dom.window.close();
}
pass('All 7 pages: metadata, valid schema, single H1, unique IDs, image attributes, internal links and assets');
assert.ok((await readFile(resolve(dist, 'sitemap.xml'), 'utf8')).includes('https://pitur.hr/usluge/bojanje-stanova/'));
assert.match(await readFile(resolve(dist, 'robots.txt'), 'utf8'), /Disallow: \//);
const font = await readFile(resolve(dist, 'assets/manrope-latin.woff2'));
assert.equal(font.subarray(0, 4).toString(), 'wOF2');
pass('Sitemap, demo indexing protection and valid locally served WOFF2 font');

function setup(overrides = {}, suffix = '') {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (error) => errors.push(error.message));
  const dom = new JSDOM(html, { url: 'https://pitur.hr/' + suffix, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole });
  const w = dom.window;
  w.HTMLElement.prototype.scrollIntoView = function () {};
  w.matchMedia = () => ({ matches: true });
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  w.HTMLDialogElement.prototype.close = function () { this.open = false; };
  const opened = [];
  w.open = (...args) => { opened.push(args); return null; };
  w.eval(configuration);
  w.PITUR_CONFIG = { ...w.PITUR_CONFIG, ...overrides };
  w.eval(availabilityScript);
  w.eval(js);
  return { dom, w, d: w.document, errors, opened };
}
const { dom, w, d, errors, opened } = setup();
const $ = (selector) => d.querySelector(selector);
const november = new Date('2026-11-24T12:00:00Z');
const snapshot = { demo: true, availability: { month: '2026-11', slots: 3, illustrative: true } };
assert.match(w.getPiturAvailability(snapshot, november).title, /3 slobodna termina u studenome/);
assert.match(w.getPiturAvailability(snapshot, november).note, /Demo/);
assert.equal(w.getPiturAvailability(snapshot, new Date('2026-12-01T00:00:00Z')).title, 'Provjerite prvi slobodan termin.');
assert.equal(w.getPiturAvailability({ ...snapshot, demo: false }, november).title, 'Provjerite prvi slobodan termin.');
assert.match(w.getPiturAvailability({ ...snapshot, availability: { ...snapshot.availability, slots: 0 } }, november).title, /popunjeni/);
assert.match(w.getPiturAvailability({ ...snapshot, availability: { ...snapshot.availability, slots: 1 } }, november).title, /1 slobodan termin/);
assert.equal(new Set([...d.querySelectorAll('[data-availability-title]')].map((node) => node.textContent)).size, 1);
assert.match($('#hero-title').textContent, /Zidovi za bojanje/);
assert.match($('.hero-offer').textContent, /100 m² zidova i stropova/);
assert.match($('.hero-offer').textContent, /500–800 €/);
pass('Urgency copy stays consistent, handles full/expired schedules and suppresses illustrative counts in production');
$('#calc-area').value = 200;
$('#calc-area').dispatchEvent(new w.Event('input'));
assert.equal($('#price-value').textContent, '1.000 – 1.600 €');
$('#calc-service').value = 'decor'; $('#calc-service').dispatchEvent(new w.Event('change'));
assert.equal($('#price-value').textContent, '5.000 – 9.000 €');
$('#use-estimate').click();
assert.equal($('#service').value, 'Dekorativne tehnike');
assert.match($('#message').value, /200 m²/);
pass('Calculator computes service rates and transfers estimate to quote form');
$('[data-filter=apartman]').click();
assert.equal([...d.querySelectorAll('.project-card')].filter((card) => !card.hidden).length, 1);
$('[data-project="2"]').click();
assert.equal($('#project-dialog').open, true);
assert.match($('#dialog-title').textContent, /dobro došli/);
$('#project-dialog .dialog-close').click();
assert.equal($('#project-dialog').open, false);
$('.menu-toggle').click();
assert.equal($('.menu-toggle').getAttribute('aria-expanded'), 'true');
$('#main-nav a').click();
assert.equal($('.menu-toggle').getAttribute('aria-expanded'), 'false');
pass('Project filter and modal state, navigation toggling');
const invalid = $('#quote-form').checkValidity();
assert.equal(invalid, false);
$('#name').value = '<script>alert(1)</script>';
$('#phone').value = '099 123 4567';
$('#location').value = 'Split';
$('input[name=privacy]').checked = true;
assert.equal($('#quote-form').checkValidity(), true);
let requests = 0;
w.fetch = () => { requests++; throw new Error('Demo must not send'); };
$('#quote-form').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
assert.match($('.form-status').textContent, /Poruka je spremna za WhatsApp/);
assert.match($('.form-status').textContent, /pritisnite Pošalji/);
assert.equal(opened.length, 1);
const quoteUrl = new URL(opened[0][0]);
assert.equal(quoteUrl.origin, 'https://wa.me');
assert.equal(quoteUrl.pathname, '/14038277772');
const quoteMessage = quoteUrl.searchParams.get('text');
assert.ok(quoteMessage.includes('Ime: <script>alert(1)</script>'));
assert.ok(quoteMessage.includes('Telefon: 099 123 4567'));
assert.ok(quoteMessage.includes('Lokacija: Split'));
assert.ok(quoteMessage.includes('Usluga: Dekorativne tehnike'));
assert.ok(quoteMessage.includes('200 m²'));
assert.equal($('.form-status a').href, quoteUrl.href, 'Fallback works when popup is blocked');
assert.equal($('.form-status a').rel, 'noopener noreferrer');
assert.equal(opened[0][2], 'noopener,noreferrer');
assert.equal(w.dataLayer.filter((event) => event.event === 'generate_lead').length, 0);
assert.equal($('#phone').value, '099 123 4567', 'Keep fields for retry');
assert.equal($('.form-status script'), null);
assert.equal(requests, 0);
assert.ok(!JSON.stringify(w.localStorage).includes('099 123'));
$('#website').value = 'spam';
$('#quote-form').dispatchEvent(new w.Event('submit', { cancelable: true }));
assert.equal(opened.length, 1, 'Honeypot must not open WhatsApp');
$('#website').value = '';
pass('WhatsApp form encodes all details, keeps a popup fallback, requires consent, blocks spam and never claims delivery or stores personal data');
$('footer .cookie-settings').click();
assert.equal($('#consent-dialog').open, true);
$('#consent-analytics').checked = true;
$('#consent-save').click();
assert.equal(JSON.parse(w.localStorage.getItem('pitur_consent_v1')).analytics, true);
assert.equal(d.querySelectorAll('script[src*="google"],script[src*="facebook"]').length, 0);
$('#consent-reject').click();
assert.equal(JSON.parse(w.localStorage.getItem('pitur_consent_v1')).analytics, false);
assert.equal(errors.length, 0, errors.join('\n'));
pass('Consent preferences are granular; demo never loads tracking scripts');
dom.window.close();

const production = setup({ demo: false, leadChannel: 'endpoint', ga4Id: 'G-QA', googleAdsId: 'AW-QA', googleAdsLeadLabel: 'qa', metaPixelId: '123456789', leadEndpoint: '/api/lead' }, '?utm_source=google&utm_campaign=qa');
const pw = production.w, pd = production.d;
assert.equal(pd.querySelectorAll('script[src*="google"],script[src*="facebook"]').length, 0);
assert.ok(pd.querySelector('.consent-banner'));
assert.equal(pw.localStorage.getItem('pitur_attribution_v1'), null);
pd.querySelector('#consent-analytics').checked = true;
pd.querySelector('#consent-save').click();
assert.equal(pd.querySelectorAll('script[src*="googletagmanager"]').length, 1);
assert.equal(pd.querySelectorAll('script[src*="facebook"]').length, 0);
assert.equal(pw.localStorage.getItem('pitur_attribution_v1'), null);
pd.querySelector('#consent-marketing').checked = true;
pd.querySelector('#consent-save').click();
assert.equal(pd.querySelectorAll('script[src*="facebook"]').length, 1);
assert.equal(JSON.parse(pw.localStorage.getItem('pitur_attribution_v1')).campaign.utm_source, 'google');
pass('Production tags blocked before consent; analytics/marketing separated; attribution requires marketing consent');
const form = pd.querySelector('#quote-form');
pd.querySelector('#name').value = 'QA osobno ime'; pd.querySelector('#phone').value = '099 123 4567'; pd.querySelector('#location').value = 'Split';
pd.querySelector('[name=privacy]').checked = true;
pw.fetch = async () => ({ ok: false });
form.dispatchEvent(new pw.Event('submit', { cancelable: true }));
await new Promise((resolve) => setTimeout(resolve, 10));
assert.match(pd.querySelector('.form-status').textContent, /Upit nije poslan/);
assert.equal(pw.dataLayer.filter((event) => event.event === 'generate_lead').length, 0);
pw.fetch = async () => ({ ok: true, json: async () => ({ success: true }) });
form.dispatchEvent(new pw.Event('submit', { cancelable: true }));
await new Promise((resolve) => setTimeout(resolve, 10));
assert.match(pd.querySelector('.form-status').textContent, /zaprimljen/);
assert.equal(pw.dataLayer.filter((event) => event.event === 'generate_lead').length, 1);
assert.ok(!JSON.stringify(pw.dataLayer).includes('QA osobno ime'));
assert.ok(!JSON.stringify(pw.dataLayer).includes('099 123'));
pass('Lead conversion fires only after confirmed success, never after failure, with no personal data in analytics');
production.dom.window.close();
for (const mode of [
  { config: { demo: false }, expected: /Poruka je spremna za WhatsApp/, opens: 1 },
  { config: { whatsappNumber: 'invalid' }, expected: /upit nije poslan/, opens: 0 },
  { config: { leadChannel: 'endpoint' }, expected: /Ovo je demo: upit nije poslan/, opens: 0 }
]) {
  const instance = setup(mode.config);
  const document = instance.d;
  document.querySelector('#name').value = 'Test & ime';
  document.querySelector('#phone').value = '+1 403 827 7772';
  document.querySelector('#location').value = 'Split';
  document.querySelector('#message').value = 'Želim bijelu & žutu.\nPovršina 50 m² + strop.';
  document.querySelector('[name=privacy]').checked = true;
  document.querySelector('#quote-form').dispatchEvent(new instance.w.Event('submit', { cancelable: true }));
  assert.match(document.querySelector('.form-status').textContent, mode.expected);
  assert.equal(instance.opened.length, mode.opens);
  if (mode.opens) {
    const text = new URL(instance.opened[0][0]).searchParams.get('text');
    assert.ok(text.includes('Test & ime'));
    assert.ok(text.includes('Želim bijelu & žutu.\nPovršina 50 m² + strop.'));
  }
  assert.equal(instance.w.dataLayer.filter((event) => event.event === 'generate_lead').length, 0);
  assert.equal(instance.errors.length, 0);
  instance.dom.window.close();
}
pass('WhatsApp works outside demo, preserves special characters, rejects invalid destinations and retains optional demo mode');
await mkdir(resolve(root, 'artifacts'), { recursive: true });
await writeFile(resolve(root, 'artifacts/static-qa-results.json'), JSON.stringify({ checks, mode: 'Static checks and jsdom DOM integration; visual browser QA blocked by environment policy', timestamp: new Date().toISOString() }, null, 2));
console.log(`Completed ${checks.length} groups of checks.`);
