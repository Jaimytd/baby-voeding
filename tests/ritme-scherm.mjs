// "Ritme vandaag" op het startscherm: de regel, uitklappen, onthouden, nacht en zonder fles.
import { launch, telefoon, ok, eind, tekst, zichtbaar, fles, op, zetKind, post, I, T, N } from "./helper.mjs";

const b = await launch();
const G = "ritme" + Date.now();
const fouten = [];
const D = "2026-12-14";
const uit = { onderdelen: { borst: false, kolven: false } };
const shot = (p, sel, naam) => process.env.SHOT_DIR && p.$(sel).then((e) => e.screenshot({ path: `${process.env.SHOT_DIR}/${naam}.png` }));
// Elke regel van het lijstje als "soort|woord|detail|tijd".
const regelsVan = (p) => p.$$eval("#ritme-lijst .ri", (x) => x.map((e) => [e.className.replace(/^ri /, ""), e.querySelector("span").firstChild.textContent, e.querySelector("small")?.textContent || "", e.querySelector("b").textContent, e.querySelector("svg") ? "" : "ZONDER ICOON"].join("|").replace(/\|$/, "")));
const opnieuw = async (p) => { await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await p.waitForTimeout(300); };

// Zonder geboortedatum: geen blok.
await fles(G, op(D, 13), 140);
let { p, ctx } = await telefoon(b, { gezin: G, datum: `${D}T14:00:00+01:00`, opslag: uit, fouten });
await p.waitForTimeout(500);
ok("zonder geboortedatum geen ritme", !(await zichtbaar(p, "#ritme")));
await ctx.close();

// 10 weken, laatste fles om 13:00, geen slaap gelogd, streef 4 uur (standaard).
await zetKind(G, "Lenna", "2026-10-05");
({ p, ctx } = await telefoon(b, { gezin: G, datum: `${D}T14:00:00+01:00`, opslag: uit, fouten }));
await p.waitForTimeout(500);
ok("blok zichtbaar onder de cellen", (await zichtbaar(p, "#ritme")) && (await p.$eval("#ritme", (e) => e.previousElementSibling.id)) === "vooruit");
ok("ingeklapt: één regel met dutje en fles", (await tekst(p, "#ritme-kop")) === "Ritme vandaag Dutje rond 14:00 · fles om 16:45", await tekst(p, "#ritme-kop"));
ok("standaard ingeklapt", !(await zichtbaar(p, "#ritme-lijst")) && (await p.getAttribute("#ritme-kop", "aria-expanded")) === "false");
const hoogte = await p.$eval("#ritme-kop", (e) => e.getBoundingClientRect().height);
ok("de regel past op één regel", hoogte < 50, hoogte);
ok("geen horizontale scroll", await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
await shot(p, ".laatste", "ritme-dicht");

await p.click("#ritme-kop");
await p.waitForTimeout(200);
const regels = await regelsVan(p);
ok("uitgeklapt: eerst de laatste fles (grijs), dan het ritme, eindigt met bedtijd", regels[0] === "fles geweest|Laatste fles|140 ml|13:00" && regels[1] === "dutje|Dutje||14:00 tot 15:00" && /^bedtijd\|Bedtijd\|\|(19:[34]5|20:\d\d|21:00)$/.test(regels.at(-1)) && !regels.some((r) => r.includes("ZONDER")), regels.join(", "));
ok("de volgende fles is dezelfde tijd als de cel bij 4 u", regels.includes(`fles|Fles||${await tekst(p, "#v-streef b")}`) && regels.includes("fles|Fles||16:45"), regels.join(", "));
ok("uitgeklapt: kop alleen de titel", !(await p.$eval("#ritme-kort", (e) => getComputedStyle(e).visibility === "visible")));
const tijden = await p.$$eval("#ritme-lijst .ri b", (x) => x.map((e) => Math.round(e.getBoundingClientRect().right)));
ok("tijden rechts in één lijn", new Set(tijden).size === 1, tijden.join(","));
const lijsttekst = await tekst(p, "#ritme-lijst p");
ok("onderaan één korte regel", lijsttekst === "10 weken · richtlijn, volg de signalen van je kind", lijsttekst);
ok("bovenin de tijd van de laatste voeding nadrukkelijk", (await tekst(p, "#laatste-detail b")) === "13:00");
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
ok("na bedtijd: nacht en volgende fles", (await tekst(p, "#ritme-kort")) === "Nacht · fles om 23:45", await tekst(p, "#ritme-kort"));
await ctx.close();

// Slaapt nu, na een week aan flessen om de 3 uur.
const G2 = G + "b";
await zetKind(G2, "Lenna", "2026-10-05");
for (let d = 8; d <= 13; d++) for (const u of [1, 4, 7, 10, 13, 16, 19, 22]) await fles(G2, op(`2026-12-${pad(d)}`, u), 140);
for (const u of [1, 4, 7, 10]) await fles(G2, op(D, u), 140);
await post(G2, { type: T("slaap"), tijd: I(op(D, 11, 40)), eind: N, door: T("Aisha") });
({ p, ctx } = await telefoon(b, { gezin: G2, datum: `${D}T12:00:00+01:00`, opslag: { ...uit, ritmeOpen: true }, fouten }));
await p.waitForTimeout(600);
{
  const regels = await regelsVan(p);
  ok("slaapt: laatste fles, dan dutje nu tot 12:45, fles om 13:45 (streef)", regels[0] === "fles geweest|Laatste fles|140 ml|10:00" && regels[1] === "dutje|Dutje||nu tot 12:45" && regels[2] === "fles|Fles||13:45", regels.join(", "));
}
await p.click("#ritme-kop");
ok("slaapt, ingeklapt: wakker rond 12:45, fles om 13:45", (await tekst(p, "#ritme-kort")) === "Wakker rond 12:45 · fles om 13:45", await tekst(p, "#ritme-kort"));
ok("de regel past zonder puntjes", await p.$eval("#ritme-kort", (e) => e.scrollWidth <= e.clientWidth + 1));
await p.click("#ritme-kop");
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
