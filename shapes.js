"use strict";
/* Things to halve that aren't food: countries, animals, landmarks and letters. */
const LOOKS = [ // [card, other side of the cut, shape]
  ["#a5d0fa", "#5fa6f5", "#ffdc3d"], ["#84dbac", "#3fb87f", "#2b50c8"], ["#ffdf66", "#ffb520", "#e8343f"], ["#ffc6da", "#ff94bb", "#7646e8"],
  ["#c3b3fa", "#957ff2", "#ffdf66"], ["#ff9a80", "#f2614a", "#fff3d1"], ["#9ce8d8", "#48c4ab", "#ff5c39"], ["#def68f", "#aadf45", "#237a4b"]];
const addPack = (id, name, entries) => { Object.assign(SNACKS, entries); PACKS[id] = { name, need: 0, snacks: Object.keys(entries) }; };

addPack("world", "Countries", Object.fromEntries(Object.entries(COUNTRIES).map(([name, d], i) => {
  const [a, b, color] = LOOKS[i % LOOKS.length], key = "c_" + name.replace(/^the /, "").replaceAll(" ", "").toLowerCase();
  return [key, { card: [a, b], sound: "soft", label: name, whole: true, draw(g) { g.fillStyle = color; g.fill(new Path2D(d), "evenodd"); } }];
})));

addPack("animals", "Animals", {
  whale: { card: ["#ffdf66", "#ffb520"], sound: "squish", draw(g) {
    fill(g, "M-205 20C-205-90-110-125-20-120C80-115 110-20 165-15C185-15 182-50 165-90Q200-95 212-65Q225-95 240-80C240 0 215 110 60 135C-80 155-205 130-205 20Z", "#2b6fe0", 12);
    fill(g, "M-203 40C-120 75-20 80 60 60C40 120-60 142-120 125C-170 112-200 90-203 40Z", "#cfe6ff"); dot(g, -125, -10, 14, "#111"); rope(g, "M-40-128V-165M-40-165Q-50-195-78-185M-40-165Q-30-195-2-185", 14, "#5fa6f5");
  } },
  snail: { card: ["#a5d0fa", "#5fa6f5"], sound: "squish", draw(g) {
    fill(g, "M-205 150C-215 95-160 120-160 40C-160-30-190-45-180-80Q-150-110-120-75C-95-40-110 60-60 85H150Q215 100 222 150Z", "#ffb27a", 16); rope(g, "M-170-85L-190-140M-135-85L-120-140", 14, "#ffb27a");
    dot(g, 40, -5, 128, "#c2456e"); rope(g, "M40-5C40-30 75-25 72 5C68 45-5 45-12-5C-15-70 80-90 112-40", 20, "#ff9dbb"); dot(g, -155, -55, 10, "#111");
  } },
  duck: { card: ["#9ce8d8", "#48c4ab"], sound: "squish", draw(g) {
    fill(g, "M-150-75L-225-60Q-215-25-150-35Z", "#ff8414", 12); dot(g, -90, -80, 88, "#ffd83d");
    fill(g, "M-120-20C-190 60-140 165-10 165C120 165 205 90 215-45C160-15 90-25 30-30C0-35-10-50-20-70Z", "#ffd83d", 14); fill(g, "M-10 40C50 20 100 30 140 20C130 90 40 120-10 40Z", "#ffb520", 10); dot(g, -112, -98, 13, "#111");
  } },
  cat: { card: ["#ffc6da", "#ff94bb"], sound: "soft", draw(g) {
    fill(g, "M-160-175L-60-115H60L160-175C175-100 200-40 190 30C180 120 90 165 0 165S-180 120-190 30C-200-40-175-100-160-175Z", "#3d3a4f", 18);
    fill(g, "M-140-140L-85-105L-145-60ZM140-140L85-105L145-60Z", "#ff94bb", 6); dots(g, "#def68f", [[-78, 0, 34], [78, 0, 34]]); dots(g, "#111", [[-78, 0, 15], [78, 0, 15]]); fill(g, "M-16 55H16L0 74Z", "#ff94bb", 8); rope(g, "M0 78Q-20 105-42 92M0 78Q20 105 42 92", 9, "#fff");
  } },
  fish: { card: ["#c3b3fa", "#957ff2"], sound: "squish", draw(g) {
    fill(g, "M100 0L215-100Q190 0 215 100Z", "#ff5c39", 16); fill(g, "M-30-105Q40-185 90-85ZM-20 105Q40 175 80 85Z", "#ff5c39", 12);
    fill(g, "M-205 0C-160-95-60-130 20-115C90-100 130-40 150 0C130 40 90 100 20 115C-60 130-160 95-205 0Z", "#ff8a3d", 12); fill(g, "M-60-117Q-20 0-60 117Q-30 122 0 118Q40 0 0-118Q-30-122-60-117Z", "#fff"); dot(g, -125, -25, 16, "#111");
  } },
  giraffe: { card: ["#84dbac", "#3fb87f"], sound: "soft", draw(g) {
    const c = "#ffc93f"; rope(g, "M-85-160V-205M-50-160V-205", 14, "#a9622c"); fill(g, "M-175-120Q-130-165-40-165Q-15-150-20-115L35 20H120Q160 25 160 70V205H120V120H20V205H-20V70L-75-85H-160Q-185-95-175-120Z", c, 16);
    dots(g, "#b9682d", [[-42, -70, 15], [-18, -15, 16], [15, 50, 18], [70, 65, 20], [120, 50, 14], [65, 105, 12]]); dot(g, -95, -130, 9, "#111");
  } }
});

addPack("sights", "Landmarks", {
  eiffel: { card: ["#ffc6da", "#ff94bb"], sound: "snap", draw(g) {
    fill(g, "M-6-215H6L14-150H22V-125H18C24-40 45 20 62 45H72V72H78C95 120 120 165 150 205H80C70 150 40 125 0 125S-70 150-80 205H-150C-120 165-95 120-78 72H-72V45H-62C-45 20-24-40-18-125H-22V-150H-14Z", "#5b4636", 6);
    g.globalCompositeOperation = "destination-out"; fill(g, "M0-70L26 38H-26Z", "#000"); g.globalCompositeOperation = "source-over";
  } },
  pisa: { card: ["#a5d0fa", "#5fa6f5"], sound: "snap", draw(g) {
    g.rotate(.12); for (let i = 0; i < 6; i++) { fill(g, `M-78 ${140 - i * 54}H78V${182 - i * 54}H-78Z`, "#fff7e6", 10); for (const x of [-52, -17, 17, 52]) fill(g, `M${x - 7} ${176 - i * 54}V${158 - i * 54}Q${x} ${146 - i * 54} ${x + 7} ${158 - i * 54}V${176 - i * 54}Z`, "#b59a78"); }
    fill(g, "M-55-178H55V-142H-55Z", "#fff7e6", 10); fill(g, "M-90 180H90V204H-90Z", "#e3cda8", 8);
  } },
  bigben: { card: ["#def68f", "#aadf45"], sound: "snap", draw(g) {
    fill(g, "M0-218L50-120H-50Z", "#3b6e5b", 8); fill(g, "M-62-118H62V205H-62Z", "#d9a441", 10); fill(g, "M-74-20H74V0H-74ZM-74 185H74V208H-74Z", "#b07f28", 8);
    dot(g, 0, -68, 44, "#fff"); rope(g, "M0-68V-96M0-68L18-56", 9, "#111"); fill(g, "M-38 25H-20V165H-38ZM-9 25H9V165H-9ZM20 25H38V165H20Z", "#b07f28", 4);
  } },
  windmill: { card: ["#ff9a80", "#f2614a"], sound: "snap", draw(g) {
    fill(g, "M-55-60H55L85 205H-85Z", "#fff3d1", 10); fill(g, "M-60-60Q0-140 60-60Z", "#a83b2a", 10); fill(g, "M-20 145Q0 120 20 145V208H-20Z", "#5a3a1c");
    for (let i = 0; i < 4; i++) { g.save(); g.translate(0, -60); g.rotate(.5 + i * TAU / 4); rope(g, "M0 0V-150", 12, "#5a3a1c"); fill(g, "M6-145H42V-35H6Z", "#ffdf66", 6); g.restore(); } dot(g, 0, -60, 15, "#5a3a1c");
  } }
});

addPack("letters", "Letters", Object.fromEntries([..."RGSKQJ&?"].map((ch, i) => {
  const [a, b, color] = LOOKS[(i * 3 + 1) % LOOKS.length];
  return ["l_" + "rgskqj".charAt(i) + (i > 5 ? i : ""), { card: [a, b], sound: "snap", draw(g) {
    g.font = '800 470px "Inter Tight", sans-serif'; g.textAlign = "center"; g.fillStyle = color; g.letterSpacing = "0px";
    const m = g.measureText(ch), fit = Math.min(1, 205 / Math.hypot((m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 2));
    g.scale(fit, fit); g.fillText(ch, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  } }];
})));
