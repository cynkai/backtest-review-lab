import assert from "node:assert/strict";
import "../docs/ledger-core.js";

const { compareRuns, review } = globalThis.LEDGER_AUDIT;
const header = "trade_id,gross,fees\n";
const withKept = "trade_id,gross,fees,kept\n";
const details = { includeTrades: true };
const zero = { count: 0, wins: 0, gross: 0, fees: 0, net: 0, drawdown: 0 };

const base = withKept + "a,11,1,1\nb,21,1,1\nc,-4,1,1\nd,5,1,1\ne,7,1,0";
const changed = "fees,trade_id,gross\n3,a,10\n1,c,-4\n1,d,5\n1,e,9";
const summary = {
  baseline: { count: 4, wins: 3, gross: 3300, fees: 400, net: 2900, drawdown: 500 },
  candidate: { count: 4, wins: 3, gross: 2000, fees: 600, net: 1400, drawdown: 500 },
  netDelta: -1500,
  attribution: {
    added: { count: 1, impact: 800 },
    removed: { count: 1, impact: -2000 },
    matched: { count: 3, impact: -300 }
  }
};
assert.deepEqual(compareRuns(base, changed), summary);
assert.deepEqual(compareRuns(base, changed, details), {
  ...summary,
  trades: [
    { id: "b", kind: "removed", baselineNet: 2000, candidateNet: null, impact: -2000 },
    { id: "e", kind: "added", baselineNet: null, candidateNet: 800, impact: 800 },
    { id: "a", kind: "matched", baselineNet: 1000, candidateNet: 700, impact: -300 }
  ]
});

const reordered = compareRuns(header + "a,-2,0\nb,5,0\nc,-3,0", header + "a,-2,0\nc,-3,0\nb,5,0", details);
assert.equal(reordered.baseline.drawdown, 300);
assert.equal(reordered.candidate.drawdown, 500);
assert.equal(reordered.netDelta, 0);
assert.deepEqual(reordered.attribution.matched, { count: 3, impact: 0 });
assert.deepEqual(reordered.trades, []);

const empty = compareRuns(header, withKept + "a,1,0,0\nb,2,1,0", details);
assert.deepEqual(empty.baseline, zero);
assert.deepEqual(empty.candidate, zero);
assert.deepEqual(empty.trades, []);
const removal = compareRuns(header + "a,-0.15,0.05\nb,0,0", header, details);
assert.deepEqual(removal.attribution.removed, { count: 2, impact: 20 });
assert.equal(removal.trades.length, 1);
assert.equal(removal.netDelta, 20);
const added = compareRuns(header, header + "z,0.3,0.29\na,0.00,0.01", details);
assert.deepEqual(added.trades.map(t => [t.id, t.impact]), [["a", -1], ["z", 1]]);
assert.deepEqual(added.attribution.added, { count: 2, impact: 0 });
const leftZero = compareRuns(header + "a,0,0", header + "a,2,0", details);
assert.deepEqual(leftZero.trades, [{ id: "a", kind: "matched", baselineNet: 0, candidateNet: 200, impact: 200 }]);

const opaqueIds = compareRuns("\uFEFF" + header, header + '1,1,0\n01,1,0\n"two,\r\n""lines""",1,0\n__proto__,1,0\nZ,1,0\na,1,0', details);
assert.deepEqual(opaqueIds.trades.map(t => t.id), ["01", "1", "Z", "__proto__", "a", 'two,\r\n"lines"']);
const marker = "keep-this-ID-private";
assert.ok(!JSON.stringify(compareRuns(header, header + marker + ",1,0")).includes(marker));
assert.equal(review(withKept + "a,2,1,1\na,1,0,0").trades, 2);

function rejects(input, code, line, side = "candidate") {
  const args = side === "baseline" ? [input, header] : [header, input];
  assert.throws(() => compareRuns(...args), error => error instanceof Error &&
    error.side === side && error.code === code && error.line === line && !error.message.includes(marker));
}
rejects(null, "empty", undefined, "baseline");
rejects("\uFEFF\r\n", "empty");
rejects("gross,fees\n1,0", "header", 1);
rejects("trade_id,fees,fees,gross\n", "header", 1);
rejects("trade_id,gross,fees,\n", "header", 1);
rejects(header + "a,1", "shape", 2);
rejects(header + 'a,"1,0', "syntax", 2);
rejects(withKept + "a,1.001,0,0", "gross", 2);
rejects(withKept + "a,1,-0.01,0", "fees", 2);
rejects(withKept + "a,1,0,", "kept", 2);
for (const id of ["", " ", " a", "a ", '"\ta"']) rejects(header + id + ",1,0", "tradeId", 2);
rejects(withKept + marker + ",0,0,0\n" + marker + ",1,0,1", "duplicateId", 3);
rejects(withKept + 'a,1,0,1\n"x\ny",2,1,0\na,1,0,0', "duplicateId", 5, "baseline");
rejects(header + "a".repeat(1_000_001), "tooLarge");

const limitCsv = header + Array.from({ length: 10_000 }, (_, row) => row + ",-1000000000,1000000000\n").join("");
const atLimit = compareRuns(limitCsv, header, details);
assert.equal(atLimit.baseline.drawdown, 2_000_000_000_000_000);
assert.equal(atLimit.netDelta, 2_000_000_000_000_000);
assert.equal(atLimit.trades.length, 10_000);
assert.equal(atLimit.trades.reduce((sum, trade) => sum + trade.impact, 0), atLimit.netDelta);
rejects(limitCsv + "last,0,0", "tooMany", 10_002);

for (const [left, right] of [[base, changed], [changed, base], [base, base], [header, base], [base, header]]) {
  const { attribution, baseline, candidate, netDelta, trades } = compareRuns(left, right, details);
  assert.equal(attribution.added.impact + attribution.removed.impact + attribution.matched.impact, candidate.net - baseline.net);
  assert.equal(trades.reduce((sum, trade) => sum + trade.impact, 0), netDelta);
  assert.equal(attribution.added.count + attribution.matched.count, candidate.count);
  assert.equal(attribution.removed.count + attribution.matched.count, baseline.count);
}

console.log("Run comparison passed for attribution, ranked trades, independent drawdowns, validation and bounds.");
