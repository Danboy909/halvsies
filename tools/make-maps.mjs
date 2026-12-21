/* Builds countries.js (outlines) and maps.js (what is where, plus the facts).
   In an empty folder: npm i world-atlas@2.0.2 topojson-client@3.1.0 d3-geo@3.1.1 geotiff@2.1.3 h3-js@4.1.0
   then: sh get-data.sh && node make-maps.mjs <output folder>
   To add countries later: put them at the end of LATER, then: node make-maps.mjs <game folder> --add <day number they join the dailies>
   That builds only what the game doesn't have yet and leaves every older map as it is, so past and present dailies don't change.
   Borders are Natural Earth's, which show who controls an area today. Not added yet, because their borders are disputed: Pakistan, Ukraine, Russia, Morocco, Israel and Palestine.
   Every projection is equal-area. Far-off islands are left out of country maps. */
import fs from "node:fs"; import { createRequire } from "node:module"; import { DatabaseSync } from "node:sqlite"; import vm from "node:vm";
const require = createRequire(process.cwd() + "/"), load = async n => import(require.resolve(n));
const { feature } = require("topojson-client"), { cellToLatLng } = require("h3-js"), { fromFile } = require("geotiff");
const d3 = await load("d3-geo"), OUT = process.argv[2] ?? ".", read = f => fs.readFileSync("data/pts/" + f, "utf8");
const atlas = require("world-atlas/countries-50m.json"), features = feature(atlas, atlas.objects.countries).features;

/* name in the atlas: [name in the game, code, how far islands may be from the mainland (radians)] */
const WANTED = { Italy: ["Italy", "ita"], France: ["France", "fra"], Spain: ["Spain", "esp"], Portugal: ["Portugal", "prt", .1], Germany: ["Germany", "deu"], Poland: ["Poland", "pol"], "United Kingdom": ["the UK", "gbr"], Ireland: ["Ireland", "irl"], Iceland: ["Iceland", "isl"], Norway: ["Norway", "nor", .12], Sweden: ["Sweden", "swe"], Finland: ["Finland", "fin"], Greece: ["Greece", "grc"], Turkey: ["Turkey", "tur"], Egypt: ["Egypt", "egy"], Kenya: ["Kenya", "ken"], Nigeria: ["Nigeria", "nga"], "South Africa": ["South Africa", "zaf"], Madagascar: ["Madagascar", "mdg"], Thailand: ["Thailand", "tha"], Vietnam: ["Vietnam", "vnm"], Japan: ["Japan", "jpn", .22], "South Korea": ["South Korea", "kor", .03], Indonesia: ["Indonesia", "idn", .5], Australia: ["Australia", "aus"], "New Zealand": ["New Zealand", "nzl", .13], Canada: ["Canada", "can", .6], "United States of America": ["the USA", "usa"], Mexico: ["Mexico", "mex"], Cuba: ["Cuba", "cub"], Colombia: ["Colombia", "col"], Peru: ["Peru", "per"], Brazil: ["Brazil", "bra"], Chile: ["Chile", "chl"], Argentina: ["Argentina", "arg"] };
const LATER = { Netherlands: ["the Netherlands", "nld"], Belgium: ["Belgium", "bel"], Switzerland: ["Switzerland", "che"], Austria: ["Austria", "aut"], Czechia: ["Czechia", "cze"], Hungary: ["Hungary", "hun"], Romania: ["Romania", "rou"], Bulgaria: ["Bulgaria", "bgr"], Croatia: ["Croatia", "hrv"], Denmark: ["Denmark", "dnk"], Bangladesh: ["Bangladesh", "bgd"], Philippines: ["the Philippines", "phl"], Malaysia: ["Malaysia", "mys", .4], "Sri Lanka": ["Sri Lanka", "lka"], Mongolia: ["Mongolia", "mng"], Kazakhstan: ["Kazakhstan", "kaz"], Cambodia: ["Cambodia", "khm"], "Saudi Arabia": ["Saudi Arabia", "sau"], Iran: ["Iran", "irn"], Iraq: ["Iraq", "irq"], Ethiopia: ["Ethiopia", "eth"], Ghana: ["Ghana", "gha"], Tanzania: ["Tanzania", "tza"], Uganda: ["Uganda", "uga"], Senegal: ["Senegal", "sen"], Algeria: ["Algeria", "dza"], Tunisia: ["Tunisia", "tun"], "Dem. Rep. Congo": ["DR Congo", "cod"], Angola: ["Angola", "ago"], Zimbabwe: ["Zimbabwe", "zwe"], Ecuador: ["Ecuador", "ecu", .1], Bolivia: ["Bolivia", "bol"], Uruguay: ["Uruguay", "ury"], "Costa Rica": ["Costa Rica", "cri", .05], "Dominican Rep.": ["the Dominican Republic", "dom"], Jamaica: ["Jamaica", "jam"], Paraguay: ["Paraguay", "pry"], India: ["India", "ind"], China: ["China", "chn", .35] };
const adding = process.argv[3] === "--add" ? Number(process.argv[4]) : null, before = {};
if (adding !== null) {
  if (!Number.isInteger(adding)) throw new Error("--add needs a day number");
  const c = vm.createContext({}); for (const f of ["countries.js", "maps.js"]) vm.runInContext(fs.readFileSync(`${OUT}/${f}`, "utf8"), c);
  Object.assign(before, JSON.parse(vm.runInContext("JSON.stringify({ COUNTRIES, MAPS, WORLD })", c)));
}
const everyone = Object.entries({ ...WANTED, ...LATER }), wanted = Object.fromEntries(everyone.filter(([, [n]]) => !before.COUNTRIES || !(n in before.COUNTRIES)));

/* ---------- outlines ---------- */
function thin(pts, eps) { // Douglas-Peucker
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); let far = 0, at = 0;
  pts.forEach((p, i) => { const d = l ? Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l : Math.hypot(p[0] - a[0], p[1] - a[1]); if (d > far) { far = d; at = i; } });
  return far <= eps ? [a, b] : [...thin(pts.slice(0, at + 1), eps).slice(0, -1), ...thin(pts.slice(at), eps)];
}
const thinRing = r => { const h = r.length >> 1; return [...thin(r.slice(0, h + 1), .45).slice(0, -1), ...thin(r.slice(h), .45)]; };
const inside = (rings, x, y) => { let odd = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [c, d] = r[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) odd = !odd; } return odd; };
function outline(f, reach = .2) {
  const polys = (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).map(c => { const g = { type: "Polygon", coordinates: c }; return { c, a: d3.geoArea(g), m: d3.geoCentroid(g) }; }).sort((p, q) => q.a - p.a);
  const kept = polys.filter(p => d3.geoDistance(p.m, polys[0].m) < reach && p.a > polys[0].a * .0015);
  const [lon, lat] = d3.geoCentroid({ type: "MultiPolygon", coordinates: kept.map(p => p.c) }), flat = d3.geoAzimuthalEqualArea().rotate([-lon, -lat]).scale(1e4).translate([0, 0]);
  const rough = kept.flatMap(p => p.c.map(r => r.map(q => flat(q)))), all = rough.flat(), end = (k, pick) => all.reduce((m, p) => pick(m, p[k]), pick === Math.min ? 1e9 : -1e9);
  const mid = [0, 1].map(k => (end(k, Math.min) + end(k, Math.max)) / 2), s = 228 / all.reduce((m, p) => Math.max(m, Math.hypot(p[0] - mid[0], p[1] - mid[1])), 0); // inside a circle, so it can turn
  const project = q => { const p = flat(q); return [(p[0] - mid[0]) * s, (p[1] - mid[1]) * s]; }, rings = kept.flatMap(p => p.c.map(r => r.map(project)));
  // Anything within 5 units of the coast counts, since outlines and grids never agree exactly.
  const N = 480, land = new Uint8Array(N * N), near = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (inside(rings, i - 239.5, j - 239.5)) land[j * N + i] = 1;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (land[j * N + i]) for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) if (a * a + b * b <= 25 && near[(j + b) * N + i + a] === 0) near[(j + b) * N + i + a] = 1;
  const at = (x, y) => { const i = Math.floor(x + 240), j = Math.floor(y + 240); return i >= 0 && j >= 0 && i < N && j < N && near[j * N + i] === 1; };
  const km2 = kept.reduce((t, p) => t + p.a, 0) * 6371 ** 2;
  return { project, at, km2, kmPerUnit: 6371 / (1e4 * s), rings, d: rings.map(thinRing).filter(r => r.length > 3).map(r => "M" + r.slice(0, -1).map(p => p.map(v => +v.toFixed(1)).join(" ")).join("L") + "Z").join("") };
}
const countries = {};
for (const f of features) if (wanted[f.properties.name]) { const [name, code, reach] = wanted[f.properties.name]; countries[code] = { name, ...outline(f, reach), centre: d3.geoCentroid(f) }; }
if (Object.keys(countries).length !== Object.keys(wanted).length) throw new Error("A country is missing");
fs.writeFileSync(OUT + "/countries.js", `"use strict";\n/* Made by tools/make-maps.mjs from Natural Earth (public domain). Equal-area outlines. */\nconst COUNTRIES = ${JSON.stringify({ ...before.COUNTRIES, ...Object.fromEntries(Object.values(wanted).map(([n, c]) => [n, countries[c].d])) }, null, 1)};\n`);

/* ---------- packing: a grid of small cells, each with its share of the total ---------- */
const pct = v => v >= 10 ? Math.round(v) : +v.toFixed(1), comma = n => Math.round(n).toLocaleString("en-US");
function pack(list, h, w, tall) { // list of [x, y, weight] -> { h, w, d } with d = base64 varints (0 n = skip n cells)
  const cols = Math.ceil(w / h), rows = Math.ceil(tall / h), cells = new Float64Array(cols * rows); let total = 0;
  for (const [x, y, v] of list) { const i = Math.floor((x + w / 2) / h), j = Math.floor((y + tall / 2) / h); if (i < 0 || j < 0 || i >= cols || j >= rows) continue; cells[j * cols + i] += v; total += v; }
  const bytes = [], put = n => { while (n > 127) { bytes.push(n & 127 | 128); n >>= 7; } bytes.push(n); }; let owed = 0, gap = 0;
  const parts = list.length < 5000 && list.every(l => l[2] === 1) ? total : 100000; // small counts stay exact
  for (const v of cells) { owed += v ? v / total * parts : 0; const n = v ? Math.round(owed) : 0; if (n > 0) { if (gap) { put(0); put(gap); gap = 0; } put(n); owed -= n; } else gap++; }
  return { h, w, d: Buffer.from(bytes).toString("base64") };
}
const maps = [], add = (id, place, by, src, fact, list, h, world) => maps.push({ id, place, by, src, fact, n: list.every(l => l[2] === 1) ? list.length : 0, ...adding !== null && { since: adding }, ...pack(list, h, world ? 600 : 480, world ? 300 : 480) });

/* ---------- sources ---------- */
function csv(text) { // quoted fields, header row
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += c; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === ",") { row.push(cell); cell = ""; } else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; } else cell += c; }
  if (cell || row.length) rows.push([...row, cell]); const head = rows.shift(); return rows.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
const good = p => p.every(Number.isFinite);
const airports = csv(read("airports.csv")).filter(a => a.scheduled_service === "yes" && /_airport$/.test(a.type)).map(a => ({ p: [+a.longitude_deg, +a.latitude_deg], iso: a.iso_country })).filter(a => good(a.p));
const quakes = [1976, 1981, 1986, 1991, 1996, 2001, 2006, 2011, 2016, 2021].flatMap(y => csv(read(`quake${y}.csv`))).filter(q => q.type === "earthquake").map(q => ({ p: [+q.longitude, +q.latitude], mag: +q.mag })).filter(q => good(q.p));
const power = csv(read("power.csv")).map(p => ({ p: [+p.longitude, +p.latitude], mw: +p.capacity_mw, fuel: p.primary_fuel, iso: p.country, name: p.country_long })).filter(p => good(p.p) && p.mw > 0);
const volcanoes = [1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap(i => JSON.parse(read(`volc${i}.json`)).items).map(v => ({ p: [v.longitude, v.latitude], country: v.country })).filter(v => good(v.p));
const places = JSON.parse(read("places.geojson")).features.map(f => ({ p: [f.properties.longitude, f.properties.latitude], name: f.properties.name.replace("København", "Copenhagen"), pop: f.properties.pop_max, capital: f.properties.adm0cap === 1, a3: f.properties.adm0_a3 }));
const seen = new Set(), heritage = csv(read("heritage.csv")).filter(h => { const n = parseInt(h.id, 10), fresh = !seen.has(n) && !seen.has(h.where); seen.add(n); seen.add(h.where); return fresh; }).map(h => ({ p: h.where.match(/-?[\d.]+(?:E-?\d+)?/g).map(Number) })).filter(h => good(h.p));
const tornadoes = adding !== null ? [] : csv(read("tornadoes.csv")).filter(t => +t.slat && +t.slon && (t.sn === "1" || t.sn === "0" && t.sg === "1")).map(t => ({ p: [+t.slon, +t.slat], st: t.st }));

/* ---------- countries ---------- */
const report = [];
for (const [code, c] of Object.entries(countries)) {
  const on = list => list.flatMap(o => { if (d3.geoDistance(o.p, c.centre) > .7) return []; const [x, y] = c.project(o.p); return c.at(x, y) ? [[x, y, o.w ?? 1, o]] : []; });
  // people
  const image = await (await fromFile(`data/pop/${code}.tif`)).getImage(), [grid] = await image.readRasters(), W = image.getWidth(), [lon0, lat0] = image.getOrigin(), [rx, ry] = image.getResolution();
  const people = [], blocks = new Map(), size = 10 / c.kmPerUnit; let total = 0, lost = 0;
  for (let k = 0; k < grid.length; k++) { const v = grid[k]; if (!(v > 0)) continue; const [x, y] = c.project([lon0 + (k % W + .5) * rx, lat0 + (Math.floor(k / W) + .5) * ry]); if (!c.at(x, y)) { lost += v; continue; } total += v; people.push([x, y, v]); const b = Math.floor(x / size) * 1e5 + Math.floor(y / size); blocks.set(b, (blocks.get(b) ?? 0) + v); }
  let run = 0, used = 0; for (const v of [...blocks.values()].sort((a, b) => b - a)) { run += v; used++; if (run >= total / 2) break; }
  const packed = used * 100 / c.km2 * 100; // share of the land, in 10 km squares, that holds half the people
  const rows = new Map(); for (const [, y, v] of people) { const r = Math.round(y); rows.set(r, (rows.get(r) ?? 0) + v); }
  let half = 0, level = 0; for (const r of [...rows.keys()].sort((a, b) => a - b)) { half += rows.get(r); if (half >= total / 2) { level = r; break; } }
  const place = c.name === "the USA" ? "the mainland USA" : c.name, cap = place[0].toUpperCase() + place.slice(1), city = on(places.filter(p => p.pop > 1e5 && p.a3 === code.toUpperCase())).filter(q => Math.abs(q[1] - level) < 5).sort((a, b) => b[3].pop - a[3].pop)[0];
  const fact = `Half of ${place}${place.endsWith("s") ? "'" : "'s"} people live on ${pct(packed)}% of its land.${city ? ` The halfway line runs level with ${city[3].name}.` : ""}`;
  add(`${code}-people`, place, "people", "WorldPop", fact, people, 3); report.push([code, (total / 1e6).toFixed(1) + "M", "lost " + (lost / (lost + total) * 100).toFixed(1) + "%", fact]);
  // things
  const put = (key, by, src, list, h, text) => { if (list.length >= 25) { add(`${code}-${key}`, place, by, src, text(list), list, h); } };
  const share = (list, name) => `${cap} has ${comma(list.length)} ${name}.`;
  put("airports", "airports", "OurAirports", on(airports), 2, l => share(l, "airports with scheduled flights"));
  put("quakes", "earthquakes", "USGS", on(quakes), 2, l => `${comma(l.length)} earthquakes of magnitude 5 or more since 1976, on land or just offshore.`);
  put("heritage", "World Heritage sites", "Wikidata", on(heritage), 2, l => `Counting the ${l.length} sites on this map that Wikidata lists.`);
  put("volcanoes", "volcanoes", "NOAA", on(volcanoes), 2, l => share(l, "volcanoes on this map"));
  const plants = on(power.map(p => ({ ...p, w: p.mw }))); if (["usa", "can", "gbr", "fra", "deu", "bra", "aus", "esp", "ita", "prt", "swe", "fin", "nor", "nld", "bel", "dnk", "aut", "che"].includes(code)) { const top = plants.reduce((a, b) => b[2] > a[2] ? b : a), all = plants.reduce((t, p) => t + p[2], 0); put("power", "power capacity", "WRI", plants, 2, l => `${comma(l.length)} power stations, weighted by size. The biggest is ${pct(top[2] / all * 100)}% of the total. Data from 2021.`); }
  if (code === "usa") { const t = on(tornadoes), by = {}; for (const q of t) by[q[3].st] = (by[q[3].st] ?? 0) + 1; const [st, n] = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; console.error("top tornado state", st, n); put("tornadoes", "tornadoes", "NOAA", t, 2, l => `${comma(l.length)} tornadoes since 1950, about ${comma(l.length / 75)} a year. ${{ TX: "Texas" }[st] ?? st} has had the most.`); }
}

const save = (world, list) => fs.writeFileSync(OUT + "/maps.js", `"use strict";\n/* Made by tools/make-maps.mjs. Do not edit: the numbers and facts come from the sources listed in splits.js. */\nconst WORLD = ${JSON.stringify(world)};\nconst MAPS = [\n${list.map(m => JSON.stringify(m)).join(",\n")}\n];\n`);
if (adding !== null) { save(before.WORLD, [...before.MAPS, ...maps]); for (const r of report) console.error(r.join(" | ")); console.error(maps.length, "maps added"); process.exit(); }

/* ---------- the world ---------- */
const land110 = require("world-atlas/countries-110m.json"), world = { type: "FeatureCollection", features: feature(land110, land110.objects.countries).features.filter(f => f.properties.name !== "Antarctica") };
const globe = d3.geoEqualEarth().rotate([-11, 0]); globe.precision(.6).fitSize([570, 400], world); { const [[x0, y0], [x1, y1]] = d3.geoPath(globe).bounds(world), t = globe.translate(); globe.translate([t[0] - (x0 + x1) / 2, t[1] - (y0 + y1) / 2]); }
const topo = require("topojson-client"), mass = topo.merge(land110, land110.objects.countries.geometries.filter(g => g.properties.name !== "Antarctica")), worldPath = d3.geoPath(globe).digits(1)(mass);
const spread = list => list.map(o => [...globe(o.p), o.w ?? 1]), north = list => { let n = 0, t = 0; for (const o of list) { t += o.w ?? 1; if (o.p[1] > 0) n += o.w ?? 1; } return pct(n / t * 100); };
const tally = (list, key) => { const m = {}; let t = 0; for (const o of list) { m[o[key]] = (m[o[key]] ?? 0) + (o.w ?? 1); t += o.w ?? 1; } return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, pct(v / t * 100), v]); };
const db = new DatabaseSync("data/pts/kontur.gpkg", { readOnly: true }), humans = db.prepare("SELECT h3, population AS w FROM population").all().map(r => { const [lat, lon] = cellToLatLng(r.h3); return { p: [lon, lat], w: r.w }; }).filter(h => h.p[1] > -60);
const onMap = o => { const [x, y] = globe(o.p); return Math.abs(x) < 300 && Math.abs(y) < 150; }; // the map leaves out Antarctica
for (const list of [volcanoes, airports, heritage]) list.splice(0, list.length, ...list.filter(onMap));
add("world-people", "the world", "people", "Kontur", `${north(humans)}% of people live north of the equator.`, spread(humans), 2, true);
{ // money: each country's GDP, spread over the country by where its people live
  const boxes = features.map(f => ({ f, id: +f.id, b: d3.geoBounds(f) })), names = JSON.parse(read("gdp.json"))[1].filter(r => r.value);
  const alias = { "United States": "United States of America", "Russian Federation": "Russia", "Korea, Rep.": "South Korea", "Egypt, Arab Rep.": "Egypt", "Iran, Islamic Rep.": "Iran", "Viet Nam": "Vietnam", Turkiye: "Turkey", "Hong Kong SAR, China": "Hong Kong", "Congo, Dem. Rep.": "Dem. Rep. Congo", "Slovak Republic": "Slovakia", "Dominican Republic": "Dominican Rep.", "Macao SAR, China": "Macao", "Cote d'Ivoire": "Côte d'Ivoire", "Congo, Rep.": "Congo", "Lao PDR": "Laos", "Bosnia and Herzegovina": "Bosnia and Herz.", "Kyrgyz Republic": "Kyrgyzstan", "Bahamas, The": "Bahamas", "North Macedonia": "Macedonia", "Gambia, The": "Gambia", "West Bank and Gaza": "Palestine", "Equatorial Guinea": "Eq. Guinea", "South Sudan": "S. Sudan", "Central African Republic": "Central African Rep.", "Brunei Darussalam": "Brunei", "Somalia, Fed. Rep.": "Somalia", "Venezuela, RB": "Venezuela", "Syrian Arab Republic": "Syria", "Solomon Islands": "Solomon Is.", "Micronesia, Fed. Sts.": "Micronesia", Eswatini: "eSwatini", "Puerto Rico (US)": "Puerto Rico" };
  const gdp = new Map(names.map(r => [alias[r.country.value] ?? r.country.value, r.value])), known = new Set(features.map(f => f.properties.name)), groups = new Map(); let last = null;
  for (const h of humans) { const has = b => { const [[x0, y0], [x1, y1]] = b.b; return h.p[1] >= y0 - .3 && h.p[1] <= y1 + .3 && (x0 > x1 || h.p[0] >= x0 - .3 && h.p[0] <= x1 + .3) && d3.geoContains(b.f, h.p); }; if (!last || !has(last)) last = boxes.find(has) ?? null; if (last) { const n = last.f.properties.name; if (!groups.has(n)) groups.set(n, []); groups.get(n).push(h); } }
  const money = [], top = []; let matched = 0, whole = 0; 
  // Places too small for the grid, like Singapore, become a single point.
  for (const [n, v] of gdp) { if (!known.has(n)) continue; whole += v; const g = groups.get(n) ?? [{ p: d3.geoCentroid(features.find(f => f.properties.name === n)), w: 1 }]; matched += v; const t = g.reduce((s, h) => s + h.w, 0); top.push([n, v]); for (const h of g) money.push({ p: h.p, w: v / 1e6 * h.w / t }); }
  const worldGdp = names.find(r => r.country.value === "World").value; top.sort((a, b) => b[1] - a[1]); console.error("gdp matched", (matched / worldGdp * 100).toFixed(1) + "% of world", "unmatched big:", names.filter(r => r.value > 5e10 && !known.has(alias[r.country.value] ?? r.country.value)).map(r => r.country.value).slice(0, 60).join("; "), "no gdp:", [...known].filter(n => !gdp.has(n) && groups.has(n)).join("; "));
  add("world-money", "the world", "money", "World Bank", `The US and China make ${pct((top.find(t => /United States/.test(t[0]))[1] + top.find(t => t[0] === "China")[1]) / worldGdp * 100)}% of the world's GDP.`, spread(money), 2, true); console.error("gdp top", top.slice(0, 3));
}
const big = quakes.filter(q => q.mag >= 6 && onMap(q)), million = places.filter(p => p.pop >= 1e6), capitals = places.filter(p => p.capital && onMap(p)), fuel = f => power.filter(p => p.fuel === f).map(p => ({ ...p, w: p.mw }));
add("world-quakes", "the world", "big earthquakes", "USGS", `${comma(big.length)} earthquakes of magnitude 6 or more since 1976. ${north(big)}% were north of the equator.`, spread(big), 2, true);
{ const t = tally(volcanoes, "country"); console.error("volcano tally", t.slice(0, 4)); add("world-volcanoes", "the world", "volcanoes", "NOAA", `${comma(volcanoes.length)} volcanoes. ${t[0][0] === "United States" ? "The US" : t[0][0]} has the most on NOAA's list, with ${comma(t[0][2])}.`, spread(volcanoes), 2, true); }
{ const t = tally(airports, "iso"); console.error("airports", t.slice(0, 3)); add("world-airports", "the world", "airports", "OurAirports", `${comma(airports.length)} airports have scheduled flights. ${t[0][1]}% of them are in ${{ US: "the US" }[t[0][0]] ?? t[0][0]}.`, spread(airports), 2, true); }
add("world-heritage", "the world", "World Heritage sites", "Wikidata", `${north(heritage)}% of World Heritage sites are north of the equator.`, spread(heritage), 2, true);
add("world-capitals", "the world", "capital cities", "Natural Earth", `${north(capitals)}% of capital cities are north of the equator.`, spread(capitals), 2, true);
add("world-cities", "the world", "cities of a million people", "Natural Earth", `${comma(million.length)} cities. ${north(million)}% of them are north of the equator.`, spread(million), 2, true);
for (const [key, f, by] of [["nuclear", "Nuclear", "nuclear power"], ["coal", "Coal", "coal power"]]) { const l = fuel(f), t = tally(l, "name"); console.error(key, l.length, t.slice(0, 3)); add("world-" + key, "the world", by, "WRI", `${t[0][0].replace("United States of America", "The US")} has ${t[0][1]}% of it, then ${t[1][0].replace("United States of America", "the US")} with ${t[1][1]}%. Data from 2021.`, spread(l), 2, true); }

save(worldPath, maps);
for (const r of report) console.error(r.join(" | "));
console.error(maps.length, "maps;", "world path", worldPath.length, "heritage", heritage.length, "capitals", capitals.length, "airports", airports.length);
for (const m of maps.filter(m => !m.id.endsWith("-people"))) console.error(m.id, "|", m.fact, m.d.length);
