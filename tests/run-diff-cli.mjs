import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import "../docs/ledger-core.js";
import "../docs/ledger-report.js";

const cli = fileURLToPath(new URL("../scripts/audit-ledger.mjs", import.meta.url));
const header = "trade_id,gross,fees\n";
const baselineCsv = header + "private-A,11,1\nprivate-B,21,1\nprivate-C,-4,1\nprivate-D,5,1\n";
const candidateCsv = header + "private-A,10,3\nprivate-C,-4,1\nprivate-D,5,1\nprivate-E,9,1\n";
const aggregate = {
  baseline: { count: 4, wins: 3, gross: 3_300, fees: 400, net: 2_900, drawdown: 500 },
  candidate: { count: 4, wins: 3, gross: 2_000, fees: 600, net: 1_400, drawdown: 500 },
  netDelta: -1_500,
  attribution: {
    added: { count: 1, impact: 800 },
    removed: { count: 1, impact: -2_000 },
    matched: { count: 3, impact: -300 }
  }
};
const folder = mkdtempSync(join(tmpdir(), "backtest-run-diff-"));
const baseline = join(folder, "private-base.csv");
const candidate = join(folder, "private-candidate.csv");

function invoke(args, input) {
  const result = spawnSync(process.execPath, [cli, ...args], { input, encoding: "utf8", timeout: 5000 });
  if (result.error) throw result.error;
  return result;
}

function output(args, input) {
  const result = invoke(args, input);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  assert.doesNotMatch(result.stdout, /private-/);
  return result.stdout;
}

function rejects(args, input, expected) {
  const result = invoke(args, input);
  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, expected);
  assert.doesNotMatch(result.stderr, /private-/);
}

try {
  writeFileSync(baseline, baselineCsv);
  writeFileSync(candidate, candidateCsv);
  assert.match(output(["--help"]), /--compare CANDIDATE/);
  const browserResult = globalThis.LEDGER_AUDIT.compareRuns(baselineCsv, candidateCsv, { includeTrades: true });
  for (const lang of ["en", "ko"]) {
    const report = output([baseline, "--compare", candidate, "--lang", lang]);
    assert.equal(report, globalThis.LEDGER_REPORT.compareMarkdown(browserResult, lang));
    assert.equal(report, output(["--compare", candidate, "--lang", lang, "-"], baselineCsv));
    assert.equal(report, output(["--compare", "-", "--lang", lang, baseline], candidateCsv));
    assert.ok(report.endsWith("\n") && !report.endsWith("\n\n"));
    assert.match(report, /\| 29\.00 \| 14\.00 \|/);
    assert.match(report, /\| 1 \| -20\.00 \|/);
    assert.match(report, /\| 1 \| 8\.00 \|/);
    assert.match(report, /\| 3 \| -3\.00 \|/);
    assert.match(report, /\*\*-15\.00\*\*/);
    assert.match(report, lang === "ko" ? /최대 낙폭/ : /Maximum drawdown/);
  }
  const json = output([baseline, "--compare", candidate, "--format", "json"]);
  assert.deepEqual(JSON.parse(json), aggregate);
  const zero = output(["-", "--compare", candidate], header);
  assert.match(zero, /\| Win rate \| — \| 75\.0% \|/);
  assert.match(zero, /\*\*14\.00\*\*/);

  rejects(["-", "--compare", "-"], undefined, /Only one comparison input/);
  rejects([baseline, "--compare="], undefined, /candidate file/);
  rejects(["-", "--compare", candidate], Buffer.from([0xc3, 0x28]), /Baseline.*UTF-8/);
  rejects([baseline, "--compare", "-"], "a".repeat(1_000_001), /Candidate.*1,000,000-byte/);
  rejects([baseline, "--compare", join(folder, "private-missing.csv")], undefined, /Candidate.*ENOENT/);
  rejects(["-", "--compare", candidate], header + "private-A,1,0\nprivate-A,2,0\n", /Baseline.*Line 3/);
  rejects([baseline, "--compare", "-"], 'trade_id,gross,fees,note\nprivate-A,3,0,"x\ny"\nprivate-Z,1,-2,n\n',
    /Candidate.*Line 4/);
} finally {
  rmSync(folder, { recursive: true, force: true });
}

console.log("Run comparisons passed for reports, JSON, baseline and candidate stdin, UTF-8 and line diagnostics.");
