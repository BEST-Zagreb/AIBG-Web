# AIBG

Web stranica **AI BattleGround 11** (13. i 14. ožujka 2027.), studentskog AI hackathona koji organizira BEST Zagreb.
Izrađena prema Figma dizajnu (datoteka "AIBG", stranica Web, okvir `Desktop - 3`).

Običan HTML, CSS i JavaScript, bez frameworka i build koraka, po uzoru na
[BEST-Design-Days-Web](https://github.com/BEST-Zagreb/BEST-Design-Days-Web). Jedini kod na poslužitelju je mali Worker
za formu "Postanite partner" (`worker/index.js`).

## Hosting

Live na <https://aibg.best.hr/>, poslužuje Cloudflare Workers izravno iz ovog repozitorija.
Svaki push na `main` Workers Builds deploya za minutu-dvije. Grana `dev` deploya se na isti način na
<https://aibg.dev.best.hr/> za isprobavanje promjena.
`wrangler.jsonc` je konfiguracija Workera, a `.assetsignore` popis datoteka koje se nikad ne poslužuju; zadržati oboje.

Statične datoteke su besplatne i bez limita. Worker se pokreće samo za `/api/*`, odnosno kad netko pošalje formu za partnere.

## Pokretanje lokalno

Podaci se učitavaju iz JSON datoteka (`fetch`), pa stranicu treba otvoriti preko servera, ne dvoklikom:

```bash
python -m http.server 8000
# pa otvori http://localhost:8000
```

Za isprobavanje forme za partnere (Worker, lokalna D1 baza i lažno slanje e-maila):

```bash
cp .dev.vars.example .dev.vars                      # Turnstile testni ključ
npx wrangler d1 migrations apply aibg-web --local -c wrangler.local.jsonc
npx wrangler dev -c wrangler.local.jsonc            # http://localhost:8787
```

`wrangler.local.jsonc` je kopija `wrangler.jsonc` s odkomentiranim `d1_databases` i `send_email` (u `.gitignore`).
Lokalno Wrangler ne šalje prave e-mailove nego ih sprema u datoteke i ispiše putanju u terminalu.

## Uređivanje sadržaja

Sve što se mijenja tijekom pripreme natjecanja je u `data/`:

| Datoteka               | Što sadrži                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------- |
| `data/config.json`     | **lokacija**, datumi i **link prijave**, uključivanje forme za partnere                        |
| `data/raspored.json`   | raspored po danima; dok je prazan, sekcija i stavka "Raspored" u izborniku su skrivene         |
| `data/partneri.json`   | partneri projekta; dok je prazan, sekcija "Partneri projekta" na početnoj je skrivena          |
| `data/faq.json`        | česta pitanja; pitanje s praznim `odgovor` se ne prikazuje                                      |
| `data/tim.json`        | organizacijski tim (ime, uloga, e-mail, slika)                                                 |
| `data/galerija.json`   | fotografije u galeriji (`src` velika, `mala` za mrežu, `opis` za čitače zaslona)                |

Tekstovi sekcija (Zašto sudjelovati, igra, BEST Zagreb) su izravno u `index.html`. Prethodna izdanja su u
`prethodna-izdanja/index.html`, a stranica za tvrtke (poziv i polje za e-mail "Zainteresirani smo") u `partneri/index.html`.
Gumbi "Prijave" i "Postanite partner" su u zaglavlju (na mobitelu ispod naslova).

### Prijave

```json
"prijave": {
  "otvaranje": "2027-01-30T00:00:00+01:00",
  "zatvaranje": "2027-03-04T23:59:59+01:00",
  "link": ""
}
```

Gumb u zaglavlju i rečenica ispod naslova mijenjaju se sami prema datumu:
prije otvaranja piše "Prijave od 30. 1.", od otvaranja gumb "Prijavi se" vodi na `link`, a nakon zatvaranja
piše "Prijave zatvorene". Ako je otvaranje prošlo a `link` je prazan, piše "Prijave uskoro". Link je Google Forma
za prijave (odgovori u tablici u mapi Pax, AIBG 2027 (11.0)).

### Raspored

```json
{
  "dani": [
    {
      "dan": "DAN 1",
      "datum": "Subota, 13.3.",
      "stavke": [
        { "vrijeme": "16:00", "naziv": "Službeno otvaranje" },
        { "vrijeme": "17:00", "naziv": "Početak hackathona", "istaknuto": true }
      ]
    }
  ]
}
```

### Partneri

```json
[
  { "naziv": "Ime tvrtke", "logo": "/img/partneri/ime-tvrtke.svg", "url": "https://..." }
]
```

Logotipove spremiti u `img/partneri/` (SVG ili PNG na prozirnoj podlozi, svijetli za tamnu pozadinu).
Izvor logotipova: Drive, AIBG 2027 (11.0) → Logotipovi → Logići firmi.

### Fotografije tima

Stranica koristi samo `img/tim/*.webp` (600×600, glava pri vrhu, oči na oko 40 % visine, lice oko 40 % širine).
Originali su na Driveu: AIBG 2027 (11.0) → Dizajn → Fotografije tima. Kad se slika mijenja, spremiti je pod
**novim imenom** (npr. `ime-prezime-2.webp`) i ažurirati `data/tim.json`: `/img/*` se kešira tjedan dana, pa bi
posjetitelji pod starim imenom i dalje vidjeli staru sliku.

## Forma za partnere

Tvrtka upiše samo e-mail i klikne "Zainteresirani smo". Worker adresu sprema u Cloudflare D1 (tablica
`partner_upiti`) i šalje e-mail Lei (kopija Hani) s tom adresom u Reply-To, pa se odgovara običnim Replyjem.
Dok forma nije uključena (`"forma": false`), isti gumb otvori posjetiteljev program za e-mail s pripremljenom
porukom Lei. To radi samo ako posjetitelj ima postavljen program za e-mail, pa formu uključiti prije nego što
se stranica šalje tvrtkama. Ispod forme uvijek stoji Lein e-mail za izravan kontakt.

Račun BEST Zagreb je na besplatnom planu, pa Cloudflare šalje e-mailove samo na **potvrđene adrese**
(Destination addresses; svaka adresa jednom klikne link za potvrdu). Slanje na bilo koju adresu traži Workers Paid.
Login admin@best.hr vidi dva računa, zato Wrangleru zadati račun: `CLOUDFLARE_ACCOUNT_ID=60595b2740a2fab81f9e5b84585aeecd`.

Već postavljeno (prosinac 2026.):

- **Email Routing na poddomeni `aibg.best.hr`** (MX i SPF zapisi na aibg.best.hr). Pošiljatelj je `web@aibg.best.hr`.
  Cloudflare zato best.hr u Email Routingu prikazuje kao "misconfigured", jer MX zapisi best.hr pokazuju na Google.
  **To je ispravno, ne "popravljati"**: popravak bi preusmjerio svu @best.hr poštu s Googlea na Cloudflare.
- **Turnstile widget** "AIBG web - forma za partnere" za `aibg.best.hr` i `aibg.dev.best.hr`. Site key je u
  `data/config.json`, tajni ključ je postavljen na `aibg-web-dev` (`TURNSTILE_SECRET`).
- **Dev (aibg.dev.best.hr):** baza `aibg-web-dev` (EU), forma uključena. Primatelji su tajne `MAIL_TO`
  (Lea) i `MAIL_CC` (Hana, Gracia), svaka osoba na @best.hr i @best-eu.org; mijenjaju se s
  `npx wrangler secret put MAIL_TO --env dev`. Sve adrese primatelja moraju biti potvrđene (Destination addresses);
  dok neka nije, e-mail se ne pošalje, ali je adresa tvrtke spremljena u bazi.
- **Dodane adrese primatelja:** lea.krznaric, hana.hodak i gracia.hlobik na @best.hr i @best-eu.org (i testna
  albert.marsic@best.hr). Status: `npx wrangler email routing addresses list`.
- Na stranici se javno prikazuju @best-eu.org adrese (`data/tim.json`, `kontaktEmail` u `data/config.json`).

Za uključivanje na aibg.best.hr:

1. **D1 baza:** `npx wrangler d1 create aibg-web --jurisdiction eu` (podaci ostaju u EU), ID upisati u
   `wrangler.jsonc` i odkomentirati `d1_databases`. Tablicu napraviti s
   `npx wrangler d1 migrations apply aibg-web --remote`.
2. **Primatelji:** adrese su već dodane (gore). U `wrangler.jsonc` dodati Graciju u `MAIL_CC` ili, da njezina adresa
   ne bude u javnom repozitoriju, primatelje postaviti kao tajne kao na devu. Zatim odkomentirati `send_email`.
3. **Turnstile:** tajni ključ widgeta (dashboard → Turnstile) postaviti s `npx wrangler secret put TURNSTILE_SECRET`.
4. U `data/config.json` na grani main staviti `"forma": true`.

Trošak: sve je unutar besplatnih limita (100.000 Worker zahtjeva i 100.000 zapisa u D1 dnevno; e-mailovi na
potvrđene adrese su besplatni). Upite pregledati u Cloudflare dashboardu (D1 → aibg-web, za dev aibg-web-dev → Console):
`SELECT * FROM partner_upiti ORDER BY id DESC;` Nakon natjecanja obrisati: `DELETE FROM partner_upiti;`

Sljedeće godine u `wrangler.jsonc` promijeniti `MAIL_TO`, `MAIL_CC` i `allowed_destination_addresses`, a nove adrese
potvrditi na Cloudflareu.

## Fontovi

Naslovi koriste **Neuropol** (javno vlasništvo, CC0), a tekst **Work Sans** (OFL). Oba su u `fonts/` i poslužuju se
s naše domene. Figma koristi Neuropol X, čija besplatna licenca ne dopušta web fontove (Desktop EULA, točka 4.3);
detalji u `fonts/LICENCE.md`.

Kako bi stranica izgledala s Neuropol X: instaliraj Neuropol X Regular na svoje računalo (besplatni paket s
typodermicfonts.com/downloads/) i otvori stranicu s `?font=x`, npr. <https://aibg.dev.best.hr/?font=x>.
Preglednik tada koristi font s tvog računala; stranica ga ne poslužuje. Isključuje se s `?font=default`.

## Prošla izdanja

Statična kopija stare WordPress stranice (AIBG X, do 2026.) sačuvana je u grani
[`aibg_x_2026-12-02`](https://github.com/BEST-Zagreb/AIBG-Web/tree/aibg_x_2026-12-02) i ne poslužuje se.
Starija izdanja imaju vlastite repozitorije i adrese: AIBG v3.0 iz 2017. na <https://2017.aibg.best.hr/>
([AIBG-Web-2017](https://github.com/BEST-Zagreb/AIBG-Web-2017)) i AIBG Final 2023 na <https://aibgfinal.best.hr/>
([AIBG-Final-Zagreb-2023-Web](https://github.com/BEST-Zagreb/AIBG-Final-Zagreb-2023-Web)).

## Licenca

Sadržaj, fotografije i tekstovi pripadaju BEST-u Zagreb. Fontovi su pod vlastitim licencama (`fonts/LICENCE.md`).
