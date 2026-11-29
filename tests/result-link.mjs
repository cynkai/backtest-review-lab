import assert from "node:assert/strict";
import "../docs/ledger-core.js";
import "../docs/result-link.js";

const { encode, decode, currencies } = globalThis.RESULT_LINK;
const { compareRuns } = globalThis.LEDGER_AUDIT;
const header = "trade_id,gross,fees\n";
const base = header + "a,11,1\nb,21,1\nc,-4,1\nd,5,1";
const candidate = header + "a,10,3\nc,-4,1\nd,5,1\ne,9,1";
const sample = compareRuns(base, candidate, { includeTrades: true });
const before = JSON.stringify(sample);
const totals = "#v1.KRW.4.2900.4.1400.end";
const groups = totals.slice(0, -4) + ".1.800.1.-2000.3.-300.end";
assert.equal(encode(sample, "KRW"), totals);
assert.equal(encode(sample, "KRW", true), groups);
assert.deepEqual(decode(groups), {
  currency: "KRW", baseline: { count: 4, net: 2900 }, candidate: { count: 4, net: 1400 },
  netDelta: -1500, attribution: sample.attribution,
});
assert.equal(decode(totals).attribution, null);
assert.equal(JSON.stringify(sample), before, "source result preserved");
assert.deepEqual(Object.keys(decode(totals)).sort(), ["attribution", "baseline", "candidate", "currency", "netDelta"]);
assert.deepEqual(Object.keys(decode(totals).baseline).sort(), ["count", "net"]);
for (const currency of currencies) {
  assert.equal(decode(encode(sample, currency)).currency, currency);
}
assert.ok(Object.isFrozen(currencies));
assert.equal(decode(encode(sample)).currency, "");

const privateResult = { ...sample };
for (const field of ["trades", "filename", "headers", "toJSON", "secret"]) {
  Object.defineProperty(privateResult, field, { get() { throw new Error(`Read private field ${field}`); } });
}
assert.equal(encode(privateResult, "KRW", true), groups);
Object.defineProperty(privateResult, "attribution", { get() { throw new Error("Read omitted groups"); } });
assert.equal(encode(privateResult, "KRW"), totals);
assert.throws(() => encode(sample, "SECRET"));
assert.throws(() => encode(sample, "KRW", "true"));
assert.throws(() => encode({ ...sample, netDelta: 0 }));
assert.throws(() => encode({ ...sample, attribution: null }, "KRW", true));

const empty = compareRuns(header, header);
assert.equal(encode(empty), "#v1.-.0.0.0.0.end");
assert.deepEqual(decode(encode(empty, "", true)).attribution, empty.attribution);

// Exercise actual ledger limits, including fees doubling negative net and matched delta.
const low = header + Array.from({ length: 10000 }, (_, i) => `${i},-1000000000,1000000000`).join("\n");
const high = header + Array.from({ length: 10000 }, (_, i) => `${i},1000000000,0`).join("\n");
for (const [left, right] of [[low, high], [high, low], [low, header], [header, low], [high, header], [header, high]]) {
  const result = compareRuns(left, right);
  const decoded = decode(encode(result, "USD", true));
  assert.equal(decoded.baseline.net, result.baseline.net);
  assert.equal(decoded.candidate.net, result.candidate.net);
  assert.equal(decoded.netDelta, result.netDelta);
  assert.deepEqual(decoded.attribution, result.attribution);
}
assert.equal(decode(encode(compareRuns(low, high), "", true)).attribution.matched.impact, 3000000000000000);
assert.equal(decode(encode(compareRuns(high, low), "", true)).attribution.matched.impact, -3000000000000000);

const malformed = [
  totals.slice(0, -5), groups.slice(0, -5), groups.split(".").slice(0, 6).join("."),
  totals.slice(0, -1), totals + ".end",
  null, undefined, {}, "", totals.slice(1), totals + ".", totals + "\n", totals + "?x=1", totals + "#x", "#" + "x".repeat(256),
  totals.replace("v1", "v2"), totals.replace("KRW", "krw"), totals.replace("KRW", ""), totals.replace("KRW", "%4bRW"),
  "#v1.-.01.0.0.0.end", "#v1.-.-0.0.0.0.end", "#v1.-.+1.0.0.0.end", "#v1.-.1e1.0.0.0.end", "#v1.-. 1.0.0.0.end",
  "#v1.-.１.0.0.0.end", "#v1.-.-1.0.0.0.end", "#v1.-.10001.0.0.0.end", "#v1.-.0.1.0.0.end",
  "#v1.-.1.-200000000001.0.0.end", "#v1.-.1.100000000001.0.0.end", "#v1.-.1.9007199254740992.0.0.end",
  groups.replace("1.800", "2.800"), groups.replace("3.-300", "3.-301"),
  "#v1.-.1.0.1.0.0.1.0.-1.1.0.end",
  // Reconciles overall but implies an impossible net for the one matched trade.
  "#v1.-.2.200000000000.2.200000000000.1.-100000000000.1.100000000000.1.0.end",
];
for (const complete of [totals, groups]) {
  for (let end = 0; end < complete.length; end++) {
    assert.throws(() => decode(complete.slice(0, end)), `reject truncated prefix at ${end}`);
  }
}
for (const fragment of malformed) assert.throws(() => decode(fragment), `reject ${String(fragment)}`);
for (const net of [NaN, Infinity, 1.5, Number.MAX_SAFE_INTEGER]) {
  assert.throws(() => encode({ ...sample, baseline: { count: 4, net } }));
}

// Different membership and values exercise projection against the real comparison core.
for (let seed = 0; seed < 100; seed++) {
  const left = header + Array.from({ length: 15 }, (_, i) => `${i},${(seed + i) % 17 - 8},${i % 3}`).join("\n");
  const right = header + Array.from({ length: 17 }, (_, i) => `${i + seed % 5},${(seed * 3 + i) % 19 - 9},${i % 4}`).join("\n");
  const result = compareRuns(left, right);
  const encoded = encode(result, "EUR", true);
  assert.deepEqual(decode(encoded).attribution, result.attribution);
  assert.equal(decode(encoded).netDelta, result.netDelta);
  assert.equal(encode(decode(encoded), "EUR", true), encoded);
}
console.log("PASS result-link: samples, aggregate whitelist, private getters untouched, currencies, zero, ledger extrema, malformed input and every truncated prefix, 100 core comparisons");
console.log(`sample: ${groups}`);
