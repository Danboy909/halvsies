"use strict";
/* Everything is synthesised, so there are no audio files. Off until asked: people play this in class. */
let soundOn = store.get("sound", false), audio, noise, out; // out turns every effect down together

function tone(freq, at, len, type = "triangle", vol = .16) {
  const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); v.gain.setValueAtTime(.001, t); v.gain.linearRampToValueAtTime(vol, t + .008); v.gain.exponentialRampToValueAtTime(.001, t + len); // the short rise avoids a click
  o.connect(v).connect(out); o.start(t); o.stop(t + len);
}
function hiss(filter, from, to, at, len, vol) { // a burst of filtered noise
  const s = audio.createBufferSource(), f = audio.createBiquadFilter(), v = audio.createGain(), t = audio.currentTime + at;
  s.buffer = noise; f.type = filter; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + len);
  s.connect(f).connect(v).connect(out); s.start(t, Math.random() * .5, len + .02);
}
const CUTS = {
  crunch(at) { for (let i = 0; i < 7; i++) hiss("bandpass", 1500 + Math.random() * 2500, 900, at + i * .022 + Math.random() * .01, .045, .5); },
  squish(at) { hiss("lowpass", 900, 120, at, .22, .7); tone(170, at, .16, "sine", .14); },
  snap(at) { hiss("bandpass", 2200, 1200, at, .04, .5); tone(260, at, .07, "triangle", .12); },
  soft(at) { hiss("lowpass", 420, 90, at, .16, .8); }
};
function wakeAudio() {
  if (audio) return;
  if (navigator.audioSession) navigator.audioSession.type = "playback"; // or an iPhone on silent plays nothing, even with sound turned on here
  audio = new AudioContext(); out = audio.createGain(); out.gain.value = .7; out.connect(audio.destination); noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
// Phones only let sound start as a finger lifts, not as it lands.
for (const kind of ["touchend", "click"]) addEventListener(kind, () => { if (soundOn) wakeAudio(); if (audio && audio.state !== "running") audio.resume().catch(() => {}); }, true);
function play(kind, step = 0, at = 0) {
  if (!soundOn) return;
  wakeAudio(); audio.resume();
  if (CUTS[kind]) CUTS[kind](at);
  if (kind === "tick") tone(520, at, .05, "sine", .07);
  if (kind === "good") { const f = 330 * 2 ** (Math.min(step, 8) / 12); tone(f, at, .22, "sine", .15); tone(f * 1.5, at + .09, .32, "sine", .11); }
  if (kind === "bad") { tone(196, at, .2); tone(147, at + .14, .35); }
}
