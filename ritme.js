// "Ritme vandaag": een voorgesteld dagritme op basis van leeftijd, het laatste flesje en de
// slaap. Alleen rekenen, geen scherm: de app laat het zien. Alle tijden in milliseconden.
import {
  PROFIELEN, OVERGANG_DAGEN, EINDE_ZONDER_BEDTIJD, OCHTEND, HAZESLAAPJE_VANAF, HAZESLAAPJE,
  MAX_SINDS_FLES, WAKKER_VOOR_FLES, VOORSPRONG,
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
    dutje: mix(q.dutje, p.dutje),
  };
}

// Het plan voor de rest van de dag.
//   nu, geboren          tijdstippen
//   laatsteVoeding       begin van de laatste voeding (zoals geregistreerd)
//   slaapEind            einde van de laatste afgeronde slaap, of 0
//   slaaptSinds          begin van een slaap die nu loopt, of 0
//   interval             tijd tussen voedingen (ms), het streefdoel van de ouders; 0 = midden van het profiel
//   eigenDutje           gemiddelde duur van een dutje (ms), of 0 bij te weinig data
// Uitkomst: null (geen geboortedatum), { status: "log" }, of { status: "dag" | "nacht", ... }.
// Elk item: { soort: "fles" | "dutje" | "hazeslaapje" | "bedtijd", tijd, tot?, duur?, nu, loopt? },
// tijden afgerond op een kwartier, behalve de eerstvolgende fles: die volgt exact uit de laatste
// voeding, net als de cel "bij 4 u". nu = het moment is er al. Flessen na bedtijd staan er niet
// in; volgendeFles is er altijd.
export function maakRitme({ nu, geboren, laatsteVoeding, slaapEind = 0, slaaptSinds = 0, interval: gekozen = 0, eigenDutje = 0 }) {
  if (!geboren || nu < geboren) return null;
  if (!laatsteVoeding || nu - laatsteVoeding > MAX_SINDS_FLES * MIN) return { status: "log" };

  const prof = profielOp(geboren, nu);
  const voedGrens = prof.voeding.map((m) => m * MIN);
  const interval = gekozen || midden(voedGrens);
  const W = midden(prof.wakker) * MIN;
  const D = eigenDutje ? binnen(eigenDutje, [20 * MIN, 3 * 60 * MIN]) : prof.dutje * MIN;
  const basis = { profiel: prof, interval, wakker: W, dutje: D, eigenDutje: Boolean(eigenDutje) };

  const volgendeFles = laatsteVoeding + interval - VOORSPRONG * MIN;
  const item = (soort, tijd, extra = {}) => ({ soort, tijd: kwartier(tijd), nu: tijd <= nu, ...extra });
  const eersteFles = { soort: "fles", tijd: volgendeFles, nu: volgendeFles <= nu, exact: true };

  const dag = dagStart(nu);
  const bed = prof.bedtijd && prof.bedtijd.map((m) => opDag(dag, m));
  const eindeDag = bed ? bed[1] : opDag(dag, klokMin(EINDE_ZONDER_BEDTIJD));
  const ochtend = opDag(dag, klokMin(OCHTEND));
  const avondSlaap = slaaptSinds && (slaaptSinds < ochtend || slaaptSinds >= (bed ? bed[0] : eindeDag) - 30 * MIN);
  if (nu < ochtend || nu >= eindeDag || avondSlaap) {
    return { status: "nacht", ...basis, volgendeFles: eersteFles, items: [] };
  }

  const items = [];
  // Wanneer ze wakker werd (of wordt).
  let wakkerOm;
  if (slaaptSinds) {
    wakkerOm = Math.max(nu, slaaptSinds + D);
    items.push({ soort: "dutje", tijd: kwartier(slaaptSinds), tot: kwartier(wakkerOm), nu: true, loopt: true });
  } else {
    wakkerOm = Math.max(slaapEind || 0, laatsteVoeding - WAKKER_VOOR_FLES * MIN);
  }

  // Dutjes, met telkens de wakkertijd ertussen. Een dutje dat te laat is, begint nu.
  let grens;
  if (bed) {
    const Wmin = prof.wakker[0] * MIN;
    for (let n = 0; n < 12 && grens === undefined; n++) {
      const start = wakkerOm + W;
      const begin = Math.max(start, nu);
      // Een vol dutje als er daarna nog een hele wakkertijd past voor de laatste bedtijd.
      if (begin + D + Wmin <= bed[1]) {
        items.push(item("dutje", begin, { tot: kwartier(begin + D), nu: start <= nu }));
        wakkerOm = begin + D;
        continue;
      }
      // Anders is dit de laatste wakkertijd. Ruim een uur voor bedtijd: een korter dutje.
      // Minder dan een uur: een hazeslaapje, of het dutje vervalt.
      const ruimte = bed[0] - begin;
      if (ruimte > 60 * MIN) {
        const lengte = Math.max(HAZESLAAPJE * MIN, Math.min(D, bed[1] - Wmin - begin));
        items.push(item("dutje", begin, { tot: kwartier(begin + lengte), nu: start <= nu }));
        grens = binnen(begin + lengte + W, bed);
      } else if (ruimte >= HAZESLAAPJE_VANAF * MIN) {
        const lengte = HAZESLAAPJE * MIN;
        items.push(item("hazeslaapje", begin, { duur: lengte, nu: start <= nu }));
        grens = binnen(begin + lengte + W, bed);
      } else {
        grens = binnen(start, bed);
      }
    }
    if (grens === undefined) grens = bed[1];
    items.push(item("bedtijd", Math.max(grens, nu)));
  } else {
    grens = eindeDag;
    for (let n = 0; n < 24; n++) {
      const start = wakkerOm + W;
      if (start >= grens) break;
      const begin = Math.max(start, nu);
      items.push(item("dutje", begin, { tot: kwartier(begin + D), nu: start <= nu }));
      wakkerOm = begin + D;
    }
  }

  // Flessen tot bedtijd. Een fles die te laat is, komt nu; de volgende telt vanaf dan.
  for (let t = volgendeFles, n = 0; kwartier(t) <= kwartier(grens) && n < 12; n++) {
    items.push(n === 0 ? eersteFles : item("fles", t));
    t = Math.max(t, nu) + interval;
  }

  const volgorde = { dutje: 0, hazeslaapje: 0, fles: 1, bedtijd: 2 };
  items.sort((a, b) => (a.loopt ? -1 : b.loopt ? 1 : 0) || a.tijd - b.tijd || volgorde[a.soort] - volgorde[b.soort]);
  return { status: "dag", ...basis, bedtijdFlexibel: !bed, volgendeFles: eersteFles, items };
}
