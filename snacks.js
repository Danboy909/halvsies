"use strict";
/* Snack drawings, bites and area maths. Snacks live in a 600x600 unit space
   centred on 0,0 and are rasterised at a fixed size, so the daily puzzle is
   the same on every screen. */
const UNITS = 600, RASTER = 1000, K = RASTER / UNITS, SAMPLE = 2;
const TAU = Math.PI * 2;

function rngFrom(text) { // hash the seed text, then mulberry32
  let h = 1779033703 ^ text.length;
  for (const ch of text) h = (h = Math.imul(h ^ ch.charCodeAt(0), 3432918353)) << 13 | h >>> 19;
  return () => {
    h = h + 0x6D2B79F5 | 0;
    let t = Math.imul(h ^ h >>> 15, 1 | h);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const dot = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); };
const dots = (g, fill, list) => { for (const [x, y, r] of list) dot(g, x, y, r, fill); };
const fill = (g, d, color, round = 0) => { // round softens the corners
  const p = new Path2D(d); g.fillStyle = color; g.fill(p);
  if (round) { g.lineJoin = "round"; g.lineWidth = round; g.strokeStyle = color; g.stroke(p); }
};
const rope = (g, d, w, color) => { g.lineJoin = g.lineCap = "round"; g.lineWidth = w; g.strokeStyle = color; g.stroke(new Path2D(d)); };
const hole = (g, x, y, r) => { g.globalCompositeOperation = "destination-out"; dot(g, x, y, r, "#000"); g.globalCompositeOperation = "source-over"; };

/* Flat blocks of colour, no outlines. card = [before the cut, the other side of it] */
const SNACKS = {
  cookie: { card: ["#a5d0fa", "#5fa6f5"], sound: "crunch", draw(g) {
    dot(g, 0, 0, 200, "#b9743c");
    dots(g, "#4a2919", [[-85,-85,30],[45,-110,24],[105,-10,30],[-10,10,32],[-120,50,22],[65,110,28],[-45,125,24]]);
  } },
  toast: { card: ["#84dbac", "#3fb87f"], sound: "crunch", draw(g) {
    fill(g, "M-150-60C-215-110-170-185-90-180H90C170-185 215-110 150-60V165Q150 185 130 185H-130Q-150 185-150 165Z", "#a9622c", 26);
    fill(g, "M-135-65C-190-110-155-165-90-162H90C155-165 190-110 135-65V165H-135Z", "#f6d08d", 10);
    fill(g, "M-45-60H45V30H-45Z", "#ffef9e", 24);
  } },
  pizza: { card: ["#c3b3fa", "#957ff2"], sound: "squish", draw(g) {
    fill(g, "M-180-130H180L12 200Q0 220-12 200Z", "#ffc93f", 14); rope(g, "M-180-140H180", 60, "#b7692d");
    dots(g, "#dc3f33", [[-65,-55,38],[65,-45,38],[0,55,38]]);
  } },
  donut: { card: ["#ffdf66", "#ffb520"], sound: "soft", draw(g) {
    dot(g, 0, 0, 205, "#bd7638"); dot(g, 0, 0, 182, "#ff7fb6");
    const c = ["#fff", "#3d6bff", "#ffdf66"];
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12, x = Math.cos(a) * 130, y = Math.sin(a) * 130, t = a * 2.7; rope(g, `M${x} ${y}l${Math.cos(t) * 20} ${Math.sin(t) * 20}`, 13, c[i % 3]); }
    dot(g, 0, 0, 86, "#bd7638"); hole(g, 0, 0, 66);
  } },
  banana: { card: ["#ff9a80", "#f2614a"], sound: "squish", draw(g) {
    fill(g, "M-195-120C-185 40-60 165 120 140C165 133 200 110 205 85C195 65 175 62 150 60C20 55-85-20-130-135C-140-165-195-165-195-120Z", "#ffdc3d", 16);
    rope(g, "M-166-148L-175-188", 36, "#5a3a1c"); dot(g, 200, 93, 19, "#5a3a1c");
  } },
  watermelon: { card: ["#ffc6da", "#ff94bb"], sound: "crunch", draw(g) {
    fill(g, "M-230-95H230A230 230 0 0 1-230-95Z", "#237a4b"); fill(g, "M-200-95H200A200 200 0 0 1-200-95Z", "#e9f7c9"); fill(g, "M-178-95H178A178 178 0 0 1-178-95Z", "#f0414f");
    dots(g, "#331318", [[-95,-50,11],[-32,-50,11],[32,-50,11],[95,-50,11],[-62,0,11],[0,0,11],[62,0,11],[0,48,11]]);
  } },
  pretzel: { card: ["#def68f", "#aadf45"], sound: "snap", draw(g) {
    rope(g, "M-95 130C-60 60 10 40 25-10C45-70 60-165 130-160C215-150 215 0 150 80C100 150-100 150-150 80C-215 0-215-150-130-160C-60-165-45-70-25-10C-10 40 60 60 95 130", 72, "#95501f");
    dots(g, "#fff", [[-165,-105,8],[-180,-25,8],[-115,-158,8],[145,-150,8],[182,-60,8],[165,40,8],[-150,70,8],[-55,128,8],[30,132,8],[0,30,8]]);
  } },
  cheese: { card: ["#8dcaff", "#3f93f0"], sound: "soft", draw(g) {
    fill(g, "M-215 40H215V145H-215Z", "#ffb81f", 20); fill(g, "M-215 40L150-150Q215-120 215 40Z", "#ffdf70", 20);
    dots(g, "#e2930c", [[-120,95,28],[50,100,34]]); hole(g, -35, 158, 40); hole(g, 226, 95, 34);
  } },
  gingerbread: { card: ["#9ce8d8", "#48c4ab"], sound: "snap", draw(g) {
    const c = "#b9682d"; dot(g, 0, -130, 80, c); rope(g, "M-140-15H140M-35 20L-85 165M35 20L85 165", 84, c); rope(g, "M0-20V60", 136, c);
    dots(g, "#111", [[-28,-140,10],[28,-140,10]]); dots(g, "#fff", [[0,-25,14],[0,25,14]]); rope(g, "M-28-105Q0-85 28-105", 9, "#111");
  } },
  egg: { card: ["#ffab61", "#f57a26"], sound: "squish", draw(g) {
    fill(g, "M-60-180C10-215 60-150 120-150C200-150 225-70 190-15C165 30 215 80 160 135C110 185 60 135 5 165C-60 200-130 190-155 125C-170 80-220 50-205-20C-190-85-120-90-115-125C-110-155-85-170-60-180Z", "#fff", 14);
    dot(g, 15, -10, 80, "#ffc21f");
  } },
  icepop: { card: ["#ffe08a", "#ffbf3d"], sound: "snap", draw(g) {
    rope(g, "M0 130V212", 46, "#a8703c");
    const p = new Path2D("M-112-90A112 112 0 0 1 112-90V130Q112 152 90 152H-90Q-112 152-112 130Z");
    g.save(); g.clip(p); g.fillStyle = "#ff4f5e"; g.fillRect(-120, -210, 240, 160); g.fillStyle = "#fff"; g.fillRect(-120, -52, 240, 104); g.fillStyle = "#3d6bff"; g.fillRect(-120, 50, 240, 110); g.restore();
  } },
  avocado: { card: ["#f3c1fc", "#dd8bf0"], sound: "squish", draw(g) {
    fill(g, "M0-205C70-205 75-110 110-50C150 10 165 60 140 115C110 200-110 200-140 115C-165 60-150 10-110-50C-75-110-70-205 0-205Z", "#2c5b3a", 26);
    fill(g, "M0-190C60-190 65-105 100-45C135 15 148 60 125 108C96 182-96 182-125 108C-148 60-135 15-100-45C-65-105-60-190 0-190Z", "#d5e973");
    dot(g, 0, 62, 66, "#7a4521");
  } },
  /* ----- fruit pack ----- */
  apple: { card: ["#ffdca6", "#ffc06e"], sound: "crunch", draw(g) {
    rope(g, "M0-130Q5-175 35-200", 20, "#6b3b1c"); fill(g, "M20-140Q60-215 130-190Q110-125 20-140Z", "#3f9b4f");
    fill(g, "M0-110C-60-155-195-140-190 0C-186 110-110 200-50 190Q0 172 50 190C110 200 186 110 190 0C195-140 60-155 0-110Z", "#e8343f", 14);
    fill(g, "M-140-50Q-125-90-90-95Q-120-50-118-10Q-145-15-140-50Z", "#ff8088", 8);
  } },
  strawberry: { card: ["#b9ecff", "#74d3f7"], sound: "squish", draw(g) {
    fill(g, "M-170-100Q0-190 170-100C200 10 70 195 0 200C-70 195-200 10-170-100Z", "#ff3d5e", 20);
    fill(g, "M0-205L35-150L110-175L90-120L165-95L70-80L0-40L-70-80L-165-95L-90-120L-110-175L-35-150Z", "#2f9150", 10);
    dots(g, "#ffd9a0", [[-95,-20,10],[0,0,10],[95,-20,10],[-55,55,10],[55,55,10],[0,110,10]]);
  } },
  orange: { card: ["#c0b4ff", "#927ff7"], sound: "squish", draw(g) {
    dot(g, 0, 0, 200, "#ff8414"); dot(g, 0, 0, 174, "#ffe6bd");
    for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * TAU / 8); fill(g, "M0-26L48-140Q0-166-48-140Z", "#ffa12e", 14); g.restore(); }
  } },
  pear: { card: ["#ffbfd5", "#ff8db3"], sound: "crunch", draw(g) {
    rope(g, "M0-165Q0-195 22-212", 20, "#6b3b1c");
    fill(g, "M0-170C70-170 65-90 95-35C150 20 175 80 150 130C115 205-115 205-150 130C-175 80-150 20-95-35C-65-90-70-170 0-170Z", "#b5d334", 14);
    dots(g, "#8dad1c", [[-60,70,9],[-20,115,9],[55,60,9],[30,0,9],[90,110,9]]);
  } },
  /* ----- sushi pack ----- */
  nigiri: { card: ["#95e6cd", "#4bcba5"], sound: "soft", draw(g) {
    fill(g, "M-170-10H170Q200 110 150 125H-150Q-200 110-170-10Z", "#fff", 24);
    fill(g, "M-200 10C-215-90-120-125 0-125S215-90 205 10Q100-25 0-25T-200 10Z", "#ff7446", 24);
    rope(g, "M-120-105L-90-32M-40-122L-15-36M45-122L65-34M125-105L140-22", 13, "#ffc2a6");
  } },
  maki: { card: ["#ffcb7a", "#ffa62e"], sound: "soft", draw(g) {
    dot(g, 0, 0, 200, "#1d3b34"); dot(g, 0, 0, 168, "#fff");
    fill(g, "M-65-60H5V65H-65Z", "#ff7446", 20); fill(g, "M40-50H70V60H40Z", "#7cc04b", 20);
  } },
  onigiri: { card: ["#ffa595", "#f56c57"], sound: "soft", draw(g) {
    fill(g, "M-28-150Q0-195 28-150L170 95Q190 150 135 155H-135Q-190 150-170 95Z", "#fff", 36); fill(g, "M-62 40H62V172H-62Z", "#1d3b34", 2);
  } },
  gyoza: { card: ["#a8ccff", "#6199f7"], sound: "soft", draw(g) {
    fill(g, "M-205 70C-195-70-95-135 0-135S195-70 205 70Q0 135-205 70Z", "#f6d9a2", 24);
    rope(g, "M-130-70L-105 0M-70-108L-52-30M0-122V-38M70-108L52-30M130-70L105 0", 15, "#d6a25a");
  } },
  /* ----- fast food pack ----- */
  burger: { card: ["#afdcff", "#67b7fa"], sound: "squish", draw(g) {
    fill(g, "M-180-45C-180-165-90-190 0-190S180-165 180-45Z", "#dd8f3c", 16); fill(g, "M-180 110H180Q180 170 130 170H-130Q-180 170-180 110Z", "#dd8f3c", 16);
    fill(g, "M-190 55H190V100H-190Z", "#6d3518", 22); fill(g, "M-185 10H185L95 65L30 20L-60 60L-100 20Z", "#ffc42b", 6);
    rope(g, "M-185-12Q-155 15-125-10T-62-10T0-10T62-10T125-10T185-12", 32, "#58b04a");
    dots(g, "#ffe6b8", [[-85,-120,9],[-25,-150,9],[45,-145,9],[95,-110,9],[10,-105,9]]);
  } },
  fries: { card: ["#cfc0ff", "#a18af6"], sound: "crunch", draw(g) {
    for (const [x, y, r] of [[-105,-130,-.16],[-62,-175,-.08],[-20,-150,.03],[25,-190,0],[68,-155,.1],[108,-135,.17]]) { g.save(); g.translate(x, y); g.rotate(r); fill(g, "M-17 0H17V210H-17Z", "#ffcf3a", 6); g.restore(); }
    fill(g, "M-140-25Q0 45 140-25L108 185H-108Z", "#e5323b", 18); fill(g, "M-35 70H35V130H-35Z", "#fff", 22);
  } },
  hotdog: { card: ["#a6ead0", "#57cfa0"], sound: "squish", draw(g) {
    rope(g, "M-125 0H125", 190, "#e2a552"); rope(g, "M-168 0H168", 92, "#c23f2b");
    rope(g, "M-150 0L-115-22L-75 22L-35-22L5 22L45-22L85 22L125-22L150 0", 17, "#ffd23a");
  } },
  taco: { card: ["#ffbcdc", "#ff86bd"], sound: "crunch", draw(g) {
    dots(g, "#58b04a", [[-125,-55,48],[-55,-112,48],[30,-125,48],[105,-85,48],[158,-20,40]]); dots(g, "#e5323b", [[-90,-92,28],[70,-115,28]]);
    fill(g, "M-205 105C-200-15-105-95 0-95S200-15 205 105Z", "#f2b23c", 22); dots(g, "#cf8a1b", [[-90,45,11],[-20,-15,11],[55,50,11],[110,15,11]]);
  } },
  /* ----- bosses ----- */
  octopus: { card: ["#ffd977", "#ffb427"], sound: "squish", boss: true, draw(g) {
    const c = "#7646e8";
    rope(g, "M-85 10C-120 60-215 20-218 85M-60 30C-70 110-165 95-160 170M-22 40C-10 120-75 135-60 212M22 40C10 120 75 135 60 212M60 30C70 110 165 95 160 170M85 10C120 60 215 20 218 85", 46, c);
    dot(g, 0, -80, 132, c); dots(g, "#fff", [[-45,-75,30],[45,-75,30]]); dots(g, "#111", [[-40,-70,14],[50,-70,14]]); rope(g, "M-22-22Q0-5 22-22", 9, "#111");
  } },
  spaghetti: { card: ["#ffa996", "#f26a54"], sound: "squish", boss: true, draw(g) {
    for (let i = 0; i < 9; i++) rope(g, `M${-175 + i * 14} 25C${-190 + i * 40}-${120 + i % 3 * 30} ${-60 + i * 38}-${150 - i % 4 * 18} ${60 + i * 14} 25`, 24, i % 2 ? "#f3b62c" : "#ffd768");
    rope(g, "M150 0Q225 10 205 85T222 165", 22, "#ffd768"); dots(g, "#7a3318", [[-65,-65,40],[25,-98,42],[80,-35,38]]);
    fill(g, "M-200 15H200Q185 190 70 190H-70Q-185 190-200 15Z", "#3d6bff", 18);
  } },
  cake: { card: ["#aee5ff", "#5bc4fa"], sound: "soft", boss: true, draw(g) {
    rope(g, "M0-150V-195", 22, "#3d6bff"); dot(g, 0, -212, 15, "#ffb427");
    fill(g, "M-70-145H70V-60H-70Z", "#ff7fb6", 18); fill(g, "M-130-50H130V55H-130Z", "#fff", 18); fill(g, "M-195 65H195V190H-195Z", "#8a4a24", 18);
    rope(g, "M-130-45Q-108 5-87-40T-43-40T0-40T43-40T87-40T130-45", 20, "#ff7fb6"); rope(g, "M-195 72Q-163 125-130 78T-65 78T0 78T65 78T130 78T195 72", 22, "#ffdf66");
    dots(g, "#e5323b", [[-140,155,13],[-70,155,13],[0,155,13],[70,155,13],[140,155,13]]);
  } },
  logo: { card: ["#ff5c39", "#3d6bff"], draw(g) {
    g.font = '800 200px "Inter Tight", sans-serif'; g.letterSpacing = "-9px"; g.textAlign = "center"; g.fillStyle = "#fff";
    const fit = 560 / g.measureText("Halvsies").width; g.scale(fit, fit); g.fillText("Halvsies", -4, 66);
  } }
};
const PACKS = {
  classic: { name: "Classic", need: 0, snacks: ["cookie", "toast", "pizza", "donut", "banana", "watermelon", "pretzel", "cheese", "gingerbread", "egg", "icepop", "avocado"] },
  fruit: { name: "Fruit", need: 3, snacks: ["apple", "strawberry", "orange", "pear"] },
  sushi: { name: "Sushi", need: 7, snacks: ["nigiri", "maki", "onigiri", "gyoza"] },
  fast: { name: "Fast food", need: 14, snacks: ["burger", "fries", "hotdog", "taco"] }
};
const BOSSES = ["octopus", "spaghetti", "cake"];

function shuffled(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function newLayer() {
  const c = document.createElement("canvas"); c.width = c.height = RASTER;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.translate(RASTER / 2, RASTER / 2); g.scale(K, K);
  return [c, g];
}
const pixels = g => g.getImageData(0, 0, RASTER, RASTER).data;
const solidAt = (px, x, y) => px[(Math.round((y + 300) * K) * RASTER + Math.round((x + 300) * K)) * 4 + 3] > 127;
const stamp = (g, img) => g.drawImage(img, -UNITS / 2, -UNITS / 2, UNITS, UNITS);

function bitten(name, bites, rng) {
  const [image, g] = newLayer();
  g.save(); SNACKS[name].draw(g); g.restore();
  let around = rng() * TAU;
  for (let b = 0; b < bites; b++) {
    const px = pixels(g), cos = Math.cos(around), sin = Math.sin(around);
    let r = 290;
    while (r > 60 && !solidAt(px, cos * r, sin * r)) r -= 2;
    const size = 38 + rng() * 26, x = cos * r, y = sin * r;
    for (const k of [-0.62, 0, 0.62]) // three tooth marks
      hole(g, x - Math.cos(around + k * 1.7) * size * .55, y - Math.sin(around + k * 1.7) * size * .55, size * .62);
    hole(g, x, y, size * .8);
    around += 1.3 + rng() * 2.2;
  }
  return [image, g];
}

/* spec: { name, bites, angle, spin, seed, kind, target, other? }
   kind: half | uneven (target = the smaller share) | thirds (two cuts)
       | map (split by data, see splits.js) | double (two snacks, one cut) | vanish (hidden after a moment) */
function makeSnack(spec) {
  if (spec.kind === "map") return makeMap(spec);
  const rng = rngFrom(spec.seed);
  let [image, g] = bitten(spec.name, spec.bites, rng);
  if (spec.kind === "double") {
    const pair = [image, bitten(spec.other, spec.bites, rng)[0]];
    [image, g] = newLayer();
    pair.forEach((img, i) => { g.save(); g.translate(i ? 135 : -135, 0); g.scale(.47, .47); g.rotate(rng() * TAU); stamp(g, img); g.restore(); });
  }
  const px = pixels(g), xs = [], ys = [];
  for (let j = 0; j < RASTER; j += SAMPLE) for (let i = 0; i < RASTER; i += SAMPLE)
    if (px[(j * RASTER + i) * 4 + 3] > 127) { xs.push((i + .5) / K - 300); ys.push((j + .5) / K - 300); } // pixel centres, or thin shapes measure wrong
  const [extra, e] = newLayer(); // black copy, used to show the sliver that was too much
  stamp(e, image); e.globalCompositeOperation = "source-atop"; e.fillStyle = "#111"; e.fillRect(-300, -300, UNITS, UNITS);
  return { ...spec, image, extra, xs, ys };
}

/* A line is { x, y, c }: its unit normal and its distance from the snack's centre. */
function normalOf(a, b) {
  const len = Math.hypot(b.x - a.x, b.y - a.y), x = -(b.y - a.y) / len, y = (b.x - a.x) / len;
  return { x, y, c: x * a.x + y * a.y };
}
const turned = (l, angle) => { const cos = Math.cos(angle), sin = Math.sin(angle); return { x: l.x * cos - l.y * sin, y: l.x * sin + l.y * cos, c: l.c }; };
const stageLines = cut => cut.lines.map(l => turned(l, cut.angle));

/* Cut along lines given in stage units. Returns null when a line misses.
   off = how far the worst piece is from its goal, in percentage points. */
function cutSnack(snack, stage, angle) {
  if (snack.kind === "map") return cutMap(snack, turned(stage[0], -angle), angle);
  const lines = stage.map(l => turned(l, -angle)), n = snack.xs.length, pct = (v, of) => v / of * 100;
  const cut = { lines, angle, kind: snack.kind, fair: null, tags: [] };
  const [a, b] = lines, side = (l, i) => snack.xs[i] * l.x + snack.ys[i] * l.y >= l.c ? 1 : 0;

  if (snack.kind === "thirds") {
    const piece = [0, 1, 2, 3].map(() => ({ n: 0, x: 0, y: 0 }));
    for (let i = 0; i < n; i++) { const p = piece[side(a, i) + 2 * side(b, i)]; p.n++; p.x += snack.xs[i]; p.y += snack.ys[i]; }
    const real = piece.filter(p => pct(p.n, n) >= .5).sort((p, q) => q.n - p.n);
    if (real.length < 3) return null;
    cut.shares = real.map(p => pct(p.n, n));
    cut.tags = real.map(p => ({ x: p.x / p.n, y: p.y / p.n, values: [pct(p.n, n)] }));
    cut.off = Math.max(...cut.shares.map((s, i) => Math.abs(s - (i < 3 ? 100 / 3 : 0))));
    return cut;
  }
  if (snack.kind === "double") {
    const count = [[0, 0], [0, 0]];
    for (let i = 0; i < n; i++) count[snack.xs[i] < 0 ? 0 : 1][side(a, i)]++;
    const firsts = count.map(([p, q]) => pct(p, p + q));
    if (firsts.some(f => f < 1 || f > 99)) return null;
    const worst = Math.abs(firsts[0] - 50) > Math.abs(firsts[1] - 50) ? firsts[0] : firsts[1];
    cut.shares = [worst, 100 - worst]; cut.off = Math.abs(worst - 50);
    cut.tags = firsts.map((f, i) => ({ x: i ? 135 : -135, y: 0, values: [f, 100 - f] }));
    return cut;
  }
  const proj = new Float32Array(n);
  let below = 0;
  for (let i = 0; i < n; i++) if ((proj[i] = snack.xs[i] * a.x + snack.ys[i] * a.y) < a.c) below++;
  const first = pct(below, n);
  if (first < 1 || first > 99) return null;
  proj.sort();
  const goal = first <= 50 ? snack.target : 100 - snack.target;
  cut.fair = proj[Math.min(n - 1, Math.round(goal / 100 * n))];
  cut.shares = [first, 100 - first]; cut.off = Math.abs(first - goal);
  return cut;
}

/* Colour everything past the line: the second block of the card. */
function paintBlock(g, line, color) {
  g.save(); g.rotate(Math.atan2(line.y, line.x)); g.fillStyle = color; g.fillRect(line.c, -3000, 6000, 6000); g.restore();
}
const paintBlocks = (g, lines, color) => lines.forEach((l, i) => paintBlock(g, l, i ? "#1112" : color));

/* Draw at 0,0. pose(dir, i) says where a piece sits: [dx, dy, turn]; dir points away from the cut. */
const print = (g, snack, extra = false) => snack.stamp ? snack.stamp(g, extra) : stamp(g, extra ? snack.extra : snack.image);
const atRest = dir => [dir.x * 16, dir.y * 16, 0];
function paintSnack(g, snack, angle, cut, pose = atRest) {
  if (!cut) { g.save(); g.rotate(angle); print(g, snack); g.restore(); return; }
  const stage = stageLines(cut);
  const clip = (l, from, to) => { const t = Math.atan2(l.y, l.x); g.rotate(t); g.beginPath(); g.rect(from, -900, to - from, 1800); g.rotate(-t); g.clip(); };
  for (let piece = 0; piece < 2 ** stage.length; piece++) {
    const signs = stage.map((_, i) => piece >> i & 1 ? 1 : -1);
    const dir = { x: stage.reduce((v, l, i) => v + l.x * signs[i], 0), y: stage.reduce((v, l, i) => v + l.y * signs[i], 0) };
    const [dx, dy, turn] = pose(dir, piece);
    g.save(); g.translate(dx, dy); g.rotate(turn + angle);
    cut.lines.forEach((l, i) => signs[i] > 0 ? clip(l, l.c, 900) : clip(l, -900, l.c));
    print(g, snack);
    if (cut.fair !== null) {
      const { c } = cut.lines[0];
      if (signs[0] > 0 ? cut.fair > c : cut.fair < c) { clip(cut.lines[0], Math.min(c, cut.fair), Math.max(c, cut.fair)); print(g, snack, true); }
    }
    g.restore();
  }
}

/* Push a colour towards full strength: n clean cuts in a row turn the card up. */
function heat(hex, n) {
  if (!n) return hex;
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min || 1;
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4, l = (max + min) / 2, k = Math.min(n, 5) / 5;
  const s = d / (1 - Math.abs(2 * l - 1) || 1);
  return `hsl(${Math.round(h * 60)} ${Math.round((s + (1 - s) * k) * 100)}% ${Math.round((l + (.62 - l) * k * .6) * 100)}%)`;
}
