import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../scripts/audit-ledger.mjs", import.meta.url));
const folder = mkdtempSync(join(tmpdir(), "private-column-settings-"));
const baseline = join(folder, "private-baseline.csv");
const candidate = join(folder, "private-revised.txt");
const settings = join(folder, "private-settings.json");
const mapping = { trade_id: "private-id", gross: "private-profit", fees: "private-cost", kept: "private-use" };
const config = {
  version: 1,
  baseline: { delimiter: ";", mapping },
  candidate: { delimiter: "\t", mapping: { ...mapping } }
};
const baseText = "private-id;private-profit;private-cost;private-use\nprivate-A;30;2;1\nprivate-B;12;1;1\nprivate-skip;999;0;0\n";
const revisedText = "private-cost\tprivate-use\tprivate-id\tprivate-profit\n3\t1\tprivate-A\t42\n1\t1\tprivate-C\t-4\n0\t0\tprivate-skip\t999\n";
const expected = {
  baseline: { count: 2, wins: 2, gross: 4200, fees: 300, net: 3900, drawdown: 0 },
  candidate: { count: 2, wins: 1, gross: 3800, fees: 400, net: 3400, drawdown: 500 },
  netDelta: -500,
  attribution: {
    added: { count: 1, impact: -500 }, removed: { count: 1, impact: -1100 }, matched: { count: 1, impact: 1100 }
  }
};

function invoke(args, input) {
  const result = spawnSync(process.execPath, [cli, ...args], { input, encoding: "utf8", timeout: 5000 });
  if (result.error) throw result.error;
  assert.doesNotMatch(result.stdout + result.stderr, /private-|개인-|갂|\{"version"|"mapping"/);
  assert.ok(!(result.stdout + result.stderr).includes(folder));
  return result;
}

function report(args = [baseline, "--compare", candidate], input) {
  const result = invoke(["--column-settings", settings, "--format", "json", ...args], input);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  assert.deepEqual(JSON.parse(result.stdout), expected);
}

function rejects(args, pattern, input, status = 1) {
  const result = invoke(args, input);
  assert.equal(result.status, status, result.stderr);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, pattern);
}

function save(value = config) {
  writeFileSync(settings, JSON.stringify(value));
}

const compareArgs = ["--column-settings", settings, baseline, "--compare", candidate];
try {
  writeFileSync(baseline, baseText);
  writeFileSync(candidate, revisedText);
  save();
  report();
  report(["-", "--compare", candidate], baseText);
  report([baseline, "--compare", "-"], revisedText);
  writeFileSync(baseline, "private-use;private-cost;private-profit;private-id\n1;2;30;private-A\n1;1;12;private-B\n");
  report();
  writeFileSync(baseline, baseText);
  writeFileSync(settings, "\uFEFF" + JSON.stringify(config));
  report();

  const indexedBase = ",trade_id,gross,fees\n0,private-A,30,2\n1,private-B,12,1";
  const indexedCandidate = "fees\t\ttrade_id\tgross\n3\tprivate-note\tprivate-A\t42\n1\tprivate-note\tprivate-C\t-4";
  writeFileSync(baseline, indexedBase);
  writeFileSync(candidate, indexedCandidate);
  const indexed = invoke(["--auto-columns", "--format", "json", baseline, "--compare", candidate]);
  assert.equal(indexed.status, 0, indexed.stderr);
  assert.deepEqual(JSON.parse(indexed.stdout), expected);
  const namedMapping = { trade_id: "trade_id", gross: "gross", fees: "fees", kept: "" };
  save({ version: 1, baseline: { delimiter: ",", mapping: namedMapping }, candidate: { delimiter: "\t", mapping: namedMapping } });
  report();
  writeFileSync(baseline, baseText);
  writeFileSync(candidate, revisedText);
  save();

  const groupedBase = baseText.replace(";30;2;", ";1,030;1,002;");
  const groupedConfig = {
    version: 2, baseline: { ...config.baseline, amountFormat: "grouped" },
    candidate: { ...config.candidate, amountFormat: "plain" }
  };
  writeFileSync(baseline, groupedBase);
  rejects(compareArgs, /Baseline\. Line 2\./);
  save(groupedConfig);
  const grouped = invoke([...compareArgs, "--format", "json"]);
  assert.equal(grouped.status, 0, grouped.stderr);
  assert.deepEqual(JSON.parse(grouped.stdout), {
    ...expected, baseline: { ...expected.baseline, gross: 104200, fees: 100300 }
  });
  writeFileSync(candidate, revisedText.replace("1\t1\tprivate-C", "1,001\t1\tprivate-C"));
  rejects(compareArgs, /Candidate\. Line 3\./);
  writeFileSync(candidate, revisedText);
  writeFileSync(baseline, groupedBase.replace("1,002", "10,02"));
  rejects(compareArgs, /Baseline\. Line 2\./);
  // Only an explicit saved setting opts into grouped amounts.
  writeFileSync(baseline, 'trade_id,gross,fees\nprivate-A,"1,030",2');
  for (const flags of [[], ["--auto-columns"]]) {
    rejects([...flags, baseline, "--compare", candidate], /Baseline\. Line 2\./);
  }

  // Physical line numbers include blank lines and apply separately to each file.
  const prefixedBase = 'private-title with "unclosed metadata\r\nsep=,\r\n\r\n' + baseText.replaceAll("\n", "\r\n");
  const prefixedRevision = "private-account\rsep=;\r" + revisedText.replaceAll("\n", "\r");
  const headerConfig = {
    version: 3, baseline: { ...groupedConfig.baseline, headerLine: 4 },
    candidate: { ...groupedConfig.candidate, headerLine: 3 }
  };
  writeFileSync(baseline, prefixedBase);
  writeFileSync(candidate, prefixedRevision);
  for (const args of [[], ["--auto-columns"]]) rejects([...args, baseline, "--compare", candidate], /Baseline\./);
  save(headerConfig);
  report();
  report(["-", "--compare", candidate], prefixedBase);
  report([baseline, "--compare", "-"], prefixedRevision);
  writeFileSync(candidate, prefixedRevision.replace("private-C\t-4", "private-C\tprivate-bad"));
  rejects(compareArgs, /Candidate\. Line 5\./);
  writeFileSync(candidate, prefixedRevision);
  writeFileSync(baseline, "\r\n" + prefixedBase);
  rejects(compareArgs, /Baseline\..*settings do not match/i);
  save({ ...headerConfig, baseline: { ...headerConfig.baseline, headerLine: 5 } });
  report();
  for (const headerLine of [null, true, "4", -1, 1.5, 51]) {
    save({ ...headerConfig, baseline: { ...headerConfig.baseline, headerLine } });
    rejects(compareArgs, /Invalid or unsupported column settings/);
  }
  writeFileSync(baseline, "private-preamble\n".repeat(49) + baseText);
  writeFileSync(candidate, "\r\n" + revisedText);
  save({ version: 3, baseline: { ...headerConfig.baseline, headerLine: 50 },
    candidate: { ...headerConfig.candidate, headerLine: 0 } });
  report();
  writeFileSync(candidate, revisedText);

  // Explicit custom selections override otherwise valid canonical columns.
  writeFileSync(baseline, "trade_id,gross,fees,kept,private-id,private-profit,private-cost,private-use\nprivate-wrong,999,0,0,private-A,30,2,1\nprivate-wrong2,999,0,0,private-B,12,1,1\n");
  save({ ...config, baseline: { ...config.baseline, delimiter: "," } });
  report();
  writeFileSync(baseline, baseText);
  save();

  // The published files retain their native CP949 and UTF-16 encodings.
  const downloadedBase = fileURLToPath(new URL("../docs/examples/korean-baseline.csv", import.meta.url));
  const downloadedRevised = fileURLToPath(new URL("../docs/examples/korean-revision.txt", import.meta.url));
  const koreanMapping = { trade_id: "거래번호", gross: "수수료 차감 전 손익", fees: "총수수료", kept: "" };
  save({ version: 1, baseline: { delimiter: ",", mapping: koreanMapping }, candidate: { delimiter: "\t", mapping: koreanMapping } });
  report(["--allow-cp949", downloadedBase, "--compare", downloadedRevised]);
  report(["--allow-cp949", "-", "--compare", downloadedRevised], readFileSync(downloadedBase));
  report(["--allow-cp949", downloadedBase, "--compare", "-"], readFileSync(downloadedRevised));
  rejects(["--column-settings", settings, downloadedBase, "--compare", downloadedRevised], /Baseline.*--allow-cp949/);

  // Browser textareas normalize line endings inside quoted headers and IDs too.
  const multilineMapping = { trade_id: "private-Order\nnumber", gross: "private-profit", fees: "private-cost", kept: "" };
  const normalizedExpected = {
    baseline: { count: 1, wins: 1, gross: 1000, fees: 100, net: 900, drawdown: 0 },
    candidate: { count: 1, wins: 1, gross: 2000, fees: 100, net: 1900, drawdown: 0 },
    netDelta: 1000,
    attribution: { added: { count: 0, impact: 0 }, removed: { count: 0, impact: 0 }, matched: { count: 1, impact: 1000 } }
  };
  for (const [baseEnding, candidateEnding] of [["\r\n", "\r"], ["\r", "\n"]]) {
    const ledger = (ending, gross) => `"private-Order${ending}number",private-profit,private-cost${ending}"private-shared${ending}ID",${gross},1${ending}`;
    const rawBaseline = ledger(baseEnding, 10);
    const rawCandidate = ledger(candidateEnding, 20);
    writeFileSync(baseline, rawBaseline);
    writeFileSync(candidate, rawCandidate);
    save({ version: 1, baseline: { delimiter: ",", mapping: multilineMapping }, candidate: { delimiter: ",", mapping: multilineMapping } });
    for (const [args, input] of [
      [compareArgs],
      [["--column-settings", settings, "-", "--compare", candidate], rawBaseline],
      [["--column-settings", settings, baseline, "--compare", "-"], rawCandidate]
    ]) {
      const result = invoke([...args, "--format", "json"], input);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stderr, "");
      assert.deepEqual(JSON.parse(result.stdout), normalizedExpected);
    }
  }
  for (const ending of ["\r\n", "\r"]) {
    writeFileSync(baseline, `trade_id,gross,fees\n"private-shared${ending}ID",10,1\n`);
    writeFileSync(candidate, 'trade_id,gross,fees\n"private-shared\nID",20,1\n');
    for (const mode of [[], ["--auto-columns"]]) {
      const result = invoke([...mode, baseline, "--compare", candidate, "--format", "json"]);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stderr, "");
      assert.deepEqual(JSON.parse(result.stdout), {
        ...normalizedExpected,
        attribution: { added: { count: 1, impact: 1900 }, removed: { count: 1, impact: -900 }, matched: { count: 0, impact: 0 } }
      });
    }
  }
  writeFileSync(baseline, baseText);
  writeFileSync(candidate, revisedText);
  save();
  rejects(["--column-settings=", ...compareArgs.slice(2)], /settings file path/, undefined, 2);
  rejects(["--column-settings", " ", ...compareArgs.slice(2)], /settings file path/, undefined, 2);
  rejects(["--column-settings", "-", ...compareArgs.slice(2)], /standard input/, undefined, 2);
  rejects(["--column-settings", settings, baseline], /--compare/, undefined, 2);
  rejects(["--auto-columns", ...compareArgs], /either.*--column-settings.*--auto-columns/, undefined, 2);
  rejects([...compareArgs, "--private-secret"], /Invalid command-line options/, undefined, 2);
  rejects(["--column-settings", join(folder, "private-missing.json"), ...compareArgs.slice(2)], /settings file.*exists.*readable/);

  for (const invalid of [
    "", "private-secret", '{"private-secret":', "null", "[]", "{}", JSON.stringify({ ...config, version: 2 }),
    JSON.stringify({ ...groupedConfig, version: 3 }), JSON.stringify({ ...config, version: undefined }),
    JSON.stringify({ ...config, candidate: undefined })
  ]) {
    writeFileSync(settings, invalid);
    rejects(compareArgs, /Invalid or unsupported.*version(?:s)? 1.*2.*3/i);
  }
  writeFileSync(settings, Buffer.from([0xc3, 0x28]));
  rejects(compareArgs, /settings must be valid UTF-8 JSON/);
  writeFileSync(settings, " ".repeat(65_537));
  rejects(compareArgs, /65,536-byte limit/);
  writeFileSync(settings, JSON.stringify(config).padEnd(65_536, " "));
  report();
  writeFileSync(settings, "한".repeat(21_846));
  rejects(compareArgs, /65,536-byte limit/);

  for (const side of ["baseline", "candidate"]) {
    const label = side === "baseline" ? "Baseline" : "Candidate";
    for (const replacement of [
      { ...config[side], delimiter: "," },
      { ...config[side], mapping: { ...mapping, gross: "private-renamed" } },
      { ...config[side], mapping: { ...mapping, trade_id: "PRIVATE-ID" } },
      { ...config[side], mapping: { ...mapping, kept: "private-absent" } }
    ]) {
      save({ ...config, [side]: replacement });
      rejects(compareArgs, new RegExp(label + ".*settings do not match.*separator.*exact column names"));
    }
  }
  // A mismatch on a canonical ledger must not silently use automatic mappings.
  writeFileSync(baseline, "trade_id,gross,fees\nprivate-A,30,2\n");
  save();
  rejects(compareArgs, /Baseline.*settings do not match/);
  for (const lang of ["en", "ko"]) {
    const help = invoke(["--help", "--lang", lang]);
    assert.equal(help.status, 0);
    assert.match(help.stdout, /--column-settings FILE/);
    assert.match(help.stdout, lang === "ko" ? /열 이름.*구분 문자.*금액 형식/ : /column names.*separator.*amount format/);
    assert.match(help.stdout, /1,234\.50/);
    assert.match(help.stdout, lang === "ko" ? /(?:머리글|헤더|열 이름).*(?:행|줄)/ : /header (?:line|row)/i);
  }
} finally {
  rmSync(folder, { recursive: true, force: true });
}

console.log("Column settings CLI passed: explicit header lines and mappings, per-side grouped amounts, shifted headers, reordered columns, both stdin sides, BOM, native encodings, multiline headers and IDs, legacy/auto/single modes, byte limits, physical line diagnostics and private output.");
