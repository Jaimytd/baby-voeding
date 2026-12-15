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
const lijst = (r) => r.items.map((i) => `${i.soort} ${i.nu ? "nu" : hm(i.tijd)}${i.laat ? " (laat)" : ""}`).join(", ");
const D = "2026-12-14";
const op = (u) => t(`${D}T${u}`);
const VIER = 4 * 36e5;

// 10 weken: wakker 60 tot 90 min (midden 1 u 15), bedtijd 19:00 tot 20:30.
const tienWeken = t("2026-10-05T12:00");
let r = maakRitme({ nu: op("14:00"), geboren: tienWeken, laatsteVoeding: op("13:00"), interval: VIER });
ok("10 weken: profiel 6 tot 12 weken", r.status === "dag" && r.profiel.naam === "6 tot 12 weken" && !r.profiel.vorige, r.profiel.naam);
ok("volgende fles exact: 13:00 + 4 u - kwartier = 16:45", r.volgendeFles.exact && hm(r.volgendeFles.tijd) === "16:45", hm(r.volgendeFles.tijd));
// Wegleggen 12:50 + 1 u 15 = 14:05, rond 14:00. Na de fles van 16:45: 17:50, rond 17:45.
// De fles daarna (20:45) valt na de laatste bedtijd: na dat dutje (een uur) en 1 u 15 wakker naar
// bed, 20:05, rond 20:00. Niet eerst nog een fles en dan pas om 21:00 naar bed.
ok("per fles één keer wegleggen, dan bedtijd binnen het bereik", lijst(r) === "dutje 14:00, fles 16:45, dutje 17:45, bedtijd 20:00", lijst(r));
ok("nooit twee keer wegleggen achter elkaar", !/dutje [^,]+, dutje/.test(lijst(r)), lijst(r));

// De situatie van 16:08 met de fles om 14:32 (12 weken): wegleggen was 15:37. Dat blijft staan
// als "nu", met wanneer het was, zolang er voor de fles van 18:17 nog een half uur dutje in past.
const twaalfWeken = t("2026-09-21T12:00");
r = maakRitme({ nu: op("16:08"), geboren: twaalfWeken, laatsteVoeding: op("14:32"), interval: VIER });
ok("16:08: wegleggen van 15:37 blijft staan als nu, fles 18:17, bedtijd rond 19:15, late fles", lijst(r) === "dutje nu, fles 18:17, bedtijd 19:15, laat 22:15" && hm(r.items[0].was) === "15:30", lijst(r));
r = maakRitme({ nu: op("17:38"), geboren: twaalfWeken, laatsteVoeding: op("14:32"), interval: VIER });
ok("17:38: geen half uur dutje meer voor de fles van 18:17, dan weg", lijst(r) === "fles 18:17, bedtijd 19:15, laat 22:15", lijst(r));
// Fles 06:25: wegleggen rond 07:30; om 09:00 nog steeds (fles 10:10), om 09:31 niet meer.
r = maakRitme({ nu: t("2026-12-15T09:00"), geboren: twaalfWeken, laatsteVoeding: t("2026-12-15T06:25"), interval: VIER });
ok("09:00, fles 06:25: wegleggen nu, was rond 07:30", r.items[0].soort === "dutje" && r.items[0].nu && hm(r.items[0].was) === "07:30", lijst(r));
r = maakRitme({ nu: t("2026-12-15T09:31"), geboren: twaalfWeken, laatsteVoeding: t("2026-12-15T06:25"), interval: VIER });
ok("09:31: te laat voor een dutje voor de fles van 10:10", r.items[0].soort === "fles", lijst(r));
r = maakRitme({ nu: op("16:00"), geboren: twaalfWeken, laatsteVoeding: op("14:32"), interval: VIER });
ok("16:00: wegleggen nu (23 minuten over tijd)", lijst(r) === "dutje nu, fles 18:17, bedtijd 19:15, laat 22:15" && hm(r.items[0].was) === "15:30", lijst(r));
r = maakRitme({ nu: op("15:45"), geboren: twaalfWeken, laatsteVoeding: op("14:32"), interval: VIER });
ok("15:45: net voorbij, nog geen was erbij", r.items[0].nu && !r.items[0].was, lijst(r));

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
ok("fles om 18:00: bedtijd rond 19:00 (wakker 17:50 plus 1 u 15 is 19:05), late fles 21:45", lijst(r) === "bedtijd 19:00, laat 21:45", lijst(r));
ok("late fles exact zoals de cel volgende fles", r.items[1].exact && r.items[1].tijd === r.volgendeFles.tijd);

// De testscenario's uit de controlelijst (Nederlands advies), 12 weken en 3 maanden plus een week.
const scenario = (geb, nu, fles) => lijst(maakRitme({ nu: op(nu), geboren: t(geb), laatsteVoeding: op(fles), interval: VIER }));
for (const [naam, geb] of [["12 weken", "2026-09-21T12:00"], ["3 maanden", "2026-09-07T12:00"]]) {
  const een = scenario(geb, "15:40", "14:40");
  ok(`${naam}, fles 14:40: wegleggen, fles, bedtijd tussen 19:30 en 20:00`, /^dutje 1[56]:\d\d, fles 18:25, bedtijd (19:30|19:45|20:00)/.test(een), een);
  const twee = scenario(geb, "17:10", "17:00");
  const bedTwee = twee.match(/bedtijd (\d\d:\d\d)/)?.[1];
  ok(`${naam}, fles 17:00: geen dutje meer, bedtijd eerder en binnen het bereik`, !twee.includes("dutje") && bedTwee >= "18:00" && bedTwee <= "19:00" && !twee.includes("(laat)"), twee);
  const drie = scenario(geb, "20:05", "20:00");
  ok(`${naam}, fles 20:00: bedtijd 20:30, niet later`, drie.startsWith("bedtijd 20:30"), drie);
  const vier = maakRitme({ nu: op("06:30"), geboren: t(geb), laatsteVoeding: op("03:00"), interval: VIER });
  ok(`${naam}, nachtfles 03:00: geen dagplan vanaf die fles`, vier.status === "ochtend" && !vier.items.length, vier.status);
}
ok("3 maanden, fles 20:00: bedtijd na het bereik heet laat", scenario("2026-09-07T12:00", "20:05", "20:00") === "bedtijd 20:30 (laat)");
ok("12 weken, fles 20:00: 20:30 valt nog binnen het bereik", scenario("2026-09-21T12:00", "20:05", "20:00") === "bedtijd 20:30");
r = maakRitme({ nu: op("09:00"), geboren: t("2026-09-07T12:00"), laatsteVoeding: op("08:30"), interval: VIER });
ok("na de eerste ochtendfles weer een gewoon dagplan", r.status === "dag" && r.items[0].soort === "dutje", lijst(r));
ok("3 maanden: bedtijd 18:00 tot 20:00", JSON.stringify(profielOp(t("2026-09-01T12:00"), op("12:00")).bedtijd) === "[1080,1200]", JSON.stringify(profielOp(t("2026-09-01T12:00"), op("12:00")).bedtijd));
// Nooit een dutje minder dan een uur voor de vroegste bedtijd, nooit een geplande fles die de
// bedtijd over het bereik heen duwt: elke laatste fles van de dag van 06:00 tot 20:00.
for (const geb of ["2026-09-21T12:00", "2026-09-07T12:00", "2026-10-05T12:00"]) {
  for (let m = 6 * 60; m <= 20 * 60; m += 10) {
    const f = op("00:00") + m * 60000;
    const x = maakRitme({ nu: f + 10 * 60000, geboren: t(geb), laatsteVoeding: f, interval: VIER });
    const b = profielOp(t(geb), f).bedtijd;
    const bed = x.items.find((i) => i.soort === "bedtijd");
    const minuten = (i) => new Date(i.tijd).getHours() * 60 + new Date(i.tijd).getMinutes();
    const fout = !bed || minuten(bed) > b[1] + (bed.laat ? 30 : 0) || (bed.laat && m < b[1] - 30)
      || x.items.some((i) => i.soort === "dutje" && !i.nu && minuten(i) > b[0] - 60 + 7);
    if (fout) { ok(`elke laatste fles: bedtijd binnen het bereik (${geb.slice(0, 10)}, fles ${hm(f)})`, false, lijst(x)); break; }
  }
}
ok("elke laatste fles van de dag: bedtijd binnen het bereik, geen dutje vlak voor bed", true);

// 3 maanden en 13 dagen: wakker 75 tot 105 min (midden 1 u 30), bedtijd 18:00 tot 20:00.
r = maakRitme({ nu: op("09:00"), geboren: t("2026-09-01T12:00"), laatsteVoeding: op("08:30"), interval: VIER });
ok("3 maanden: wegleggen 1 u 20 na de fles, rond 09:45", r.profiel.naam === "3 tot 4 maanden" && r.items[0].soort === "dutje" && hm(r.items[0].tijd) === "09:45", lijst(r));
ok("3 maanden, ochtend: bedtijd rond 18:00 na de fles van 16:15", lijst(r) === "dutje 09:45, fles 12:15, dutje 13:30, fles 16:15, bedtijd 18:00", lijst(r));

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
