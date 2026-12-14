// "Ritme vandaag": een voorgesteld dagritme op basis van leeftijd en het laatste flesje.
// Per fles één cyclus: fles, wakker, wegleggen. Alleen rekenen, geen scherm: de app laat het
// zien. Alle tijden in milliseconden.
import {
  PROFIELEN, OVERGANG_DAGEN, EINDE_ZONDER_BEDTIJD, OCHTEND, VOORBIJ_NA, BED_MARGE, FLES_VOOR_BED,
  FLESSEN_VOORUIT, MAX_SINDS_FLES, WAKKER_VOOR_FLES, VOORSPRONG,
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
// Uitkomst: null (geen geboortedatum), { status: "log" }, of { status: "dag" | "nacht", ... }.
// Elk item: { soort: "fles" | "dutje" | "bedtijd", tijd, nu, exact? }. Dutje is het moment om haar
// weg te leggen. Tijden op een kwartier, behalve de eerstvolgende
// fles: die volgt exact uit de laatste voeding, net als de cel "volgende fles". nu = het moment is er.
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
  const eindeDag = bed ? bed[1] : opDag(dag, klokMin(EINDE_ZONDER_BEDTIJD));
  const ochtend = opDag(dag, klokMin(OCHTEND));
  const avondSlaap = slaaptSinds && (slaaptSinds < ochtend || slaaptSinds >= (bed ? bed[0] : eindeDag) - 30 * MIN);
  if (nu < ochtend || nu >= eindeDag || avondSlaap) return { status: "nacht", ...basis, volgendeFles: eersteFles, items: [] };

  // Wegleggen: 10 minuten voor de fles wakker, plus de wakkertijd.
  const wegleggen = (fles) => fles - WAKKER_VOOR_FLES * MIN + W;
  const isBedtijd = (t) => (bed ? t >= bed[0] - BED_MARGE * MIN : t >= eindeDag);
  const items = [];
  let bedtijd = null;
  let fles = laatsteVoeding;
  let volgende = volgendeFles;
  for (let n = 0; n < 12; n++) {
    const neer = wegleggen(fles);
    // Wegleggen vlak voor (of na) de vroegste bedtijd: dan is het de bedtijd, binnen het bereik
    // van het profiel. Komt er vlak daarvoor nog een fles, dan eerst die fles en dan naar bed.
    if (isBedtijd(neer)) {
      if (bed) {
        bedtijd = binnen(neer, bed);
        if (fles > bedtijd - FLES_VOOR_BED * MIN) bedtijd = Math.min(fles + FLES_VOOR_BED * MIN, bed[1] + FLES_VOOR_BED * MIN);
      }
      break;
    }
    // Al gebeurd (lang voorbij) of ze slaapt al sinds deze fles: niet meer tonen.
    const gebeurd = neer < nu - VOORBIJ_NA * MIN || (slaaptSinds && slaaptSinds >= fles);
    if (!gebeurd) items.push({ soort: "dutje", tijd: neer <= nu ? nu : kwartier(neer), nu: neer <= nu });
    items.push(n === 0 ? eersteFles : { soort: "fles", tijd: kwartier(volgende), nu: volgende <= nu });
    // Een fles die te laat is, komt nu; de volgende telt vanaf dan.
    fles = Math.max(volgende, nu);
    volgende = fles + interval;
  }
  if (bed && bedtijd === null) bedtijd = bed[1];

  // Alleen wat voor bedtijd valt, tot en met de komende twee flessen; bedtijd altijd als laatste.
  const grens = bedtijd ?? eindeDag;
  const lijst = [];
  let flessen = 0;
  for (const i of items) {
    if (i.tijd > grens + (i.soort === "fles" ? 5 * MIN : 0)) break;
    lijst.push(i);
    if (i.soort === "fles" && ++flessen >= FLESSEN_VOORUIT) break;
  }
  if (bedtijd !== null) lijst.push({ soort: "bedtijd", tijd: bedtijd <= nu ? nu : kwartier(bedtijd), nu: bedtijd <= nu });
  return { status: "dag", ...basis, bedtijdFlexibel: !bed, volgendeFles: eersteFles, items: lijst };
}
