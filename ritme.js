// "Ritme vandaag": een voorgesteld dagritme op basis van leeftijd en het laatste flesje.
// Per fles één cyclus: fles, wakker, wegleggen. Alleen rekenen, geen scherm: de app laat het
// zien. Alle tijden in milliseconden.
import {
  PROFIELEN, OVERGANG_DAGEN, EINDE_ZONDER_BEDTIJD, OCHTEND, VOORBIJ_NA, KORTSTE_DUTJE, BED_MARGE, DUTJE_DUUR,
  FLES_VOOR_BED, FLESSEN_VOORUIT, LATE_FLES, MAX_SINDS_FLES, WAKKER_VOOR_FLES, VOORSPRONG,
} from "./ritme-profielen.js";

const MIN = 60000;
const DAG = 864e5;
const KWARTIER = 15 * MIN;

const dagStart = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const klokMin = (s) => { const [u, m] = s.split(":").map(Number); return u * 60 + m; };
// Een tijdstip op de dag, als minuten na middernacht (zomertijd-veilig via setHours).
const opDag = (dag, minuten) => { const d = new Date(dag); d.setHours(0, minuten, 0, 0); return d.getTime(); };
const midden = ([a, b]) => (a + b) / 2;
const binnen = (x, [a, b]) => Math.min(b, Math.max(a, x));
export const kwartier = (t) => Math.round(t / KWARTIER) * KWARTIER;

function profielStart(geboren, vanaf) {
  const d = new Date(geboren);
  if (vanaf.weken) d.setDate(d.getDate() + vanaf.weken * 7);
  if (vanaf.maanden) d.setMonth(d.getMonth() + vanaf.maanden);
  return d.getTime();
}

// Het profiel op een moment, met een geleidelijke overgang in de eerste dagen na elke grens.
// Uitkomst in minuten; bedtijd als minuten na middernacht.
export function profielOp(geboren, nu) {
  const starts = PROFIELEN.map((p) => profielStart(geboren, p.vanaf));
  let i = 0;
  while (i + 1 < PROFIELEN.length && starts[i + 1] <= nu) i++;
  const p = PROFIELEN[i];
  const q = i > 0 ? PROFIELEN[i - 1] : p;
  const f = i > 0 ? Math.min(1, Math.max(0, (nu - starts[i]) / (OVERGANG_DAGEN * DAG))) : 1;
  const mix = (a, b) => a + (b - a) * f;
  const paar = (a, b) => [mix(a[0], b[0]), mix(a[1], b[1])];
  const bed = (x) => x && x.map(klokMin);
  return {
    naam: p.naam,
    vorige: f < 1 ? q.naam : null,
    wakker: paar(q.wakker, p.wakker),
    voeding: paar(q.voeding, p.voeding),
    // Van flexibel naar een vaste bedtijd: meteen de nieuwe bedtijd.
    bedtijd: !p.bedtijd ? null : !q.bedtijd ? bed(p.bedtijd) : paar(bed(q.bedtijd), bed(p.bedtijd)),
  };
}

// Het plan voor de komende flessen en de bedtijd.
//   nu, geboren          tijdstippen
//   laatsteVoeding       de laatste voeding zoals geregistreerd
//   slaaptSinds          begin van een slaap die nu loopt (als die gelogd is), of 0
//   interval             tijd tussen voedingen (ms), het streefdoel van de ouders; 0 = midden van het profiel
// Uitkomst: null (geen geboortedatum), { status: "log" }, of { status: "dag" | "nacht" | "ochtend", ... }.
// Elk item: { soort: "fles" | "dutje" | "bedtijd" | "laat", tijd, nu, exact?, laat?, was? }. Dutje is het
// moment om haar weg te leggen, "laat" een optionele late fles na bedtijd. Tijden op een kwartier,
// behalve de eerstvolgende fles: die volgt exact uit de laatste voeding, net als de cel "volgende
// fles". nu = het moment is er; was = wanneer een voorbij wegleg-moment eigenlijk was. Een bedtijd
// met laat = true valt na het bereik van het profiel.
export function maakRitme({ nu, geboren, laatsteVoeding, slaaptSinds = 0, interval: gekozen = 0 }) {
  if (!geboren || nu < geboren) return null;
  if (!laatsteVoeding || nu - laatsteVoeding > MAX_SINDS_FLES * MIN) return { status: "log" };

  const prof = profielOp(geboren, nu);
  const interval = gekozen || midden(prof.voeding) * MIN;
  const W = midden(prof.wakker) * MIN;
  const basis = { profiel: prof, interval, wakker: W, slaapt: Boolean(slaaptSinds) };
  const volgendeFles = laatsteVoeding + interval - VOORSPRONG * MIN;
  const eersteFles = { soort: "fles", tijd: volgendeFles, nu: volgendeFles <= nu, exact: true };

  const dag = dagStart(nu);
  const bed = prof.bedtijd && prof.bedtijd.map((m) => opDag(dag, m));
  // Tot een half uur na de laatste bedtijd kan ze nog naar bed (na een late fles); daarna is het nacht.
  const eindeDag = bed ? bed[1] + FLES_VOOR_BED * MIN : opDag(dag, klokMin(EINDE_ZONDER_BEDTIJD));
  const ochtend = opDag(dag, klokMin(OCHTEND));
  const avondSlaap = slaaptSinds && (slaaptSinds < ochtend || slaaptSinds >= (bed ? bed[0] : eindeDag) - 30 * MIN);
  if (nu < ochtend || nu >= eindeDag || avondSlaap) return { status: "nacht", ...basis, volgendeFles: eersteFles, items: [] };
  // Laatste voeding was een nachtvoeding: de dag begint bij het wakker worden, niet vanaf die fles.
  if (laatsteVoeding < ochtend) return { status: "ochtend", ...basis, volgendeFles: eersteFles, items: [] };

  // Wegleggen: 10 minuten voor de fles wakker, plus de wakkertijd.
  const wegleggen = (fles) => fles - WAKKER_VOOR_FLES * MIN + W;
  const isBedtijd = (t) => (bed ? t >= bed[0] - BED_MARGE * MIN : t >= eindeDag);
  const flesItem = (n, t) => (n === 0 ? eersteFles : { soort: "fles", tijd: kwartier(t), nu: t <= nu });
  const items = [];
  let bedtijd = null;
  let late = null; // de eerste fles na bedtijd
  let fles = laatsteVoeding;
  let volgende = volgendeFles;
  let n = 0;
  for (; n < 12; n++) {
    const neer = wegleggen(fles);
    // Wegleggen minder dan een uur voor de vroegste bedtijd (of later): dan is het de bedtijd,
    // binnen het bereik van het profiel. Was de fles daar vlak voor, dan een half uur na de fles
    // naar bed; alleen een fles die al gegeven is, mag de bedtijd over het bereik heen duwen.
    if (isBedtijd(neer)) {
      if (bed) {
        bedtijd = binnen(neer, bed);
        if (volgende < bedtijd) { // korte streef: nog een fles voor bedtijd
          items.push(flesItem(n, volgende));
          fles = Math.max(volgende, nu); volgende = fles + interval; n++;
        }
        if (fles > bedtijd - FLES_VOOR_BED * MIN) {
          const gegeven = fles === laatsteVoeding || fles >= bed[1];
          bedtijd = Math.min(fles + FLES_VOOR_BED * MIN, bed[1] + (gegeven ? FLES_VOOR_BED * MIN : 0));
        }
        late = volgende;
      }
      break;
    }
    // Voorbij: blijft staan ("nu", met wanneer het was) zolang er voor de volgende fles nog een kort
    // dutje in past. Slaapt ze al sinds deze fles (gelogd), dan niet meer tonen.
    const teLaat = neer <= nu && nu > volgende - (WAKKER_VOOR_FLES + KORTSTE_DUTJE) * MIN;
    const gebeurd = teLaat || (slaaptSinds && slaaptSinds >= fles);
    if (!gebeurd) {
      items.push(neer > nu ? { soort: "dutje", tijd: kwartier(neer), nu: false }
        : { soort: "dutje", tijd: nu, nu: true, ...(neer < nu - VOORBIJ_NA * MIN && { was: kwartier(neer) }) });
    }
    // Komt de volgende fles pas na de laatste bedtijd, dan na dit dutje naar bed en is dat de late fles.
    if (bed && volgende >= bed[1]) {
      bedtijd = binnen(Math.max(neer, nu) + (DUTJE_DUUR * MIN + W), bed);
      late = volgende;
      break;
    }
    items.push(flesItem(n, volgende));
    // Een fles die te laat is, komt nu; de volgende telt vanaf dan.
    fles = Math.max(volgende, nu);
    volgende = fles + interval;
  }
  if (bed && bedtijd === null) bedtijd = bed[1];

  // Alleen wat voor bedtijd valt, tot en met de komende twee flessen; dan de bedtijd en,
  // als het lijstje tot bedtijd reikt, een optionele late fles.
  const grens = bedtijd ?? eindeDag;
  const lijst = [];
  let flessen = 0;
  let afgekapt = false;
  for (const i of items) {
    if (i.tijd > grens + (i.soort === "fles" ? 5 * MIN : 0)) { afgekapt = true; break; }
    lijst.push(i);
    if (i.soort === "fles" && ++flessen >= FLESSEN_VOORUIT) { afgekapt = i !== items[items.length - 1]; break; }
  }
  if (bedtijd !== null) {
    lijst.push({ soort: "bedtijd", tijd: bedtijd <= nu ? nu : kwartier(bedtijd), nu: bedtijd <= nu, laat: bedtijd > bed[1] });
    const [van, tot] = LATE_FLES.map((s) => opDag(dag, klokMin(s)));
    if (!afgekapt && late !== null && late > bedtijd && late >= van && late <= tot) {
      lijst.push({ soort: "laat", tijd: late === volgendeFles ? late : kwartier(late), nu: false, exact: late === volgendeFles });
    }
  }
  return { status: "dag", ...basis, bedtijdFlexibel: !bed, volgendeFles: eersteFles, items: lijst };
}
