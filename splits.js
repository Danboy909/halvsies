"use strict";
/* The daily: split a map in half by something you can't see until after you cut.
   MAPS (maps.js) holds where things are; this turns one entry into a round. */
const PLACES = { "the mainland USA": "the USA" }; // shown name -> outline name
const countryKey = name => "c_" + (PLACES[name] ?? name).replace(/^the /, "").replaceAll(" ", "").toLowerCase();
Object.assign(SNACKS, { world: { card: ["#a5d0fa", "#5fa6f5"], sound: "soft", label: "the world", whole: true, draw(g) { g.fillStyle = "#ffdc3d"; g.fill(new Path2D(WORLD)); } } });
const SOURCES = [
  ["People, by country", "WorldPop 2020, 1 km grid", "CC BY 4.0", "https://www.worldpop.org"],
  ["People, worldwide", "Kontur Population 2023", "CC BY 4.0", "https://www.kontur.io"],
  ["Money", "World Bank GDP 2024, spread over each country by where its people live. Places the World Bank has no figure for, such as Taiwan, are missing", "CC BY 4.0", "https://data.worldbank.org"],
  ["Earthquakes", "US Geological Survey, 1976 to 2025", "Public domain", "https://earthquake.usgs.gov"],
  ["Volcanoes and tornadoes", "NOAA", "Public domain", "https://www.ngdc.noaa.gov/hazard/"],
  ["Airports", "OurAirports, only those with scheduled flights", "Public domain", "https://ourairports.com/data/"],
  ["World Heritage sites", "Wikidata", "CC0", "https://www.wikidata.org"],
  ["Power stations", "World Resources Institute, Global Power Plant Database, 2021", "CC BY 4.0", "https://datasets.wri.org"],
  ["Outlines, capitals and cities", "Natural Earth", "Public domain", "https://www.naturalearthdata.com"]
];

const joined = Object.fromEntries(MAPS.filter(m => m.since).map(m => [countryKey(m.place), m.since])); // countries added later, and the day they join
function mapSpecs(day) { // land first, the world last, and no country twice in a day
  const pick = (list, seed, at) => shuffled(list, rngFrom(seed))[at % list.length], all = MAPS.filter(m => !(m.since > day)), people = all.filter(m => m.id.endsWith("-people") && m.place !== "the world");
  const land = people.map(m => ({ id: m.id.replace("people", "land"), place: m.place, by: "land", src: "Natural Earth", fact: "This one is only about size, so your eye does all the work." }));
  const things = all.filter(m => !m.id.endsWith("-people") && m.place !== "the world"), world = all.filter(m => m.place === "the world");
  const used = new Set(), fresh = (list, seed, at) => { for (let k = 0; ; k++) { const m = pick(list, seed, at + k * Math.ceil(list.length / 3)); // jump far, or tomorrow's map would show up today
      if (!used.has(m.place) || k > 40) { used.add(m.place); return m; } } };
  const first = fresh(land, "land", day), b = fresh(people, "people", day * 2), c = fresh(things, "things", day), d = fresh(people, "people", day * 2 + 1), e = fresh(world, "world", day);
  const looks = shuffled(LOOKS, rngFrom("looks" + day)); // five different colours a day
  return [first, b, c, d, e].map((q, i) => ({ kind: "map", card: looks[i].slice(0, 2), ink: looks[i][2], name: q.place === "the world" ? "world" : countryKey(q.place), q, bites: 0, angle: 0, spin: 0, target: 50, seed: "map." + q.id }));
}

function unpack({ h, w, d }) { // see pack() in tools/make-maps.mjs
  const bytes = Uint8Array.from(atob(d), c => c.charCodeAt(0)), cols = Math.ceil(w / h), tall = w === 600 ? 300 : 480, xs = [], ys = [], ws = []; let i = 0, cell = 0;
  const read = () => { let n = 0, shift = 0, b; do { b = bytes[i++]; n |= (b & 127) << shift; shift += 7; } while (b & 128); return n; };
  while (i < bytes.length) { const n = read(); if (!n) { cell += read(); continue; } xs.push((cell % cols + .5) * h - w / 2); ys.push((Math.floor(cell / cols) + .5) * h - tall / 2); ws.push(n); cell++; }
  return { xs, ys, ws, h };
}
function makeMap(spec) {
  const { q, name } = spec, shape = new Path2D(name === "world" ? WORLD : COUNTRIES[PLACES[q.place] ?? q.place]), d = name === "world" ? WORLD : COUNTRIES[PLACES[q.place] ?? q.place];
  const edge = [...d.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map(m => [+m[1], +m[2]]);
  let data;
  if (q.d) data = unpack(q);
  else { // land: every pixel of the outline counts once
    const px = pixels(bitten(name, 0, () => 0)[1]); data = { xs: [], ys: [], ws: [], h: SAMPLE / K };
    for (let j = 0; j < RASTER; j += SAMPLE) for (let i = 0; i < RASTER; i += SAMPLE) if (px[(j * RASTER + i) * 4 + 3] > 127) { data.xs.push((i + .5) / K - 300); data.ys.push((j + .5) / K - 300); data.ws.push(1); }
  }
  data.total = data.ws.reduce((a, b) => a + b, 0);
  // A sample of dots that shows where the weight is, in a shuffled order.
  const rng = rngFrom(spec.seed), n = q.d ? Math.min(1500, q.n || 1500) : 0, dots = []; let at = 0, sum = data.ws[0];
  for (let k = 0; k < n; k++) { const want = (k + .5) / n * data.total; while (sum < want) sum += data.ws[++at]; dots.push([data.xs[at] + (rng() - .5) * data.h, data.ys[at] + (rng() - .5) * data.h]); }
  return { ...spec, edge, data, dots: shuffled(dots, rng), stamp(g, extra) { if (extra) { g.fillStyle = "#111"; g.fill(shape, "evenodd"); } else { g.fillStyle = spec.ink; g.fill(shape, "evenodd"); } } };
}
function cutMap(map, line, angle) {
  const { xs, ys, ws, h, total } = map.data, proj = xs.map((x, i) => x * line.x + ys[i] * line.y);
  const ends = map.edge.map(([x, y]) => x * line.x + y * line.y), lo = ends.reduce((a, b) => Math.min(a, b)), hi = ends.reduce((a, b) => Math.max(a, b));
  if (line.c <= lo || line.c >= hi) return null;
  const below = c => { let t = 0; for (let i = 0; i < ws.length; i++) t += ws[i] * Math.max(0, Math.min(1, (c - proj[i]) / h + .5)); return t / total * 100; }; // a cell on the line is shared
  let a = lo - 10, b = hi + 10; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; below(m) < 50 ? a = m : b = m; }
  const first = below(line.c);
  return { lines: [line], angle, kind: "map", fair: (a + b) / 2, tags: [], shares: [first, 100 - first], off: Math.abs(first - 50) };
}
function paintDots(g, map, cut, shown, f = 1) {
  const [l] = cut.lines, lo = Math.min(l.c, cut.fair), hi = Math.max(l.c, cut.fair), r = map.dots.length > 900 ? 1.5 : map.dots.length > 250 ? 2.1 : 3.2;
  for (const strip of [false, true]) { // dark dots, light where they fall on the black strip
    g.beginPath(); g.fillStyle = strip ? "#fff" : "#111";
    for (let i = 0; i < map.dots.length * shown; i++) {
      const [x, y] = map.dots[i], p = x * l.x + y * l.y, black = p > lo && p < hi; if (black !== strip) continue;
      const move = (p >= l.c ? 16 : -16) * f; g.moveTo(x + l.x * move + r, y + l.y * move); g.arc(x + l.x * move, y + l.y * move, r, 0, TAU);
    }
    g.fill();
  }
}
