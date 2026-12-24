// The README's comeback figures, held to the game: tools/balance/comeback.js
// races the autopilot from last against the field, with the shipped physics, AI
// and power-ups. The races are those of the balance spec (8 circuits, seeds 1
// to 6, 5 laps, dry), seeded, so the same code always gives the same results.
//
// A change to the physics reshuffles every race, so the bounds leave room for
// the luck of 48 races (a win rate moves about 7 points either way). Measured
// over 192 races when this was written: Pro mean 3.0, win 27 %; Legend top ten
// 91 %, win 6 %. If a bound fails, the game has moved: retune it, or change the
// README and these bounds together.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { Worker } = require("node:worker_threads");

const PRO = 1;
const LEGEND = 2;
const TRACKS = ["monaco", "monza", "spa", "singapore", "suzuka", "bahrain", "hungaroring", "lasvegas"];
const SEEDS = [1, 2, 3, 4, 5, 6];
const THREADS = Math.max(1, Math.min(8, os.availableParallelism() - 1));

// Every race of one difficulty, dealt out over the threads.
async function races(diff) {
  const all = TRACKS.flatMap((trackId) => SEEDS.map((seed) => ({ diff, trackId, seed })));
  const shares = Array.from({ length: THREADS }, (_, i) => all.filter((_race, n) => n % THREADS === i));
  const results = await Promise.all(shares.map((share) => new Promise((resolve, reject) => {
    const out = [];
    const worker = new Worker(path.join(__dirname, "comeback-worker.js"), { workerData: share });
    worker.on("message", (result) => out.push(result));
    worker.on("error", reject);
    worker.on("exit", (code) => (code === 0 ? resolve(out) : reject(new Error(`race thread exited with ${code}`))));
  })));
  const rs = results.flat();
  assert.equal(rs.length, all.length);
  // Each one really was a whole race from the back of the grid.
  rs.forEach((r) => {
    const name = `${r.trackId} seed ${r.seed}`;
    assert.equal(r.startPlace, 20, `${name}: started P${r.startPlace}`);
    assert.equal(r.laps, 5, `${name}: ${r.laps} laps`);
    assert.ok(r.simSeconds < 900, `${name}: never finished`);
  });
  return rs.map((r) => r.finish);
}

const share = (xs, ok) => xs.filter(ok).length / xs.length;
const percent = (x) => `${Math.round(100 * x)} %`;

test("the README quotes the figures checked here", () => {
  const readme = fs.readFileSync(path.join(__dirname, "..", "README.md"), "utf8");
  assert.ok(readme.includes("a car starting last on Pro finishes third on average and wins about one race in four; on Legend it nearly always reaches the top ten and rarely wins."));
});

test("on Pro a car starting last finishes third on average and wins about one race in four", async (t) => {
  const finishes = await races(PRO);
  const mean = finishes.reduce((s, x) => s + x, 0) / finishes.length;
  const wins = share(finishes, (x) => x === 1);
  t.diagnostic(`Pro: mean finish ${mean.toFixed(2)}, win ${percent(wins)}`);
  assert.ok(mean >= 2 && mean <= 4, `mean finish ${mean.toFixed(2)}, expected 2 to 4`);
  assert.ok(wins >= 0.15 && wins <= 0.38, `won ${percent(wins)}, expected 15 % to 38 %`);
});

test("on Legend a car starting last nearly always reaches the top ten and rarely wins", async (t) => {
  const finishes = await races(LEGEND);
  const topTen = share(finishes, (x) => x <= 10);
  const wins = share(finishes, (x) => x === 1);
  t.diagnostic(`Legend: top ten ${percent(topTen)}, win ${percent(wins)}`);
  assert.ok(topTen >= 0.83, `top ten ${percent(topTen)}, expected at least 83 %`);
  assert.ok(wins <= 0.15, `won ${percent(wins)}, expected at most 15 %`);
});
