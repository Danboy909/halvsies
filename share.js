"use strict";
/* Challenge links, and the stripes on the results. A link carries the puzzle and the score to beat:
     #vs=m.<day>.<five scores>            the five maps of that day (d = snacks, w = countries)
     #vs=t.<seed>.<five scores>           half time (s = half song)
     #vs=e.<seed>.<pack>.<snacks>         endless (r = rush) */
const online = location.protocol.startsWith("http");

const FIVES = ["maps", "daily", "world", "time", "song"]; // each starts with its own letter
function readChallenge() {
  const m = /^#vs=(?:([mdwts])\.([a-z0-9]{1,10})\.((?:\d{1,3}-){4}\d{1,3})|([er])\.([a-z0-9]{4,10})\.([a-z]{4,7})\.(\d{1,4}))$/.exec(location.hash);
  if (location.hash.startsWith("#vs=")) history.replaceState(null, "", location.pathname + location.search);
  if (!m) return null;
  if (m[1]) {
    const set = FIVES.find(s => s[0] === m[1]), dated = set in DAILY_KEYS, id = dated ? Number(m[2]) : m[2], points = m[3].split("-").map(Number);
    if (points.some(p => p > 100) || dated && !(/^\d{1,5}$/.test(m[2]) && id <= dayNumber() + 1)) return null;
    return { kind: "five", set, id, points, score: points.reduce((a, b) => a + b) };
  }
  return Object.hasOwn(PACKS, m[6]) ? { kind: m[4] === "e" ? "endless" : "rush", seed: m[5], pack: m[6], score: Number(m[7]) } : null;
}
const title = () => `Splitude${tr({ maps: "", daily: " Snacks", world: " Countries", time: " Half time", song: " Half song" }[game.set])}${game.set in DAILY_KEYS ? ` ${game.id}` : ""}`;
function shareText() {
  const five = isFive();
  const code = five ? `${game.set[0]}.${game.id}.${game.cuts.map(c => pointsFor(c)).join("-")}` : `${game.mode[0]}.${game.seed}.${game.pack}.${game.count}`;
  const link = online ? `\n${tr(`Beat me: ${location.origin}${location.pathname}#vs=${code}`)}` : "";
  if (five) return `${title()}: ${sum(game.cuts)}/500\n${game.cuts.map(c => ["🟩", "🟨", "🟧", "🟥"][grade(c)]).join("")}${link}`;
  return tr(game.mode === "rush" ? `I cut ${plural(game.count, "snack")} in a 30 second Splitude rush.` : `I lasted ${plural(game.count, "snack")} in Splitude.`) + (link || tr(" Beat that."));
}
function flash(b, text) { const was = b.textContent; b.textContent = tr(text); b.disabled = true; setTimeout(() => { b.textContent = was; b.disabled = false; }, 1500); }
async function challenge(b) { // the device's own share menu; browsers without one, or without https, copy instead
  const text = shareText();
  if (navigator.share) { try { return await navigator.share({ text }); } catch (e) { if (e.name === "AbortError") return; /* closed the menu */ } }
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch {
    const t = el("textarea"); t.value = text; document.body.append(t); t.select(); ok = document.execCommand("copy"); t.remove();
  }
  flash(b, ok ? "Copied" : "Copy blocked");
}

function paintStripe(g, w, h, i) { // one finished cut, filling w by h
  const spec = game.specs[i], c = game.cuts[i], colors = spec.card ?? SNACKS[spec.name].card, s = Math.min(w, h) / (spec.name === "world" ? 640 : 510), wide = w > h;
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  if (isSense(spec)) { paintSense(g, w, h, colors, c.shares[0], 1, !wide); return g.restore(); }
  g.fillStyle = colors[0]; g.fillRect(0, 0, w, h);
  g.translate(w * (wide ? .72 : .5), h * (wide ? .5 : .42)); g.scale(s, s);
  paintBlocks(g, stageLines(c), colors[1]); paintSnack(g, game.snacks[i], c.angle, c); if (c.kind === "map") paintDots(g, game.snacks[i], c, .5);
  g.restore();
}
