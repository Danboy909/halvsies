"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const { createServer, today, offsFor } = require("./server.js");

const A = "a".repeat(32), B = "b".repeat(32), C = "c".repeat(32), day = today();
let base, server; // scores here are made up, so the map check is off; it has its own test at the end
test.before(async () => { server = createServer({ checkMaps: false }); await new Promise(r => server.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
const L = Array(5).fill([[1, 0, 0]]), play = { game: "maps", lines: L };
const post = async (name, body) => { const r = await fetch(`${base}/api/${name}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(name === "score" ? { ...play, ...body } : body) }); return [r.status, await r.json()]; };

test("the first score of the day stands, and percent compares with others", async () => {
  assert.deepEqual(await post("score", { token: A, day, offs: [0, 0, 0, 0, 0] }), [200, { others: 0, percent: null }]);
  assert.deepEqual(await post("score", { token: B, day, offs: [9, 9, 9, 9, 9] }), [200, { others: 1, percent: 0 }]);
  assert.equal((await post("score", { token: B, day, offs: [0, 0, 0, 0, 0] }))[1].percent, 0);
  assert.equal((await post("score", { token: A, day, offs: [50, 50, 50, 50, 50] }))[1].percent, 100);
});
test("bad scores are refused", async () => {
  for (const bad of [{ offs: [0] }, { offs: [0, 0, 0, 0, -1] }, { offs: ["0", 0, 0, 0, 0] }, { day: day + 9 }, { token: "x" }, { game: "nope" }, { lines: [] }, { lines: Array(5).fill([[3, 0, 0]]) }, { lines: Array(5).fill([["1", 0, 0]]) }])
    assert.equal((await post("score", { token: C, day, offs: [0, 0, 0, 0, 0], ...bad }))[0], 400);
});
test("rooms: create, join, rank, privacy, removal", async () => {
  const [, made] = await post("create", { token: A, day, initials: "abc", snack: "donut" });
  assert.match(made.code, /^[A-Z0-9]{5}$/); assert.equal(made.owner, true);
  const { code } = made;
  assert.equal((await post("view", { token: B, day, code }))[0], 404, "strangers cannot read a room");
  const [, joined] = await post("join", { token: B, day, code: code.toLowerCase(), initials: "BOB", snack: "egg" });
  assert.deepEqual(joined.rows.map(r => [r.initials, r.points, r.me]), [["ABC", 500, false], ["BOB", 380, true]]);
  assert.ok(!JSON.stringify(joined).includes(A), "tokens never leak");
  const abc = joined.rows[0].id, bob = joined.rows[1].id;
  assert.equal((await post("remove", { token: B, day, code, id: abc }))[0], 403);
  assert.equal((await post("remove", { token: A, day, code, id: bob }))[1].rows.length, 1);
  assert.equal((await post("view", { token: B, day, code }))[0], 404);
});
test("names, codes and files are checked", async () => {
  assert.equal((await post("create", { token: C, day, initials: "ASS", snack: "egg" }))[0], 400);
  assert.equal((await post("create", { token: C, day, initials: "<b>", snack: "egg" }))[0], 400);
  assert.equal((await post("join", { token: C, day, code: "ZZZZZ", initials: "CAT", snack: "egg" }))[0], 404);
  assert.equal((await post("constructor", {}))[0], 404);
  for (const p of ["/server.js", "/data/halvsies.db", "/../README.md", "/.git/config"]) assert.equal((await fetch(base + p)).status, 404);
  assert.equal((await fetch(base + "/")).status, 200);
});
test("the crowd shows only after playing, needs five others, and keeps games apart", async () => {
  const id = i => String(i).repeat(32), world = { day, game: "world" };
  assert.equal((await post("crowd", { token: id(1), ...world }))[0], 403);
  for (let i = 1; i <= 5; i++) await post("score", { token: id(i), ...world, offs: [i, 0, 0, 0, 0] });
  assert.equal((await post("crowd", { token: id(1), ...world }))[0], 404, "four others is too few");
  await post("score", { token: id(6), ...world, offs: [6, 0, 0, 0, 0] });
  const [status, crowd] = await post("crowd", { token: id(1), ...world });
  assert.equal(status, 200); assert.equal(crowd.players, 5); assert.equal(crowd.rounds[0].average, 4); assert.deepEqual(crowd.rounds[0].cuts[0], [[1, 0, 0]]);
  assert.ok(!JSON.stringify(crowd).includes(id(2)));
});
test("each game is scored by its own rule", async () => {
  const token = "d".repeat(32), offs = [10.5, 0, 0, 0, 0], see = async game => { await post("score", { token, day, game, offs }); return (await post("score", { token, day, game, offs })); };
  assert.equal((await see("maps"))[0], 200); assert.equal((await see("daily"))[0], 200);
});
test("a made-up map score is refused, a real one counts, and countries are ranked", async () => {
  const real = createServer(); await new Promise(r => real.listen(0, "127.0.0.1", r));
  const at = `http://127.0.0.1:${real.address().port}/api/`, ask = async (name, body) => { const r = await fetch(at + name, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); return [r.status, await r.json()]; };
  try {
    const offs = offsFor(day, L), id = i => i.toString(16).padStart(32, "0");
    assert.equal((await ask("score", { token: A, day, game: "maps", lines: L, offs: [0, 0, 0, 0, 0] }))[0], 400);
    for (let i = 1; i <= 10; i++) {
      assert.equal((await ask("score", { token: id(i), day, game: "maps", lines: L, offs }))[0], 200);
      const [, table] = await ask("nations", { token: id(i), day, country: "BR" });
      assert.equal(table.rows.length, i < 10 ? 0 : 1, "a country needs ten players");
    }
    const [, table] = await ask("nations", { token: id(1), day, country: "BR" });
    assert.equal(table.rows[0].country, "BR"); assert.equal(table.rows[0].players, 10);
    assert.equal((await ask("nations", { token: id(1), day, country: "" }))[1].rows.length, 0, "saying nobody takes you out");
    assert.equal((await ask("nations", { token: id(1), day, country: "<b>" }))[0], 400);
  } finally { real.close(); }
});
