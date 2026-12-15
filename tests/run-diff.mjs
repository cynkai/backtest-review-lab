import assert from "node:assert/strict";
import "../docs/ledger-core.js";

const {
  compareRuns, compareDecline, summarizeRevision, evaluateRevision, revisionLayout, restoreRevisionColumns, inspectColumns, review
} = globalThis.LEDGER_AUDIT;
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

const breakdown = { includeBreakdown: true };
const offset = compareRuns(header + "A,11,1", header + "A,21,11", { ...details, ...breakdown });
assert.equal(offset.netDelta, 0);
assert.deepEqual(offset.trades, []);
assert.deepEqual(offset.breakdown.gross.trades, [
  { id: "A", kind: "matched", baselineValue: 1100, candidateValue: 2100, impact: 1000 }
]);
assert.deepEqual(offset.breakdown.fees.trades, [
  { id: "A", kind: "matched", baselineValue: 100, candidateValue: 1100, impact: -1000 }
]);

const parts = compareRuns(base, changed, breakdown);
assert.equal("trades" in parts, false);
assert.deepEqual(parts.breakdown.gross.trades, [
  { id: "b", kind: "removed", baselineValue: 2100, candidateValue: null, impact: -2100 },
  { id: "e", kind: "added", baselineValue: null, candidateValue: 900, impact: 900 },
  { id: "a", kind: "matched", baselineValue: 1100, candidateValue: 1000, impact: -100 }
]);
assert.deepEqual(parts.breakdown.fees.trades, [
  { id: "a", kind: "matched", baselineValue: 100, candidateValue: 300, impact: -200 },
  { id: "b", kind: "removed", baselineValue: 100, candidateValue: null, impact: 100 },
  { id: "e", kind: "added", baselineValue: null, candidateValue: 100, impact: -100 }
]);
const mapped = "ref;raw;cost;use\nA;1,000.25;0.12;1\nB;120;12;0\nC;0;0;1";
const mappedColumns = { delimiter: ";", amountFormat: "grouped", mapping: { trade_id: "ref", gross: "raw", fees: "cost", kept: "use" } };
const savings = compareRuns(mapped, header + "A,1000.25,0\nC,-0.01,0", { ...breakdown, columns: { baseline: mappedColumns } });
assert.deepEqual(savings.breakdown.gross.trades, [
  { id: "C", kind: "matched", baselineValue: 0, candidateValue: -1, impact: -1 }
]);
assert.deepEqual(savings.breakdown.fees.trades, [
  { id: "A", kind: "matched", baselineValue: 12, candidateValue: 0, impact: 12 }
]);
assert.equal(savings.netDelta, 11);
assert.deepEqual(savings.breakdown.fees.attribution.matched, { count: 2, impact: 12 });

const trace = { includePaths: true };
const { paths, ...untraced } = compareRuns(base, changed, trace);
assert.deepEqual(untraced, summary);
assert.deepEqual(paths.baseline, {
  ids: [null, "a", "b", "c", "d"], equity: [0, 1000, 3000, 2500, 2900], fees: [0, 100, 100, 100, 100],
  peak: 2, trough: 3, recovery: null,
  periods: [{ peak: 2, trough: 3, recovery: null, depth: 500, span: 2, worst: 3 }]
});
assert.deepEqual(paths.candidate, {
  ids: [null, "a", "c", "d", "e"], equity: [0, 700, 200, 600, 1400], fees: [0, 300, 100, 100, 100],
  peak: 1, trough: 2, recovery: 4,
  periods: [{ peak: 1, trough: 2, recovery: 4, depth: 500, span: 3, worst: 2 }]
});
const mappedTrace = compareRuns(mapped, header + "F,0,0\nG,1,1", { ...trace, columns: { baseline: mappedColumns } });
assert.deepEqual(mappedTrace.paths.baseline, {
  ids: [null, "A", "C"], equity: [0, 100013, 100013], fees: [0, 12, 0],
  peak: null, trough: null, recovery: null, periods: []
});
assert.deepEqual(mappedTrace.paths.candidate, {
  ids: [null, "F", "G"], equity: [0, 0, 0], fees: [0, 0, 100],
  peak: null, trough: null, recovery: null, periods: []
});

// The first tied trough belongs to the latest high before it, even if both levels recur.
const tied = header + "A,5,0\nB,1,1\nC,-2,0\nD,0,0\nE,2,0\nF,-2,0\nG,2,0";
const deeper = header + "A,2,0\nB,-1,0\nC,1,0\nD,-1,0\nE,-4,0\nF,4,0\nG,1,0\nH,2,0";
const episodes = compareRuns(tied, deeper, trace).paths;
assert.deepEqual(episodes.baseline, {
  ids: [null, "A", "B", "C", "D", "E", "F", "G"], equity: [0, 500, 500, 300, 300, 500, 300, 500],
  fees: [0, 0, 100, 0, 0, 0, 0, 0], peak: 2, trough: 3, recovery: 5,
  periods: [
    { peak: 2, trough: 3, recovery: 5, depth: 200, span: 3, worst: 3 },
    { peak: 5, trough: 6, recovery: 7, depth: 200, span: 2, worst: 6 }
  ]
});
assert.deepEqual(episodes.candidate, {
  ids: [null, "A", "B", "C", "D", "E", "F", "G", "H"], equity: [0, 200, 100, 200, 100, -300, 100, 200, 400],
  fees: Array(9).fill(0), peak: 3, trough: 5, recovery: 7,
  periods: [
    { peak: 1, trough: 2, recovery: 3, depth: 100, span: 2, worst: 2 },
    { peak: 3, trough: 5, recovery: 7, depth: 500, span: 4, worst: 5 }
  ]
});

// A rebound followed by a larger one-trade loss can tie the trough, or lead to a new one.
const rebounds = withKept + [
  "high,0.10,0,1", "deep,-0.04,0.06,1", "back,0.10,0,1", "flat,1,1,1",
  "a,0.01,0.03,1", "b,-0.02,0,1", "c,0.03,0,1", "ignored,-99,1,0", "d,-0.03,0,1", "e,0.05,0,1",
  "f,0.01,0.03,1", "g,-0.02,0,1", "h,0.03,0,1", "i,-0.03,0,1", "j,-0.01,0,1", "k,0.03,0,1"
].join("\n");
const reboundPath = compareRuns(header, rebounds, trace).paths.candidate;
assert.deepEqual(reboundPath.equity, [0, 10, 0, 10, 10, 8, 6, 9, 6, 11, 9, 7, 10, 7, 6, 9]);
assert.deepEqual(reboundPath.fees, [0, 0, 6, 0, 100, 3, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0]);
assert.deepEqual(reboundPath.periods, [
  { peak: 1, trough: 2, recovery: 3, depth: 10, span: 2, worst: 2 },
  { peak: 4, trough: 6, recovery: 9, depth: 4, span: 5, worst: 5 },
  { peak: 9, trough: 14, recovery: null, depth: 5, span: 6, worst: 13 }
]);
assert.deepEqual([reboundPath.peak, reboundPath.trough, reboundPath.recovery], [1, 2, 3]);

const reordered = compareRuns(header + "a,-2,0\nb,5,0\nc,-3,0", header + "a,-2,0\nc,-3,0\nb,5,0", { ...details, ...trace });
assert.equal(reordered.baseline.drawdown, 300);
assert.equal(reordered.candidate.drawdown, 500);
assert.equal(reordered.netDelta, 0);
assert.deepEqual(reordered.attribution.matched, { count: 3, impact: 0 });
assert.deepEqual(reordered.trades, []);
assert.deepEqual(reordered.paths.baseline, {
  ids: [null, "a", "b", "c"], equity: [0, -200, 300, 0], fees: [0, 0, 0, 0], peak: 2, trough: 3, recovery: null,
  periods: [
    { peak: 0, trough: 1, recovery: 2, depth: 200, span: 2, worst: 1 },
    { peak: 2, trough: 3, recovery: null, depth: 300, span: 1, worst: 3 }
  ]
});
assert.deepEqual(reordered.paths.candidate, {
  ids: [null, "a", "c", "b"], equity: [0, -200, -500, 0], fees: [0, 0, 0, 0], peak: 0, trough: 2, recovery: 3,
  periods: [{ peak: 0, trough: 2, recovery: 3, depth: 500, span: 3, worst: 2 }]
});

const empty = compareRuns(header, withKept + "a,1,0,0\nb,2,1,0", { ...details, ...trace });
assert.deepEqual(empty.baseline, zero);
assert.deepEqual(empty.candidate, zero);
assert.deepEqual(empty.trades, []);
const origin = { ids: [null], equity: [0], fees: [0], peak: null, trough: null, recovery: null, periods: [] };
assert.deepEqual(empty.paths, { baseline: origin, candidate: origin });

// Follow an earlier decline even though the deepest loss occurs later.
const follow = compareRuns(
  header + "A,31,1\nB,-11,1\nC,5,1\nD,-6,1\nE,21,1\nF,-15,1\nG,18,1",
  header + "A,31,1\nD,-2,1\nX,-19,1\nC,6,1\nE,21,1\nF,-15,1\nG,18,1", trace);
const { baseline: source, candidate: target } = follow.paths;
assert.deepEqual([follow.baseline.drawdown, follow.candidate.drawdown, follow.netDelta], [1600, 2300, -300]);
assert.deepEqual(compareDecline(source, source.periods[0], target), {
  rows: [
    { id: "B", beforeIndex: 2, afterIndex: null, before: -1200, after: null, impact: 1200 },
    { id: "C", beforeIndex: 3, afterIndex: 4, before: 400, after: 500, impact: 100 },
    { id: "D", beforeIndex: 4, afterIndex: 2, before: -700, after: -300, impact: 400 }
  ],
  outside: [{ id: "X", beforeIndex: null, afterIndex: 3, before: null, after: -2000, impact: -2000 }],
  matchedCount: 2, missingCount: 1, matchedImpact: 500, missingImpact: 1200,
  selectedBefore: -1500, selectedAfter: 200, impact: 1700, outsideImpact: -2000, totalImpact: -300
});
for (const foreign of [undefined, target.periods[0], { ...source.periods[0] }]) {
  assert.throws(() => compareDecline(source, foreign, target), { code: "period" });
}

const summarize = (csv, template) => summarizeRevision(source, source.periods[0], csv, template);
const revised = header + "A,31,1\nD,-2,1\nX,-19,1\nC,6,1\nE,21,1\nF,-15,1\nG,18,1";
assert.deepEqual(summarize(revised), {
  coverage: 2, absent: 1, impact: 1700, matched: 500, missing: 1200, outside: -2000, total: -300, depth: 2300
});
const plainLayout = {
  positions: { trade_id: 0, gross: 1, fees: 2, kept: -1 }, headerLine: 0, delimiter: ",", amountFormat: "plain"
};
for (const csv of [revised, "trade_id,,gross,fees\nD,private,-2,1"]) {
  const { columns, summary } = evaluateRevision(source, source.periods[0], csv, { template: inspectColumns(revised) });
  assert.deepEqual(summary, summarize(csv));
  assert.deepEqual(revisionLayout(columns), plainLayout);
  assert.deepEqual(restoreRevisionColumns(csv, plainLayout), columns);
}
assert.deepEqual(summarize(header + "private-id,2,0"), {
  coverage: 0, absent: 3, impact: 1500, matched: 0, missing: 1500, outside: -4900, total: -3400, depth: 0
});
const customHeader = "trade_id,fill_ref,gross,fees,kept";
const custom = inspectColumns("Report\n" + customHeader, {
  headerLine: 2, amountFormat: "grouped", mapping: { trade_id: "fill_ref", gross: "gross", fees: "fees", kept: "kept" }
});
const reorderedCsv = "fees;gross;trade_id;kept;fill_ref\n1;1,001.25;private-1;1;D\n1;-0.25;private-2;1;C\n1;98;private-3;0;B\n1;-9;private-4;1;X";
for (const csv of [reorderedCsv, "New title\n" + reorderedCsv]) {
  assert.deepEqual(summarize(csv, custom), {
    coverage: 2, absent: 1, impact: 101400, matched: 100200, missing: 1200, outside: -6100, total: 95300, depth: 1125
  });
  const { columns, summary } = evaluateRevision(source, source.periods[0], csv, { template: custom });
  const layout = revisionLayout(columns);
  assert.deepEqual(layout, {
    positions: { trade_id: 4, gross: 1, fees: 0, kept: 3 },
    headerLine: csv === reorderedCsv ? 0 : 2, delimiter: ";", amountFormat: "grouped"
  });
  const restored = restoreRevisionColumns(csv, layout);
  assert.deepEqual(restored, columns);
  assert.deepEqual(summarize(csv, restored), summary);
  for (const bad of [{ kept: -1 }, { trade_id: 5 }, { gross: -1 }, { fees: 1 }, { gross: 1.5 }, { fees: "0" }]) {
    const positions = { ...layout.positions, ...bad };
    assert.throws(() => restoreRevisionColumns(csv, { ...layout, positions }), { code: "mapping" });
  }
}
const mixedHeader = "trade_id;gross;fees;note,detail\nA;1;0;hello\nB;-2;0;x\nC;3;0;yes";
const layout = revisionLayout(inspectColumns(mixedHeader, { delimiter: ";" }));
assert.throws(() => summarize(mixedHeader), { code: "delimiter" });
assert.deepEqual(evaluateRevision(source, source.periods[0], mixedHeader, { layout }).summary,
  summarize(header + "A,1,0\nB,-2,0\nC,3,0"));
for (const [key, value] of [["headerLine", 51], ["headerLine", "0"], ["delimiter", "|"], ["amountFormat", "unknown"]]) {
  assert.throws(() => restoreRevisionColumns(revised, { ...plainLayout, [key]: value }), { code: key });
  assert.throws(() => revisionLayout({ ...inspectColumns(revised), [key]: value }), { code: key });
}
for (const key of Object.keys(plainLayout)) {
  assert.throws(() => restoreRevisionColumns(revised, { ...plainLayout, [key]: undefined }), { code: "mapping" });
}
assert.deepEqual(summarize("거래번호\t수수료 차감 전 손익\t총수수료\t포함\nD\t-2\t1\t1\nB\t10\t1\t0", custom),
  summarize(header + "D,-2,1"));
assert.throws(() => summarize(customHeader + ",memo\nx,D,1,0,1,ok", custom), { code: "mapping" });
assert.throws(() => summarize("trade_id,gross,fees,commission\nD,1,0,0"), { code: "mapping" });
assert.throws(() => summarize("id,pnl,fees\nD,1,0", custom), { code: "mapping" });
assert.throws(() => summarize(header + 'D,"1,234",0', custom), { code: "groupedAmount" });
assert.throws(() => summarize(withKept + "D,1,0,1\nD,1,0,0"), { code: "duplicateId", line: 3 });
assert.throws(() => summarize(withKept + "D,1,0,2"), { code: "kept" });
assert.throws(() => summarizeRevision(source, target.periods[0], revised), { code: "period" });

const filtered = compareRuns(
  withKept + "p,3,0,1\nA,-2,1,1\nzero,1,1,1\n__proto__,1,0,1\nskip,-55,0,0\nb,-2,1,1\nout,3,0,1",
  withKept + "out,2,0,1\na,-1,0,1\nb,-2,0,1\nzero,3,3,1\nA,10,0,0\n__proto__,1,0,1\nskip,1,0,1", trace).paths;
const selection = compareDecline(filtered.baseline, filtered.baseline.periods[0], filtered.candidate);
assert.deepEqual(selection.rows.map(t => [t.id, t.beforeIndex, t.afterIndex, t.before, t.after, t.impact]), [
  ["A", 2, null, -300, null, 300], ["zero", 3, 4, 0, 0, 0],
  ["__proto__", 4, 5, 100, 100, 0], ["b", 5, 3, -300, -200, 100]
]);
assert.deepEqual(selection.outside.map(t => [t.id, t.impact]), [["p", -300], ["a", -100], ["out", -100], ["skip", 100]]);
assert.deepEqual([selection.matchedCount, selection.missingCount, selection.impact, selection.outsideImpact], [3, 1, 400, -400]);
const absent = compareDecline(filtered.baseline, filtered.baseline.periods[0], origin);
assert.deepEqual([absent.matchedCount, absent.missingCount, absent.selectedAfter, absent.missingImpact], [0, 4, 0, 500]);
assert.ok(absent.rows.every(row => row.after === null && row.afterIndex === null));
const sameTrades = compareDecline(reordered.paths.candidate, reordered.paths.candidate.periods[0], reordered.paths.baseline);
assert.deepEqual(sameTrades.rows.map(t => [t.id, t.afterIndex, t.impact]), [["a", 1, 0], ["c", 3, 0]]);
assert.deepEqual(sameTrades.outside, []);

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
assert.equal("paths" in offset, false);
assert.equal("paths" in parts, false);
assert.equal("paths" in opaqueIds, false);
assert.equal(review(withKept + "a,2,1,1\na,1,0,0").trades, 2);

function rejects(input, code, line, side = "candidate") {
  const args = side === "baseline" ? [input, header] : [header, input];
  for (const options of [{}, trace]) {
    assert.throws(() => compareRuns(...args, options), error => error instanceof Error &&
      error.side === side && error.code === code && error.line === line && !error.message.includes(marker));
  }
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
const atLimit = compareRuns(limitCsv, header, { ...details, ...breakdown, ...trace });
assert.equal(atLimit.baseline.drawdown, 2_000_000_000_000_000);
assert.equal(atLimit.paths.baseline.peak, 0);
assert.equal(atLimit.paths.baseline.trough, 10_000);
assert.equal(atLimit.paths.baseline.recovery, null);
assert.equal(atLimit.paths.baseline.equity.at(-1), -2_000_000_000_000_000);
assert.equal(atLimit.paths.baseline.ids.at(-1), "9999");
assert.equal(atLimit.paths.baseline.fees.at(-1), 100_000_000_000);
assert.deepEqual(atLimit.paths.baseline.periods, [
  { peak: 0, trough: 10_000, recovery: null, depth: 2_000_000_000_000_000, span: 10_000, worst: 1 }
]);
assert.equal(atLimit.netDelta, 2_000_000_000_000_000);
assert.equal(atLimit.trades.length, 10_000);
assert.equal(atLimit.trades.reduce((sum, trade) => sum + trade.impact, 0), atLimit.netDelta);
assert.equal(atLimit.breakdown.gross.attribution.removed.impact, 1_000_000_000_000_000);
assert.equal(atLimit.breakdown.fees.attribution.removed.impact, 1_000_000_000_000_000);
const gains = compareRuns(header, limitCsv.replaceAll("-1000000000,1000000000", "1000000000,0"), trace).paths.candidate;
const extreme = compareDecline(atLimit.paths.baseline, atLimit.paths.baseline.periods[0], gains);
assert.equal(extreme.rows.length, 10_000);
assert.equal(extreme.matchedImpact, 3_000_000_000_000_000);
assert.equal(extreme.totalImpact, extreme.matchedImpact);
assert.equal(extreme.outside.length, 0);
rejects(limitCsv + "last,0,0", "tooMany", 10_002);

const alternating = header + Array.from({ length: 10_000 }, (_, i) => i + (i % 2 ? ",1,0" : ",0,1")).join("\n");
const alternatingPath = compareRuns(alternating, header, trace).paths.baseline;
assert.equal(alternatingPath.periods.length, 5_000);
assert.equal(alternatingPath.trough, 1);
assert.deepEqual(alternatingPath.periods.at(-1),
  { peak: 9_998, trough: 9_999, recovery: 10_000, depth: 100, span: 2, worst: 9_999 });

for (const [left, right] of [[base, changed], [changed, base], [base, base], [header, base], [base, header]]) {
  const { attribution, baseline, candidate, netDelta, trades, breakdown: { gross, fees } } =
    compareRuns(left, right, { ...details, ...breakdown });
  assert.equal(attribution.added.impact + attribution.removed.impact + attribution.matched.impact, candidate.net - baseline.net);
  assert.equal(trades.reduce((sum, trade) => sum + trade.impact, 0), netDelta);
  assert.equal(attribution.added.count + attribution.matched.count, candidate.count);
  assert.equal(attribution.removed.count + attribution.matched.count, baseline.count);
  for (const kind of ["added", "removed", "matched"]) {
    assert.equal(gross.attribution[kind].count, attribution[kind].count);
    assert.equal(fees.attribution[kind].count, attribution[kind].count);
    assert.equal(gross.attribution[kind].impact + fees.attribution[kind].impact, attribution[kind].impact);
  }
  assert.equal(gross.trades.reduce((sum, trade) => sum + trade.impact, 0), candidate.gross - baseline.gross);
  assert.equal(fees.trades.reduce((sum, trade) => sum + trade.impact, 0), baseline.fees - candidate.fees);
}

console.log("Run comparison passed for attribution, gross and fee impacts, ranked trades, drawdown periods, validation and bounds.");
