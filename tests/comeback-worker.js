// Runs its share of the comeback races (tests/comeback.test.js) on its own
// thread: the shipped game and tools/balance/comeback.js, one race after another.
const { parentPort, workerData } = require("node:worker_threads");
const { loadGame } = require("./game-vm.js");

const page = loadGame(["tools/balance/comeback.js"]);
for (const race of workerData) {
  parentPort.postMessage(page.Comeback.race(race));
}
