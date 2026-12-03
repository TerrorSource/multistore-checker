// Gratis-producten-checker, overgenomen uit de multistorechecker: zoekt op
// Kruidvat NL/BE en Trekpleister naar producten zonder prijs (verkoopprijs
// 0 - 0.48 EUR, "Geen prijs aanwezig") en meldt die via Telegram. Alle drie
// draaien op Spartacus (Trekpleister sinds najaar 2026).

const path = require('path');
// Via het module-object aangeroepen (stores.net.fetch, stores.withRetry),
// zodat tests de netwerkkant kunnen vervangen.
const stores = require('./stores');
const { BROWSER_HEADERS, extractSpartacusState, findSearchModel } = stores;
const { validTargets, broadcast, sendList, escapeHTML, escapeAttr, outageReminderDue, outageAge, reminderEvery } = require('./watcher');
const { readJson, writeJsonAtomic } = require('./storage');

const { DATA_DIR } = require('./datadir');

// Instelbaar (o.a. door tests): pauze tussen de sites.
const settings = { siteDelayMs: 2000 };

// Producten die zo lang niet meer in de resultaten zaten, vergeten we weer;
// duiken ze daarna opnieuw op, dan melden we ze als nieuw. Het bestand heet
// en werkt exact als in multistorechecker v1.x, zodat een bestaande seen.json
// gewoon meegenomen wordt.
const SEEN_FILE = path.join(DATA_DIR, 'seen.json');
// Lopende storingen per winkel ({ since, error, lastNotified }): een storing
// wordt één keer gemeld en daarna, zolang hij duurt, eens per dag herinnerd
// (watcher.settings.outageReminderMs).
const OUTAGE_FILE = path.join(DATA_DIR, 'gratis-outages.json');
const DEFAULT_ONLY_NEW_DAYS = 7;

// Zoekfilter: producten met een verkoopprijs tussen 0 en 0.48 EUR
// (de "Geen prijs aanwezig" / gratis producten staan hier tussen).
// Het filter staat hier in de querystring; anders dan bij een vrije zoekterm
// (zie stores.js) levert dat GEEN stale resultaten op: geverifieerd
// (2026-09) tegen een echte browser — querystring- en padvorm geven dezelfde,
// verse productlijst.
const QUERY = ':price-asc:salePriceRange:0%20TO%200.48';

const gratisSites = {
  // Kruidvat NL & BE draaien op het Spartacus-platform; de productdata staat
  // server-side gerenderd in <script id="spartacus-app-state">.
  nl: {
    key: 'nl',
    displayName: 'Kruidvat NL',
    domain: 'https://www.kruidvat.nl',
    platform: 'spartacus',
    checkUrl: `https://www.kruidvat.nl/search/:price-asc?query=${QUERY}&pageSize=100&sortCode=price-asc`
  },
  be: {
    key: 'be',
    displayName: 'Kruidvat BE',
    domain: 'https://www.kruidvat.be',
    platform: 'spartacus',
    // BE heeft een /nl/ locale-prefix (anders volgt een 301-redirect).
    checkUrl: `https://www.kruidvat.be/nl/search/:price-asc?query=${QUERY}&pageSize=100&sortCode=price-asc`
  },
  // Trekpleister is in het najaar van 2026 naar Spartacus gemigreerd en
  // gebruikt nu dezelfde URL-vorm als Kruidvat.
  tp: {
    key: 'tp',
    displayName: 'Trekpleister NL',
    domain: 'https://www.trekpleister.nl',
    platform: 'spartacus',
    checkUrl: `https://www.trekpleister.nl/search/:price-asc?query=${QUERY}&pageSize=100&sortCode=price-asc`
  }
};

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// --- Geziene producten (voor 'alleen nieuwe melden') -----------------------

// Structuur: { "<siteKey>": { "<productCode>": "<laatst gezien, ISO>" } }
function loadSeen() {
  const { data } = readJson(SEEN_FILE, {});
  return (data && typeof data === 'object' && !Array.isArray(data)) ? data : {};
}

function saveSeen(seen) {
  try {
    writeJsonAtomic(SEEN_FILE, seen);
  } catch (err) {
    console.error('seen.json opslaan mislukt:', err.message);
  }
}

function pruneSeen(seen, maxAgeDays) {
  const cutoff = Date.now() - maxAgeDays * 24 * 60 * 60 * 1000;
  for (const siteKey of Object.keys(seen)) {
    for (const [code, iso] of Object.entries(seen[siteKey])) {
      if (new Date(iso).getTime() < cutoff) delete seen[siteKey][code];
    }
  }
}

// --- Beschikbaarheid ----------------------------------------------------------
//
// Bij "geen prijs"-producten is er een belangrijk verschil tussen "niet op
// voorraad" en "wel voorraad, maar niet te bestellen" (de winkel heeft het
// product uit de verkoop gehaald: purchasable false). Voor de gebruiker is dat
// onderscheid precies waar het om gaat, dus we geven het expliciet door.
//
//   available   -> voorraad én te koop (dít is het moment om te proberen)
//   unorderable -> voorraad aanwezig, maar niet te koop
//   outOfStock  -> geen voorraad
//   unknown     -> geen informatie
const AVAILABILITY_TEXT = {
  available: 'op voorraad',
  outOfStock: 'niet op voorraad',
  unknown: 'onbekend'
};
const UNORDERABLE_TEXT = 'niet bestelbaar';

// inStock blijft bestaan voor de filters: true = bestelbaar, false = niet
// (uitverkocht óf niet bestelbaar), null = onbekend.
function inStockOf(availability) {
  if (availability === 'available') return true;
  if (availability === 'unknown') return null;
  return false;
}

// --- Scraper (Spartacus: Kruidvat NL/BE en Trekpleister) ------------------

// Gooit een fout als de pagina geen leesbare zoekresultaten bevat: dan is de
// site omgebouwd, en dat moet als storing gemeld worden in plaats van als
// "geen gratis producten gevonden".
function scrapeSpartacus(html, site) {
  const state = extractSpartacusState(html);
  if (!state) throw new Error('geen productdata in de pagina (sitestructuur gewijzigd?)');
  const model = findSearchModel(state);
  if (!model) throw new Error('geen zoekresultaten in de pagina (sitestructuur gewijzigd?)');

  // Een ontbrekend price-object telt ook als "geen prijs aanwezig".
  return model.products
    .filter(p => !p.price || p.price.value === 0)
    .map(p => {
      let link = p.url || '#';
      if (!link.startsWith('http')) link = site.domain + link;
      // Bestelbaar = voorraad (stock.stockLevelStatus) én purchasable niet
      // false. Getest op 2026-12-02 met 14 gratis producten van Kruidvat NL:
      // precies de producten met voorraad en purchasable true waren in de
      // winkelwagen te krijgen. inStockFlag is GEEN signaal: dat stond bij
      // alle 14 op false, ook bij de bestelbare (t/m 2.12.0 vielen die
      // daardoor weg als "niet bestelbaar"). Alleen true telt nog mee.
      // De knop op de site zelf en een anonieme winkelwagen weigeren
      // prijsloze artikelen met 400 "product.invalidPrice"; dat zegt dus niets
      // over de bestelbaarheid langs andere weg.
      const warehouse = p.stock && p.stock.stockLevelStatus;
      let availability;
      if (p.inStockFlag === true) {
        availability = 'available';
      } else if (warehouse) {
        availability = warehouse === 'outOfStock' ? 'outOfStock'
          : (p.purchasable === false ? 'unorderable' : 'available');
      } else if (p.inStockFlag === false) {
        availability = 'outOfStock';
      } else {
        availability = 'unknown';
      }
      return {
        name: p.name || 'Onbekend',
        link,
        code: String(p.code || 'onbekend'),
        // Voor de pagina "Gratis producten" op het dashboard.
        image: stores.mapSpartacusProduct(p, site).image,
        availability,
        inStock: inStockOf(availability)
      };
    });
}

// --- Check ------------------------------------------------------------------

// Geeft { products } of, na één herkansing, { error } terug, zodat de caller
// een storing kan onderscheiden van "0 gratis producten gevonden".
async function scrapeSite(site) {
  try {
    const products = await stores.withRetry(async () => {
      const res = await stores.net.fetch(site.checkUrl, { headers: BROWSER_HEADERS, redirect: 'follow' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return scrapeSpartacus(await res.text(), site);
    });
    return { products };
  } catch (err) {
    console.error(`${site.displayName}: ophalen mislukt: ${err.message}`);
    return { error: err.message };
  }
}

function loadOutages() {
  const { data } = readJson(OUTAGE_FILE, {});
  return (data && typeof data === 'object' && !Array.isArray(data)) ? data : {};
}

function saveOutages(outages) {
  try {
    writeJsonAtomic(OUTAGE_FILE, outages);
  } catch (err) {
    console.error('gratis-outages.json opslaan mislukt:', err.message);
  }
}

function stockText(p) {
  if (p.availability === 'unorderable') return UNORDERABLE_TEXT;
  return AVAILABILITY_TEXT[p.availability] || AVAILABILITY_TEXT.unknown;
}

function productLine(p) {
  return `• <a href="${escapeAttr(p.link)}">${escapeHTML(p.name)}</a>`
    + ` (voorraad: ${stockText(p)})${p.isNew ? ' 🆕' : ''}`;
}

// Controleert de ingeschakelde sites op gratis producten. Instellingen komen
// uit config.gratis; Telegram-ontvangers worden gedeeld met de rest van de app.
async function runGratisCheck(config, isManual = false) {
  const g = config.gratis || {};
  const targets = validTargets(config);
  if (targets.length === 0) {
    return { success: false, error: 'Geen Telegram-ontvangers geconfigureerd' };
  }

  const { onlyInStock, onlyNew, onlyNewDays, notifyEmpty } = g;
  const enabled = Array.isArray(g.sitesEnabled) ? g.sitesEnabled : [];
  const maxAgeDays = (Number.isFinite(onlyNewDays) && onlyNewDays >= 1)
    ? onlyNewDays
    : DEFAULT_ONLY_NEW_DAYS;

  const seen = loadSeen();
  pruneSeen(seen, maxAgeDays);
  const outages = loadOutages();
  const now = new Date().toISOString();
  const results = [];

  for (let i = 0; i < enabled.length; i++) {
    const site = gratisSites[enabled[i]];
    if (!site) continue;
    if (i > 0) await delay(settings.siteDelayMs);

    const scraped = await scrapeSite(site);
    if (scraped.error) {
      // Storing: geen "0 gevonden"-bericht, maar één melding per storing, en
      // zolang die duurt af en toe een herinnering.
      results.push({ site: site.displayName, siteKey: site.key, error: true, errorMessage: scraped.error, totalFound: 0, afterFilter: 0, newCount: 0 });
      if (!outages[site.key]) {
        outages[site.key] = { since: now, error: scraped.error, lastNotified: now };
        await broadcast(targets,
          `⚠️ Gratis-checker: ${site.displayName} is niet te controleren (${scraped.error}). `
          + `Blijft dat zo, dan krijg je elke ${reminderEvery()} een herinnering.`);
      } else {
        outages[site.key].error = scraped.error;
        if (outageReminderDue(outages[site.key])) {
          outages[site.key].lastNotified = now;
          await broadcast(targets,
            `⏰ Gratis-checker: ${site.displayName} is nog steeds niet te controleren, ${outageAge(outages[site.key].since)}. `
            + `Laatste fout: ${scraped.error}.`);
        }
      }
      continue;
    }
    // Weer bereikbaar: stil herstellen.
    delete outages[site.key];
    const products = scraped.products;

    // inStock: true = bestelbaar, false = uitverkocht of niet bestelbaar,
    // null = onbekend. Bij 'alleen bestelbaar' houden we true én onbekend aan.
    const filtered = onlyInStock
      ? products.filter(p => p.inStock !== false)
      : products;
    const unorderable = products.filter(p => p.availability === 'unorderable').length;

    // Markeer nieuw t.o.v. eerder gemelde producten en werk seen bij.
    if (!seen[site.key]) seen[site.key] = {};
    for (const p of filtered) {
      p.isNew = !seen[site.key][p.code];
      seen[site.key][p.code] = now;
    }

    // Bij 'alleen nieuwe melden' beperken geplande checks zich tot nieuwe
    // vondsten; een handmatige check toont altijd alles (met 🆕-markering).
    const toReport = (onlyNew && !isManual)
      ? filtered.filter(p => p.isNew)
      : filtered;

    results.push({
      site: site.displayName,
      siteKey: site.key,
      totalFound: products.length,
      afterFilter: filtered.length,
      unorderable,
      newCount: filtered.filter(p => p.isNew).length,
      // Alles wat gevonden is, ongeacht de filters: de pagina "Gratis
      // producten" toont deze lijst en filtert zelf op bestelbaarheid.
      products
    });

    if (toReport.length === 0) {
      if (isManual || notifyEmpty) {
        // Vertel wél wat er gevonden is: "3 gratis producten, geen enkele
        // bestelbaar" is nuttiger dan een kaal "niets gevonden".
        const why = (onlyNew && !isManual && filtered.length > 0)
          ? 'geen nieuwe producten'
          : products.length > 0
            ? `${products.length} gratis product${products.length === 1 ? '' : 'en'} gevonden, maar geen enkele bestelbaar`
              + (unorderable > 0 ? ` (${unorderable} met voorraad maar zonder bestelmogelijkheid)` : '')
          : 'geen gratis producten gevonden';
        await broadcast(targets, `✅ ${site.displayName}: ${why}.`);
      }
    } else {
      const header = `🆓 <b>${escapeHTML(site.displayName)}</b>: ${toReport.length} producten zonder prijs:\n`;
      await sendList(targets, header, toReport.map(productLine));
    }
  }

  saveSeen(seen);
  saveOutages(outages);
  return { success: true, results, timestamp: new Date().toISOString() };
}

module.exports = { runGratisCheck, gratisSites, settings };
