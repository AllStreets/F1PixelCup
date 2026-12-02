const test = require("node:test");
const assert = require("node:assert/strict");
const Racecraft = require("../racecraft.js");
const PowerUps = require("../powerups.js");

// "Spinning cars block the road" (Settings; off by default). Two halves:
// contact (PowerUps.carsCollide: does a car touch a spinner at all, for the
// player and CPU cars alike) and CPU avoidance (Racecraft.avoidCar: does a
// following CPU car lift and brake behind it).

// A follower 25 ahead-units behind a spinner, faster than it, dead in line.
const behind = { forward: 25, side: 0, stricken: true, speed: 150, otherSpeed: 20 };

test("setting off: a following car drives through a spinning car (no lift, no brake)", () => {
  const r = Racecraft.avoidCar({ ...behind, solidSpins: false });
  assert.equal(r.throttleScale, 1);
  assert.equal(r.brakeBoost, 0);
});

test("setting on: a following car lifts and brakes behind a spinning car", () => {
  const r = Racecraft.avoidCar({ ...behind, solidSpins: true });
  assert.ok(r.throttleScale < 1);
  assert.ok(r.brakeBoost > 0);
});

test("setting on: a car offset to one side steers away from the spinner, to the other side of it", () => {
  const left = Racecraft.avoidCar({ ...behind, side: 10, solidSpins: true });
  const right = Racecraft.avoidCar({ ...behind, side: -10, solidSpins: true });
  assert.ok(left.steer < 0);
  assert.ok(right.steer > 0);
});

test("a spinner is steered round either way, and seen from further off than a healthy car", () => {
  const off = Racecraft.avoidCar({ ...behind, side: 10, solidSpins: false });
  assert.ok(off.steer < 0);
  const far = { forward: 150, side: 0, speed: 150, otherSpeed: 20, solidSpins: true };
  assert.ok(Racecraft.avoidCar({ ...far, stricken: true }));
  assert.equal(Racecraft.avoidCar({ ...far, stricken: false }), null);
});

test("a healthy slower car is slowed for whatever the setting says", () => {
  for (const solidSpins of [false, true]) {
    const r = Racecraft.avoidCar({ ...behind, stricken: false, solidSpins });
    assert.ok(r.throttleScale < 1);
    assert.ok(r.brakeBoost > 0);
  }
});

test("no lift when the follower is no faster than the spinner, or is beside or far behind it", () => {
  assert.equal(Racecraft.avoidCar({ ...behind, speed: 10, solidSpins: true }).brakeBoost, 0);
  assert.equal(Racecraft.avoidCar({ ...behind, forward: 4, solidSpins: true }).brakeBoost, 0);
  assert.equal(Racecraft.avoidCar({ ...behind, forward: 60, solidSpins: true }).brakeBoost, 0);
  assert.equal(Racecraft.avoidCar({ ...behind, side: 60, solidSpins: true }), null);
});

test("contact: a spinner is passable with the setting off and solid with it on, for either car in the pair", () => {
  // carsCollide(aStricken, bStricken, solidSpins): the pair may be a player and
  // a CPU car in either order, so the rule is symmetric.
  for (const [a, b] of [[true, false], [false, true], [true, true]]) {
    assert.equal(PowerUps.carsCollide(a, b, false), false);
    assert.equal(PowerUps.carsCollide(a, b, true), true);
  }
  // Nobody spinning: cars touch whatever the setting.
  assert.equal(PowerUps.carsCollide(false, false, false), true);
  assert.equal(PowerUps.carsCollide(false, false, true), true);
});
