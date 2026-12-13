# SecPulse – Euroopan tilannekuva

Henkilökohtainen OSINT-seuranta Euroopan turvallisuustilanteesta (painostus, vakoilu ja sabotaasi,
välineellistetty maahantulo, informaatiovaikuttaminen ja kyber).

- `data/` on tietokanta: yksi JSON-tiedosto per tapahtuma (`events/`), viikko (`weeks/`) ja metatieto (`meta/`).
- `docs/` on verkkosivu (GitHub Pages). `docs/data.json` ja `docs/runs.json` (lähteiden tila ja päivityshistoria) kootaan automaattisesti.

Tapahtumat kerää ja tarkistaa automaattinen rutiini julkisista lähteistä. Jokaisella tapahtumalla on lähdelinkit,
ja väitteen esittäjä kerrotaan aina. Automaattinen koonti voi sisältää virheitä: tarkista tärkeät asiat lähteistä.
