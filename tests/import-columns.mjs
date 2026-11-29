import assert from "node:assert/strict";
import "../docs/ledger-core.js";

const { inspectColumns, compareRuns, review } = globalThis.LEDGER_AUDIT;
const canonical = "trade_id,gross,fees\n001,10,1\n1,-2,0.25\n";
const custom = "\uFEFF\r\n거래 번호\t수수료 차감 전 손익\t수수료\t포함 여부\t메모\r\n001\t10\t1\t1\t\"a,b;c\"\r\n1\t-2\t0.25\t1\t\"two\r\nlines\"\r\nX\t15\t1\t0\tignored\r\n";
const columns = inspectColumns(custom);
assert.deepEqual(columns, {
  headers: ["거래 번호", "수수료 차감 전 손익", "수수료", "포함 여부", "메모"],
  delimiter: "\t",
  requiresKept: true,
  mapping: { trade_id: "거래 번호", gross: "수수료 차감 전 손익", fees: "수수료", kept: "포함 여부" }
});
assert.deepEqual(compareRuns(canonical, custom, { columns: { candidate: columns }, includeTrades: true }),
  compareRuns(canonical, canonical, { includeTrades: true }));

const explicit = "Reference;Before costs;Charge;Enabled\n001;12;1;1\n1;-2;0.25;1\nX;1;0;0\n";
const config = inspectColumns(explicit);
assert.equal(config.requiresKept, false);
assert.deepEqual(config.mapping, { trade_id: "", gross: "", fees: "", kept: "" });
config.mapping = { trade_id: "Reference", gross: "Before costs", fees: "Charge", kept: "Enabled" };
const changed = compareRuns(custom, explicit, { columns: { baseline: columns, candidate: config }, includeTrades: true });
assert.equal(changed.netDelta, 200);
assert.equal(changed.attribution.matched.count, 2);
assert.deepEqual(changed.trades.map(trade => trade.id), ["001"]);
assert.equal(changed.baseline.drawdown, 225);

assert.deepEqual(inspectColumns('"Trade ID";"Gross P&L";"Commission"\n').mapping,
  { trade_id: "Trade ID", gross: "Gross P&L", fees: "Commission", kept: "" });
const canonicalWins = inspectColumns("trade_id,Trade ID,gross,Gross P&L,fees,commission,kept,included\n");
assert.deepEqual(canonicalWins.mapping, { trade_id: "trade_id", gross: "gross", fees: "fees", kept: "kept" });
assert.equal(inspectColumns("Trade ID,tradeid,Gross P&L,commission\n").mapping.trade_id, "");
for (const name of ["net", "net pnl", "net profit", "profit", "P&L", "순손익", "수익률", "손익"]) {
  assert.equal(inspectColumns("trade_id," + name + ",fees\n").mapping.gross, "", name);
}
assert.equal(inspectColumns('trade_id,gross,fees,"note;with\ttab"\n').delimiter, ",");
assert.equal(inspectColumns('"Trade\nID"\tGross\tFee\n').delimiter, "\t");
assert.equal(inspectColumns("\n\r\ntrade_id;gross;fees\n").delimiter, ";");

function rejects(fn, code, line, side) {
  assert.throws(fn, error => error instanceof Error && error.code === code && error.line === line && error.side === side);
}
rejects(() => inspectColumns("trade_id,gross,fees;note\n"), "delimiter");
const ambiguous = "trade_id,gross,fees,note;unit\nA,2,1,usd\n";
const resolved = inspectColumns(ambiguous, { delimiter: "," });
assert.equal(compareRuns(canonical, ambiguous, { columns: { candidate: resolved } }).candidate.net, 100);
rejects(() => inspectColumns(canonical, { delimiter: "|" }), "delimiter");
rejects(() => inspectColumns(null), "empty");
rejects(() => inspectColumns("\uFEFF\n"), "empty");
rejects(() => inspectColumns("x".repeat(1_000_001)), "tooLarge");
rejects(() => inspectColumns("\ntrade_id,trade_id,gross,fees\n"), "header", 2);
rejects(() => inspectColumns("trade_id,gross,fees, \n"), "header", 1);
rejects(() => inspectColumns('"trade_id;gross;fees\n'), "syntax", 1);

function configured(input, mapping, delimiter = ";") {
  return () => compareRuns(canonical, input, { columns: { candidate: { delimiter, mapping } } });
}
for (const mapping of [null, {}, { ...config.mapping, trade_id: "missing" }, { ...config.mapping, gross: "" },
  { ...config.mapping, fees: "Before costs" }, { ...config.mapping, kept: "Reference" }]) {
  rejects(configured(explicit, mapping), "mapping", 1, "candidate");
}
rejects(configured(custom, { ...columns.mapping, kept: "" }, "\t"), "mapping", 2, "candidate");
const ambiguousKept = "trade_id;gross;fees;included;포함\nA;1;0;0;0\n";
const bothKept = inspectColumns(ambiguousKept);
assert.equal(bothKept.requiresKept, true);
assert.equal(bothKept.mapping.kept, "");
rejects(configured(ambiguousKept, bothKept.mapping), "mapping", 1, "candidate");
bothKept.mapping.kept = "included";
assert.equal(compareRuns(canonical, ambiguousKept, { columns: { candidate: bothKept } }).candidate.count, 0);

const mappedHeader = "Reference;Before costs;Charge;Enabled\n";
rejects(configured(mappedHeader + "001;1;0;1\n001;1;0;0", config.mapping), "duplicateId", 3, "candidate");
rejects(configured(mappedHeader + "001 ;1;0;1", config.mapping), "tradeId", 2, "candidate");
rejects(configured(mappedHeader + "001;1;0;yes", config.mapping), "kept", 2, "candidate");
for (const value of ["1,25", "1.001", "1e2", " 2", "1000000001"]) {
  rejects(configured(mappedHeader + "001;" + value + ";0;1", config.mapping), "gross", 2, "candidate");
}
rejects(configured(mappedHeader + "001;1;-1;1", config.mapping), "fees", 2, "candidate");
rejects(configured(mappedHeader + "001;1;0", config.mapping), "shape", 2, "candidate");
rejects(configured(mappedHeader + '"a\nb";1;0;1\n001;bad;0;1', config.mapping), "gross", 4, "candidate");
const limit = mappedHeader + Array.from({ length: 10_000 }, (_, i) => i + ";1;0;1\n").join("");
assert.equal(configured(limit, config.mapping)().candidate.count, 10_000);
rejects(configured(limit + "last;1;0;1", config.mapping), "tooMany", 10_002, "candidate");
assert.equal(configured(mappedHeader, config.mapping)().candidate.count, 0);

rejects(() => compareRuns(canonical, explicit), "header", 1, "candidate");
assert.equal(review("gross,fees,kept\n1,0,1").kept.net, 100);
console.log("Column import passed for bilingual mapping, independent delimiters, exact IDs, exclusions, strict amounts, line diagnostics and limits.");
