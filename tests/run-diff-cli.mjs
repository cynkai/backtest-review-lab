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
  for (const separator of [",", "\t", ";"]) {
    // Given reordered aliases and quoted delimiters in ignored metadata.
    const text = '"수수료"' + separator + '"거래 번호"' + separator + '"수수료 차감 전 손익"'
      + separator + '"private-,;\tmetadata"\n'
      + baselineCsv.slice(header.length).trimEnd().split("\n").map(row => {
        const [id, gross, fees] = row.split(",");
        return [fees, id, gross, '"private-,;\tvalue"'].join(separator);
      }).join("\n") + "\n";
    // When comparing each independently recognized syntax against comma CSV.
    // Then the aggregate is identical, including through stdin.
    assert.deepEqual(JSON.parse(output(["-", "--compare", candidate, "--format", "json"], text)), aggregate);
    const english = candidateCsv.replace(header, "Trade ID,Gross P&L,Commission\n").replaceAll(",", separator);
    assert.deepEqual(JSON.parse(output([baseline, "--compare", "-", "--format", "json"], english)), aggregate);
  }
  // Canonical columns retain their ordering independence and strict metadata behavior.
  const exotic = "fees,private-;\tmeta,included,trade_id,gross,commission\n"
    + baselineCsv.slice(header.length).trimEnd().split("\n").map(row => {
      const [id, gross, fees] = row.split(",");
      return [fees, "private-value", "private-not-a-boolean", id, gross, "private-not-money"].join(",");
    }).join("\n");
  assert.deepEqual(JSON.parse(output(["-", "--compare", candidate, "--format", "json"], exotic)), aggregate);
  for (const inclusion of ["included", "포함"]) {
    const withInclusion = baselineCsv.replace(header, header.trimEnd() + "," + inclusion + "\n")
      .replaceAll(/(private-[^\n]+)\n/g, "$1,0\n");
    const strict = JSON.parse(output(["-", "--compare", candidate, "--format", "json"], withInclusion));
    assert.deepEqual(strict, aggregate);
    const auto = JSON.parse(output(["--auto-columns", "-", "--compare", candidate, "--format", "json"], withInclusion));
    assert.equal(auto.baseline.count, 0);
    assert.equal(auto.netDelta, 1400);
    const candidateAuto = JSON.parse(output(["--auto-columns", baseline, "--compare", "-", "--format", "json"], withInclusion));
    assert.equal(candidateAuto.candidate.count, 0);
    assert.equal(candidateAuto.netDelta, -2900);
  }
  const ambiguousInclusion = "trade_id,gross,fees,included,포함\nprivate-A,11,1,0,1\n";
  assert.equal(JSON.parse(output(["-", "--compare", candidate, "--format", "json"], ambiguousInclusion)).baseline.count, 1);
  rejects(["--auto-columns", "-", "--compare", candidate], ambiguousInclusion, /Baseline.*Line 1.*browser/);
  const canonicalPrecedence = "Trade ID,gross,fees,commission,kept,included\nprivate-A,11,1,private-invalid,1,private-invalid\n";
  assert.equal(JSON.parse(output(["--auto-columns", "-", "--compare", candidate, "--format", "json"], canonicalPrecedence)).baseline.net, 1000);
  rejects(["--auto-columns", "-"], "gross,fees,kept\n1,0,1\n", /--compare/);
  rejects(["--auto-columns", "-", "--compare", candidate], exotic, /Baseline.*browser/);
  rejects(["-", "--compare", candidate], "거래번호;gross;fees,private-secret\n", /Baseline.*browser/);
  rejects(["-", "--compare", candidate], "\nTrade ID,Gross P&L,Fee,Commission\nprivate-A,1,0,0\n", /Baseline.*Line 2.*browser/);
  rejects([baseline, "--compare", "-"], "Trade ID,Gross P&L,Fee,Included,포함\nprivate-A,1,0,1,1\n", /Candidate.*Line 1.*browser/);
  rejects([baseline, "--compare", "-"], "private-id,private-profit,private-cost\nprivate-A,1,0\n", /Candidate.*Line 1.*browser/);
  rejects([baseline, "--compare", "-"], "거래번호;수수료 차감 전 손익;수수료;수수료\nprivate-A;1;0;0\n", /Candidate.*Line 1.*unique/);
  rejects([baseline, "--compare", "-"], "거래번호\t수수료 차감 전 손익\t수수료\nprivate-A\t1\t-1\n", /Candidate.*Line 2.*Fees/);
  rejects(["-", "--compare", candidate], '"거래번호";"수수료 차감 전 손익";"수수료"\nprivate-A;1;0\nprivate-A;2;0\n', /Baseline.*Line 3.*first occurrence on line 2/i);
  // Single-file audits deliberately keep the original canonical comma schema.
  rejects(["-"], "거래번호,수수료 차감 전 손익,수수료,포함\nprivate-A,1,0,1\n", /Line 1.*gross/);
  rejects(["-"], "gross;fees;kept\n1;0;1\n", /Line 1.*gross/);
  const zero = output(["-", "--compare", candidate], header);
  assert.match(zero, /\| Win rate \| — \| 75\.0% \|/);
  assert.match(zero, /\*\*14\.00\*\*/);

  rejects(["-", "--compare", "-"], undefined, /Only one comparison input/);
  rejects([baseline, "--compare="], undefined, /candidate file/);
  rejects(["-", "--compare", candidate], Buffer.from([0xc3, 0x28]), /Baseline.*UTF-8/);
  rejects([baseline, "--compare", "-"], "a".repeat(1_000_001), /Candidate.*1,000,000-byte/);
  rejects([baseline, "--compare", join(folder, "private-missing.csv")], undefined, /Candidate.*ENOENT/);
  rejects(["-", "--compare", candidate], header + "private-A,1,0\nprivate-A,2,0\n", /Baseline.*Line 3.*first occurrence on line 2/i);
  rejects([baseline, "--compare", "-"], 'trade_id,gross,fees,kept,note\nprivate-A,3,0,0,"x\ny"\nprivate-A,1,0,1,z\n',
    /Candidate.*Line 4.*first occurrence on line 2/i);
  rejects([baseline, "--compare", "-"], 'trade_id,gross,fees,note\nprivate-A,3,0,"x\ny"\nprivate-Z,1,-2,n\n',
    /Candidate.*Line 4/);
} finally {
  rmSync(folder, { recursive: true, force: true });
}

console.log("Run comparisons passed for reports, JSON, baseline and candidate stdin, UTF-8 and line diagnostics.");
