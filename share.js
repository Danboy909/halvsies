"use strict";
/* Challenge links and the results picture. A link carries the puzzle and the score to beat:
     #vs=m.<day>.<five scores>            the five maps of that day (d = snacks, w = countries)
     #vs=t.<seed>.<five scores>           half time (s = half song)
     #vs=e.<seed>.<pack>.<snacks>         endless (r = rush) */
const online = location.protocol.startsWith("http");
const touch = matchMedia("(pointer: coarse)");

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
const title = () => `Halvsies${{ maps: "", daily: " Snacks", world: " Countries", time: " Half time", song: " Half song" }[game.set]}${game.set in DAILY_KEYS ? ` ${game.id}` : ""}`;
function shareText() {
  const five = isFive();
  const code = five ? `${game.set[0]}.${game.id}.${game.cuts.map(c => pointsFor(c)).join("-")}` : `${game.mode[0]}.${game.seed}.${game.pack}.${game.count}`;
  const link = online ? `\nBeat me: ${location.origin}${location.pathname}#vs=${code}` : "";
  if (five) return `${title()}: ${sum(game.cuts)}/500\n${game.cuts.map(c => ["🟩", "🟨", "🟧", "🟥"][grade(c)]).join("")}${link}`;
  return (game.mode === "rush" ? `I cut ${plural(game.count, "snack")} in a 30 second Halvsies rush.` : `I lasted ${plural(game.count, "snack")} in Halvsies.`) + (link || " Beat that.");
}
function flash(b, text) { const was = b.textContent; b.textContent = text; b.disabled = true; setTimeout(() => { b.textContent = was; b.disabled = false; }, 1500); }
async function challenge(b) {
  const text = shareText();
  if (navigator.share && touch.matches) { try { await navigator.share({ text }); } catch { /* closed the sheet */ } return; }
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
function poster() {
  const W = 1080, H = 1350, cv = el("canvas"), g = cv.getContext("2d"), top = 170, foot = 1010, m = 50;
  cv.width = W; cv.height = H;
  const text = (t, x, y, size, color = "#fff", align = "left") => { g.font = `700 ${size}px "Inter Tight", sans-serif`; g.letterSpacing = `${-size * .035}px`; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y); };
  g.fillStyle = "#0a0a0a"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#ff5c39"; g.beginPath(); g.arc(m + 34, 92, 32, Math.PI / 2, -Math.PI / 2); g.fill();
  g.fillStyle = "#3d6bff"; g.beginPath(); g.arc(m + 41, 92, 32, -Math.PI / 2, Math.PI / 2); g.fill();
  text("Halvsies", m + 94, 110, 52); text(label(), W - m, 110, 40, "#a2a2a8", "right");
  g.save(); g.beginPath(); g.roundRect(m, top, W - 2 * m, H - top - m, 56); g.clip();
  g.fillStyle = "#19191b"; g.fillRect(0, 0, W, H);
  const w = (W - 2 * m) / 5;
  game.cuts.forEach((c, i) => { g.save(); g.translate(m + w * i, top); paintStripe(g, Math.ceil(w), foot - top, i); const card = isSense(game.specs[i]) && game.specs[i].card; if (card && c.off > 14) { g.fillStyle = card[1]; g.beginPath(); g.roundRect(8, foot - top - 90, w - 16, 82, 24); g.fill(); } text(String(pointsFor(c)), 22, foot - top - 32, 58, "#111"); g.restore(); });
  text(String(sum(game.cuts)), m + 50, 1220, 190);
  const end = m + 50 + g.measureText(String(sum(game.cuts))).width; text("/500", end + 14, 1220, 62, "#a2a2a8");
  text("Can you cut", W - m - 50, 1160, 44, "#fff", "right"); text("it closer?", W - m - 50, 1212, 44, "#fff", "right");
  g.restore(); return cv;
}
async function picture(b) {
  const blob = await new Promise(done => poster().toBlob(done, "image/png")), name = `halvsies-${game.set}-${game.id}.png`;
  const file = new File([blob], name, { type: "image/png" });
  if (touch.matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* closed the sheet */ } return; }
  const a = el("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  flash(b, "Saved");
}
