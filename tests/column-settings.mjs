import assert from "node:assert/strict";
import "../docs/ledger-core.js";
import "../docs/column-settings.js";

const { inspectColumns, compareRuns } = globalThis.LEDGER_AUDIT;
const { maxBytes, stringify, parse, resolve } = globalThis.COLUMN_SETTINGS;
const baselineText = '" 거래 ID ";"수익;전";"요금";unused-private-header\nprivate-ledger-id;12;1;private-note\n';
const baseline = inspectColumns(baselineText);
baseline.mapping = { trade_id: " 거래 ID ", gross: "수익;전", fees: "요금", kept: "" };
const candidateText = "Trade ID\tGross P&L\tCommission\tIncluded\tprivate-metadata\nprivate-ledger-id\t15\t1\t1\tprivate-value\n";
const candidate = inspectColumns(candidateText);
const expected = {
  version: 1,
  baseline: { delimiter: ";", mapping: { trade_id: " 거래 ID ", gross: "수익;전", fees: "요금", kept: "" } },
  candidate: { delimiter: "\t", mapping: { trade_id: "Trade ID", gross: "Gross P&L", fees: "Commission", kept: "Included" } }
};

// Given inspected columns with unrelated private state, when serialized, only selected definitions survive.
const serialized = stringify({ ...baseline, text: baselineText, filename: "private-ledger.csv", amounts: [999999],
  results: { net: 999999 }, mapping: { ...baseline.mapping, hidden: "private-secret" } }, candidate);
assert.deepEqual(JSON.parse(serialized), expected);
for (const secret of ["unused-private-header", "private-ledger-id", "private-note", "private-metadata",
  "private-value", "private-ledger.csv", "999999", "private-secret"]) {
  assert.equal(serialized.includes(secret), false, secret);
}
assert.deepEqual(parse(serialized), expected);
assert.equal(serialized, JSON.stringify(expected, null, 2) + "\n");
assert.equal(stringify({ ...baseline, amountFormat: "plain" }, { ...candidate, amountFormat: "plain" }), serialized);

// Given the saved definitions, when resolved against reordered headers, both independent delimiters remain authoritative.
const reorderedBaseline = 'extra;요금;" 거래 ID ";"수익;전"\nignored;1;private-ledger-id;12\n';
const reorderedCandidate = "Included\tCommission\textra\tGross P&L\tTrade ID\n1\t1\tignored\t15\tprivate-ledger-id\n";
const resolved = {
  baseline: resolve(reorderedBaseline, expected.baseline, "baseline"),
  candidate: resolve(reorderedCandidate, expected.candidate, "candidate")
};
assert.deepEqual(resolved.baseline.mapping, expected.baseline.mapping);
assert.deepEqual(resolved.baseline.headers, ["extra", "요금", " 거래 ID ", "수익;전"]);
assert.equal(resolved.candidate.delimiter, "\t");
assert.equal(resolved.candidate.requiresKept, true);
assert.equal(compareRuns(reorderedBaseline, reorderedCandidate, { columns: resolved }).netDelta, 300);

function rejects(fn, code = "columnSettings", side) {
  assert.throws(fn, error => {
    assert.equal(error.code, code);
    assert.equal(error.side, side);
    assert.equal(error.line, undefined);
    assert.equal(error.message.includes("private"), false);
    return true;
  });
}

const groupedCandidate = { ...candidate, amountFormat: "grouped", text: candidateText, filename: "private-ledger.csv" };
const expectedV2 = {
  version: 2,
  baseline: { ...expected.baseline, amountFormat: "plain" },
  candidate: { ...expected.candidate, amountFormat: "grouped" }
};
assert.deepEqual(JSON.parse(stringify(baseline, groupedCandidate)), expectedV2);
assert.deepEqual(parse(stringify(baseline, groupedCandidate)), expectedV2);
const regroupedCandidate = reorderedCandidate.replace("\t15\t", "\t1,500.50\t");
const v2Columns = {
  baseline: resolve(reorderedBaseline, expectedV2.baseline, "baseline"),
  candidate: resolve(regroupedCandidate, expectedV2.candidate, "candidate")
};
assert.deepEqual(v2Columns.baseline, resolved.baseline);
assert.equal(v2Columns.candidate.amountFormat, "grouped");
assert.equal(compareRuns(reorderedBaseline, regroupedCandidate, { columns: v2Columns }).netDelta, 148850);
assert.deepEqual(parse(stringify(v2Columns.baseline, v2Columns.candidate)), expectedV2);
assert.equal(parse(stringify(groupedCandidate, baseline)).baseline.amountFormat, "grouped");
assert.deepEqual(parse(stringify(groupedCandidate, groupedCandidate)).candidate, expectedV2.candidate);
assert.equal(stringify({ ...baseline, headerLine: 0 }, candidate), serialized);
assert.equal(stringify(baseline, { ...groupedCandidate, headerLine: 0 }), JSON.stringify(expectedV2, null, 2) + "\n");
assert.deepEqual(parse(JSON.stringify({ ...expectedV2, candidate: { ...expected.candidate, amountFormat: "plain" } })),
  { ...expectedV2, candidate: { ...expected.candidate, amountFormat: "plain" } });
for (const invalidFormat of [null, "", "auto", false, 1, ["grouped"]]) {
  rejects(() => parse(JSON.stringify({ ...expectedV2, candidate: { ...expected.candidate, amountFormat: invalidFormat } })));
  rejects(() => stringify({ ...baseline, amountFormat: invalidFormat }, candidate));
  rejects(() => resolve(candidateText, { ...expected.candidate, amountFormat: invalidFormat }, "candidate"),
    "columnSettings", "candidate");
}
for (const invalid of [{ ...expectedV2, version: 3 }, { ...expectedV2, version: 1 },
  { ...expected, baseline: expectedV2.baseline }, { ...expectedV2, baseline: expected.baseline },
  { ...expectedV2, candidate: expected.candidate }, { ...expectedV2, candidate: { ...expectedV2.candidate, extra: true } }]) {
  rejects(() => parse(JSON.stringify(invalid)));
}

const expectedV3 = {
  version: 3,
  baseline: { ...expectedV2.baseline, headerLine: 3 },
  candidate: { ...expectedV2.candidate, headerLine: 0 }
};
const savedLines = stringify({ ...baseline, headerLine: 3, preview: "private-preview", filename: "private-path" }, groupedCandidate);
assert.equal(savedLines, JSON.stringify(expectedV3, null, 2) + "\n");
assert.deepEqual(parse(savedLines), expectedV3);
assert.deepEqual(parse(stringify(baseline, { ...candidate, headerLine: 1 })), {
  version: 3, baseline: { ...expected.baseline, amountFormat: "plain", headerLine: 0 },
  candidate: { ...expected.candidate, amountFormat: "plain", headerLine: 1 }
});
const withPreamble = 'private title with "quote\r\n\r\n' + reorderedBaseline;
const v3Columns = {
  baseline: resolve(withPreamble, expectedV3.baseline, "baseline"),
  candidate: resolve(regroupedCandidate, expectedV3.candidate, "candidate")
};
assert.deepEqual(v3Columns.baseline, { ...v2Columns.baseline, headerLine: 3 });
assert.deepEqual(v3Columns.candidate, v2Columns.candidate);
assert.equal(compareRuns(withPreamble, regroupedCandidate, { columns: v3Columns }).netDelta, 148850);
assert.equal(stringify(v3Columns.baseline, v3Columns.candidate), savedLines);
for (const moved of [withPreamble.slice(withPreamble.indexOf("\r\n") + 2), "\n" + withPreamble,
  withPreamble.replace("요금", "수수료"), withPreamble.replace("요금", "요금;요금"), "short file"]) {
  rejects(() => resolve(moved, expectedV3.baseline, "baseline"), "columnSettingsMismatch", "baseline");
}
for (const badLine of [-1, 51, 2.5, "3", null, false, [], {}]) {
  rejects(() => parse(JSON.stringify({ ...expectedV3, baseline: { ...expectedV3.baseline, headerLine: badLine } })));
  rejects(() => stringify({ ...baseline, headerLine: badLine }, candidate));
  rejects(() => resolve(withPreamble, { ...expectedV3.baseline, headerLine: badLine }, "baseline"), "columnSettings", "baseline");
}
for (const badSettings of [{ ...expectedV3, version: 2 }, { ...expectedV3, candidate: expectedV2.candidate },
  { ...expectedV3, candidate: { ...expected.candidate, headerLine: 3 } },
  { ...expectedV3, candidate: { ...expectedV3.candidate, amountFormat: "auto" } },
  { ...expectedV3, baseline: { ...expectedV3.baseline, preview: "private-preview" } }]) {
  rejects(() => parse(JSON.stringify(badSettings)));
}
assert.equal(parse(stringify({ ...baseline, headerLine: 50 }, { ...candidate, headerLine: 50 })).candidate.headerLine, 50);

// Given malformed or unsupported input, when parsed, only a stable settings error is exposed.
for (const value of [null, 1, [], {}, { ...expected, version: 2 }, { ...expected, version: "1" },
  { ...expected, data: "private-secret" }, { baseline: expected.baseline, candidate: expected.candidate },
  { ...expected, baseline: null }, { ...expected, baseline: [] },
  { ...expected, baseline: { ...expected.baseline, headers: ["private-secret"] } },
  { ...expected, baseline: { ...expected.baseline, delimiter: "auto" } },
  { ...expected, baseline: { ...expected.baseline, delimiter: "tab" } },
  { ...expected, baseline: { ...expected.baseline, mapping: { ...expected.baseline.mapping, unknown: "private-secret" } } }]) {
  rejects(() => parse(JSON.stringify(value)));
}
for (const text of [undefined, null, {}, "", "{private-secret", serialized + "private-secret"]) {
  rejects(() => parse(text));
}
for (const mapping of [null, {}, { ...expected.baseline.mapping, gross: "" },
  { ...expected.baseline.mapping, trade_id: "  " }, { ...expected.baseline.mapping, fees: 1 },
  { ...expected.baseline.mapping, kept: " " }, { ...expected.baseline.mapping, gross: "요금" },
  { ...expected.baseline.mapping, kept: " 거래 ID " }]) {
  rejects(() => parse(JSON.stringify({ ...expected, baseline: { ...expected.baseline, mapping } })));
  rejects(() => stringify({ ...baseline, mapping }, candidate));
}
rejects(() => stringify({ ...baseline, delimiter: "auto" }, candidate));
rejects(() => stringify(null, candidate));

const blankMetadataHeader = baselineText.replace("unused-private-header", " ");
const blankMetadataColumns = resolve(blankMetadataHeader, expected.baseline, "baseline");
assert.deepEqual(blankMetadataColumns.headers, [" 거래 ID ", "수익;전", "요금"]);
assert.equal(stringify(blankMetadataColumns, candidate), serialized);

// Given changed headers, when applying an old mapping, no automatic alias fallback can replace explicit choices.
for (const csv of ['"거래 ID";"수익;전";요금\n', '" 거래 ID ";gross;요금\n',
  '" 거래 ID ";"수익;전";요금;요금\n',
  '" 거래 ID ","수익;전",요금\n', '"private-broken-header\n', ""]) {
  rejects(() => resolve(csv, expected.baseline, "baseline"), "columnSettingsMismatch", "baseline");
}
for (const alias of ["kept", "included", "포함", "포함여부", "포함 여부", " Included "]) {
  const changed = '" 거래 ID ";"수익;전";요금;' + alias + "\n";
  rejects(() => resolve(changed, expected.baseline, "baseline"), "columnSettingsMismatch", "baseline");
}
rejects(() => resolve("Trade ID\tGross P&L\tCommission\tincluded\n", expected.candidate, "candidate"),
  "columnSettingsMismatch", "candidate");
rejects(() => resolve(baselineText, { ...expected.baseline, delimiter: "auto" }, "baseline"), "columnSettings", "baseline");

// Given exact-size and multibyte files, when parsed, the bound is UTF-8 bytes rather than JavaScript characters.
const compact = JSON.stringify(expected);
const byteLength = new TextEncoder().encode(compact).byteLength;
const exactSize = compact + " ".repeat(maxBytes - byteLength);
assert.deepEqual(parse(exactSize), expected);
rejects(() => parse(exactSize + " "), "columnSettingsSize");
const unicode = JSON.stringify({ ...expected, baseline: { ...expected.baseline,
  mapping: { ...expected.baseline.mapping, gross: "한".repeat(23_000) } } });
assert.ok(unicode.length < maxBytes);
rejects(() => parse(unicode), "columnSettingsSize");
rejects(() => stringify({ ...baseline, mapping: { ...baseline.mapping, gross: "한".repeat(23_000) } }, candidate), "columnSettingsSize");

// Given punctuation, quotes, newline and Unicode in exact selected headers, serialization does not normalize them.
const unusual = { delimiter: ",", mapping: { trade_id: " ID ", gross: '수익"\n전', fees: "요금\t;", kept: "✅" } };
assert.deepEqual(parse(stringify(unusual, unusual)).baseline, unusual);
assert.deepEqual(resolve('" ID ","수익""\n전","요금\t;",✅\n', unusual, "baseline").mapping, unusual.mapping);
console.log("Column settings passed for v1/v2 compatibility, v3 header lines, privacy, exact names, reordered metadata, stale mappings and UTF-8 size bounds.");
