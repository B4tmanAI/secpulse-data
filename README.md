# SecPulse – Euroopan tilannekuva

Henkilökohtainen OSINT-seuranta Euroopan turvallisuustilanteesta (painostus, vakoilu ja sabotaasi,
välineellistetty maahantulo, informaatiovaikuttaminen ja kyber).

- `data/` on tietokanta: yksi JSON-tiedosto per tapahtuma (`events/`), viikko (`weeks/`) ja metatieto (`meta/`).
- `docs/` on verkkosivu (`https://b4tmanai.github.io/secpulse-data/`). Tiedostot `docs/index.html`, `docs/favicon.svg`, `docs/assets/`, `docs/data.json` ja `docs/runs.json` tuotetaan automaattisesti — älä muokkaa niitä käsin.

Tapahtumat kerää ja tarkistaa automaattinen rutiini julkisista lähteistä. Jokaisella tapahtumalla on lähdelinkit,
ja väitteen esittäjä kerrotaan aina. Automaattinen koonti voi sisältää virheitä: tarkista tärkeät asiat lähteistä.
