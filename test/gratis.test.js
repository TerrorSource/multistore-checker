const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { useTempDataDir, spartacusHtml, kvProduct, mockResponse, makeFetch, telegramRoute } = require('./helpers');

const dataDir = useTempDataDir();
const stores = require('../stores');
const gratis = require('../gratis');

gratis.settings.siteDelayMs = 0;
stores.withRetry = async (fn, { retries = 1 } = {}) => {
  let e; for (let a = 0; a <= retries; a++) { try { return await fn(); } catch (err) { e = err; } } throw e;
};

function config(extra = {}) {
  return {
    telegramTargets: [{ botId: 'BOT', chatId: 'CHAT' }],
    gratis: { sitesEnabled: ['nl'], onlyInStock: true, onlyNew: false, onlyNewDays: 7, notifyEmpty: false, ...extra }
  };
}

let sent;
beforeEach(() => {
  sent = [];
  const f = path.join(dataDir, 'seen.json');
  if (fs.existsSync(f)) fs.unlinkSync(f);
});

// De winkels zetten inStockFlag bij gratis producten altijd op false; de
// fixtures doen dat ook. Bestelbaar = voorraad én purchasable.
const kvGratis = (code, purchasable, stock = { stockLevelStatus: 'inStock', stockLevel: 10 }) =>
  kvProduct({ code, name: 'Gratis ' + code, price: { value: 0, formattedValue: '€ 0,00' }, inStockFlag: false, purchasable, stock });

test('Kruidvat: alleen producten zonder prijs; bestelbaar = voorraad en purchasable', async () => {
  const html = spartacusHtml([kvGratis('G1', true), kvGratis('G2', false), kvProduct({ code: 'P', price: { value: 2.5 } })]);
  stores.net.fetch = makeFetch([telegramRoute(sent), [/kruidvat/, () => mockResponse(html)]]);
  const r = await gratis.runGratisCheck(config(), true);
  assert.equal(r.success, true);
  assert.equal(r.results[0].totalFound, 2);
  assert.equal(r.results[0].afterFilter, 1, 'G2 niet bestelbaar valt weg');
  assert.equal(r.results[0].unorderable, 1);
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /Gratis G1/);
  assert.match(sent[0].text, /op voorraad/);
  assert.match(sent[0].text, /🆕/);
});

test('Kruidvat: onderscheid "niet bestelbaar" vs "niet op voorraad"', async () => {
  const html = spartacusHtml([
    kvGratis('A', false, { stockLevelStatus: 'inStock', stockLevel: 154 }),   // voorraad, maar uit de verkoop
    kvGratis('B', false, { stockLevelStatus: 'outOfStock', stockLevel: 0 }),  // echt uitverkocht
    kvGratis('C', true)                                                        // bestelbaar
  ]);
  stores.net.fetch = makeFetch([telegramRoute(sent), [/kruidvat/, () => mockResponse(html)]]);
  await gratis.runGratisCheck(config({ onlyInStock: false }), true);
  const t = sent[0].text;
  assert.match(t, /Gratis A<\/a> \(voorraad: niet bestelbaar\)/);
  assert.match(t, /Gratis B<\/a> \(voorraad: niet op voorraad\)/);
  assert.match(t, /Gratis C<\/a> \(voorraad: op voorraad\)/);
});

test('alles gevonden maar niets bestelbaar: het lege bericht zegt dat ook', async () => {
  const html = spartacusHtml([
    kvGratis('A', false, { stockLevelStatus: 'inStock', stockLevel: 10 }),
    kvGratis('B', false, { stockLevelStatus: 'outOfStock', stockLevel: 0 })
  ]);
  stores.net.fetch = makeFetch([telegramRoute(sent), [/kruidvat/, () => mockResponse(html)]]);
  const r = await gratis.runGratisCheck(config(), true);
  assert.equal(r.results[0].afterFilter, 0);
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /2 gratis producten gevonden, maar geen enkele bestelbaar \(1 met voorraad maar zonder bestelmogelijkheid\)/);
});

test('alleen nieuw: tweede geplande check is stil, handmatig toont alles', async () => {
  const html = spartacusHtml([kvGratis('G1', true)]);
  stores.net.fetch = makeFetch([telegramRoute(sent), [/kruidvat/, () => mockResponse(html)]]);
  await gratis.runGratisCheck(config({ onlyNew: true }), false);
  assert.equal(sent.length, 1);
  await gratis.runGratisCheck(config({ onlyNew: true }), false);
  assert.equal(sent.length, 1, 'niets nieuws, geen bericht');
  await gratis.runGratisCheck(config({ onlyNew: true, notifyEmpty: true }), false);
  assert.match(sent[1].text, /geen nieuwe producten/);
  await gratis.runGratisCheck(config({ onlyNew: true }), true);
  assert.match(sent[2].text, /Gratis G1/);
  assert.doesNotMatch(sent[2].text, /🆕/, 'handmatig: al gezien, geen nieuw-markering');
});

test('Trekpleister (Spartacus): eigen URL, zelfde beschikbaarheidslogica als Kruidvat', async () => {
  const html = spartacusHtml([
    kvGratis('T1', true),
    kvGratis('T2', false, { stockLevelStatus: 'inStock', stockLevel: 5 }),
    kvProduct({ code: 'T3', price: { value: 3.49 } })
  ]);
  const fetchMock = makeFetch([telegramRoute(sent), [/trekpleister\.nl\/search\/:price-asc\?query=/, () => mockResponse(html)]]);
  stores.net.fetch = fetchMock;
  const r = await gratis.runGratisCheck(config({ sitesEnabled: ['tp'], onlyInStock: false }), true);
  assert.equal(r.results[0].site, 'Trekpleister NL');
  assert.equal(r.results[0].totalFound, 2);
  assert.match(sent[0].text, /Gratis T1<\/a> \(voorraad: op voorraad\)/);
  assert.match(sent[0].text, /Gratis T2<\/a> \(voorraad: niet bestelbaar\)/);
});

test('inStockFlag false met voorraad en purchasable true is bestelbaar (Kruidvat NL, 2026-12-02)', async () => {
  // Echte waarden van die dag: alle vier inStockFlag false.
  const html = spartacusHtml([
    kvGratis('3456475', true, { stockLevelStatus: 'inStock', stockLevel: 1489 }),   // OGX: wel in de wagen
    kvGratis('6643460', true, { stockLevelStatus: 'inStock', stockLevel: 7571 }),   // Dove: wel in de wagen
    kvGratis('6375696', false, { stockLevelStatus: 'inStock', stockLevel: 1136 }),  // Gillette-voucher: op
    kvGratis('6283800', false, { stockLevelStatus: 'outOfStock', stockLevel: 0 })   // Moonbag: niet op voorraad
  ]);
  stores.net.fetch = makeFetch([telegramRoute(sent), [/kruidvat/, () => mockResponse(html)]]);
  const r = await gratis.runGratisCheck(config(), true);
  assert.equal(r.results[0].totalFound, 4);
  assert.equal(r.results[0].afterFilter, 2, 'alleen bestelbaar: OGX en Dove');
  assert.equal(r.results[0].unorderable, 1);
  assert.match(sent[0].text, /Gratis 3456475<\/a> \(voorraad: op voorraad\)/);
  assert.match(sent[0].text, /Gratis 6643460/);
  assert.doesNotMatch(sent[0].text, /6375696|6283800/);
  // Het resultaat bevat álle gevonden producten (voor de pagina "Gratis
  // producten"), ook wat het filter voor Telegram weglaat.
  const ps = r.results[0].products;
  assert.deepEqual(ps.map(p => p.availability), ['available', 'available', 'unorderable', 'outOfStock']);
  assert.equal(ps[0].image, 'https://img/1.jpg');
  assert.equal(ps[0].link, 'https://www.kruidvat.nl/p/1000001');
  assert.equal(ps[0].isNew, true);
});

test('zonder voorraadgegevens: inStockFlag true telt, false is niet op voorraad, niets is onbekend', async () => {
  const kaal = (code, extra) => ({ code, name: 'Gratis ' + code, url: '/p/' + code, price: { value: 0 }, ...extra });
  const html = spartacusHtml([kaal('X', { inStockFlag: true }), kaal('Y', { inStockFlag: false }), kaal('Z', {})]);
  stores.net.fetch = makeFetch([telegramRoute(sent), [/kruidvat/, () => mockResponse(html)]]);
  await gratis.runGratisCheck(config({ onlyInStock: false }), true);
  assert.match(sent[0].text, /Gratis X<\/a> \(voorraad: op voorraad\)/);
  assert.match(sent[0].text, /Gratis Y<\/a> \(voorraad: niet op voorraad\)/);
  assert.match(sent[0].text, /Gratis Z<\/a> \(voorraad: onbekend\)/);
});

test('storing: één melding per winkel, geen "0 gevonden", herstel is stil', async () => {
  const outFile = path.join(dataDir, 'gratis-outages.json');
  if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
  stores.net.fetch = makeFetch([telegramRoute(sent), [/kruidvat/, () => mockResponse('', { ok: false, status: 403 })]]);
  const r = await gratis.runGratisCheck(config({ notifyEmpty: true }), false);
  assert.equal(r.success, true);
  assert.equal(r.results[0].error, true);
  assert.equal(r.results[0].errorMessage, 'HTTP 403');
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /Gratis-checker: Kruidvat NL is niet te controleren \(HTTP 403\)/);
  assert.doesNotMatch(sent[0].text, /geen gratis producten/);

  await gratis.runGratisCheck(config({ notifyEmpty: true }), false);
  assert.equal(sent.length, 1, 'aanhoudende storing: geen tweede melding');

  stores.net.fetch = makeFetch([telegramRoute(sent), [/kruidvat/, () => mockResponse(spartacusHtml([]))]]);
  await gratis.runGratisCheck(config(), false);
  assert.equal(sent.length, 1, 'herstel zonder melding (notifyEmpty uit)');
  assert.deepEqual(JSON.parse(fs.readFileSync(outFile, 'utf8')), {});
});

test('gewijzigde site (geen zoekresultaten in de pagina) telt als storing, niet als "0 gevonden"', async () => {
  const outFile = path.join(dataDir, 'gratis-outages.json');
  if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
  const kaal = '<html><script id="spartacus-app-state" type="application/json">{&q;facets&q;:[]}</script></html>';
  stores.net.fetch = makeFetch([telegramRoute(sent), [/kruidvat/, () => mockResponse(kaal)]]);
  const r = await gratis.runGratisCheck(config({ notifyEmpty: true }), true);
  assert.equal(r.results[0].error, true);
  assert.match(r.results[0].errorMessage, /sitestructuur gewijzigd/);
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /niet te controleren/);
});

test('zonder Telegram-ontvangers wordt de check overgeslagen', async () => {
  const r = await gratis.runGratisCheck({ telegramTargets: [], gratis: { sitesEnabled: ['nl'] } }, true);
  assert.equal(r.success, false);
  assert.match(r.error, /ontvangers/);
});

test('langdurige storing: de gratis-checker herinnert na een dag', async () => {
  const outFile = path.join(dataDir, 'gratis-outages.json');
  if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
  const terug = (uren) => new Date(Date.now() - uren * 3600000).toISOString();
  stores.net.fetch = makeFetch([telegramRoute(sent), [/kruidvat/, () => mockResponse('', { ok: false, status: 403 })]]);
  await gratis.runGratisCheck(config(), false);
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /elke 24 uur een herinnering/);
  await gratis.runGratisCheck(config(), false);
  assert.equal(sent.length, 1);

  const o = JSON.parse(fs.readFileSync(outFile, 'utf8'));
  o.nl.since = terug(50);
  o.nl.lastNotified = terug(25);
  fs.writeFileSync(outFile, JSON.stringify(o));
  await gratis.runGratisCheck(config(), false);
  assert.equal(sent.length, 2);
  assert.match(sent[1].text, /Gratis-checker: Kruidvat NL is nog steeds niet te controleren, sinds .* \(2 dagen\)/);
  await gratis.runGratisCheck(config(), false);
  assert.equal(sent.length, 2, 'daarna weer een dag stil');
});
