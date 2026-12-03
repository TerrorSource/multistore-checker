# Changelog

## [2.14.0] — 2026-12-03

### Nieuw tabblad "Gratis producten"
- **Tabblad "Gratis producten"** tussen "Zoeken" en "Gevolgde producten": de
  gratis producten uit de laatste gratis-check, met afbeelding, winkel,
  productcode en of ze te bestellen zijn. Standaard alleen de bestelbare; met
  een vinkje ook de producten die niet te bestellen of niet op voorraad zijn.
  Bovenaan staat per winkel hoeveel er bestelbaar zijn (of dat er een storing
  is) en wanneer de laatste check was.
- "Controleer nu" op die pagina start de gratis-check (en stuurt zoals altijd
  ook het Telegram-bericht). Na een geplande check ververst de lijst vanzelf.
- De lijst blijft bewaard over een herstart (`state.json`). Direct na de
  update is hij nog leeg, tot de eerste gratis-check.
- Nieuw: `GET /api/gratis` (laatste check met alle gevonden producten).
  `/api/status` bevat de productlijsten bewust niet.

### Kleiner
- Vier tabbladen passen ook op een telefoon (minder ruimte rond de tabs).
- Het grijze label "niet op voorraad" heeft donkerder tekst (beter leesbaar).

### Tests
- 66 tests (was 65): de pagina, `/api/gratis` en de productlijst in het
  resultaat van de gratis-check.

## [2.13.0] — 2026-12-02

### Gratis-checker miste bestelbare producten
- **Bestelbaarheid komt nu uit voorraad + `purchasable`** in plaats van
  `inStockFlag`. Dat veld bleek bij gratis producten altijd op `false` te
  staan, ook bij producten die wel in de winkelwagen te krijgen zijn
  (gemeld bij OGX Argan Oil Shampoo `3456475`; Dove `6643460` en Weleda
  `6688127` net zo). Met "Alleen bestelbare producten" aan vielen die
  daardoor stil weg als "niet bestelbaar". Nagelopen op 2026-12-02 met alle
  14 gratis producten van Kruidvat NL: precies de producten met voorraad en
  `purchasable: true` waren te bestellen.
- "niet bestelbaar (geen prijs)" heet nu **"niet bestelbaar"** en betekent:
  wel voorraad, maar door de winkel uit de verkoop gehaald
  (`purchasable: false`).
- Gevolg bij de eerste check na de update: producten die eerder wegvielen
  worden nu gemeld (bij "alleen nieuwe melden" als 🆕).

### Tests
- 65 tests (was 63), waaronder de echte waarden van 2026-12-02.
- Hersteld: de test voor de Chrome-versie hing van de datum af en faalde
  zodra de berekende versie de 158 uit de test inhaalde; daardoor zou de
  build op GitHub zijn gestrand.

### Buiten de image
- `.impeccable/` (map van een ontwerp-plugin) staat in `.gitignore`.

## [2.12.0] — 2026-11-10

### Browserversie komt nu van Google
- **De Chrome-versie in de browserheaders wordt dagelijks opgehaald** uit
  Google's openbare versielijst (`versionhistory.googleapis.com`), bij de
  start en daarna elke 24 uur. De winkels (Akamai) weigeren te oude versies
  met een 403; de berekening uit 2.9.0 ging uit van een nieuwe Chrome per
  4 weken, maar Chrome verschijnt sinds augustus 2026 elke 2 weken, waardoor
  de app in november al vier versies achterliep (154 tegenover 158).
- De berekening blijft als vangnet als Google niet bereikbaar is, en is
  bijgesteld naar het tweewekelijkse ritme. `CHROME_VERSION` zet de versie
  nog steeds vast; `CHROME_VERSION_CHECK=false` schakelt het ophalen uit.
- Na een HTTP 403 van een winkel wordt de versie meteen opnieuw opgehaald
  (hooguit eens per uur). De gebruikte versie staat in de voettekst van het
  dashboard en in `/api/status` (`chrome`); een wijziging komt in het log.

### Zoeken: voorraad, merk en actie via de winkel
- **Het voorraadfilter past de winkel nu zelf toe.** Met het vinkje "Toon ook
  producten die niet op voorraad zijn" uit zoekt de winkel alleen in wat op
  voorraad is, dus "X gevonden" en "Meer laden" kloppen (voorheen werden
  uitverkochte producten alleen uit de geladen 100 weggelaten). Bij ICI telt
  "lage voorraad" als op voorraad.
- **Nieuw: filter op merk** en **op actie van de winkel** (bv. "Andrelon 2+2
  gratis"), elk als keuzelijst met de merken en acties die de winkel bij deze
  zoekopdracht aanbiedt, met aantallen. Combineerbaar met prijs en
  sortering; "Filters wissen" zet prijs, merk en actie terug. Een nieuwe
  zoekterm of andere winkel wist merk en actie.
- Het filter op **soort actie** (1+1, 2e halve prijs, % korting, …) blijft
  werken op de geladen resultaten: die indeling maakt de app zelf, de
  winkels kennen hem niet.
- Getest op alle vier de winkels, ook met merknamen als "Head & Shoulders"
  en "Aunt Jackie's". Kruidvat BE toont het voorraadfilter niet op de eigen
  site, maar honoreert het wel.

### Storingen
- **Herinnering bij een langdurige storing**: blijft een winkel onbereikbaar,
  dan volgt na 24 uur een herinnering met sinds wanneer en de laatste fout,
  en daarna elke 24 uur opnieuw — zowel voor de watchlist als voor de
  gratis-checker. Voorheen bleef het na de eerste melding stil, ook als een
  winkel dagen plat lag. Herstel blijft stil.
- **Winkelstatus op elke pagina**: de regel "gelukt om … / storing sinds …"
  staat nu ook op "Gevolgde producten" en "Instellingen".

### Tests
- 63 tests (was 55): Chrome-versie van Google (inclusief fout, onzinnig
  antwoord en `CHROME_VERSION`), de filters voor voorraad, merk en actie per
  winkel, de keuzelijsten, en de herinnering bij een langdurige storing.

## [2.11.0] — 2026-11-09

### Stille storingen worden nu gemeld
- **Een omgebouwde site telt als storing, niet als "0 resultaten".** Bevat
  een pagina geen zoekresultaten-model (of de ICI-API geen products/
  pagination), dan geeft de zoeker een duidelijke fout. Voorheen leverde dat
  stilzwijgend 0 producten op; de watchlist zag elk product dan als
  "niet gevonden" en stuurde na drie checks per product een misleidend
  "mogelijk verdwenen"-bericht, en de gratis-checker meldde "geen gratis
  producten gevonden". Nu volgt één storingsmelding per winkel. (Een echte
  zoekopdracht zonder treffers heeft wél een model en blijft gewoon "0".)
- **De gratis-checker stuurt een Telegram-melding bij een storing**, één per
  winkel (`gratis-outages.json`); een volgende komt pas nadat de check daar
  weer gelukt is. Herstel gebeurt stil. Voorheen stond een storing alleen in
  het log, waardoor de Akamai-blokkade van november 2026 onopgemerkt bleef.
- **Status per winkel op het dashboard**: "gelukt om …" of, in rood,
  "storing sinds … (laatst gelukt …)", met de foutmelding bij aanwijzen.
  Gevoed door alle verzoeken (watchlist, gratis-check, zoeken) en bewaard in
  `state.json`, dus ook na een herstart zichtbaar.

### Zoeken
- **Prijsfilter en sortering bij de winkel zelf** in plaats van op de geladen
  resultaten: "X gevonden" en "Meer laden" kloppen nu voor het hele
  prijsbereik. Nieuw: sorteren op relevantie, prijs oplopend of aflopend.
  Wijzigen van prijs of sortering start automatisch een nieuwe zoekopdracht
  (bij typen na een korte pauze). Kruidvat/Trekpleister:
  `/search/<term>:<sort>:salePriceRange:<min> TO <max>`; ICI via het
  `price`-facet in de API-query (getest op alle vier de winkels).

### Tests
- 55 tests (was 47): storingen bij een omgebouwde site (zoeken, watchlist,
  gratis-checker), de storingsmelding van de gratis-checker inclusief
  "geen tweede melding" en stil herstel, winkelstatus, en de URL's voor
  sortering en prijsbereik per winkel.

### Buiten de image
- `commit-git.sh` stopt vooraf met een duidelijke melding als er bestanden
  alleen in de cloud staan (OneDrive), in plaats van te blijven hangen, en
  commit op naam van Marc van der Kooy met het GitHub-noreply-adres.

## [2.10.0] — 2026-11-09

### Toegevoegd
- **Aantal resultaten boven de zoekresultaten**, bv. "236 resultaten gevonden
  voor tandpasta · 100 geladen · 27 getoond na filters". Bij geen treffers:
  "Geen resultaten gevonden voor …".
- **Prijsfilter (van – tot)** naast de bestaande voorraad- en actiefilters.
  Komma of punt als decimaalteken; één grens invullen mag; omgedraaide
  grenzen worden goed gezet; een ongeldige waarde krijgt een rode rand en
  telt niet mee. Producten zonder bekende prijs vallen buiten een ingesteld
  bereik. "Wissen" zet het filter uit. Het filter werkt op de geladen
  resultaten (met "Meer laden" komen er meer bij) en wordt, net als de
  andere filters, bewaard bij het wisselen van pagina.

## [2.9.0] — 2026-11-09

### Opgelost — alle winkels werden geblokkeerd
- **Akamai weigerde de app met HTTP 403 op alle vier de winkels**: de
  User-Agent stond vast op Chrome 140, en Akamai blokkeert sinds november 2026
  alles onder Chrome 143. Zoeken, de watchlist én de gratis-checker lagen
  daardoor stil. De Chrome-versie wordt nu uit de datum berekend (Chrome 140
  = 2 september 2025, daarna elke 4 weken een major), zodat hij niet meer
  veroudert. Overschrijven kan met `CHROME_VERSION`.

### Gewijzigd — Trekpleister en ICI PARIS XL hebben hun site omgebouwd
- **Trekpleister draait nu op Spartacus**, net als Kruidvat. De oude
  HTML-scraper vond niets meer; zoeken, watchlist en gratis-checker gebruiken
  nu dezelfde Spartacus-route. Actieteksten (met einddatum) komen van de
  productpagina, één per unieke actie, vier tegelijk. Bestaande Trekpleister-
  producten op de watchlist blijven werken (zelfde productcodes).
- **ICI PARIS XL zet geen productdata meer in de pagina**; zoeken en de
  watchlist gebruiken daar nu de OCC-API (`icinl3`), die 100 resultaten per
  verzoek levert.
- `cheerio` is als dependency vervallen (geen HTML-tegels meer te parsen).

### Toegevoegd
- **Tot 100 zoekresultaten per zoekopdracht** (was 20): meerdere zoekpagina's
  worden samengevoegd; "Meer laden" haalt de volgende 100. Kruidvat
  pagineert inmiddels wél via `?currentPage=N`. Gaat een winkel de
  paginering weer negeren, dan stopt het zoeken na één herhaalde pagina.
- **Het zoekresultaat blijft staan** als je naar "Gevolgde producten" of
  "Instellingen" gaat en terugkomt, inclusief zoekterm, winkel, voorraad-
  vinkje en actie-filters (per browsertabblad, in sessionStorage).
- Prijzen worden overal met een komma getoond (Trekpleister en Kruidvat BE
  leverden "€ 1.99").
- "Gratis verzenden" (naast "gratis verzending") telt niet als aanbieding.
- Tests: 47 (was 41), o.a. paginering, "meer laden" midden in een pagina,
  Trekpleister-actieteksten, de ICI-API en de Chrome-versieberekening.

## [2.8.0] — 2026-11-01

### CI
- GitHub Actions: `docker/setup-qemu-action` en `docker/login-action` 3 → 4
  (Dependabot-PR #10, de eerste gebundelde Actions-PR). Geen wijzigingen in
  de app zelf.

## [2.7.0] — 2026-10-26

### Dependencies (de openstaande Dependabot-PR's #1–#9)
- **Express 4.22 → 5.3**: major-upgrade, volledig groen door de testsuite
  (41/41, inclusief API, static files en redirects).
- **Node 22 → 24 LTS** als runtime. Dependabot stelde 25 voor, maar dat is een
  "current"-versie zonder LTS-status; 24 (LTS tot 2028) is de juiste stap.
  `engines` blijft `>=22`.
- **GitHub Actions**: checkout v7, setup-node v7, setup-buildx-action v4,
  metadata-action v6, build-push-action v7.
- **Dependabot-configuratie**: Actions-bumps komen voortaan gebundeld in één
  PR, npm minor/patch ook; oneven (niet-LTS) Node-majors worden genegeerd.
- De PR's zelf worden niet gemerged: de versiemap in OneDrive is de bron en
  `commit-git.sh` zou gemergede wijzigingen bij de volgende release weer
  overschrijven. Dependabot sluit ze vanzelf zodra `main` de update bevat.

## [2.6.0] — 2026-10-23

### Gratis-checker: "niet bestelbaar" zichtbaar gemaakt
- Een gratis product met voorraad maar zonder bestelmogelijkheid werd gemeld
  als "niet op voorraad" — technisch het filterresultaat, maar misleidend.
  Onderzoek (oktober 2026) liet zien wat er echt speelt: Kruidvat weigert
  artikelen zonder geldige prijs server-side (winkelwagen-API antwoordt
  `400 product.invalidPrice`, ook al is er voorraad en is `purchasable`
  true), en Trekpleister zet de bestelknop op "Uitverkocht" (geen
  `purchasable`-attribuut) terwijl het magazijn voorraad meldt.
- Het Telegram-bericht maakt dat onderscheid nu expliciet:
  **op voorraad** (bestelbaar — dít is het moment om te proberen),
  **niet bestelbaar (geen prijs)** (Kruidvat), **niet bestelbaar**
  (Trekpleister), **niet op voorraad**, of **onbekend**.
- Het "niets gevonden"-bericht vertelt wat er wél gevonden is, bv.
  "2 gratis producten gevonden, maar geen enkele bestelbaar (1 met voorraad
  maar zonder bestelmogelijkheid)".
- Filterlabel in de instellingen heet nu "Alleen bestelbare producten";
  de werking is ongewijzigd (config-veld blijft `onlyInStock`).
- Resultaat per site bevat een `unorderable`-telling; 3 nieuwe tests.

## [2.5.0] — 2026-09-13

### CI / build
- **Runs draaien na elkaar** (`concurrency`-groep): `commit-git.sh` pusht
  `main` en de versie-tag vlak na elkaar, wat twee identieke multi-arch
  builds tegelijk gaf en één keer een urenlang hangende arm64-build.
- **`timeout-minutes`** op de jobs (test 10, build 30): een hang faalt nu na
  een half uur i.p.v. na de standaard 6 uur.
- **Buildx-cache** via GitHub Actions (`type=gha`): de tweede build hergebruikt
  de lagen van de eerste, zodat de geëmuleerde arm64-stap grotendeels
  overgeslagen wordt.
- Dependabot bewaakt nu ook de Docker-basisimage (`node:22-alpine`).

### Opgelost / verfijnd
- **Telegram-test loopt via dezelfde `sendTelegram`** als de geplande
  meldingen: een mislukte test zet nu ook de waarschuwingsbalk (en een
  geslaagde wist hem weer). `sendTelegram` geeft `{ ok, error }` terug.
- **Favicon** (rood met wit vinkje, `favicon.svg`); `/favicon.ico` verwijst
  ernaar door, dus geen 404 meer per pagina-load.
- **`/healthz`**: lichte health-check (alleen `ok` + versie); de Docker-
  healthcheck gebruikt die i.p.v. het volledige `/api/status`.

## [2.4.0] — 2026-09-13

### Opgelost
- **Atomaire opslag + backup bij kapotte bestanden** (`storage.js`): alle
  databestanden (config, watchlist, notified, seen, state) worden nu via een
  tmp-bestand + rename geschreven, zodat een crash tijdens het schrijven nooit
  een half bestand achterlaat. Een onleesbaar bestand wordt als `.corrupt`
  bewaard; een kapotte watchlist werd voorheen stilzwijgend overschreven met
  een lege lijst.
- **Telegram-fouten zichtbaar**: een geweigerd of mislukt bericht komt in het
  dashboard-log én als waarschuwingsbalk bovenaan elke pagina (verdwijnt
  zodra een bericht weer lukt). Ook een mislukte Telegram-test wordt gelogd.

### Toegevoegd
- **Testsuite** (`npm test`, Node's ingebouwde test runner, geen extra
  dependencies): scrapers per winkel op nagebootste sitedata (Kruidvat-badge,
  ICI-reward en €0-regel, Trekpleister-tegels + PromotionBox), storings- en
  meldingslogica van de watcher, gratis-checker, atomaire opslag, config-
  migratie en de HTTP-API. De CI draait de tests vóór de image-build.
- **"Meer laden" in de zoeker** voor Trekpleister (`q=…&page=N`) en
  ICI PARIS XL (`currentPage=N`). Kruidvat pagineert server-side niet: de
  edge-cache negeert `currentPage`, `pageSize` én cache-busters (uitgebreid
  getest); daar toont de zoeker "20 van N" met het advies de zoekterm te
  verfijnen.
- **"Nieuwe versie beschikbaar"** in de footer: eens per dag worden de
  versie-tags op GitHub opgehaald (repo instelbaar via `UPDATE_REPO`, uit te
  zetten met `UPDATE_CHECK=false`).

### Intern
- Al het netwerkverkeer loopt via `stores.net.fetch`, en de watcher/gratis-
  checker roepen `stores.*` via het module-object aan, zodat tests de
  netwerkkant kunnen vervangen. `server.js` exporteert de Express-app (start
  alleen bij direct uitvoeren).

## [2.3.0] — 2026-09-13

### Opgelost
- **Timeouts op alle externe requests** (20 s): Node's `fetch` heeft er geen,
  en één hangende verbinding kon het gedeelde scrape-slot — en daarmee beide
  checkers — permanent blokkeren. Daarnaast een harde bovengrens van 45 min
  per check-run als vangnet.
- **Zoeken en "+ Volgen" lopen nu ook door het scrape-slot**, zodat ze niet
  meer parallel aan een geplande check naar de winkels gaan.
- **Storingsdetectie per winkel**: zijn álle checks van een winkel mislukt
  (HTTP/netwerk/timeout), dan telt dat niet mee voor de "3x niet gevonden"-
  logica per product; er komt één storingsmelding per winkel i.p.v. een
  "verdwenen"-bericht per product. Een product dat écht niet gevonden wordt
  (site bereikbaar, product niet in de resultaten) wordt nog steeds na 3 keer
  gemeld. De gratis-checker stuurt bij een storing geen "0 gevonden"-bericht
  meer.
- **Eén herkansing bij tijdelijke fouten** (10 s later) voor product-checks
  en de gratis-checker.
- **Eerste geplande check ~1 min na de (her)start** (gratis-check na 1,5 min)
  i.p.v. pas na een volledig interval.
- **Laatste resultaten en logs overleven een herstart** (`state.json` in de
  datamap).
- Trekpleister/Kruidvat-gratis-URL geverifieerd tegen een echte browser:
  querystring- en padvorm geven identieke, verse resultaten; de bestaande
  URL blijft.
- "Check al bezig" verschijnt in het dashboard als informatieve melding i.p.v.
  als fout; browser-headers bijgewerkt naar Chrome 140; de gevolgde-
  productenpagina doet één status-call minder; README-poort gecorrigeerd
  (9060).

### Gewijzigd
- **Node 22** als runtime (Node 20 is end-of-life sinds april 2026);
  `engines` in package.json aangepast.
- **Container draait als gebruiker `node`** i.p.v. root: `entrypoint.sh` zet
  eerst de rechten op het datavolume recht en valt bij een niet-schrijfbaar
  volume terug op root met een waarschuwing (op Docker Desktop/macOS met een
  bind-mount is dat het geval; op Linux/NAS draait hij als `node`). De
  Dockerfile maakt `/app` expliciet leesbaar (`chmod -R a+rX`), omdat de
  bronbestanden mode 700 kunnen hebben.
- **CI**: een test-job (syntax-check + smoke-test van de draaiende server)
  moet slagen vóór er een image naar GHCR gaat; Dependabot voor npm en
  GitHub Actions.

## [2.2.0] — 2026-07-20

### Toegevoegd
- **ICI PARIS XL** als vierde winkel in de zoeker en de watchlist. ICI draait
  op hetzelfde Spartacus-platform als Kruidvat; de bestaande parser werkt er
  direct op. De gratis-producten-checker blijft bewust Kruidvat/Trekpleister
  (het "geen prijs"-fenomeen bestaat daar niet).

### Bijzonderheden ICI (afgevangen in `stores.js`)
- Productcodes hebben een `BP_`-prefix (bv. `BP_1136321`).
- Er is geen `purchasable`-veld; voorraad komt uit `stock.stockLevelStatus`
  (de bestaande fallback in `stockStatusOf`).
- `topPromotion` staat op vrijwel álle producten, zonder tekst-headline.
  Alleen een `reward` met `formattedRewardValue` telt als echte actie; het
  label wordt daaruit opgebouwd ("35% korting"). Promo's zonder tekst én
  zonder reward-waarde tellen niet mee (voorheen zouden die het generieke
  label "Aanbieding" krijgen — dat zou bij ICI élk product als actie melden).
- De ICI-feed levert soms `value: 0` ("Kortingsprijs: Gratis" op de site
  zelf) met de normale prijs in `oldValue`; €0 wordt dan vervangen door de
  normale prijs, zonder afgeprijsd-claim.

## [2.1.0] — 2026-07-19

### Opgelost
- `package-lock.json` opnieuw gegenereerd (was per abuis de lockfile van een
  ander project; `npm ci` werkte toevallig omdat de dependencies gelijk waren).
- **Gedeeld scrape-slot**: de aanbiedingen-check en de gratis-check draaien
  nooit meer tegelijk — de tweede wacht tot de eerste klaar is (minder kans op
  een Akamai-blokkade door parallelle request-reeksen).
- **Verdwenen producten**: een gevolgd product dat niet meer gevonden wordt
  behoudt zijn laatste bekende prijs/actie in het overzicht (i.p.v. alleen een
  foutmelding), en na 3 mislukte checks op rij volgt éénmalig een
  Telegram-melding. Duikt het product weer op, dan herstelt alles vanzelf.
- Trekpleister-actieteksten: limiet verhoogd van 8 naar 20 unieke acties per
  zoekopdracht, en overschrijding wordt nu gelogd i.p.v. stil afgekapt.
- Kapotte `config.json` wordt bewaard als `config.json.corrupt` en direct
  vervangen door een verse default-config (voorheen draaide de app stil op
  defaults terwijl het kapotte bestand bleef staan).

### Gewijzigd
- **Instellingen-pagina**: de Telegram-kaart heeft nu een eigen
  Opslaan-knop; elke kaart bewaart alleen z'n eigen velden. Niet-opgeslagen
  ontvanger-invoer wordt niet langer gewist bij het opslaan van een andere
  kaart (dirty-guard).
- **Dashboard**: aparte statuskaarten voor de aanbiedingen-checker én de
  gratis-checker (voorheen was alleen de eerste zichtbaar).
- `PUID`/`PGID` uit docker-compose.yml verwijderd (deden niets; de image heeft
  geen user-switching).
- `.gitignore` dekt nu de volledige `config/`-map.
- Kruisverwijzingen toegevoegd tussen de bewust verschillende
  voorraadbepalingen in `stores.js` (purchasable) en `gratis.js`
  (inStockFlag), zodat ze niet per ongeluk gelijkgetrokken worden.

## [2.0.0] — 2026-07-19

### Volledig vernieuwd (grote release)

De checker is herbouwd van een pure gratis-producten-checker naar een
volwaardige aanbiedingen-watcher voor Kruidvat NL/BE en Trekpleister, met
behoud van alle bestaande functionaliteit.

### Nieuw
- **Productzoeker** (hoofdpagina): zoek op naam of productcode per winkel,
  met voorraadfilter en filterchips per actie-categorie
  (1+1 / X+Y gratis, 2e halve prijs, % korting, afgeprijsd, overig).
- **Watchlist**: volg producten en krijg een Telegram-bericht zodra er een
  aanbieding op zit; dezelfde actie wordt maar één keer gemeld
  (dedup op promo-code in `notified.json`).
- **Trekpleister-ondersteuning** in de zoeker/watchlist, inclusief
  actietekst via het PromotionBox-endpoint.
- **Meerdere pagina's**: Zoeken, Gevolgde producten en Instellingen, in
  Kruidvat-achtige huisstijl.
- "Gratis verzending" telt niet meer als actie.

### Behouden uit v1.x
- De **gratis-producten-checker** ("Geen prijs aanwezig", prijsfilter
  0–0,48) draait ongewijzigd verder, nu als onderdeel van de
  Instellingen-pagina met eigen schakelaar, interval en filters.

### Migratie vanaf v1.x — automatisch
- Een bestaande `config.json` van v1.x wordt bij de eerste start herkend en
  omgezet: Telegram-ontvangers (ook het oude losse botId/chatId-formaat),
  interval, actief-status, sites en alle filters verhuizen naar de
  gratis-checker. `seen.json` wordt ongewijzigd overgenomen.
- Een volume dat nog op `/config` gemount staat wordt automatisch herkend;
  aanpassen van de compose-file is niet nodig.

### Technisch
- Kruidvat-data via server-side gerenderde `spartacus-app-state` JSON op
  `/search/<term>` (zoekterm in het pad; querystring wordt door de
  edge-cache genegeerd).
- Voorraadstatus op basis van `purchasable` + `stock.stockLevelStatus`
  (het `inStockFlag`-veld bleek onbetrouwbaar voor reguliere producten).
- Config opgesplitst: `config.json` (instellingen) en `watchlist.json`
  (gevolgde producten).


Versiebeheer: elke aanpassing krijgt een nieuwe **minor** versie (major alleen
bij ingrijpende/brekende wijzigingen). De actieve versie staat in de
projectroot als map `<versienummer>/`; oudere versies worden gearchiveerd in
`../_oldversions/<versienummer>/`.

## [1.13.0] — 2026-06-11

### Opgelost
- **Trekpleister-voorraad klopt nu met de koopbaarheid op de site.** Het
  `data-item-in-stock`-attribuut bleek magazijndata: het kan 'inStock' zeggen
  terwijl het product online niet te koop is (bv. Finish Powerball). De échte
  koopbaarheid wordt nu gelezen uit het boolean `purchasable`-attribuut op de
  `<e2-add-to-cart>` in elke zoektegel (zelfde patroon als `inStockFlag` bij
  Kruidvat in 1.5.0).
- **Trekpleister-zoek-URL gerepareerd**: de oude `%2B`-encoding (plus) wordt
  inmiddels door de site geweigerd met HTTP 400; spaties worden nu als `%20`
  gestuurd.

## [1.12.0] — 2026-06-10

### Gewijzigd
- **Bot-tokens zijn weer volledig zichtbaar** in het dashboard (op verzoek):
  het token staat gewoon als waarde in het veld, net als de chat-ID. De
  "leeg laten = behouden"/keepIndex-constructie uit 1.7.0–1.11.0 is daarmee
  vervallen; opslaan stuurt simpelweg alle rijen (`{ botId, chatId }`) op.
- Let op: iedereen die het dashboard kan openen kan de tokens nu ook lezen —
  houd de poort LAN-only.

## [1.11.0] — 2026-06-10

### Opgelost
- Na het opslaan van een Telegram-ontvanger oogde het token-veld als "niet
  opgeslagen" (het veld wordt bewust geleegd omdat tokens nooit terug naar de
  browser gaan). Rijen met een opgeslagen token tonen nu duidelijk
  "✓ Opgeslagen: 123456...XYZ — leeg laten = behouden" in groen.
- Bij een mislukte save (validatiefout) werd de ingevulde token/chat-ID-invoer
  gewist; de invoer blijft nu staan zodat niets verloren gaat.
- Een achtergrond-herlading (bv. "Verbinding hersteld") wist niet langer
  ontvanger-velden waar de gebruiker nog in aan het typen is.

## [1.10.0] — 2026-06-10

### Toegevoegd
- **Meerdere Telegram-ontvangers**: in het dashboard kunnen nu meerdere
  bot-token/chat-ID-paren worden ingevuld (rijen toevoegen/verwijderen); elke
  melding en elk testbericht gaat naar álle ontvangers. Config-veld
  `telegramTargets` (lijst van `{ botId, chatId }`); de oude losse
  `botId`/`chatId` worden bij het opstarten automatisch gemigreerd naar de
  eerste ontvanger.
- "Test Telegram" rapporteert per ontvanger of het bericht aankwam en nummert
  de testberichten (`ontvanger 1/2`).

### Beveiliging
- Tokens blijven server-side: per rij wordt alleen een gemaskeerde weergave
  getoond; veld leeg laten = opgeslagen token behouden (zoals sinds 1.7.0).

## [1.9.0] — 2026-06-10

### Toegevoegd
- Het aantal dagen waarna een afwezig product weer als nieuw wordt gemeld is
  nu instelbaar via het dashboard (veld "Opnieuw melden na afwezigheid van
  (dagen)", config-veld `onlyNewDays`, standaard 7, minimaal 1).

## [1.8.0] — 2026-06-10

### Gewijzigd
- "Alleen nieuwe producten melden": een product wordt na **7 dagen** afwezigheid
  uit de zoekresultaten weer als nieuw gemeld (was 60 dagen).

## [1.7.0] — 2026-06-10

### Opgelost
- **Telegram-limiet**: lange productlijsten worden opgesplitst in meerdere
  berichten (limiet 4096 tekens); de Telegram-API-respons wordt nu
  gecontroleerd en fouten worden gelogd i.p.v. stil genegeerd.
- **Scheduler**: cron-vertaling vervangen door een setTimeout-keten. Elk
  interval in minuten werkt nu exact (90, 35, >24u — voorheen ongeldig of
  misleidend), en de volgende run start pas na afloop van de vorige.
  Dependency `node-cron` verwijderd.
- **Token-lek**: `/api/config` stuurt het bot-token niet meer naar de browser;
  alleen een gemaskeerde weergave. In de UI: veld leeg laten = token behouden.
- **Validatie**: `sitesEnabled` wordt server-side gevalideerd (array + alleen
  bekende sites).
- Verouderd UI-label "Trekpleister altijd" bij het voorraadfilter gecorrigeerd.
- Product-links in Telegram-berichten worden attribuut-ge-escaped (`&`, `"`),
  zodat een afwijkende URL niet het hele bericht laat afkeuren.
- Spartacus: producten zonder `price`-object tellen nu ook als "geen prijs".
- Dashboard: nette foutafhandeling bij onbereikbare server (toast + "Offline"),
  logs/resultaten worden HTML-ge-escaped, knoppen herstellen altijd.
- Docker-healthcheck respecteert de `PORT`-omgevingsvariabele.

### Toegevoegd
- **Alleen nieuwe producten melden** (instelbaar, standaard uit): geplande
  checks melden alleen producten die nog niet eerder gemeld zijn (geheugen in
  `/config/seen.json`, vergeten na 60 dagen afwezigheid). Handmatige checks
  tonen altijd alles, met 🆕-markering bij nieuwe vondsten.
- CI-workflow bouwt nu ook **versie-tags** (`v1.7.0` → image `:1.7.0` en
  `:1.7`) en **multi-arch** (linux/amd64 + linux/arm64).
- `package-lock.json` gecommit en build via `npm ci` → reproduceerbare builds.
- `engines: node >=20` in package.json (global fetch vereist).

### Gewijzigd
- Telegram-berichten zonder grote linkpreview (`disable_web_page_preview`).
- Browser-headers bijgewerkt naar Chrome 136.
- Pauze tussen sites alleen nog tússen sites (bericht wordt direct verstuurd).

## [1.6.0] — 2026-06-09

### Toegevoegd
- Versienummer wordt nu meegestuurd in het Telegram-testbericht
  (`✅ Testbericht vanuit de Multistore Docker Checker! (v1.6.0)`).
- Versienummer wordt onderaan het dashboard getoond (footer), opgehaald via een
  nieuw `version`-veld in de `/api/status`-respons. `server.js` leest de versie
  uit `package.json`.

### Beveiliging
- `.gitignore` en `.dockerignore` negeren nu de volledige `config/`- en `data/`-
  mappen, zodat `config/config.json` (met bot-token) niet in Git of de Docker-
  image terechtkomt.

## [1.5.0] — 2026-06-09

### Gewijzigd
- **Filter omgezet van "bestelbaar" naar "op voorraad".** Een product zonder
  prijs is per definitie niet bestelbaar (Kruidvat geeft zelf `purchasable:
  false`), dus die filter leverde voor gratis producten vrijwel altijd niets
  op. Het zinnige signaal is voorraad. Config-veld `onlyPurchasable` →
  `onlyInStock` (bestaande config wordt automatisch gemigreerd in `server.js`).
- **Trekpleister-voorraad** wordt nu gelezen uit het server-side gerenderde
  `data-item-in-stock`-attribuut in de zoekresultaten (`inStock`/`outOfStock`).
  Dit is consistent met de bestelbaarheid op de zoekpagina (de add-to-cart
  krijgt server-side het `out-of-stock`-attribuut) en dus betrouwbaar om op te
  filteren. (De productpagina zelf rendert de voorraad client-side via JS en is
  daarvoor níet bruikbaar.)
- **Kruidvat-voorraad** wordt bepaald uit `inStockFlag` (de echte online-
  beschikbaarheid), NIET uit `stock.stockLevelStatus`/`stockLevel` — dat laatste
  is magazijndata en kan misleidend "inStock"/>0 zijn terwijl het product op de
  site "Niet op voorraad" is.
- Telegram-bericht toont nu `(voorraad: op voorraad / niet op voorraad /
  onbekend)` i.p.v. een (onbetrouwbaar) voorraadgetal, en zonder de
  (verwijderde) bestelbaar-indicatie.
- Dashboard: label "Alleen bestelbare producten" → "Alleen producten op
  voorraad".

## [1.4.0] — 2026-06-09

### Gewijzigd
- **Kruidvat NL & BE**: aangepast aan het nieuwe Spartacus-platform. De
  productdata wordt nu uit de server-side gerenderde `spartacus-app-state`
  JSON in de zoekpagina gehaald in plaats van uit de oude HTML-tegels.
- **Kruidvat BE**: zoek-URL gebruikt nu de `/nl/` locale-prefix (voorkomt een
  301-redirect).
- **Zoek-URL's** voor Kruidvat aangepast naar het nieuwe formaat
  (`/search/:price-asc?query=...&sortCode=price-asc`).
- Voorraad en bestelbaarheid komen nu rechtstreeks uit de zoekpagina; de losse
  per-product OCC API-calls zijn verwijderd (die zitten achter Akamai Bot
  Manager en gaven `403`). Dit maakt een check ook flink sneller — geen 500 ms
  pauze per product meer.

### Hersteld / opgeruimd
- `server.js` ontbrak lokaal en is opgehaald uit de GitHub-repo
  (`TerrorSource/multistore-checker`, branch `main`). Compatibel met de huidige
  `scraper.js`. De map is daarmee weer compleet en lokaal bouwbaar.
- Mappenstructuur opgeschoond: de actieve versie staat nu in de root als map
  `1.4.0/`; de oude snapshots (`v1`, `v2`, `v3`) en `1.3.0` staan in
  `../_oldversions/`.
- Dockerfile-healthcheck gesynct met de repo: gebruikt nu `node -e fetch`
  i.p.v. busybox-`wget` (geen externe afhankelijkheid, start-period 10s).
- `docker-compose.local.yml` toegevoegd voor lokaal bouwen/testen (bouwt de
  lokale Dockerfile i.p.v. de GHCR-image te pullen, en gebruikt `./config`).
  De bestaande `docker-compose.yml` blijft de productie/NAS-config.

### Ongewijzigd
- **Trekpleister** draait nog op het oude platform en wordt nog steeds met
  Cheerio uit de HTML geparset (`.product__list-col` / "Geen prijs aanwezig"),
  nu met voorraadstatus uit de `e2-impression-tracker` data-attributen.
- Config-structuur en Telegram-uitvoer zijn compatibel gebleven.

## [1.3.0]

Laatste versie vóór de platformwijziging van Kruidvat. Gearchiveerd in
`_oldversions/1.3.0/`. Gebruikte HTML-scraping van `.product__list-col` voor
alle drie de sites plus een per-product API-call (`/api/v2/...`) voor voorraad
en bestelbaarheid.
