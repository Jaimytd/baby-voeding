// Leeftijdsprofielen voor het blok "Ritme vandaag" op het hoofdscherm.
// Een richtlijn, geen schema: pas de getallen hier gerust aan.
//
// vanaf    leeftijd waarop het profiel begint, in weken of kalendermaanden
// wakker   wakkertijd: hoe lang ze wakker is voor ze weer weg kan, van en tot, in minuten
// voeding  tijd tussen twee voedingen, van en tot, in minuten (alleen als er geen streef is)
// bedtijd  van en tot als "uu:mm", of null als de bedtijd nog flexibel is
//
// Getoetst aan Nederlands advies (JGZ, Voedingscentrum, CJG): rond 3 maanden ongeveer anderhalf
// uur wakker tussen de slaapjes, 3 tot 4 dutjes per dag, ongeveer 6 voedingen per etmaal en naar
// bed tussen 18:00 en 20:00. Voeden op verzoek blijft het uitgangspunt.
//
// Rond elke grens lopen de waarden in OVERGANG_DAGEN geleidelijk over naar het volgende profiel.

export const PROFIELEN = [
  { naam: "0 tot 6 weken", vanaf: { weken: 0 }, wakker: [45, 60], voeding: [150, 180], bedtijd: null },
  { naam: "6 tot 12 weken", vanaf: { weken: 6 }, wakker: [60, 90], voeding: [180, 210], bedtijd: ["19:00", "20:30"] },
  { naam: "3 tot 4 maanden", vanaf: { maanden: 3 }, wakker: [75, 105], voeding: [210, 240], bedtijd: ["19:00", "20:00"] },
  { naam: "4 tot 6 maanden", vanaf: { maanden: 4 }, wakker: [105, 150], voeding: [240, 240], bedtijd: ["19:00", "20:00"] },
  // 4 tot 5 melkvoedingen per dag plus vaste voeding.
  { naam: "6 tot 9 maanden", vanaf: { maanden: 6 }, wakker: [150, 180], voeding: [240, 270], bedtijd: ["19:00", "20:00"] },
  { naam: "9 tot 12 maanden", vanaf: { maanden: 9 }, wakker: [180, 240], voeding: [270, 300], bedtijd: ["19:00", "20:00"] },
];

export const OVERGANG_DAGEN = 7;

// Zonder vaste bedtijd (de eerste weken) plant het blok tot dit tijdstip.
export const EINDE_ZONDER_BEDTIJD = "22:00";
// Voor dit tijdstip is het nog nacht: dan alleen de volgende fles.
export const OCHTEND = "06:00";
// Een moment om weg te leggen dat langer dan dit (minuten) voorbij is, is waarschijnlijk al gebeurd.
export const VOORBIJ_NA = 30;
// Een wegleg-moment vanaf zoveel minuten voor de vroegste bedtijd is de bedtijd zelf.
export const BED_MARGE = 30;
// Een fles vlak voor bedtijd: zoveel minuten na die fles naar bed (hooguit zoveel na de laatste bedtijd).
export const FLES_VOOR_BED = 30;
// Hoeveel flessen vooruit het lijstje kijkt (bedtijd staat er altijd onder).
export const FLESSEN_VOORUIT = 2;
// Laatste fles langer geleden dan dit (minuten): geen ritme, alleen de vraag om een flesje te loggen.
export const MAX_SINDS_FLES = 5 * 60;
// Wakker worden: zoveel minuten voor de fles.
export const WAKKER_VOOR_FLES = 10;
// Een voeding wordt meestal een kwartier na het begin geregistreerd (zoals de cellen bovenin).
export const VOORSPRONG = 15;
