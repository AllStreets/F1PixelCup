// The shipped game, loaded into Node: every classic script play.html loads, in
// its order, against a page that draws and plays nothing. Only the DOM is
// stood in for; the physics, the CPU cars and the power-ups are the site's own.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");

// An element, canvas context or audio node: anything may be read, set or called.
function blank() {
  const kept = new Map();
  const target = function () {};
  const self = new Proxy(target, {
    get(_, key) {
      if (kept.has(key)) return kept.get(key);
      if (key === Symbol.toPrimitive) return () => 0;
      if (key === Symbol.iterator) return function* none() {};
      if (key === "then") return undefined;
      if (key === "length") return 0;
      const child = blank();
      kept.set(key, child);
      return child;
    },
    set(_, key, value) { kept.set(key, value); return true; },
    apply: () => blank(),
    construct: () => blank(),
  });
  return self;
}

// `extra`: more files to run after the game's own, relative to the repository.
function loadGame(extra = []) {
  const stands = {
    console,
    document: blank(),
    navigator: blank(),
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    location: { search: "", hash: "", href: "http://localhost/play.html" },
    performance: { now: () => 0 },
    matchMedia: () => blank(),
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame: () => 0,
    cancelAnimationFrame() {},
    setTimeout: () => 0,
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    Image: function Image() { return blank(); },
    Audio: function Audio() { return blank(); },
    Path2D: function Path2D() { return blank(); },
  };
  // An ordinary global object: on a contextified one every global lookup goes
  // through V8 interceptors, and a race takes a minute instead of a second.
  const page = vm.createContext(vm.constants.DONT_CONTEXTIFY);
  Object.assign(page, stands);
  page.window = page;
  // No web fonts to wait for.
  page.document.fonts = null;
  const html = fs.readFileSync(path.join(root, "play.html"), "utf8");
  const scripts = [...html.matchAll(/<script src="\.\/([^"]+)"><\/script>/g)].map((m) => m[1]);
  for (const file of [...scripts, ...extra]) {
    vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), page, { filename: file });
  }
  return page;
}

module.exports = { loadGame };
