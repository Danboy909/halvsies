"use strict";
/* Everything is synthesised, so there are no audio files. Off until asked: people play this in class. */
let soundOn = store.get("sound", false), audio, noise;

function tone(freq, at, len, type = "triangle", vol = .16) {
  const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(v).connect(audio.destination); o.start(t); o.stop(t + len);
}
function hiss(filter, from, to, at, len, vol) { // a burst of filtered noise
  const s = audio.createBufferSource(), f = audio.createBiquadFilter(), v = audio.createGain(), t = audio.currentTime + at;
  s.buffer = noise; f.type = filter; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + len);
  s.connect(f).connect(v).connect(audio.destination); s.start(t, Math.random() * .5, len + .02);
}
const CUTS = {
  crunch(at) { for (let i = 0; i < 7; i++) hiss("bandpass", 1500 + Math.random() * 2500, 900, at + i * .022 + Math.random() * .01, .045, .5); },
  squish(at) { hiss("lowpass", 900, 120, at, .22, .7); tone(170, at, .16, "sine", .14); },
  snap(at) { hiss("highpass", 3000, 1800, at, .04, .5); tone(260, at, .07, "square", .08); },
  soft(at) { hiss("lowpass", 420, 90, at, .16, .8); }
};
function wakeAudio() {
  if (audio) return;
  audio = new AudioContext(); noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function play(kind, step = 0, at = 0) {
  if (!soundOn) return;
  wakeAudio(); audio.resume();
  if (CUTS[kind]) CUTS[kind](at);
  if (kind === "tick") tone(900, at, .04, "sine", .08);
  if (kind === "good") { const f = 440 * 2 ** (Math.min(step, 12) / 12); tone(f, at, .2); tone(f * 1.5, at + .09, .3); }
  if (kind === "bad") { tone(196, at, .2); tone(147, at + .14, .35); }
}
