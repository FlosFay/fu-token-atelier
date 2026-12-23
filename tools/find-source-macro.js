// PTA: find Foundry source for research R-01/R-02. Reads only; changes nothing in the world.
const NAMES = ["Token", "PlaceableObject", "BasePlaceableHUD"];

const urls = new Set([
  ...performance.getEntriesByType("resource").map((e) => e.name),
  ...[...document.querySelectorAll("script[src]")].map((s) => s.src)
].filter((u) => u.startsWith(location.origin) && /\.m?js(\?|$)/.test(u) && !/\/(modules|systems|worlds)\//.test(u)));

const found = new Set();
let out = `PTA R-02 source extract\nscripts searched: ${urls.size}\n`;

for (const url of urls) {
  const lines = (await (await fetch(url)).text()).split(/\r?\n/);
  for (const name of NAMES) {
    const start = new RegExp(`^(\\s*)(?:export\\s+)?(?:default\\s+)?(?:class|function)\\s+${name}(?:\\$\\d+)?(?![\\w$])`);
    lines.forEach((line, i) => {
      const match = line.match(start);
      if (!match) return;
      let end = lines.findIndex((l, j) => j > i && l.trimEnd().replace(/;$/, "") === `${match[1]}}`);
      if (end < 0) end = Math.min(i + 400, lines.length - 1);
      found.add(name);
      out += `\n===== ${name} | ${new URL(url).pathname} | lines ${i + 1}-${end + 1} =====\n`;
      out += lines.slice(i, end + 1).join("\n") + "\n";
    });
  }
}

const missing = NAMES.filter((n) => !found.has(n));
out += `\nfound: ${[...found].join(", ") || "none"}\nmissing: ${missing.join(", ") || "none"}\n`;

const link = document.createElement("a");
link.href = URL.createObjectURL(new Blob([out], { type: "text/plain" }));
link.download = "pta-r02-source.txt";
link.click();
setTimeout(() => URL.revokeObjectURL(link.href), 1000);
console.log(`PTA-SOURCE found [${[...found]}] missing [${missing}]`);
