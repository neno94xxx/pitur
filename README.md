# Pitur Split — demo za pitur.hr

Statička stranica na hrvatskom: naslovnica, četiri stranice usluga, privatnost i 404. Nema runtime frameworka ni vanjskih fontova/slika. Sav sadržaj isporučuje se u HTML-u, a interakcije dodaje mali JavaScript.

## Lokalno pokretanje

Potrebni su Node.js 24+ i npm.

```sh
npm ci --cache .npm-cache
npm run build
npm start
```

Otvorite `http://127.0.0.1:4173`. Datoteke za bilo koji statički hosting nalaze se u `dist/`. Hosting treba posluživati direktorijske URL-ove putem njihovog `index.html` i vratiti `404.html` uz HTTP status 404 za nepostojeće putanje.

## Objava na Vercelu

Projekt je pripremljen za import GitHub repozitorija. U Vercelu odaberite repozitorij i ostavite Root Directory na korijenu repozitorija (`.`); `package.json` i `vercel.json` nalaze se izravno u njegovu korijenu.

`vercel.json` definira Framework Preset **Other**, build `node scripts/build.mjs`, Output Directory `dist` i URL-ove sa završnom kosom crtom. Instalacija paketa tijekom objave preskače se jer generator koristi samo ugrađene Node module. Razvojne ovisnosti i dalje se instaliraju lokalno za testiranje.

Sigurnosna zaglavlja i cache fotografija/fontova definirani su i u Vercel konfiguraciji. `dist/_headers` ostaje dostupan drugim kompatibilnim hosting platformama. Demo zadržava `noindex`, izmišljene kontakte i obrazac koji ne šalje podatke. Spajanje repozitorija samo po sebi ne povezuje domenu pitur.hr; nju treba dodati projektu i uskladiti DNS nakon uspješne objave.

Referenca: [Vercel konfiguracija](https://vercel.com/docs/project-configuration/vercel-json), [import Git repozitorija](https://vercel.com/docs/git).

## Što je uključeno

- Responzivan dizajn, mobilna navigacija i donja kontaktna traka.
- Uvod problem → rješenje → konkretna ponuda: 100 m² zidova i stropova za okvirno 500–800 €.
- Istaknuti slobodni termini u zaglavlju, hero sekciji i obrascu, s pozivom na rezervaciju.
- Lebdeći WhatsApp, telefon, kontaktni obrazac s validacijom i zaštitnim honeypot poljem.
- Kalkulator po m² obrađene površine: bojanje 5–8 €, gletanje i bojanje 12–18 €, dekor 25–45 €. Sve su cijene demo primjeri.
- Filteri portfolija i prikaz detalja u nativnom modalu.
- Zasebne odredišne stranice: `/usluge/bojanje-stanova/`, `/usluge/gletanje-zidova/`, `/usluge/dekorativne-tehnike/`, `/usluge/uredenje-apartmana/`.
- Hrvatski sadržaj, jedinstveni naslovi/opisi, canonical, Open Graph, lokalni `HousePainter`, `Service`, `BreadcrumbList` i FAQ JSON-LD.
- `sitemap.xml`, `robots.txt`, `llms.txt`, favicon i osnovne HTTP zaglavlja za kompatibilne statičke hostinge.
- Priprema za Google Analytics 4, Google Ads i Meta Pixel, uz zasebnu privolu za analitiku i marketing.
- Poštivanje `prefers-reduced-motion`, vidljivi fokusi, oznake obrazaca, navigacija tipkovnicom i lokalno poslužen Manrope font.

## Demo i stvarno slanje

`dist/site-config.js` ima `demo: true`. Demo obrazac samo prikazuje sažetak u otvorenoj stranici. Ne šalje niti sprema osobne podatke. U demou se analitika i oglašivačke oznake nikad ne učitavaju, čak ni ako se unesu ID-ovi.

Recenzije, kontakti, lokacije projekata, cijene i opisi tvrtke su ilustrativni i tako su označeni. Fotografije su inspiracija, ne stvarne reference. Ne dodaje se izmišljeni `aggregateRating` u schema podatke. Telefon je `+385 99 000 0000`, WhatsApp `385990000000`, e-mail `pozdrav@pitur.hr`.

## Prelazak na pitur.hr

Raspoloživost se podešava u `dist/site-config.js`, poljem `availability`: `month` je mjesec u obliku `YYYY-MM`, `slots` je broj slobodnih termina, a `illustrative: true` označava demo. Trenutačno su zadana 3 termina za studeni 2026. Isti podatak koristi se na svim mjestima i ne smanjuje se klikom ili slanjem upita. Nakon isteka mjeseca, prema vremenskoj zoni Europe/Zagreb, prikazuje se opća poruka za provjeru novih termina. U produkciji se ilustrativni broj ne prikazuje; za stvarni raspored upisati provjerene podatke i `illustrative: false`, pa pokrenuti build. Slanje obrasca predstavlja upit, a ne potvrđenu rezervaciju.

1. Zamijeniti demo podatke, fotografije, tvrdnje i recenzije provjerenim sadržajem u `dist/index.html` i `scripts/build.mjs`. Zamijeniti demo telefone, WhatsApp poveznice i e-mail u oba predloška te uskladiti `site-config.js`. Ukloniti demo oznake tek kad sadržaj odgovara stvarnom poslovanju.
2. Urediti stvarne podatke poslovnog subjekta i pravila privatnosti; po potrebi dopuniti lokalni schema objekt adresom, telefonom i radnim vremenom koji su vidljivi na stranici.
3. Postaviti HTTPS backend za upite i njegov URL u `leadEndpoint`. Backend treba validirati ulaz, ograničiti broj zahtjeva, spriječiti spam i stvarno poslati/spremiti upit. Uspjeh mora vratiti HTTP 2xx i JSON `{ "success": true }`. Frontend inače prikazuje pogrešku i ne broji konverziju. Tajne i SMTP ključevi nikada ne pripadaju u `site-config.js`.
4. Unijeti stvarni `ga4Id`, `googleAdsId`, `googleAdsLeadLabel` i/ili `metaPixelId`. Uključiti samo korištene platforme. Promijeniti opis privatnosti prema aktivnim alatima.
5. Postaviti `demo: false` i pokrenuti `npm run build`. Time se ažuriraju robots metatagovi, `robots.txt` i `_headers` za indeksiranje. Provjeriti da na stvarnom hostingu nema dodatnog `noindex` zaglavlja. Skripta ne uklanja izmišljene podatke umjesto urednika.
6. Povezati pitur.hr sa stvarnim hostingom, postaviti DNS i HTTPS te preusmjeriti www na odabranu canonical domenu. Domena još nije povezana ovim projektom.
7. Provjeriti slanje upita, mobilni prikaz, privole i događaje u Google Tag Assistantu/Meta Events Manageru. Prijaviti sitemap u Search Console i uskladiti podatke s Google Business Profileom.

Privatna demo objava i `noindex` služe pregledu. Demo se ne koristi kao odredište stvarnih plaćenih kampanja. Nije moguće jamčiti SEO poziciju, uključenje u AI odgovore, konverzijsku stopu ili ocjenu Lighthousea samo implementacijom.

## Kampanje i mjerenje

Primjer relevantne odredišne stranice:

```text
https://pitur.hr/usluge/bojanje-stanova/?utm_source=google&utm_medium=cpc&utm_campaign=bojanje_split
```

Klik s usluge vodi na obrazac s unaprijed odabranom uslugom. Praćenje događaja: `header_quote`, `hero_quote`, `service_quote`, `mobile_quote`, `phone_click`, `whatsapp_click`, `email_click`, `form_start`, `estimate_request` i `generate_lead`.

`generate_lead` se šalje samo nakon potvrđenog uspješnog odgovora backenda. Klik na WhatsApp/telefon nije potvrđeni upit. Imena, telefoni i poruke ne ulaze u analitičke događaje. UTM i klik identifikatori pohranjuju se samo uz marketing privolu; pri slanju se uzimaju u obzir najviše 30 dana. Privola vrijedi 180 dana i može se opozvati kroz podnožje. Opcijske oznake ostaju blokirane do pristanka.

Google podržava standardni SEO i strukturirane podatke za razumijevanje sadržaja; `llms.txt` je dodatni čitljiv pregled i nije jamstvo AI vidljivosti. Reference: [Google Search izgled i AI značajke](https://developers.google.com/search/docs/appearance/), [LocalBusiness](https://developers.google.com/search/docs/appearance/structured-data/local-business), [postavljanje privole](https://developers.google.com/tag-platform/security/guides/consent).

## Održavanje i provjera

- Glavna stranica: `dist/index.html`; izgled: `dist/styles.css`; interakcije: `dist/app.js`.
- Predlošci usluga i privatnosti: `scripts/build.mjs`. Nakon promjene pokrenuti `npm run build`.
- `npm test`: statičke provjere i DOM integracijski testovi putem jsdom-a. Provjerava svih 7 stranica, metadata, JSON-LD, datoteke, poveznice, kalkulator, obrasce, privole i uspješnu/neuspješnu konverziju.
- `npm run test:browser`: Playwright + axe testovi uz pokrenut lokalni server. Na Windowsu koristi instalirani Chrome; druga putanja može se zadati varijablom `CHROME_PATH`. Izvještaji i screenshotovi idu u ignorirani `artifacts/`.
- U ovom okruženju pokretanje preglednika blokirala je sigurnosna politika. Vizualni browser QA, stvarni WCAG kontrast, Core Web Vitals i Lighthouse rezultati zato nisu potvrđeni. Statičke i DOM provjere su prošle.

## Izvori fotografija i font

Lokalne demo fotografije preuzete su s Unsplasha:

- `hero.jpg`: https://images.unsplash.com/photo-1600210492486-724fe5c67fb0
- `living.jpg`: https://images.unsplash.com/photo-1600607687939-ce8a6c25118c
- `detail.jpg`: https://images.unsplash.com/photo-1616486338812-3dadae4b4ace
- `bedroom.jpg`: https://images.unsplash.com/photo-1615874959474-d609969a20ed

Manrope: lokalni latin i latin-ext WOFF2 iz `@fontsource-variable/manrope` 5.2.8; licenca SIL Open Font License 1.1. Pogledati `dist/assets/OFL.txt`.

Sites identitet sačuvan je u `.openai/hosting.json`. Ne stvarati novi Site pri izmjeni postojećeg projekta. `node_modules`, npm cache, testni artefakti i arhive nisu dio izvornog repozitorija.
