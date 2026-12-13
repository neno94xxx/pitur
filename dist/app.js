(() => {
  'use strict';
  const config = window.PITUR_CONFIG || { demo: true };
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const availability = window.getPiturAvailability?.(config);
  if (availability) {
    for (const field of ['title', 'short', 'note']) {
      $$('[data-availability-' + field + ']').forEach((node) => { node.textContent = availability[field]; });
    }
  }
  const safeStore = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch { /* Storage may be disabled. */ } },
    remove(key) { try { localStorage.removeItem(key); } catch { /* Keep the page usable. */ } }
  };
  let consent = { analytics: false, marketing: false };
  try {
    const saved = JSON.parse(safeStore.get('pitur_consent_v1'));
    if (saved && Date.now() - saved.updated < 180 * 86400000) {
      consent = { analytics: saved.analytics === true, marketing: saved.marketing === true };
    }
  } catch { /* Invalid preferences default to no optional tracking. */ }
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('consent', 'default', {
    analytics_storage: 'denied', ad_storage: 'denied',
    ad_user_data: 'denied', ad_personalization: 'denied',
    functionality_storage: 'granted', security_storage: 'granted'
  });
  const params = new URLSearchParams(location.search);
  const campaign = {};
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'gbraid', 'wbraid', 'fbclid']) {
    const value = params.get(key);
    if (value) campaign[key] = value.slice(0, 300);
  }
  const hasTracking = Boolean(config.ga4Id || config.googleAdsId || config.metaPixelId);
  let googleStarted = false;
  let metaStarted = false;
  let gaConfigured = false;
  let adsConfigured = false;
  function script(src) {
    const element = document.createElement('script');
    element.src = src; element.async = true;
    document.head.append(element);
  }
  function applyConsent() {
    window.gtag('consent', 'update', {
      analytics_storage: consent.analytics ? 'granted' : 'denied',
      ad_storage: consent.marketing ? 'granted' : 'denied',
      ad_user_data: consent.marketing ? 'granted' : 'denied',
      ad_personalization: consent.marketing ? 'granted' : 'denied'
    });
    // Demo never loads external analytics, even if IDs were accidentally added.
    if (config.demo) return;
    if (consent.marketing && Object.keys(campaign).length) {
      safeStore.set('pitur_attribution_v1', JSON.stringify({ campaign, updated: Date.now() }));
    }
    const googleId = consent.analytics && config.ga4Id || consent.marketing && config.googleAdsId;
    if (googleId && !googleStarted) {
      googleStarted = true;
      script('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(googleId));
      window.gtag('js', new Date());
    }
    if (consent.analytics && config.ga4Id && !gaConfigured) {
      gaConfigured = true;
      window.gtag('config', config.ga4Id, { allow_google_signals: consent.marketing });
    }
    if (consent.marketing && config.googleAdsId && !adsConfigured) {
      adsConfigured = true;
      window.gtag('config', config.googleAdsId);
    }
    if (consent.marketing && config.metaPixelId && !metaStarted) {
      metaStarted = true;
      if (!window.fbq) {
        const fbq = window.fbq = function () { fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments); };
        fbq.push = fbq; fbq.loaded = true; fbq.version = '2.0'; fbq.queue = [];
      }
      script('https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('consent', 'grant');
      window.fbq('init', config.metaPixelId);
      window.fbq('track', 'PageView');
    }
  }
  function track(event, detail = {}) {
    // Only non-personal event data; names, phones and messages never enter analytics.
    if (config.demo || (!consent.analytics && !consent.marketing)) return;
    window.dataLayer.push({ event, ...detail });
    if (consent.analytics && config.ga4Id) window.gtag('event', event, { ...detail, send_to: config.ga4Id });
    if (event === 'generate_lead' && consent.marketing) {
      if (config.googleAdsId && config.googleAdsLeadLabel) {
        window.gtag('event', 'conversion', { send_to: config.googleAdsId + '/' + config.googleAdsLeadLabel });
      }
      if (window.fbq) window.fbq('track', 'Lead');
    }
  }
  applyConsent();
  $$('[data-track]').forEach((element) => element.addEventListener('click', () => track(element.dataset.track)));
  if ($('#year')) $('#year').textContent = new Date().getFullYear();

  const menu = $('.menu-toggle');
  function closeMenu() { menu?.setAttribute('aria-expanded', 'false'); $('#main-nav')?.classList.remove('is-open'); }
  menu?.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open));
    $('#main-nav').classList.toggle('is-open', open);
  });
  $$('#main-nav a').forEach((link) => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMenu(); });
  document.addEventListener('click', (event) => { if (!event.target.closest('.site-header')) closeMenu(); });

  $$('.filter-button').forEach((button) => button.addEventListener('click', () => {
    $$('.filter-button').forEach((other) => {
      const active = other === button;
      other.classList.toggle('active', active);
      other.setAttribute('aria-pressed', String(active));
    });
    $$('.project-card').forEach((card) => { card.hidden = button.dataset.filter !== 'all' && card.dataset.category !== button.dataset.filter; });
  }));
  const projects = [
    { title: 'Više svjetla. Više doma.', image: 'living', alt: 'Svijetli dnevni boravak u neutralnim nijansama', text: 'Koncept osvježenja obiteljskog stana na Žnjanu: priprema podloge, zaglađivanje manjih nepravilnosti te bojanje zidova toplom bijelom bojom. Svijetle površine i čisti rubovi daju prostoru miran, prozračan dojam. Fotografija i opis ilustriraju mogući rezultat, nisu izvedeni projekt.' },
    { title: 'Zid s karakterom.', image: 'detail', alt: 'Interijer u toplim tonovima s dekorativnim zidovima', text: 'Inspiracija za dekorativnu obradu dnevnog boravka u Solinu. Prirodne nijanse i suptilna tekstura stvaraju toplinu bez suvišnih detalja. Tehnika i nijansa biraju se nakon probnog uzorka. Fotografija i opis služe kao ilustracija.' },
    { title: 'Spremno za „dobro došli”.', image: 'bedroom', alt: 'Svijetla spavaća soba apartmana', text: 'Koncept pripreme apartmana u Podstrani za novu sezonu: obnova zidova, uklanjanje manjih tragova korištenja i izbor perive završne boje. Uredan prostor koji ostavlja dobar prvi dojam. Ovo je demo inspiracija, a ne stvarna referenca.' }
  ];
  const projectDialog = $('#project-dialog');
  projectDialog?.setAttribute('aria-labelledby', 'dialog-title');
  $$('.project-card').forEach((card) => card.addEventListener('click', () => {
    const project = projects[Number(card.dataset.project)];
    $('#dialog-title').textContent = project.title;
    $('#dialog-description').textContent = project.text;
    $('#dialog-image').src = '/assets/' + project.image + '.jpg';
    $('#dialog-image').alt = project.alt;
    projectDialog.showModal();
  }));
  $$('dialog').forEach((dialog) => {
    dialog.querySelector('.dialog-close')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) {
        const rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
      }
    });
  });
  $('#project-quote')?.addEventListener('click', () => projectDialog.close());

  const range = $('#calc-area');
  const calcService = $('#calc-service');
  const rates = { painting: [5, 8], skim: [12, 18], decor: [25, 45] };
  const serviceNames = { painting: 'Bojanje', skim: 'Gletanje i bojanje', decor: 'Dekorativne tehnike' };
  const format = new Intl.NumberFormat('hr-HR');
  function updateEstimate() {
    if (!range || !calcService) return;
    const area = Number(range.value), rate = rates[calcService.value];
    $('#area-value').textContent = format.format(area) + ' m²';
    range.setAttribute('aria-valuetext', area + ' četvornih metara');
    $('#price-value').textContent = format.format(area * rate[0]) + ' – ' + format.format(area * rate[1]) + ' €';
    $('.range-label label').textContent = calcService.value === 'decor' ? 'Površina dekorativnog zida' : 'Površina zidova i stropova';
  }
  range?.addEventListener('input', updateEstimate);
  calcService?.addEventListener('change', updateEstimate);
  updateEstimate();
  $('#use-estimate')?.addEventListener('click', () => {
    $('#service').value = serviceNames[calcService.value];
    $('#message').value = 'Zanima me ' + serviceNames[calcService.value].toLocaleLowerCase('hr') + ' za približno ' + range.value + ' m² površine. Okvirni demo izračun: ' + $('#price-value').textContent + '.';
    $('#kontakt').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    $('#name').focus({ preventScroll: true });
    track('estimate_request', { service: calcService.value, surface_area: Number(range.value) });
  });
  if ($('#service') && params.get('usluga')) {
    const names = { bojanje: 'Bojanje', gletanje: 'Gletanje i bojanje', dekor: 'Dekorativne tehnike', apartman: 'Uređenje apartmana' };
    $('#service').value = names[params.get('usluga')] || 'Bojanje';
  }

  const form = $('#quote-form');
  let formStarted = false;
  form?.addEventListener('focusin', () => {
    if (!formStarted) { track('form_start', { form_name: 'quote' }); formStarted = true; }
  });
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    if (data.website) return;
    const status = $('.form-status');
    const submit = form.querySelector('[type=submit]');
    status.hidden = false;
    status.replaceChildren();
    function message(title, text) {
      status.replaceChildren();
      const heading = document.createElement('strong'); heading.textContent = title;
      const paragraph = document.createElement('p'); paragraph.textContent = text;
      status.append(heading, paragraph);
    }
    const summary = data.service + ' · ' + data.location + '\n' + data.name + ' · ' + data.phone + (data.message ? '\n' + data.message : '');
    if (config.leadChannel === 'whatsapp') {
      const number = (config.whatsappNumber || '').replace(/^\+/, '');
      if (!/^[1-9]\d{6,14}$/.test(number)) {
        message('WhatsApp trenutačno nije dostupan.', 'Vaš upit nije poslan. Pokušajte ponovno kasnije.');
        return;
      }
      const text = 'Pozdrav, zanima me ponuda za soboslikarske radove.\n\n'
        + 'Ime: ' + data.name.trim() + '\n'
        + 'Telefon: ' + data.phone.trim() + '\n'
        + 'Lokacija: ' + data.location.trim() + '\n'
        + 'Usluga: ' + data.service
        + (data.message.trim() ? '\nDetalji: ' + data.message.trim() : '');
      const url = 'https://wa.me/' + number + '?text=' + encodeURIComponent(text);
      message('Poruka je spremna za WhatsApp.', 'U WhatsAppu pregledajte poruku i pritisnite Pošalji. Ako se razgovor nije otvorio, upotrijebite poveznicu ispod.');
      const link = document.createElement('a');
      link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer';
      link.className = 'text-link'; link.textContent = 'Otvori poruku u WhatsAppu';
      link.addEventListener('click', () => track('whatsapp_click', { source: 'quote_form_fallback', service: data.service }));
      status.append(link);
      // Opening a chat does not confirm delivery. Do not count it as generate_lead.
      track('whatsapp_click', { source: 'quote_form', service: data.service });
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    if (config.demo) {
      message('Ovako bi izgledao vaš upit za termin.', summary + '\n\nOvo je demo: upit nije poslan, termin nije rezerviran i podaci nisu pohranjeni.');
      status.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }
    if (!config.leadEndpoint) {
      message('Slanje obrasca trenutačno nije dostupno.', 'Javite nam se telefonom ili putem WhatsAppa. Vaš upit nije poslan.');
      return;
    }
    submit.disabled = true;
    submit.textContent = 'Šaljemo vaš upit…';
    message('Slanje u tijeku…', 'Molimo pričekajte potvrdu.');
    const payload = { name: data.name.trim(), phone: data.phone.trim(), location: data.location.trim(), service: data.service, message: data.message.trim(), privacy: true };
    if (consent.marketing) {
      try {
        const saved = JSON.parse(safeStore.get('pitur_attribution_v1'));
        payload.attribution = Object.keys(campaign).length ? campaign : saved && Date.now() - saved.updated < 30 * 86400000 ? saved.campaign : {};
      } catch { payload.attribution = campaign; }
    }
    try {
      const response = await fetch(config.leadEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error('Request failed');
      const result = await response.json();
      if (result.success !== true) throw new Error('Delivery not confirmed');
      message('Hvala! Vaš upit je zaprimljen.', 'Javit ćemo vam se na navedeni broj radi procjene i potvrde dostupnog termina. Slanje upita još nije potvrda rezervacije.');
      track('generate_lead', { service: data.service, form_name: 'quote' });
      form.reset(); formStarted = false;
    } catch {
      message('Upit nije poslan.', 'Pokušajte ponovno ili nam se javite telefonom. Uneseni podaci ostali su u obrascu.');
    } finally {
      submit.disabled = false; submit.textContent = 'Zatraži termin i ponudu';
    }
  });

  const consentDialog = $('#consent-dialog');
  function openPreferences() {
    if (!consentDialog) return;
    $('#consent-analytics').checked = consent.analytics;
    $('#consent-marketing').checked = consent.marketing;
    consentDialog.showModal();
  }
  $$('.cookie-settings').forEach((button) => button.addEventListener('click', openPreferences));
  function saveConsent(next) {
    const revoked = consent.analytics && !next.analytics || consent.marketing && !next.marketing;
    consent = next;
    safeStore.set('pitur_consent_v1', JSON.stringify({ ...next, updated: Date.now() }));
    if (!next.marketing) safeStore.remove('pitur_attribution_v1');
    if (!next.marketing && window.fbq) window.fbq('consent', 'revoke');
    if (!next.analytics && config.ga4Id) window['ga-disable-' + config.ga4Id] = true;
    if (revoked) {
      const cookies = document.cookie.split(';').map((c) => c.split('=')[0].trim());
      for (const name of cookies) {
        if (/^(_ga|_gid|_gat|_gcl|_fbp|_fbc)/.test(name)) {
          const base = name + '=; Max-Age=0; path=/';
          document.cookie = base;
          document.cookie = base + '; domain=' + location.hostname;
          const parts = location.hostname.split('.');
          for (let i = 0; i < parts.length - 1; i++) document.cookie = base + '; domain=.' + parts.slice(i).join('.');
        }
      }
    }
    applyConsent();
    consentDialog?.close();
    $('.consent-banner')?.remove();
    if (revoked && !config.demo) location.reload();
  }
  $('#consent-save')?.addEventListener('click', () => saveConsent({ analytics: $('#consent-analytics').checked, marketing: $('#consent-marketing').checked }));
  $('#consent-reject')?.addEventListener('click', () => saveConsent({ analytics: false, marketing: false }));
  let consentIsCurrent = false;
  try { const saved = JSON.parse(safeStore.get('pitur_consent_v1')); consentIsCurrent = saved && Date.now() - saved.updated < 180 * 86400000; } catch { /* Show choices. */ }
  if (!config.demo && hasTracking && !consentIsCurrent) {
    const banner = document.createElement('aside');
    banner.className = 'consent-banner'; banner.setAttribute('aria-label', 'Privatnost i kolačići');
    const text = document.createElement('p'); text.textContent = 'Uz vaš pristanak koristimo analitiku i mjerenje oglasa. Vi odlučujete što želite uključiti.';
    const actions = document.createElement('div'); actions.className = 'consent-actions';
    for (const [label, action] of [
      ['Prihvati sve', () => saveConsent({ analytics: true, marketing: true })],
      ['Samo nužni', () => saveConsent({ analytics: false, marketing: false })],
      ['Postavke', openPreferences]
    ]) {
      const button = document.createElement('button'); button.className = 'button button-outline'; button.textContent = label; button.addEventListener('click', action); actions.append(button);
    }
    banner.append(text, actions); document.body.append(banner);
  }
})();
