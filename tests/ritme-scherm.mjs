// "Ritme vandaag" op het startscherm: de regel, uitklappen, onthouden, nacht en zonder fles.
import { launch, telefoon, ok, eind, tekst, zichtbaar, fles, op, zetKind, post, I, T, N } from "./helper.mjs";

const b = await launch();
const G = "ritme" + Date.now();
const fouten = [];
const D = "2026-12-14";
const uit = { onderdelen: { borst: false, kolven: false } };
const shot = (p, sel, naam) => process.env.SHOT_DIR && p.$(sel).then((e) => e.screenshot({ path: `${process.env.SHOT_DIR}/${naam}.png` }));
const opnieuw = async (p) => { await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await p.waitForTimeout(300); };

// Zonder geboortedatum: geen blok.
await fles(G, op(D, 13), 140);
let { p, ctx } = await telefoon(b, { gezin: G, datum: `${D}T14:00:00+01:00`, opslag: uit, fouten });
await p.waitForTimeout(500);
ok("zonder geboortedatum geen ritme", !(await zichtbaar(p, "#ritme")));
await ctx.close();

// 10 weken, laatste fles om 13:00, geen slaap gelogd, te weinig dagen voor een eigen gemiddelde.
await zetKind(G, "Lenna", "2026-10-05");
({ p, ctx } = await telefoon(b, { gezin: G, datum: `${D}T14:00:00+01:00`, opslag: uit, fouten }));
await p.waitForTimeout(500);
ok("blok zichtbaar onder de cellen", (await zichtbaar(p, "#ritme")) && (await p.$eval("#ritme", (e) => e.previousElementSibling.id)) === "vooruit");
ok("ingeklapt: één regel met dutje en fles", (await tekst(p, "#ritme-kop")) === "Ritme vandaag Dutje rond 14:00 · fles rond 16:00", await tekst(p, "#ritme-kop"));
ok("standaard ingeklapt", !(await zichtbaar(p, "#ritme-lijst")) && (await p.getAttribute("#ritme-kop", "aria-expanded")) === "false");
const hoogte = await p.$eval("#ritme-kop", (e) => e.getBoundingClientRect().height);
ok("de regel past op één regel", hoogte < 50, hoogte);
ok("geen horizontale scroll", await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
await shot(p, ".laatste", "ritme-dicht");

await p.click("#ritme-kop");
await p.waitForTimeout(200);
const regels = await p.$$eval("#ritme-lijst .ri", (x) => x.map((e) => e.className.replace("ri ", "") + " " + e.querySelector("b").textContent + (e.querySelector("svg") ? "" : " ZONDER ICOON")));
ok("uitgeklapt: lijstje met icoon per regel, eindigt met bedtijd", regels.length >= 4 && regels[0] === "dutje 14:00" && regels.includes("fles 16:00") && /^bedtijd (19:[34]5|20:\d\d|21:00)$/.test(regels.at(-1)) && !regels.some((r) => r.includes("ZONDER")), regels.join(", "));
const lijsttekst = await tekst(p, "#ritme-lijst");
ok("onderaan de richtlijn", lijsttekst.endsWith("Richtlijn op basis van leeftijd; volg de signalen van je kind."), lijsttekst);
ok("op basis van: 10 weken, profiel en waarden", /Bij 10 weken \(6 tot 12 weken\): wakker 1 u 15, fles elke 3 u 15, dutje 1 u 00\./.test(lijsttekst), lijsttekst);
ok("geen streepjes (en-dash of em-dash)", !/[\u2013\u2014]/.test(await tekst(p, "#ritme")));
ok("geen horizontale scroll uitgeklapt", await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
await shot(p, ".laatste", "ritme-open");

// Onthouden na herladen.
await p.reload();
await p.waitForTimeout(600);
ok("na herladen nog uitgeklapt", await zichtbaar(p, "#ritme-lijst"));
await p.click("#ritme-kop");
await p.reload();
await p.waitForTimeout(600);
ok("dichtgeklapt blijft dicht", !(await zichtbaar(p, "#ritme-lijst")));

// Langer dan 5 uur geen fles: alleen de vraag om een flesje te loggen, niet uit te klappen.
await ctx.clock.setFixedTime(new Date(`${D}T18:05:00+01:00`));
await opnieuw(p);
ok("na 5 uur: Log een flesje", (await tekst(p, "#ritme-kort")) === "Log een flesje om het ritme te zien" && (await p.$eval("#ritme-kop", (e) => e.classList.contains("vast"))), await tekst(p, "#ritme-kort"));
await p.click("#ritme-kop");
ok("niet uit te klappen", !(await zichtbaar(p, "#ritme-lijst")));

// Nacht: alleen de volgende fles.
await fles(G, op(D, 20), 160);
await ctx.clock.setFixedTime(new Date(`${D}T21:30:00+01:00`));
await p.waitForTimeout(800);
await opnieuw(p);
ok("na bedtijd: nacht en volgende fles", (await tekst(p, "#ritme-kort")) === "Nacht · fles rond 23:00", await tekst(p, "#ritme-kort"));
await ctx.close();

// Slaapt nu, en een week aan flessen om de 3 uur: eigen gemiddelde.
const G2 = G + "b";
await zetKind(G2, "Lenna", "2026-10-05");
for (let d = 8; d <= 13; d++) for (const u of [1, 4, 7, 10, 13, 16, 19, 22]) await fles(G2, op(`2026-12-${pad(d)}`, u), 140);
for (const u of [1, 4, 7, 10]) await fles(G2, op(D, u), 140);
await post(G2, { type: T("slaap"), tijd: I(op(D, 11, 40)), eind: N, door: T("Aisha") });
({ p, ctx } = await telefoon(b, { gezin: G2, datum: `${D}T12:00:00+01:00`, opslag: { ...uit, ritmeOpen: true }, fouten }));
await p.waitForTimeout(600);
ok("slaapt: wakker rond 12:45, fles op het eigen gemiddelde (3 u) rond 12:45", (await tekst(p, "#ritme-kort")) === "Wakker rond 12:45 · fles rond 12:45", await tekst(p, "#ritme-kort"));
ok("de regel past zonder puntjes", await p.$eval("#ritme-kort", (e) => e.scrollWidth <= e.clientWidth + 1));
{
  const eerste = await p.$eval("#ritme-lijst .ri", (e) => [e.querySelector("b").textContent, e.querySelector("span").firstChild.textContent, e.querySelector("small").textContent].join("|"));
  ok("eerste regel: nu slaapt, wakker rond 12:45", eerste === "nu|slaapt|wakker rond 12:45", eerste);
}
ok("jullie gemiddelde genoemd", /fles elke 3 u 00 \(jullie gemiddelde\)/.test(await tekst(p, "#ritme-lijst")), await tekst(p, "#ritme-lijst"));
await shot(p, ".laatste", "ritme-slaapt");
await ctx.close();
// Smalle telefoon: de tijden gaan voor, het labeltje wijkt als het niet past.
({ p, ctx } = await telefoon(b, { gezin: G2, datum: `${D}T12:00:00+01:00`, opslag: uit, dev: "Galaxy S8", fouten }));
await p.waitForTimeout(600);
ok("smal: regel zonder puntjes", await p.$eval("#ritme-kort", (e) => e.scrollWidth <= e.clientWidth + 1), await tekst(p, "#ritme-kop"));
await shot(p, ".laatste", "ritme-smal");
await ctx.close();
({ p, ctx } = await telefoon(b, { gezin: G2, datum: `${D}T12:00:00+01:00`, opslag: { ...uit, ritmeOpen: true }, schema: "dark", fouten }));
await p.waitForTimeout(600);
await shot(p, ".laatste", "ritme-donker");

ok("geen JS-fouten", fouten.length === 0, fouten.join(" | "));
await eind(b);

function pad(n) { return String(n).padStart(2, "0"); }
