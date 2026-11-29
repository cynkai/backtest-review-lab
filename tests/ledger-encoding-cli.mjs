import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../scripts/audit-ledger.mjs", import.meta.url));
const folder = mkdtempSync(join(tmpdir(), "ledger-encoding-"));
const baseline = join(folder, "private-base.csv");
const candidate = join(folder, "private-candidate.csv");
const json = ["--format", "json"];
const optIn = "--allow-cp949";
const singlePrefix = "gross,fees,kept,note\r\n3.50,0.25,1,private-";
const runPrefix = "trade_id,gross,fees\r\nprivate-";
const baseRow = ",3.50,0.25\r\n";
const candidateRow = ",-1.00,0.50\r\n";

function cp949(prefix, suffix) {
  // 갂 is a CP949 extension character (0x81 0x41).
  return Buffer.concat([Buffer.from(prefix), Buffer.from([0x81, 0x41]), Buffer.from(suffix)]);
}

function utf16(text, bigEndian) {
  const bytes = Buffer.from("\uFEFF" + text, "utf16le");
  return bigEndian ? bytes.swap16() : bytes;
}

function invoke(args, input) {
  const run = spawnSync(process.execPath, [cli, ...args], { input, encoding: "utf8", timeout: 5000 });
  if (run.error) throw run.error;
  assert.doesNotMatch(run.stdout + run.stderr, /private-|갂/);
  return run;
}

function report(args, input) {
  const run = invoke([...json, ...args], input);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stderr, "");
  return JSON.parse(run.stdout);
}

function rejects(args, input, pattern, status = 1) {
  const run = invoke(args, input);
  assert.equal(run.status, status);
  assert.equal(run.stdout, "");
  assert.match(run.stderr, pattern);
}

try {
  // Given the exact downloadable CP949 and UTF-16 examples, without conversion.
  const downloadBase = fileURLToPath(new URL("../docs/examples/korean-baseline.csv", import.meta.url));
  const downloadCandidate = fileURLToPath(new URL("../docs/examples/korean-revision.txt", import.meta.url));
  const publishedDiff = {
    baseline: { count: 2, wins: 2, gross: 4200, fees: 300, net: 3900, drawdown: 0 },
    candidate: { count: 2, wins: 1, gross: 3800, fees: 400, net: 3400, drawdown: 500 },
    netDelta: -500,
    attribution: { added: { count: 1, impact: -500 }, removed: { count: 1, impact: -1100 }, matched: { count: 1, impact: 1100 } }
  };
  // When using paths, renamed copies, or either stdin side, then totals agree.
  assert.deepEqual(report([optIn, downloadBase, "--compare", downloadCandidate]), publishedDiff);
  writeFileSync(baseline, readFileSync(downloadBase));
  writeFileSync(candidate, readFileSync(downloadCandidate));
  assert.deepEqual(report([optIn, baseline, "--compare", candidate]), publishedDiff);
  assert.deepEqual(report([optIn, "-", "--compare", candidate], readFileSync(downloadBase)), publishedDiff);
  assert.deepEqual(report([optIn, baseline, "--compare", "-"], readFileSync(downloadCandidate)), publishedDiff);
  rejects([baseline, "--compare", candidate], undefined, /Baseline.*--allow-cp949/);

  const baseTotals = { count: 1, wins: 1, gross: 350, fees: 25, net: 325, drawdown: 0 };
  const expectedAudit = { trades: 1, all: baseTotals, kept: baseTotals, missedGains: 0, avoidedLosses: 0 };
  const expectedDiff = {
    baseline: baseTotals,
    candidate: { count: 1, wins: 0, gross: -100, fees: 50, net: -150, drawdown: 150 },
    netDelta: -475,
    attribution: {
      matched: { count: 1, impact: -475 }, added: { count: 0, impact: 0 }, removed: { count: 0, impact: 0 }
    }
  };
  const koreanAudit = cp949(singlePrefix, "\r\n");
  writeFileSync(baseline, koreanAudit);
  rejects([baseline], undefined, /--allow-cp949/);
  rejects(["-"], koreanAudit, /--allow-cp949/);
  assert.deepEqual(report([optIn, baseline]), expectedAudit);
  assert.deepEqual(report([optIn, "-"], koreanAudit), expectedAudit);
  for (const bigEndian of [true, false]) {
    const unicodeAudit = utf16(singlePrefix + "갂\r\n", bigEndian);
    writeFileSync(baseline, unicodeAudit);
    assert.deepEqual(report([baseline]), expectedAudit);
    assert.deepEqual(report(["-"], unicodeAudit), expectedAudit);
  }

  const baseText = runPrefix + "갂" + baseRow;
  const cpCandidate = cp949(runPrefix, candidateRow);
  writeFileSync(baseline, utf16(baseText, true));
  writeFileSync(candidate, cpCandidate);
  rejects([baseline, "--compare", candidate], undefined, /Candidate.*--allow-cp949/);
  rejects(["-", "--compare", candidate], cp949(runPrefix, baseRow), /Baseline.*--allow-cp949/);
  assert.deepEqual(report([optIn, baseline, "--compare", candidate]), expectedDiff);
  assert.deepEqual(report([optIn, baseline, "--compare", "-"], cpCandidate), expectedDiff);
  assert.deepEqual(report([optIn, "-", "--compare", candidate], Buffer.from(baseText)), expectedDiff);
  const candidateText = runPrefix + "갂" + candidateRow;
  writeFileSync(candidate, utf16(candidateText, false));
  assert.deepEqual(report([baseline, "--compare", candidate]), expectedDiff);
  assert.deepEqual(report([optIn, "-", "--compare", candidate], cp949(runPrefix, baseRow)), expectedDiff);

  rejects([optIn, "-"], Buffer.from([0xff, 0xfe, 0x31]), /text.*UTF-8/);
  rejects([optIn, "-"], Buffer.from([0x81]), /text.*UTF-8/);
  rejects([optIn, "-"], Buffer.from([0x50, 0x4b, 0x03, 0x04]), /workbook/);
  rejects(["--allow-cp949=true", "-"], undefined, /allow-cp949/, 2);
  for (const lang of ["en", "ko"]) {
    const run = invoke(["--help", "--lang", lang]);
    assert.equal(run.status, 0);
    assert.match(run.stdout, /--allow-cp949/);
    assert.match(run.stdout, /--auto-columns/);
    assert.match(run.stdout, lang === "ko" ? /표준 입력/ : /standard input/);
  }
} finally {
  rmSync(folder, { recursive: true, force: true });
}

console.log("Ledger CLI passed for BOM-marked UTF-16, opt-in CP949, mixed-encoding comparisons, and stdin.");
