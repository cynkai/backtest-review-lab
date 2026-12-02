import assert from "node:assert/strict";
import "../docs/ledger-core.js";

const { inspectColumns, compareRuns, review, headerLineOptions, headerOffset, cellValue, replaceCell } = globalThis.LEDGER_AUDIT;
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

const oneLine = "\uFEFFtrade_id,gross,fees";
assert.deepEqual(inspectColumns(oneLine, { headerLine: 0 }), inspectColumns(oneLine));
assert.deepEqual(inspectColumns(oneLine, { headerLine: 1 }), { ...inspectColumns(oneLine), headerLine: 1 });
assert.equal(headerOffset(oneLine, 1), 0);
assert.deepEqual(headerLineOptions(oneLine), [{ line: 1, preview: "trade_id,gross,fees" }]);
assert.deepEqual(headerLineOptions("\uFEFF\r\n    \r\t\n"), []);
const boundaryText = "\n".repeat(48) + "x".repeat(78) + "📈item\r\n" + oneLine.slice(1) + "\rsecret";
assert.deepEqual(headerLineOptions(boundaryText), [
  { line: 49, preview: "x".repeat(78) + "…" }, { line: 50, preview: "trade_id,gross,fees" }
]);
assert.equal(headerOffset(boundaryText), 0);
assert.equal(headerOffset(boundaryText, 50), boundaryText.indexOf("trade_id"));
assert.deepEqual(inspectColumns(boundaryText, { headerLine: 50 }).headers, ["trade_id", "gross", "fees"]);
for (const invalid of [-1, 51, 1.5, NaN, Infinity, "", "2", null, false]) {
  rejects(() => inspectColumns(canonical, { headerLine: invalid }), "headerLine");
}
for (const [input, line] of [["", 1], ["\uFEFF\rgross", 1], ["abc\n", 2], ["abc", 2], ["a\r\n   \rheader", 2]]) {
  rejects(() => inspectColumns(input, { headerLine: line }), "headerLine", line);
  rejects(() => compareRuns(canonical, input, { columns: { candidate: { headerLine: line } } }), "headerLine", line, "candidate");
}
rejects(() => headerLineOptions("x".repeat(1_000_001)), "tooLarge");
rejects(() => headerOffset("x".repeat(1_000_001), 1), "tooLarge");

const titled = "Private report\nsep=;\ntrade_id,gross,fees\n001,10,1";
assert.deepEqual(inspectColumns(titled).headers, ["Private report"]);
rejects(() => compareRuns(titled, canonical), "header", 1, "baseline");
rejects(() => review("Private report\ngross,fees,kept\n1,0,1", { headerLine: 2 }), "header", 1);
const titleColumns = inspectColumns(titled, { headerLine: 3 });
assert.equal(titleColumns.delimiter, ",");
assert.equal(compareRuns(canonical, titled, { columns: { candidate: titleColumns } }).candidate.net, 900);
rejects(() => inspectColumns("sep=;\ntrade_id;gross;fees"), "header", 1);
const ambiguousTitle = "Private report\r\ntrade_id,gross,fees;memo";
rejects(() => inspectColumns(ambiguousTitle, { headerLine: 2 }), "delimiter", 2);
assert.deepEqual(inspectColumns(ambiguousTitle, { headerLine: 2, delimiter: "," }).headers, ["trade_id", "gross", "fees;memo"]);

for (const eol of ["\n", "\r\n", "\r"]) {
  const prefixed = ['\uFEFFprivate;"', "", "sep=,", 'trade_id;"gross";fees;"extra', 'header"', '"001',
    'part""two";12;1;ignored', "plain;1;0;ignored"].join(eol);
  const selected = inspectColumns(prefixed, { headerLine: 4 });
  assert.deepEqual(selected.headers, ["trade_id", "gross", "fees", "extra" + eol + "header"]);
  assert.equal(selected.delimiter, ";");
  const result = compareRuns(canonical, prefixed, { columns: { candidate: selected }, includeTrades: true });
  assert.equal(result.candidate.net, 1200);
  assert.ok(result.trades.some(trade => trade.id === "001" + eol + 'part"two' && trade.kind === "added"));
  const failed = prefixed + eol + "invalid;bad;0;ignored";
  rejects(() => compareRuns(failed, canonical, { columns: { baseline: selected } }), "gross", 9, "baseline");
  rejects(() => compareRuns(canonical, prefixed + eol + "plain;2;0;ignored", { columns: { candidate: selected } }),
    "duplicateId", 9, "candidate");
}
rejects(() => compareRuns(canonical, 'trade_id,gross,fees\n"one\rtwo",1,0\nnext,bad,0'), "gross", 4, "candidate");
assert.equal(compareRuns(canonical, "Report\rtrade_id;gross;fees", {
  columns: { candidate: inspectColumns("Report\rtrade_id;gross;fees", { headerLine: 2 }) }
}).candidate.count, 0);
rejects(() => inspectColumns("trade_id,gross,fees;note\n"), "delimiter");
const ambiguous = "trade_id,gross,fees,note;unit\nA,2,1,usd\n";
const resolved = inspectColumns(ambiguous, { delimiter: "," });
assert.equal(compareRuns(canonical, ambiguous, { columns: { candidate: resolved } }).candidate.net, 100);
rejects(() => inspectColumns(canonical, { delimiter: "|" }), "delimiter");
rejects(() => inspectColumns(null), "empty");
rejects(() => inspectColumns("\uFEFF\n"), "empty");
rejects(() => inspectColumns("x".repeat(1_000_001)), "tooLarge");
rejects(() => inspectColumns("\ntrade_id,trade_id,gross,fees\n"), "header", 2);
// Mapping uses named headers, but values, row widths and repair spans use source positions.
const indexed = ',trade_id, ,gross,fees,""\n0,001,private,10,1,\n1,1,other,-2,0.25,tail';
const indexedColumns = inspectColumns(indexed);
assert.deepEqual(indexedColumns, inspectColumns(canonical));
const indexedOptions = { columns: { candidate: indexedColumns }, includeTrades: true };
assert.deepEqual(compareRuns(canonical, indexed, indexedOptions), compareRuns(canonical, canonical, { includeTrades: true }));
rejects(() => compareRuns(canonical, indexed.replace("0.25,tail", "0.25"), indexedOptions), "shape", 3, "candidate");
rejects(() => inspectColumns(",trade_id,gross,fees,fees"), "header", 1);
rejects(() => inspectColumns(",gross,fees"), "header", 1);
const missingId = ",ticker,gross,fees\n0,001,2,1";
rejects(() => compareRuns(canonical, missingId, { columns: { candidate: inspectColumns(missingId) } }), "mapping", 1, "candidate");
rejects(() => inspectColumns(indexed, { mapping: { ...indexedColumns.mapping, trade_id: " " } }), "mapping", 1);
const indexedError = indexed.replace("other,-2", "other,bad");
assert.throws(() => compareRuns(canonical, indexedError, indexedOptions), error =>
  error.code === "gross" && error.line === 3 && cellValue(indexedError, error.cell) === "bad" &&
  replaceCell(indexedError, error.cell, "-2", ",") === indexed);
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

const commaCsv = 'trade_id,gross,fees,note\n"1,234","-1,234.50","1,000","4,500"\n1234,0.01,0,ignored\n';
const plainCsv = "trade_id;gross;fees\n1,234;-1234.50;1000\n1234;0.01;0\n";
const plainColumns = inspectColumns(plainCsv);
const groupedColumns = inspectColumns(commaCsv, { amountFormat: "grouped" });
assert.equal(groupedColumns.amountFormat, "grouped");
assert.deepEqual(inspectColumns(commaCsv, { amountFormat: "plain" }), inspectColumns(commaCsv));
assert.deepEqual(inspectColumns(commaCsv, groupedColumns), groupedColumns);
const sameAmounts = compareRuns(commaCsv, plainCsv, {
  columns: { baseline: groupedColumns, candidate: plainColumns }, includeTrades: true
});
assert.deepEqual(sameAmounts.baseline, sameAmounts.candidate);
assert.equal(sameAmounts.baseline.net, -223449);
assert.deepEqual(sameAmounts.attribution.matched, { count: 2, impact: 0 });
assert.deepEqual(sameAmounts.trades, []);
rejects(() => compareRuns(commaCsv, commaCsv, { columns: { candidate: groupedColumns } }),
  "groupedAmount", 2, "baseline");
rejects(() => compareRuns(commaCsv, commaCsv, { columns: { baseline: groupedColumns } }),
  "groupedAmount", 2, "candidate");
rejects(() => compareRuns(canonical, 'trade_id,gross,fees\nA,1,234,0',
  { columns: { candidate: groupedColumns } }), "shape", 2, "candidate");
rejects(() => inspectColumns(commaCsv, { amountFormat: "auto" }), "amountFormat");
rejects(() => compareRuns(canonical, commaCsv, { columns: { candidate: { ...groupedColumns, amountFormat: null } } }),
  "amountFormat", undefined, "candidate");

const amountHeader = "trade_id;gross;fees\n";
function compareAmount(gross, fees, amountFormat) {
  const options = inspectColumns(amountHeader, { amountFormat });
  return compareRuns(canonical, amountHeader + "A;" + gross + ";" + fees, { columns: { candidate: options } });
}
assert.equal(compareAmount("1,000,000,000.00", "999,999,999.99", "grouped").candidate.net, 1);
assert.equal(compareAmount("-123,456.7", "8,765.4", "grouped").candidate.net, -13222210);
assert.equal(compareAmount("00012.34", "000.01", "grouped").candidate.net, 1233);
for (const format of ["plain", "grouped"]) {
  for (const value of ["0,123", "01,234", "000,123", "1234,567", "1,00", "12,34,567", "1,,000",
    "1.234,56", "1,234.567", "1,234.", "1,234e0", "$1,234", "+1,234", " 1,234", "1 234", "1,234 "]) {
    rejects(() => compareAmount(value, "0", format), "gross", 2, "candidate");
    rejects(() => compareAmount("0", value, format), "fees", 2, "candidate");
  }
  rejects(() => compareAmount("1,000,000,000.01", "0", format), "gross", 2, "candidate");
  rejects(() => compareAmount("0", "1,000,000,001", format), "fees", 2, "candidate");
  rejects(() => compareAmount("0", "-1,000", format), "fees", 2, "candidate");
}
rejects(() => compareAmount("0", "9,876.5", "plain"), "groupedAmount", 2, "candidate");
const multiline = 'trade_id,gross,fees\n"multi\nline",0,0\nprivate-trade-id,"12,345",0';
assert.throws(() => compareRuns(canonical, multiline), error =>
  error.code === "groupedAmount" && error.side === "candidate" && error.line === 4 &&
  error.message.includes("this ledger") && !error.message.includes("12,345") && !error.message.includes("private-trade-id"));
rejects(() => review('gross,fees,kept\n"1,234",0,1'), "gross", 2);
rejects(() => review('gross,fees,kept\n0,"1,234",1'), "fees", 2);

rejects(() => compareRuns(canonical, explicit), "header", 1, "candidate");
assert.equal(review("gross,fees,kept\n1,0,1").kept.net, 100);
function cellFailure(text, options) {
  let failure;
  try {
    compareRuns(canonical, text, { columns: { candidate: options } });
  } catch (error) {
    failure = error;
  }
  assert.ok(failure, "the malformed ledger must fail");
  return failure;
}

for (const delimiter of [",", ";", "\t"]) {
  for (const newline of ["\n", "\r\n", "\r"]) {
    const header = ["trade_id", "gross", "fees", "kept", "note"].join(delimiter);
    const prefix = '\ufeffReport "title' + newline + newline + header + newline
      + ['"PRIVATE_😀' + newline + 'first"', "8", "1", "0", "untouched"].join(delimiter) + newline;
    const validRow = ["PRIVATE_second", "12", "2", "1", "tail"];
    for (const [code, field, column, raw, decoded, repaired] of [
      ["gross", "gross", 1, '"bad""amount"', 'bad"amount', "12"],
      ["fees", "fees", 2, "-2", "-2", "2"],
      ["kept", "kept", 3, "yes", "yes", "1"],
      ["tradeId", "trade_id", 0, "", "", 'PRIVATE_new"😀' + delimiter + newline + "id"],
      ["duplicateId", "trade_id", 0, '"PRIVATE_😀' + newline + 'first"', "PRIVATE_😀" + newline + "first", "PRIVATE_unique"]
    ]) {
      const row = [...validRow];
      row[column] = raw;
      const text = prefix + row.join(delimiter) + newline;
      const options = inspectColumns(text, { headerLine: 3 });
      const failure = cellFailure(text, options);
      const start = prefix.length + row.slice(0, column).reduce((size, cell) => size + cell.length + delimiter.length, 0);
      assert.equal(failure.code, code);
      assert.equal(failure.line, 6);
      assert.equal(failure.side, "candidate");
      assert.deepEqual(failure.cell, { field, start, end: start + raw.length });
      assert.equal(cellValue(text, failure.cell), decoded);
      assert.doesNotMatch(failure.message + JSON.stringify(failure), /PRIVATE_|bad|amount.*amount/);
      assert.equal(failure.firstLine, code === "duplicateId" ? 4 : undefined);
      const updated = replaceCell(text, failure.cell, repaired, delimiter);
      assert.equal(updated.slice(0, start), text.slice(0, start));
      assert.equal(updated.slice(updated.length - (text.length - failure.cell.end)), text.slice(failure.cell.end));
      const comparison = compareRuns(canonical, updated, { columns: { candidate: options }, includeTrades: true });
      assert.equal(comparison.candidate.net, 1000);
      assert.equal(comparison.candidate.count, 1);
      if (field === "trade_id") assert.equal(comparison.trades.find(trade => trade.candidateNet !== null).id, repaired);
      if (raw.startsWith('"')) assert.equal(updated[start], '"');
    }
  }
}

for (const [text, code] of [
  ["trade_id,gross,fees\nA,1", "shape"],
  ['trade_id,gross,fees\nA,"bad,1', "syntax"],
  ['trade_id,gross,fees\nA,"1,234",1', "groupedAmount"]
]) {
  const failure = cellFailure(text);
  assert.equal(failure.code, code);
  assert.equal(failure.cell, undefined);
}
assert.throws(() => review("gross,fees,kept\nbad,0,1"), error => error.code === "gross" && error.cell === undefined);
for (const ending of ["", "\n", "\r\n"]) {
  const text = "trade_id,gross,fees\nA,1," + ending;
  const failure = cellFailure(text);
  assert.deepEqual(failure.cell, { field: "fees", start: text.length - ending.length, end: text.length - ending.length });
  assert.equal(cellValue(text, failure.cell), "");
  assert.equal(replaceCell(text, failure.cell, "0", ","), "trade_id,gross,fees\nA,1,0" + ending);
  const quoted = 'trade_id,gross,fees\nA,1,"bad"' + ending;
  const quotedFailure = cellFailure(quoted);
  assert.equal(cellValue(quoted, quotedFailure.cell), "bad");
  assert.equal(replaceCell(quoted, quotedFailure.cell, "0", ","), 'trade_id,gross,fees\nA,1,"0"' + ending);
}
const oneBadCell = "trade_id,gross,fees\nA,bad,0";
const badCell = cellFailure(oneBadCell).cell;
assert.equal(replaceCell(oneBadCell, badCell, "7", ","), "trade_id,gross,fees\nA,7,0");
assert.throws(() => replaceCell(oneBadCell, badCell, '"'.repeat(500_000), ","), error => error.code === "tooLarge");
assert.throws(() => replaceCell(oneBadCell, badCell, "1".repeat(1_000_001), ","), error => error.code === "tooLarge");
assert.throws(() => cellValue(oneBadCell, { ...badCell, start: -1 }), error => error.code === "cell");
assert.throws(() => replaceCell(oneBadCell, badCell, 7, ","), error => error.code === "cell");
assert.throws(() => replaceCell(oneBadCell, badCell, "7", "|"), error => error.code === "delimiter");
console.log("Local cell repair passed for all editable errors, exact source spans, first duplicate lines, multiline IDs, quoting, delimiters, physical newlines, unchanged surrounding text and size limits.");

console.log("Column import passed for explicit header lines, bilingual mapping, independent delimiters, exact IDs, strict amounts, line diagnostics and limits.");
