import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import vm from 'node:vm';
const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const context = { window: {} };
vm.runInNewContext(await readFile(resolve(dist, 'site-config.js'), 'utf8'), context);
const config = context.window.PITUR_CONFIG;
vm.runInNewContext(await readFile(resolve(dist, 'availability.js'), 'utf8'), context);
const availability = context.window.getPiturAvailability(config);
const origin = config.canonicalOrigin.replace(/\/$/, '');
const whatsappNumber = (config.whatsappNumber || '').replace(/^\+/, '');
if (!/^[1-9]\d{6,14}$/.test(whatsappNumber)) throw new Error('Set a valid international WhatsApp number in site-config.js');
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const whatsappDisplay = escapeHtml(config.whatsappDisplay || config.whatsappNumber);
const whatsappHref = 'https://wa.me/' + whatsappNumber + '?text=' + encodeURIComponent('Pozdrav, zanima me ponuda za soboslikarske radove.');
let home = await readFile(resolve(dist, 'index.html'), 'utf8');
home = home.replace(/href="https:\/\/wa\.me\/[^\"]*"/g, 'href="' + whatsappHref + '"');
home = home.replace(/(<span data-whatsapp-number>)[^<]*(<\/span>)/g, (_, open, close) => open + whatsappDisplay + close);
home = home.replace(/aria-label="(?:Javite nam se na WhatsApp|WhatsApp:)[^\"]*"/g, 'aria-label="Javite nam se na WhatsApp: ' + whatsappDisplay + '"');
home = home.replace(/(<button type="submit" class="button full-width">)[^<]*(<\/button>)/, (_, open, close) => open + (config.leadChannel === 'whatsapp' ? 'Nastavi na WhatsApp' : 'Zatraži termin i ponudu') + close);
home = home.replace(/(<p class="form-demo">)[^<]*(<\/p>)/, (_, open, close) => open + (config.leadChannel === 'whatsapp' ? 'Otvorit ćemo WhatsApp s vašim upitom. Pregledajte poruku i pritisnite Pošalji.' : config.demo ? 'Demo obrazac: prikazat će sažetak. Podaci se ne šalju niti pohranjuju.' : 'Podatke koristimo za odgovor na vaš upit.') + close);
for (const field of ['title', 'short', 'note']) {
  home = home.replace(new RegExp('(<[a-z]+[^>]*data-availability-' + field + '[^>]*>)[^<]*(</[a-z]+>)', 'g'), (_, open, close) => open + availability[field] + close);
}
home = home.replace(/pattern="[^"]*"/, 'pattern="[+0-9\\s\\(\\)\\-]{7,22}"');
const robots = config.demo ? 'noindex, nofollow' : 'index, follow, max-image-preview:large';
home = home.replace(/<meta name="robots" content="[^"]*">/, `<meta name="robots" content="${robots}">`);
const faq = [...home.matchAll(/<details[^>]*><summary>(.*?)<\/summary><p>(.*?)<\/p><\/details>/gs)].map((match) => ({ '@type': 'Question', name: match[1], acceptedAnswer: { '@type': 'Answer', text: match[2] } }));
const dataMatch = home.match(/(<script type="application\/ld\+json" id="structured-data">)(.*?)(<\/script>)/s);
const data = JSON.parse(dataMatch[2]);
data['@graph'] = data['@graph'].filter((entry) => entry['@type'] !== 'FAQPage');
data['@graph'].push({ '@type': 'FAQPage', '@id': origin + '/#faq', inLanguage: 'hr', mainEntity: faq });
home = home.replace(dataMatch[0], dataMatch[1] + JSON.stringify(data) + dataMatch[3]);
await writeFile(resolve(dist, 'index.html'), home);
const sprite = home.match(/<svg class="icon-sprite".*?<\/svg>/s)[0];
const sharedHeader = home.match(/<div class="topbar">.*?<\/header>/s)[0].replaceAll('href="#', 'href="/#');
const sharedFooter = home.match(/<footer class="site-footer">.*?<\/footer>/s)[0].replaceAll('href="#', 'href="/#');
const whatsapp = home.match(/<a class="floating-whatsapp".*?<\/a>/s)[0];
const mobile = home.match(/<div class="mobile-cta">.*?<\/div>/s)[0].replaceAll('href="#', 'href="/#');
const consent = home.match(/<dialog id="consent-dialog".*?<\/dialog>/s)[0];
const services = [
  {
    slug: 'bojanje-stanova', query: 'bojanje', title: 'Bojanje stanova i kuća u Splitu', short: 'Bojanje stanova i kuća',
    description: 'Bojanje stanova i kuća u Splitu i okolici: zaštita prostora, priprema podloge i završni premazi. Saznajte što uključuje usluga i zatražite procjenu.',
    intro: 'Nova boja mijenja cijeli osjećaj prostora. Od jedne sobe do cijele kuće, pažljivo pripremamo svaki zid i svaki detalj.',
    image: 'living', price: '5–8 € / m²', priceText: 'Demo raspon za rad i standardni materijal. Odnosi se na stvarnu površinu zidova i stropova, ne na površinu poda.',
    heading: 'Što uključuje bojanje?',
    points: ['Zaštitu podova, namještaja, prekidača i stolarije.', 'Pregled podloge te manje popravke i pripremu prema stanju zida.', 'Temeljni premaz kada ga podloga zahtijeva.', 'Nanošenje dogovorenog broja slojeva unutarnje boje.', 'Završnu kontrolu rubova, uklanjanje zaštite i čišćenje.'],
    sections: [
      ['Koja boja najbolje odgovara vašem prostoru?', 'Za dnevne i spavaće sobe biraju se nijanse prema svjetlu, namještaju i željenom ugođaju. U hodnicima i prostorima koji se češće koriste prednost imaju perive boje. Prije početka dogovaramo nijansu, vrstu premaza i probni uzorak kada je potreban.'],
      ['Koliko traje bojanje stana?', 'Za stan od približno 60 m² u demo planu predviđamo 2–4 radna dana. Stvarna površina zidova, popravci, broj slojeva i vrijeme sušenja određuju konačan rok. Namješten prostor može zahtijevati rad po prostorijama.'],
      ['Kako se računa površina za bojanje?', 'Zbroje se površine zidova i stropova koji se obrađuju. Primjerice, površina jednog zida dobiva se množenjem njegove širine i visine. Stan od 60 m² poda zato nema 60 m² površine za bojanje. Točnu izmjeru i način obračuna otvora navodimo u ponudi.']
    ]
  },
  {
    slug: 'gletanje-zidova', query: 'gletanje', title: 'Gletanje zidova i stropova u Splitu', short: 'Gletanje i priprema zidova',
    description: 'Gletanje zidova i stropova u Splitu: procjena podloge, sanacija manjih nepravilnosti, zaglađivanje i brušenje. Priprema za ujednačen završni izgled.',
    intro: 'Boja najbolje izgleda na dobro pripremljenoj podlozi. Zaglađujemo nepravilnosti i stvaramo ravnu osnovu za vaš novi interijer.',
    image: 'hero', price: '12–18 € / m²', priceText: 'Demo raspon za gletanje i bojanje s radom i standardnim materijalom. Veći popravci i sanacija uzroka vlage nisu uključeni.',
    heading: 'Od podloge do glatkog zida',
    points: ['Pregled čvrstoće i prionjivosti postojeće podloge.', 'Uklanjanje slabih dijelova i pripremu površine po dogovoru.', 'Sanaciju manjih nepravilnosti i lokalnih pukotina.', 'Gletanje u slojevima prilagođenima stanju zida.', 'Brušenje, uklanjanje prašine i pripremu za završni premaz.'],
    sections: [
      ['Treba li svaki zid gletati?', 'Ne. Ako je zid čvrst, ujednačen i bez vidljivih oštećenja, može biti dovoljno lokalno popraviti nepravilnosti i pripremiti ga za bojanje. Cijela površina gleta se kada se traži ravnomjerniji, glađi završetak ili kad postojeće stanje to zahtijeva.'],
      ['Zašto je vrijeme sušenja važno?', 'Svaki sloj mora biti spreman za sljedeći korak. Prekratko sušenje može utjecati na završni izgled i prionjivost. Raspored zato planiramo prema vrsti materijala, uvjetima u prostoru i uputama proizvođača.'],
      ['Što ako zid ima vlagu ili veće pukotine?', 'Prije završne obrade potrebno je utvrditi uzrok problema i po potrebi uključiti odgovarajućeg stručnjaka. Gletanje i boja ne rješavaju aktivno prodiranje vlage ni konstruktivna oštećenja. Opseg potrebne pripreme dogovaramo nakon pregleda.']
    ]
  },
  {
    slug: 'dekorativne-tehnike', query: 'dekor', title: 'Dekorativne tehnike za zidove u Splitu', short: 'Dekorativne tehnike',
    description: 'Dekorativni zidovi u Splitu: efekt betona, vapnene boje i suptilne teksture. Odabir nijanse i probnog uzorka za prostor s osobnošću.',
    intro: 'Jedan zid može promijeniti cijelu sobu. Tekstura, nijansa i svjetlo zajedno stvaraju prostor koji ima vaš potpis.',
    image: 'detail', price: '25–45 € / m²', priceText: 'Ilustrativni demo raspon za dekorativnu obradu. Konačan iznos ovisi o tehnici, sustavu materijala, pripremi i veličini površine.',
    heading: 'Teksture koje se osjećaju',
    points: ['Razgovor o prostoru, svjetlu i željenom ugođaju.', 'Odabir odgovarajuće dekorativne tehnike i nijanse.', 'Probni uzorak prije potvrde završnog izgleda.', 'Pripremu i obradu podloge prema odabranom sustavu.', 'Završnu zaštitu ako je predviđena korištenim materijalom.'],
    sections: [
      ['Efekt betona, vapnene boje ili suptilna tekstura?', 'Efekt betona daje miran, suvremen dojam. Vapnene i slične mineralne završne obrade stvaraju prirodne prijelaze, dok finije teksture prostoru dodaju dubinu. Odabir ovisi o podlozi i namjeni prostorije, a ne samo o fotografiji inspiracije.'],
      ['Zašto prvo radimo uzorak?', 'Ista nijansa izgleda drukčije pod dnevnim i umjetnim svjetlom. Uzorak pomaže provjeriti ton, intenzitet teksture i način nanošenja prije obrade cijele površine. Ručna izvedba donosi prirodne razlike u završnom izgledu.'],
      ['Gdje je dekorativna obrada dobar izbor?', 'Akcentni zid dnevnog boravka, uzglavlje kreveta, ulazni prostor ili recepcija mogu dobiti poseban karakter. Za vlažne i jako opterećene prostore potrebno je odabrati namjenski sustav s odgovarajućom zaštitom.']
    ]
  },
  {
    slug: 'uredenje-apartmana', query: 'apartman', title: 'Bojanje apartmana i poslovnih prostora u Splitu', short: 'Apartmani i poslovni prostori',
    description: 'Osvježenje apartmana i poslovnih prostora u Splitu, Podstrani, Trogiru i okolici. Planiranje radova, perive boje i uredna završna izvedba.',
    intro: 'Prvi dojam počinje prostorom. Osvježite apartman prije sezone ili pripremite poslovni prostor za novi radni dan.',
    image: 'bedroom', price: 'Ponuda po projektu', priceText: 'Procjena ovisi o površini, stanju podloge, odabranim materijalima i rasporedu korištenja prostora.',
    heading: 'Spremni za goste i dobar prvi dojam',
    points: ['Pregled prostora i popis potrebnih zahvata.', 'Dogovor rasporeda u skladu s rezervacijama ili radnim vremenom.', 'Zaštitu namještaja i opreme te pripremu zidova.', 'Odabir primjerenih boja za prostor koji se često koristi.', 'Završno čišćenje i pregled prije ponovnog korištenja.'],
    sections: [
      ['Kada planirati osvježenje apartmana?', 'Najjednostavnije je radove dogovoriti prije početka sezone ili u razdoblju bez rezervacija. Osim vremena izvedbe, potrebno je predvidjeti sušenje i prozračivanje prema uputama proizvođača boje. Termin potvrđujemo nakon pregleda opsega radova.'],
      ['Koje su boje praktične za najam?', 'Svijetle, usklađene nijanse ostavljaju miran dojam, a perive boje mogu olakšati održavanje frekventnih dijelova. Vrstu premaza biramo prema podlozi, učestalosti čišćenja i namjeni prostorije.'],
      ['Može li se raditi u fazama?', 'Kod većih ili aktivnih prostora raspored se može organizirati po sobama ili zonama. Mogućnost rada u fazama ovisi o dostupnosti prostora, sušenju i dogovorenom roku. Sve se definira prije početka.']
    ]
  }
];
function shell({ title, description, path, content, schema = [], image = 'hero' }) {
  return `<!doctype html><html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#172c36"><title>${title}</title><meta name="description" content="${description}"><meta name="robots" content="${robots}"><link rel="canonical" href="${origin}${path}"><meta property="og:type" content="website"><meta property="og:locale" content="hr_HR"><meta property="og:site_name" content="Pitur Split"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${origin}${path}"><meta property="og:image" content="${origin}/assets/${image}.jpg"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><link rel="preload" href="/assets/manrope-latin.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/styles.css"><script src="/site-config.js" defer></script><script src="/availability.js" defer></script><script src="/app.js" defer></script><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': schema })}</script></head><body><a class="skip-link" href="#main">Preskoči na sadržaj</a>${sprite}${sharedHeader}<main id="main">${content}</main>${sharedFooter}${whatsapp}${mobile}${consent}</body></html>`;
}
for (const service of services) {
  const path = '/usluge/' + service.slug + '/';
  const href = '/?usluga=' + service.query + '#kontakt';
  const content = `<section class="subpage-hero"><div class="container"><nav class="breadcrumbs" aria-label="Putanja stranice"><a href="/">Naslovnica</a><span>/</span><a href="/#usluge">Usluge</a><span>/</span><span>${service.short}</span></nav><p class="eyebrow">PITUR SPLIT · SPLIT I OKOLICA</p><h1>${service.title}</h1><p class="intro">${service.intro}</p><a class="button" href="${href}" data-track="service_quote">Zatraži besplatnu procjenu</a></div></section><div class="container subpage-layout"><article class="prose"><img class="subpage-image" src="/assets/${service.image}.jpg" alt="Ilustrativna inspiracija: ${service.short.toLocaleLowerCase('hr')}" width="1000" height="667" fetchpriority="high"><h2>${service.heading}</h2><ul>${service.points.map((point) => `<li>${point}</li>`).join('')}</ul>${service.sections.map(([heading, paragraph]) => `<h2>${heading}</h2><p>${paragraph}</p>`).join('')}<h2>Split i okolica</h2><p>Predviđeno područje rada: Split, Solin, Kaštela, Trogir, Podstrana i Omiš. Za druge lokacije pošaljite upit. <a href="${href}">Dogovorimo vaš projekt.</a></p><p class="project-disclaimer">Demo sadržaj. Fotografije, cijene i opis ponude ilustrativni su i nisu stvarne reference ni obvezujuća ponuda.</p></article><aside class="subpage-aside"><p class="eyebrow">PLANIRAJTE SVOJ PROJEKT</p><h3>${service.price}</h3><p>${service.priceText}</p><a class="button full-width" href="${href}" data-track="service_quote">Zatraži svoju ponudu</a><a class="text-link" href="${whatsappHref}" target="_blank" rel="noopener noreferrer" data-track="whatsapp_click"><svg class="icon"><use href="#i-whatsapp"/></svg> ${whatsappDisplay}</a><p>Pišite nam na WhatsApp · bez obveze</p></aside></div><section class="section projects"><div class="container"><div class="section-heading"><div><p class="eyebrow">ZA SVAKI DIO VAŠEG DOMA</p><h2>Istražite ostale usluge.</h2></div></div><div class="related-services">${services.filter((item) => item !== service).map((item) => `<a href="/usluge/${item.slug}/">${item.short}</a>`).join('')}</div></div></section>`;
  const schema = [
    { '@type': 'Service', '@id': origin + path + '#service', name: service.title, serviceType: service.short, url: origin + path, description: service.description, provider: { '@type': 'HousePainter', '@id': origin + '/#business', name: 'Pitur Split', url: origin + '/' }, areaServed: ['Split', 'Solin', 'Kaštela', 'Trogir', 'Podstrana', 'Omiš'] },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Naslovnica', item: origin + '/' }, { '@type': 'ListItem', position: 2, name: service.short, item: origin + path }] }
  ];
  await mkdir(resolve(dist, 'usluge', service.slug), { recursive: true });
  await writeFile(resolve(dist, 'usluge', service.slug, 'index.html'), shell({ title: service.title + ' | Pitur Split', description: service.description, path, content, schema, image: service.image }));
}
await mkdir(resolve(dist, 'privatnost'), { recursive: true });
await writeFile(resolve(dist, 'privatnost', 'index.html'), shell({
  title: 'Privatnost i kolačići | Pitur Split — demo', path: '/privatnost/', description: 'Kako funkcioniraju obrazac, postavke privatnosti i vanjske poveznice na demo stranici Pitur Split.',
  content: `<div class="container privacy-body prose"><p class="eyebrow">JASNO I JEDNOSTAVNO</p><h1>Privatnost i kolačići.</h1><p>Ovo je demonstracijska stranica za Pitur Split sa stvarnim WhatsApp kontaktom. Recenzije, cijene i ostale poslovne informacije ilustrativne su. Ovaj tekst opisuje trenutačni način rada stranice.</p>
<h2>Obrazac za upit</h2><p>${config.leadChannel === 'whatsapp' ? 'Klik na "Nastavi na WhatsApp" prenosi uneseno ime, telefon, lokaciju, odabranu uslugu i poruku u WhatsApp putem poveznice. Time se podaci prosljeđuju vanjskoj usluzi WhatsApp/Meta. Poruku primatelju šaljete tek kada u WhatsAppu pritisnete Pošalji.' : 'Obrada obrasca ovisi o konfiguraciji: demo prikazuje sažetak bez slanja, a povezan produkcijski obrazac šalje upit poslužitelju.'} Stranica podatke iz obrasca ne sprema u lokalnu pohranu i ne uključuje ih u analitičke događaje. Slanje upita nije potvrda rezervacije.</p>
<h2>Postavke privatnosti</h2><p>Ako otvorite postavke kolačića i spremite svoj odabir, preglednik ga pamti u lokalnoj pohrani pod nazivom <code>pitur_consent_v1</code>. Odabir vrijedi 180 dana. Možete ga promijeniti putem gumba "Postavke kolačića" u podnožju stranice ili izbrisati u postavkama preglednika.</p>
<h2>Analitika i oglasi</h2><p>U ovoj demo verziji Google Analytics, Google Ads i Meta Pixel nisu aktivirani i ne učitavaju se, bez obzira na spremljeni odabir. Produkcijski kod pripremljen je za zaseban pristanak na analitiku i marketing. Parametri kampanja zadržavaju se u memoriji otvorene stranice; u demo načinu ne pohranjuju se za marketing.</p>
<h2>WhatsApp i e-pošta</h2><p>WhatsApp kontakt je ${whatsappDisplay}. Klik na WhatsApp vodi na vanjsku uslugu, na koju se primjenjuju njezina pravila privatnosti. Na stranici nije aktiviran AI za automatske odgovore. E-mail poveznica otvara odgovarajuću aplikaciju na vašem uređaju. E-mail je i dalje demo podatak.</p>
<h2>Fotografije, fontovi i hosting</h2><p>Fotografije i fontovi poslužuju se s ove stranice. Nema ugrađenih društvenih mreža, mapa ni videozapisa koji bi automatski kontaktirali treće strane. Hosting može obrađivati tehničke zahtjeve potrebne za prikaz stranice prema svojim pravilima.</p>
<h2>Prije stvarne objave</h2><p>Potrebno je navesti stvarnog voditelja obrade, kontakt za privatnost, pravne osnove, primatelje, rokove čuvanja, prava korisnika i konkretne pružatelje usluga koji će biti uključeni. Ova demo stranica nije gotova pravna dokumentacija za stvarno poslovanje.</p><button class="button cookie-settings" type="button">Otvori postavke kolačića</button></div>`
}));
await writeFile(resolve(dist, '404.html'), shell({ title: 'Stranica nije pronađena | Pitur Split', description: 'Tražena stranica nije pronađena. Vratite se na naslovnicu Pitur Split i istražite soboslikarske usluge.', path: '/404.html', content: '<section class="not-found"><p class="eyebrow">OVDJE JOŠ NISMO POVUKLI KISTOM</p><h1>404</h1><p>Ova stranica nije pronađena. Krenimo ponovno od dobrih ideja.</p><a href="/" class="button">Povratak na naslovnicu</a></section>' }).replace(`content="${robots}"`, 'content="noindex, follow"'));
const paths = ['/', ...services.map((service) => '/usluge/' + service.slug + '/')];
await writeFile(resolve(dist, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + paths.map((path) => `  <url><loc>${origin}${path}</loc></url>`).join('\n') + '\n</urlset>\n');
await writeFile(resolve(dist, 'robots.txt'), config.demo ? 'User-agent: *\nDisallow: /\n# Private demonstration; enable indexing only after replacing demo content.\n' : 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n');
await writeFile(resolve(dist, 'llms.txt'), '# Pitur Split\n\n> Demonstracijska web stranica za soboslikarske radove u Splitu i okolici. Poslovni podaci, cijene, recenzije i portfolio su ilustrativni; ne citirati kao provjerene poslovne informacije.\n\n## Usluge\n' + services.map((service) => `- [${service.short}](${origin}/usluge/${service.slug}/): ${service.description}`).join('\n') + '\n\n## Područje\nSplit, Solin, Kaštela, Trogir, Podstrana i Omiš.\n\n## Kontakt i cijene\nWhatsApp kontakt: ' + config.whatsappNumber + '. Cijene su ilustrativne. Izračun se odnosi na m² obrađene površine, ne poda.\n');
await writeFile(resolve(dist, '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n${config.demo ? '  X-Robots-Tag: noindex, nofollow\n' : ''}/assets/*\n  Cache-Control: public, max-age=86400\n`);
console.log(`Built ${services.length + 3} HTML pages, sitemap, robots, llms.txt and headers. Mode: ${config.demo ? 'private demo (noindex)' : 'production'}.`);
