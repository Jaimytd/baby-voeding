// Leeftijdsprofielen voor het blok "Ritme vandaag" op het hoofdscherm.
// Een richtlijn, geen schema: pas de getallen hier gerust aan.
//
// vanaf    leeftijd waarop het profiel begint, in weken of kalendermaanden
// wakker   wakkertijd: hoe lang ze wakker is voor ze weer weg kan, van en tot, in minuten
// voeding  tijd tussen twee voedingen, van en tot, in minuten (alleen als er geen streef is)
// bedtijd  van en tot als "uu:mm", of null als de bedtijd nog flexibel is
//
// Getoetst aan Nederlands advies (JGZ/NCJ, Voedingscentrum, CJG Rijnmond, Ouders.nl): 8 tot 12
// weken 60 tot 90 minuten wakker, vanaf 3 maanden ongeveer anderhalf uur; 3 tot 4 dutjes van
// ongeveer een uur; vanaf 3 maanden naar bed tussen 18:00 en 20:00 (voorbeeld, geen vaste regel);
// om de 3,5 tot 4 uur een fles. Voeden op verzoek blijft het uitgangspunt.
//
// Rond elke grens lopen de waarden in OVERGANG_DAGEN geleidelijk over naar het volgende profiel.

export const PROFIELEN = [
  { naam: "0 tot 6 weken", vanaf: { weken: 0 }, wakker: [45, 60], voeding: [150, 180], bedtijd: null },
  { naam: "6 tot 12 weken", vanaf: { weken: 6 }, wakker: [60, 90], voeding: [180, 210], bedtijd: ["19:00", "20:30"] },
  { naam: "3 tot 4 maanden", vanaf: { maanden: 3 }, wakker: [75, 105], voeding: [210, 240], bedtijd: ["18:00", "20:00"] },
  { naam: "4 tot 6 maanden", vanaf: { maanden: 4 }, wakker: [105, 150], voeding: [240, 240], bedtijd: ["18:00", "20:00"] },
  // 4 tot 5 melkvoedingen per dag plus vaste voeding.
  { naam: "6 tot 9 maanden", vanaf: { maanden: 6 }, wakker: [150, 180], voeding: [240, 270], bedtijd: ["18:00", "20:00"] },
  { naam: "9 tot 12 maanden", vanaf: { maanden: 9 }, wakker: [180, 240], voeding: [270, 300], bedtijd: ["18:00", "20:00"] },
];

export const OVERGANG_DAGEN = 7;

// Zonder vaste bedtijd (de eerste weken) plant het blok tot dit tijdstip.
export const EINDE_ZONDER_BEDTIJD = "22:00";
// Voor dit tijdstip is het nog nacht: dan alleen de volgende fles.
export const OCHTEND = "06:00";
// Een wegleg-moment dat langer dan dit (minuten) voorbij is, krijgt erbij wanneer het was.
export const VOORBIJ_NA = 15;
// Een gemist wegleg-moment blijft staan zolang er voor de volgende fles nog een dutje van zoveel
// minuten in past (plus het wakker worden voor de fles).
export const KORTSTE_DUTJE = 30;
// Een wegleg-moment minder dan zoveel minuten voor de vroegste bedtijd is de bedtijd zelf: een dutje
// zo laat vervalt.
export const BED_MARGE = 60;
// Hoe lang een dutje ongeveer duurt (alleen om te bepalen wanneer ze daarna naar bed kan).
export const DUTJE_DUUR = 60;
// Een fles vlak voor bedtijd: zoveel minuten na die fles naar bed (hooguit zoveel na de laatste bedtijd).
export const FLES_VOOR_BED = 30;
// Hoeveel flessen vooruit het lijstje kijkt (bedtijd staat er altijd onder).
export const FLESSEN_VOORUIT = 2;
// De eerste fles na bedtijd staat er als optionele late fles onder als die hiertussen valt.
export const LATE_FLES = ["21:30", "23:30"];
// Laatste fles langer geleden dan dit (minuten): geen ritme, alleen de vraag om een flesje te loggen.
export const MAX_SINDS_FLES = 5 * 60;
// Wakker worden: zoveel minuten voor de fles.
export const WAKKER_VOOR_FLES = 10;
// Een voeding wordt meestal een kwartier na het begin geregistreerd (zoals de cellen bovenin).
export const VOORSPRONG = 15;
