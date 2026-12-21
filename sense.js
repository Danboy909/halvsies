"use strict";
/* Halving things you can't see: a stretch of time, or a tune. A round is shaped like a snack
   and its answer like a cut, so scoring, results, pictures and challenge links all just work. */
const E = .5, Q = 1; // eighth and quarter notes, in beats; n is semitones from middle C
const TUNES = [ // all long out of copyright
  { label: "Ode to Joy", bpm: 150, notes: [[4,Q],[4,Q],[5,Q],[7,Q],[7,Q],[5,Q],[4,Q],[2,Q],[0,Q],[0,Q],[2,Q],[4,Q],[4,1.5],[2,E],[2,2]] },
  { label: "Twinkle Twinkle", bpm: 150, notes: [[0,Q],[0,Q],[7,Q],[7,Q],[9,Q],[9,Q],[7,2],[5,Q],[5,Q],[4,Q],[4,Q],[2,Q],[2,Q],[0,2]] },
  { label: "Jingle Bells", bpm: 170, notes: [[4,Q],[4,Q],[4,2],[4,Q],[4,Q],[4,2],[4,Q],[7,Q],[0,1.5],[2,E],[4,4]] },
  { label: "Frère Jacques", bpm: 140, notes: [[0,Q],[2,Q],[4,Q],[0,Q],[0,Q],[2,Q],[4,Q],[0,Q],[4,Q],[5,Q],[7,2],[4,Q],[5,Q],[7,2]] },
  { label: "Für Elise", bpm: 130, notes: [[16,E],[15,E],[16,E],[15,E],[16,E],[11,E],[14,E],[12,E],[9,1.5],[0,E],[4,E],[9,E],[11,1.5],[4,E],[8,E],[11,E],[12,2]] },
  { label: "London Bridge", bpm: 140, notes: [[7,1.5],[9,E],[7,Q],[5,Q],[4,Q],[5,Q],[7,2],[2,Q],[4,Q],[5,2],[4,Q],[5,Q],[7,2]] },
  { label: "Mary Had a Little Lamb", bpm: 150, notes: [[4,Q],[2,Q],[0,Q],[2,Q],[4,Q],[4,Q],[4,2],[2,Q],[2,Q],[2,2],[4,Q],[7,Q],[7,2]] }
];
Object.assign(SNACKS, {
  clock: { card: LOOKS[0], sound: "snap", draw(g) { dot(g, 0, 0, 200, "#111"); dot(g, 0, 0, 168, "#fff"); rope(g, "M0 0V-110M0 0L70 40", 26, "#111"); } },
  tune: { card: LOOKS[3], sound: "snap", draw(g) { rope(g, "M-75 120V-135L125-180V75", 34, "#111"); rope(g, "M-75-125L125-170", 60, "#111"); dots(g, "#111", [[-125, 125, 66], [75, 80, 66]]); } }
});
const isSense = s => s.kind === "time" || s.kind === "song";
const SENSES = { time: { name: "Half time", art: "clock" }, song: { name: "Half song", art: "tune" } };

function senseSpecs(set, seed) {
  const rng = rngFrom(`${set}.${seed}`), looks = shuffled(LOOKS, rng), tunes = shuffled(TUNES, rng), lengths = shuffled([4, 5, 6, 7, 8, 9, 10, 11, 12], rng);
  return Array.from({ length: 5 }, (_, i) => {
    const base = { kind: set, name: SENSES[set].art, card: looks[i], angle: 0, spin: 0, target: 50, seed: `${set}.${seed}.${i}` };
    if (set === "time") return { ...base, total: lengths[i] * 1000, label: `${lengths[i]} s` };
    const tune = tunes[i], beat = 60 / (tune.bpm * (.9 + rng() * .25)), notes = []; let at = 0;
    for (const [n, beats] of tune.notes) { notes.push({ at, len: beats * beat, hz: 261.63 * 2 ** (n / 12) }); at += beats * beat; }
    return { ...base, total: at * 1000, label: tune.label, notes };
  });
}

/* stage: ready -> (heard ->) running. A song is played through once before it counts. */
let sense = null, songOut = null;
function stopSong() { if (songOut) { songOut.disconnect(); songOut = null; } }
function dealSense(spec) {
  stopSong(); clearTimeout(timer); sense = { stage: "ready", from: 0 };
  snack = spec; leaving = cut = firstLine = line = knife = null; dragging = missed = false; angle = 0; dealtAt = now(); phase = AIM;
  $("stripes").hidden = $("screen").hidden = true; board.hidden = false;
}
async function playTune(spec) { // resolves with the moment the first note is heard
  wakeAudio(); await audio.resume(); stopSong();
  const out = songOut = audio.createGain(); out.gain.value = .8; out.connect(audio.destination);
  const t0 = audio.currentTime + .12;
  for (const n of spec.notes) {
    const o = audio.createOscillator(), v = audio.createGain(); o.type = "triangle"; o.frequency.value = n.hz;
    v.gain.setValueAtTime(0, t0 + n.at); v.gain.linearRampToValueAtTime(.3, t0 + n.at + .015); v.gain.exponentialRampToValueAtTime(.002, t0 + n.at + n.len * .96);
    o.connect(v).connect(out); o.start(t0 + n.at); o.stop(t0 + n.at + n.len);
  }
  return now() + 120 + (audio.outputLatency || 0) * 1000;
}
async function tapSense() {
  const mine = sense;
  if (mine.stage === "ready" || mine.stage === "heard") {
    if (snack.kind === "time") { mine.stage = "running"; mine.from = now(); }
    else {
      const first = mine.stage === "ready"; mine.stage = "starting"; render();
      let from; try { from = await playTune(snack); } catch { from = null; }
      if (sense !== mine || phase !== AIM) return;
      if (from === null) { mine.stage = first ? "ready" : "heard"; mine.problem = true; return render(); }
      mine.problem = false; mine.from = from; mine.stage = first ? "listening" : "running";
    }
    return render();
  }
  if (mine.stage === "running" && now() - mine.from > 250) stopSense();
}
function stopSense() {
  const share = Math.max(.1, Math.min(99.9, (now() - sense.from) / snack.total * 100)); stopSong();
  cut = { kind: snack.kind, lines: [], tags: [], fair: null, angle: 0, shares: [share, 100 - share], off: Math.abs(share - 50) };
  sense = null; land();
}
function tickSense() { // called every frame
  if (!sense || phase !== AIM) return;
  const gone = now() - sense.from;
  if (sense.stage === "listening" && gone > snack.total) { sense.stage = "heard"; render(); }
  if (sense.stage === "running" && gone >= snack.total) stopSense();
}
function senseWords() {
  if (sense?.problem) return ["", "Your browser blocked the sound. Tap to try again"];
  const time = snack.kind === "time";
  return { ready: time ? [snack.label, "Tap to start. Tap again at exactly half"] : ["Listen", `${snack.label}. Tap to play it`], starting: ["", ""],
    listening: ["", "Listen to the whole thing"], heard: ["Again", "Tap to replay it, then stop it halfway"], running: ["Stop", time ? `at half of ${snack.label}` : "halfway through"] }[sense?.stage] ?? ["", ""];
}
/* The answer as two blocks, with the miss in black between your stop and the true middle. */
function paintSense(g, w, h, card, share, open, down) {
  const size = down ? h : w, at = size * (.5 + (share / 100 - .5) * open), half = size / 2, bar = (from, to, color) => { g.fillStyle = color; down ? g.fillRect(0, from, w, to - from) : g.fillRect(from, 0, to - from, h); };
  bar(0, size, card[0]); bar(at, size, card[1]); bar(Math.min(at, half), Math.max(at, half), "#111");
}
