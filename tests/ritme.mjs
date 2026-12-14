// "Ritme vandaag": de berekening zelf, zonder browser of database.
// Per fles één keer wegleggen (10 minuten voor de fles wakker, plus de wakkertijd), tot en met de
// komende twee flessen, en de bedtijd.
// Draaien: node tests/ritme.mjs
process.env.TZ = "Europe/Amsterdam";
const { maakRitme, profielOp } = await import("../ritme.js");

let geslaagd = 0, mislukt = 0;
const ok = (naam, conditie, detail = "") => {
  conditie ? geslaagd++ : mislukt++;
  console.log((conditie ? "PASS " : "FAIL ") + naam + (detail ? ` [${String(detail).slice(0, 300)}]` : ""));
};
const t = (s) => new Date(s).getTime();
const hm = (x) => new Date(x).toTimeString().slice(0, 5);
const lijst = (r) => r.items.map((i) => `${i.soort} ${i.nu ? "nu" : hm(i.tijd)}`).join(", ");
const D = "2026-12-14";
const op = (u) => t(`${D}T${u}`);
const VIER = 4 * 36e5;

// 10 weken: wakker 60 tot 90 min (midden 1 u 15), bedtijd 19:00 tot 20:30.
const tienWeken = t("2026-10-05T12:00");
let r = maakRitme({ nu: op("14:00"), geboren: tienWeken, laatsteVoeding: op("13:00"), interval: VIER });
ok("10 weken: profiel 6 tot 12 weken", r.status === "dag" && r.profiel.naam === "6 tot 12 weken" && !r.profiel.vorige, r.profiel.naam);
ok("volgende fles exact: 13:00 + 4 u - kwartier = 16:45", r.volgendeFles.exact && hm(r.volgendeFles.tijd) === "16:45", hm(r.volgendeFles.tijd));
// Wegleggen 12:50 + 1 u 15 = 14:05, rond 14:00. Na de fles van 16:45: 17:50, rond 17:45.
// Fles 20:45 vlak voor bedtijd: eerst de fles, dan een half uur later (hooguit 21:00) naar bed.
ok("per fles één keer wegleggen, twee flessen vooruit, dan bedtijd", lijst(r) === "dutje 14:00, fles 16:45, dutje 17:45, fles 20:45, bedtijd 21:00", lijst(r));
ok("nooit twee keer wegleggen achter elkaar", !/dutje [^,]+, dutje/.test(lijst(r)), lijst(r));

// De situatie van 16:08 met de fles om 14:32 (12 weken): wegleggen was 15:37, ruim een half uur
// voorbij en dus waarschijnlijk al gebeurd. Dan de fles en bedtijd.
const twaalfWeken = t("2026-09-21T12:00");
r = maakRitme({ nu: op("16:08"), geboren: twaalfWeken, laatsteVoeding: op("14:32"), interval: VIER });
ok("16:08: wegleggen van 15:37 is voorbij, fles 18:17, bedtijd rond 19:15", lijst(r) === "fles 18:17, bedtijd 19:15", lijst(r));
r = maakRitme({ nu: op("16:00"), geboren: twaalfWeken, laatsteVoeding: op("14:32"), interval: VIER });
ok("16:00: wegleggen nu (23 minuten over tijd)", lijst(r) === "dutje nu, fles 18:17, bedtijd 19:15", lijst(r));

// Ochtend: twee flessen vooruit, daarna alleen de bedtijd.
r = maakRitme({ nu: op("07:00"), geboren: tienWeken, laatsteVoeding: op("06:30"), interval: VIER });
ok("ochtend: wegleggen, fles, wegleggen, fles, bedtijd", lijst(r) === "dutje 07:30, fles 10:15, dutje 11:15, fles 14:15, bedtijd 19:15", lijst(r));
ok("geschatte tijden op een kwartier", r.items.every((i) => i.exact || new Date(i.tijd).getMinutes() % 15 === 0));

// Zonder streef: het midden van het profiel (3 u 15).
r = maakRitme({ nu: op("14:00"), geboren: tienWeken, laatsteVoeding: op("13:00") });
ok("zonder streef: fles na 3 u 15 min een kwartier, 16:00", hm(r.volgendeFles.tijd) === "16:00", hm(r.volgendeFles.tijd));

// Slaapt al (gelogd) sinds na de laatste fles: dat wegleggen vervalt.
r = maakRitme({ nu: op("14:30"), geboren: tienWeken, laatsteVoeding: op("13:00"), slaaptSinds: op("14:05"), interval: VIER });
ok("slaapt al: niet nog eens wegleggen, eerst de fles", r.slaapt && r.items[0].soort === "fles", lijst(r));

// Laatste flesje langer dan 5 uur geleden.
ok("na 5 u 01 zonder fles: log een flesje", maakRitme({ nu: op("14:01"), geboren: tienWeken, laatsteVoeding: op("09:00") }).status === "log");
ok("precies 5 uur: nog een ritme", maakRitme({ nu: op("14:00"), geboren: tienWeken, laatsteVoeding: op("09:00") }).status === "dag");
ok("zonder geboortedatum: niets", maakRitme({ nu: op("14:00"), geboren: 0, laatsteVoeding: op("13:00") }) === null);

// Nacht: na de laatste bedtijd en voor 6 uur alleen de volgende fles.
r = maakRitme({ nu: op("21:30"), geboren: tienWeken, laatsteVoeding: op("20:00"), interval: VIER });
ok("21:30: nacht, fles om 23:45", r.status === "nacht" && !r.items.length && hm(r.volgendeFles.tijd) === "23:45", hm(r.volgendeFles.tijd));
ok("04:00: nacht", maakRitme({ nu: op("04:00"), geboren: tienWeken, laatsteVoeding: op("02:00") }).status === "nacht");
ok("in bed gelegd na de vroegste bedtijd: nacht", maakRitme({ nu: op("19:15"), geboren: tienWeken, laatsteVoeding: op("18:30"), slaaptSinds: op("19:05") }).status === "nacht");

// Avond: de laatste fles, dan naar bed.
r = maakRitme({ nu: op("18:20"), geboren: tienWeken, laatsteVoeding: op("18:00"), interval: VIER });
ok("fles om 18:00: bedtijd rond 19:00 (wakker 17:50 plus 1 u 15 is 19:05)", lijst(r) === "bedtijd 19:00", lijst(r));

// 3 maanden en 13 dagen: wakker 75 tot 105 min (midden 1 u 30), bedtijd 19:00 tot 20:00.
r = maakRitme({ nu: op("09:00"), geboren: t("2026-09-01T12:00"), laatsteVoeding: op("08:30"), interval: VIER });
ok("3 maanden: wegleggen 1 u 20 na de fles, rond 09:45", r.profiel.naam === "3 tot 4 maanden" && r.items[0].soort === "dutje" && hm(r.items[0].tijd) === "09:45", lijst(r));

// Overgang tussen profielen: in een week geleidelijk.
const g = t("2026-10-01T12:00");
const dag = (n) => { const d = new Date(g); d.setDate(d.getDate() + n); return d.getTime(); };
let p = profielOp(g, dag(41));
ok("dag 41: nog 0 tot 6 weken, bedtijd flexibel", p.naam === "0 tot 6 weken" && p.bedtijd === null);
p = profielOp(g, dag(42) + 3.5 * 864e5);
ok("halverwege de overgang: wakker 52 tot 75 min", p.vorige === "0 tot 6 weken" && Math.round(p.wakker[0]) === 53 && Math.round(p.wakker[1]) === 75, p.wakker);
ok("bedtijd vanaf 6 weken meteen 19:00 tot 20:30", JSON.stringify(p.bedtijd) === "[1140,1230]", p.bedtijd);
p = profielOp(g, dag(49));
ok("na een week helemaal 6 tot 12 weken", !p.vorige && p.wakker[0] === 60 && p.wakker[1] === 90);
ok("na 12 maanden blijft 9 tot 12 maanden", profielOp(g, dag(500)).naam === "9 tot 12 maanden");

// Pasgeboren: geen bedtijd.
r = maakRitme({ nu: op("14:00"), geboren: t("2026-12-01T12:00"), laatsteVoeding: op("13:00") });
ok("pasgeboren: bedtijd flexibel, geen bedtijdregel", r.bedtijdFlexibel && !r.items.some((i) => i.soort === "bedtijd") && r.items.length === 4, lijst(r));

console.log(`${geslaagd} geslaagd, ${mislukt} mislukt`);
process.exit(mislukt ? 1 : 0);
