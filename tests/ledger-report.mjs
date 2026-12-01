import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import "../docs/ledger-core.js";
import "../docs/ledger-report.js";

const { compareRuns, review } = globalThis.LEDGER_AUDIT;
const { compareMarkdown, toMarkdown } = globalThis.LEDGER_REPORT;
const cli = fileURLToPath(new URL("../scripts/audit-ledger.mjs", import.meta.url));
const sample = fileURLToPath(new URL("../docs/sample-ledger.csv", import.meta.url));

function run(args, input, cwd) {
  const attempt = spawnSync(process.execPath, [cli, ...args], { cwd, input, encoding: "utf8", timeout: 5_000 });
  if (attempt.error) throw attempt.error;
  return attempt;
}

function rejects(args, input, message) {
  const result = run(args, input);
  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, message);
}

const example = review(readFileSync(sample, "utf8"));
const english = run([sample]);
assert.equal(english.status, 0);
assert.equal(english.stderr, "");
assert.equal(english.stdout, toMarkdown(example));
assert.match(english.stdout, /^# Trade ledger review\n/);
assert.match(english.stdout, /\| Win rate \| 60\.0% \| 66\.7% \|/);
assert.match(english.stdout, /\| Net P&L \| 22\.00 \| 5\.00 \|/);
assert.match(english.stdout, /\| Maximum drawdown \| 6\.00 \| 3\.00 \|/);
assert.match(english.stdout, /\| Gains given up \| 20\.00 \|/);
assert.match(english.stdout, /\| Losses avoided \| 3\.00 \|/);
assert.ok(english.stdout.endsWith("\n") && !english.stdout.endsWith("\n\n"));

const runHeader = "trade_id,gross,fees,kept\n";
const baseline = runHeader + "PRIVATE_BASE,101,1,1\n";
const revised = runHeader + "PRIVATE_REV,111,1,1\n";
const disjoint = compareRuns(baseline, revised + "PRIVATE_BASE,101,1,0\n");
for (const [language, notice] of [["en", "No trade IDs matched across the included trades."], ["ko", "비교에 포함된 거래 중 공통 거래 ID가 없습니다."]]) {
  const report = compareMarkdown(disjoint, language);
  assert.ok(report.includes(notice));
  assert.ok(!report.includes("PRIVATE_"));
  for (const [a, b] of [[baseline, revised + "PRIVATE_BASE,101,1,1\n"], [baseline, runHeader],
    [runHeader + "EXCLUDED,101,1,0\n", revised]]) {
    assert.ok(!compareMarkdown(compareRuns(a, b), language).includes(notice));
  }
}

const source = "gross,fees,kept,notes\r\n10.01,0,0,\"private order a\"\r\n-20,0,0,\"private order b\"\r\n";
const expected = {
  trades: 2,
  all: { count: 2, wins: 1, gross: -999, fees: 0, net: -999, drawdown: 2000 },
  kept: { count: 0, wins: 0, gross: 0, fees: 0, net: 0, drawdown: 0 },
  missedGains: 1001,
  avoidedLosses: 2000
};
const korean = run(["--lang", "ko", "-"], source);
assert.equal(korean.status, 0);
assert.equal(korean.stdout, toMarkdown(expected, "ko"));
assert.match(korean.stdout, /^# 거래 원장 검토\n/);
assert.match(korean.stdout, /\| 승률 \| 50\.0% \| — \|/);
assert.match(korean.stdout, /\| 순손익 \| -9\.99 \| 0\.00 \|/);
assert.match(korean.stdout, /청산 순서/);
assert.ok(!korean.stdout.includes("private order"));
assert.ok(!korean.stdout.includes("gross,fees,kept"));

const json = run(["--format", "json", "-"], source);
assert.equal(json.status, 0);
assert.deepEqual(JSON.parse(json.stdout), expected);

const largeAmount = review("gross,fees,kept\n1000000000,0,1\n1000000000,0.01,1");
assert.match(toMarkdown(largeAmount), /\| Net P&L \| 1999999999\.99 \| 1999999999\.99 \|/);
assert.equal(toMarkdown({ ...example, curve: { all: [0, 2200], kept: [0, 500] } }), english.stdout);

const folder = mkdtempSync(join(tmpdir(), "backtest-report-"));
try {
  const privateFile = join(folder, "- personal ledger.csv");
  writeFileSync(privateFile, source);
  const fromFile = run(["--lang", "ko", "--", basename(privateFile)], undefined, folder);
  assert.equal(fromFile.status, 0);
  assert.equal(fromFile.stdout, korean.stdout);
  assert.ok(!fromFile.stdout.includes(basename(privateFile)));
  rejects([join(folder, "missing.csv")], undefined, /Could not read the CSV.*ENOENT/);
  const header = "gross,fees,kept,note\n0,0,1,";
  writeFileSync(privateFile, header + "a".repeat(1_000_000 - header.length));
  assert.equal(run([privateFile]).status, 0);
  writeFileSync(privateFile, header + "a".repeat(1_000_001 - header.length));
  rejects([privateFile], undefined, /1,000,000-byte limit/);
  rejects(["-"], header + "가".repeat(333_333), /1,000,000-byte limit/);
} finally {
  rmSync(folder, { recursive: true, force: true });
}

assert.match(run(["--help"]).stdout, /^Usage:/);
rejects([], undefined, /Provide one CSV file/);
rejects(["--format", "csv", sample], undefined, /Choose markdown or json/);
rejects(["--lang", "fr", sample], undefined, /Choose en or ko/);
rejects(["-"], Buffer.from([0xc3, 0x28]), /valid UTF-8/);
rejects(["--format", "json", "-"], "gross,fees,kept\n0,-1,1", /Line 2.*nonnegative/);

console.log("Ledger reports passed for shared Markdown, English and Korean, JSON, CSV files, and stdin.");
