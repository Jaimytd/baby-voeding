// "Ritme vandaag": de berekening zelf, zonder browser of database.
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
const lijst = (r) => r.items.map((i) => `${i.loopt ? "slaapt" : i.soort} ${i.nu ? "nu" : hm(i.tijd)}${i.tot ? "-" + hm(i.tot) : ""}`).join(", ");
const D = "2026-12-14";
const op = (u) => t(`${D}T${u}`);

// 10 weken: wakker 60 tot 90 min, voeding 3 u tot 3 u 30, bedtijd 19:30 tot 21:00.
const tienWeken = t("2026-10-05T12:00");
let r = maakRitme({ nu: op("14:00"), geboren: tienWeken, laatsteVoeding: op("13:00") });
ok("10 weken: profiel 6 tot 12 weken", r.status === "dag" && r.profiel.naam === "6 tot 12 weken" && !r.profiel.vorige, r.profiel.naam);
ok("volgende fles: 13:00 + 3 u 15 - kwartier = 16:00", hm(r.volgendeFles.tijd) === "16:00", hm(r.volgendeFles.tijd));
// Geen slaap gelogd: wakker om 12:50, plus 1 u 15 = 14:05, afgerond 14:00.
ok("eerste dutje rond 14:00 (10 min voor het flesje wakker, plus 1 u 15)", r.items[0].soort === "dutje" && hm(r.items[0].tijd) === "14:00", lijst(r));
ok("eindigt met bedtijd binnen 19:30 tot 21:00", r.items.at(-1).soort === "bedtijd" && hm(r.items.at(-1).tijd) >= "19:30" && hm(r.items.at(-1).tijd) <= "21:00", lijst(r));
ok("geen fles na bedtijd in de lijst", r.items.filter((i) => i.soort === "fles").every((i) => i.tijd <= r.items.at(-1).tijd), lijst(r));
ok("geschatte tijden op een kwartier", r.items.every((i) => i.exact || new Date(i.tijd).getMinutes() % 15 === 0));

// Gelogde slaap gaat voor als die later is dan 10 minuten voor het flesje.
r = maakRitme({ nu: op("14:00"), geboren: tienWeken, laatsteVoeding: op("12:00"), slaapEind: op("13:30") });
ok("wakker om 13:30: dutje rond 14:45", hm(r.items.find((i) => i.soort === "dutje").tijd) === "14:45", lijst(r));

// Slaapt nu: eerst de lopende slaap, wakker rond begin + dutjesduur.
r = maakRitme({ nu: op("11:00"), geboren: tienWeken, laatsteVoeding: op("09:30"), slaaptSinds: op("10:40") });
ok("slaapt: bovenaan, wakker rond 11:45", r.items[0].loopt && hm(r.items[0].tot) === "11:45", lijst(r));

// Dutje is al te laat: nu.
r = maakRitme({ nu: op("15:00"), geboren: tienWeken, laatsteVoeding: op("13:00") });
ok("te laat voor een dutje: nu", r.items[0].soort === "dutje" && r.items[0].nu, lijst(r));

// Het streefdoel van de ouders bepaalt de flessen; de eerste exact, zoals de cel "bij 4 u".
r = maakRitme({ nu: op("16:08"), geboren: tienWeken, laatsteVoeding: op("14:32"), interval: 4 * 36e5 });
ok("streef 4 u: eerste fles exact om 18:17", r.volgendeFles.exact && hm(r.volgendeFles.tijd) === "18:17", hm(r.volgendeFles.tijd));
ok("dezelfde 18:17 in het lijstje", r.items.some((i) => i.soort === "fles" && hm(i.tijd) === "18:17"), lijst(r));
r = maakRitme({ nu: op("08:00"), geboren: tienWeken, laatsteVoeding: op("07:00"), interval: 4 * 36e5 });
const flessen = r.items.filter((i) => i.soort === "fles").map((i) => hm(i.tijd)).join(" ");
ok("streef 4 u: daarna elke 4 uur, op een kwartier", flessen === "10:45 14:45 18:45", flessen);

// Laatste flesje langer dan 5 uur geleden.
ok("na 5 u 01 zonder fles: log een flesje", maakRitme({ nu: op("14:01"), geboren: tienWeken, laatsteVoeding: op("09:00") }).status === "log");
ok("precies 5 uur: nog een ritme", maakRitme({ nu: op("14:00"), geboren: tienWeken, laatsteVoeding: op("09:00") }).status === "dag");
ok("zonder geboortedatum: niets", maakRitme({ nu: op("14:00"), geboren: 0, laatsteVoeding: op("13:00") }) === null);

// Nacht: na de laatste bedtijd en voor 6 uur alleen de volgende fles.
r = maakRitme({ nu: op("21:30"), geboren: tienWeken, laatsteVoeding: op("20:00") });
ok("21:30: nacht, fles rond 23:00", r.status === "nacht" && !r.items.length && hm(r.volgendeFles.tijd) === "23:00", hm(r.volgendeFles.tijd));
r = maakRitme({ nu: op("04:00"), geboren: tienWeken, laatsteVoeding: op("02:00") });
ok("04:00: nacht", r.status === "nacht");
r = maakRitme({ nu: op("19:45"), geboren: tienWeken, laatsteVoeding: op("18:30"), slaaptSinds: op("19:35") });
ok("in bed gelegd na de vroegste bedtijd: nacht", r.status === "nacht");

// 3 maanden en 13 dagen: wakker 75 tot 105 min, bedtijd 19:00 tot 20:00, dutje 60 min.
const g34 = t("2026-09-01T12:00");
const avond = (wakker) => lijst(maakRitme({ nu: op(wakker), geboren: g34, laatsteVoeding: op(wakker), slaapEind: op(wakker) }));
ok("wakker 16:15: vol dutje 17:45 tot 18:45, bedtijd 20:00", /dutje 17:45-18:45/.test(avond("16:15")) && /bedtijd 20:00/.test(avond("16:15")), avond("16:15"));
ok("wakker 16:30: hazeslaapje rond 18:00, bedtijd 19:45", /hazeslaapje 18:00/.test(avond("16:30")) && /bedtijd 19:45/.test(avond("16:30")), avond("16:30"));
ok("wakker 17:00: dutje vervalt, bedtijd 19:00", !/dutje|hazeslaapje/.test(avond("17:00")) && /bedtijd 19:00/.test(avond("17:00")), avond("17:00"));

// Overgang tussen profielen: in een week geleidelijk.
const g = t("2026-10-01T12:00");
const dag = (n) => { const d = new Date(g); d.setDate(d.getDate() + n); return d.getTime(); };
let p = profielOp(g, dag(41));
ok("dag 41: nog 0 tot 6 weken, bedtijd flexibel", p.naam === "0 tot 6 weken" && p.bedtijd === null);
p = profielOp(g, dag(42) + 3.5 * 864e5);
ok("halverwege de overgang: wakker 52 tot 75 min", p.vorige === "0 tot 6 weken" && Math.round(p.wakker[0]) === 53 && Math.round(p.wakker[1]) === 75, p.wakker);
ok("bedtijd vanaf 6 weken meteen 19:30 tot 21:00", JSON.stringify(p.bedtijd) === "[1170,1260]", p.bedtijd);
p = profielOp(g, dag(49));
ok("na een week helemaal 6 tot 12 weken", !p.vorige && p.wakker[0] === 60 && p.wakker[1] === 90);
ok("na 12 maanden blijft 9 tot 12 maanden", profielOp(g, dag(500)).naam === "9 tot 12 maanden");

// Pasgeboren: geen bedtijd, plannen tot 22:00.
r = maakRitme({ nu: op("14:00"), geboren: t("2026-12-01T12:00"), laatsteVoeding: op("13:00") });
ok("pasgeboren: bedtijd flexibel, geen bedtijdregel", r.bedtijdFlexibel && !r.items.some((i) => i.soort === "bedtijd") && r.items.length > 3, lijst(r));

console.log(`${geslaagd} geslaagd, ${mislukt} mislukt`);
process.exit(mislukt ? 1 : 0);
