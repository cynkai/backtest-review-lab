import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const baseline = [
  'PRIVATE_BROKER statement for "PRIVATE_ACCOUNT',
  "sep=,",
  "",
  "trade_id;gross;fees",
  "PRIVATE_001,234;30;2",
  "PRIVATE_0007;12;1"
].join("\n");
const candidate = [
  "PRIVATE_ACCOUNT\tPRIVATE_PERIOD",
  "sep=;",
  "trade_id\tgross\tfees",
  "PRIVATE_001,234\t42\t3",
  "",
  "PRIVATE_0008\t-4\t1"
].join("\n");
const mapping = { trade_id: "trade_id", gross: "gross", fees: "fees", kept: "" };
const expectedSettings = {
  version: 3,
  baseline: { headerLine: 4, delimiter: ";", mapping, amountFormat: "plain" },
  candidate: { headerLine: 3, delimiter: "\t", mapping, amountFormat: "plain" }
};

async function expand(page, selector) {
  const details = page.locator(selector);
  if (!await details.evaluate(node => node.open)) await details.locator("summary").click();
}

async function chooseFile(page, selector, path) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator(selector).click()]);
  await chooser.setFiles(path);
}

async function paste(page, side, text) {
  await expand(page, "#" + side + "-paste");
  await page.locator("#" + side + "-text").fill(text);
}

async function selectHeader(page, side, line) {
  await expand(page, "#" + side + "-columns");
  await page.locator("#" + side + "-header-line").selectOption(String(line));
}

async function download(page, selector) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator(selector).click()]);
  return file;
}

async function checkTotals(page) {
  await page.locator("#compare-submit").click();
  await page.locator("#compare-results").waitFor();
  assert.deepEqual(await page.locator("#totals-rows [data-metric=net] td").allTextContents(), ["39.00", "34.00"]);
  assert.equal(await page.locator("[data-net-delta]").textContent(), "-5.00");
  assert.deepEqual(await page.locator("#attr-rows [data-kind=matched] td").allTextContents(), ["1", "+11.00"]);
  assert.deepEqual((await page.locator("#contributor-rows th").allTextContents()).sort(),
    ["PRIVATE_0007", "PRIVATE_0008", "PRIVATE_001,234"]);
}

export async function verifyHeaderLines(browser, device, compareUrl) {
  const context = await browser.newContext({ ...device });
  const folder = await mkdtemp(join(tmpdir(), "ledger-header-lines-"));
  const baselineFile = join(folder, "PRIVATE_BASE.csv");
  const candidateFile = join(folder, "PRIVATE_REVISION.tsv");
  const baseBytes = Buffer.from(baseline.replaceAll("\n", "\r\n"));
  const revisionBytes = Buffer.from("\ufeff" + candidate.replaceAll("\n", "\r\n"), "utf16le");
  const requests = [];
  const errors = [];
  async function freshPage() {
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.on("pageerror", error => errors.push(error.message));
    const block = route => { requests.push(route.request().url()); return route.abort(); };
    if (new URL(compareUrl).protocol === "file:") await page.route(/^https?:\/\//, block);
    await page.goto(compareUrl);
    if (new URL(compareUrl).protocol !== "file:") await page.route(/^https?:\/\//, block);
    await page.evaluate(() => {
      window.completions = [];
      window.PILOT_METRICS = { completed(...args) { window.completions.push(args); } };
    });
    return page;
  }
  const completions = page => page.evaluate(() => window.completions);
  try {
    await writeFile(baselineFile, baseBytes);
    await writeFile(candidateFile, revisionBytes);
    const first = await freshPage();
    await paste(first, "baseline", baseline);
    await paste(first, "candidate", candidate.replace("-4", "PRIVATE_BAD_AMOUNT"));
    for (const side of ["baseline", "candidate"]) {
      assert.equal(await first.locator("#" + side + "-header-line").inputValue(), "0");
    }
    await first.locator("#compare-submit").click();
    assert.equal(await first.locator("#compare-results").isHidden(), true, "preamble is never skipped implicitly");
    assert.equal(await first.locator("#baseline-header-line option[value='3']").count(), 0, "blank line cannot be selected");
    await selectHeader(first, "baseline", 4);
    assert.equal(await first.locator("#candidate-header-line").inputValue(), "0");
    await selectHeader(first, "candidate", 3);
    await first.locator("#compare-submit").click();
    const error = await first.locator("#compare-error").innerText();
    assert.match(error, /Candidate.*Line 6\.|수정.*6행/);
    assert.doesNotMatch(error, /PRIVATE_/);
    await paste(first, "candidate", candidate);
    assert.equal(await first.locator("#candidate-header-line").inputValue(), "3", "a value edit keeps the same header");
    await checkTotals(first);
    assert.deepEqual(await completions(first), [], "pasted ledgers never count");
    assert.equal(await first.locator("#baseline-text").inputValue(), baseline);
    assert.equal(await first.locator("#candidate-text").inputValue(), candidate);

    await expand(first, "#compare-format");
    const [practice] = await Promise.all([
      context.waitForEvent("page"), first.locator("#header-example").click()
    ]);
    try {
      const selector = practice.locator("#baseline-header-line");
      await selector.waitFor();
      assert.equal(await selector.inputValue(), "0");
      const language = await practice.locator("html").getAttribute("lang");
      assert.match(await practice.locator("#baseline-status").innerText(), language === "ko" ? /열 이름.*4행/ : /column names.*line 4/);
      assert.equal(await practice.locator("#compare-results").isHidden(), true);
      assert.doesNotMatch(await practice.locator("#baseline-text").inputValue(), /PRIVATE_/);
      await selectHeader(practice, "baseline", 4);
      assert.equal(await practice.locator("#candidate-header-line").inputValue(), "0");
      await practice.locator("#compare-submit").click();
      assert.equal(await practice.locator("[data-net-delta]").innerText(), "-15.00");
    } finally {
      await practice.close();
    }
    assert.equal(await first.locator("#baseline-text").inputValue(), baseline);

    const settings = await download(first, "#column-settings-download");
    assert.equal(settings.suggestedFilename(), "backtest-columns.json");
    const settingsPath = join(folder, settings.suggestedFilename());
    await settings.saveAs(settingsPath);
    assert.deepEqual(JSON.parse(await readFile(settingsPath, "utf8")), expectedSettings);
    await first.close();

    const second = await freshPage();
    await chooseFile(second, "#baseline-file", baselineFile);
    await second.locator("#baseline-status").getByText(/PRIVATE_BASE.*UTF-8/).waitFor();
    await chooseFile(second, "#candidate-file", candidateFile);
    await second.locator("#candidate-status").getByText(/PRIVATE_REVISION.*UTF-16LE/).waitFor();
    await second.locator("#compare-submit").click();
    assert.equal(await second.locator("#compare-results").isHidden(), true);
    await expand(second, "#column-settings");
    await chooseFile(second, "#column-settings-file", settingsPath);
    await second.waitForFunction(() => document.getElementById("candidate-header-line").value === "3");
    assert.equal(await second.locator("#baseline-header-line").inputValue(), "4");
    assert.deepEqual(await completions(second), [], "file selection and settings import do not count");
    await checkTotals(second);
    assert.deepEqual(await completions(second), [[]], "valid own-file completion has no payload");

    const language = await second.locator("html").getAttribute("lang");
    const cli = fileURLToPath(new URL("../scripts/audit-ledger.mjs", import.meta.url));
    const cliReport = execFileSync(process.execPath, [cli, "--lang", language, "--column-settings", settingsPath,
      baselineFile, "--compare", candidateFile], { encoding: "utf8" });
    const report = await download(second, "#compare-report");
    assert.equal(await readFile(await report.path(), "utf8"), cliReport);
    await second.locator("#compare-share-jump").click();
    const link = new URL(await second.locator("#share-link-open").getAttribute("href"));
    assert.equal(link.hash, "#v1.-.2.3900.2.3400.end");
    for (const output of [cliReport, link.href, await second.locator("#share-preview").inputValue()]) {
      assert.doesNotMatch(output, /PRIVATE_|sep=|headerLine|trade_id/);
    }
    assert.deepEqual(await readFile(baselineFile), baseBytes);
    assert.deepEqual(await readFile(candidateFile), revisionBytes);
    await second.close();

    const third = await freshPage();
    await paste(third, "baseline", baseline);
    await paste(third, "candidate", "PRIVATE_NEW_TITLE\n" + candidate);
    await expand(third, "#column-settings");
    await chooseFile(third, "#column-settings-file", settingsPath);
    await third.waitForFunction(() => document.getElementById("column-settings-error").textContent.trim() !== "");
    const mismatch = await third.locator("#column-settings-error").innerText();
    assert.match(mismatch, /Candidate|수정/);
    assert.doesNotMatch(mismatch, /PRIVATE_|sep=/);
    for (const side of ["baseline", "candidate"]) {
      assert.equal(await third.locator("#" + side + "-header-line").inputValue(), "0", "failed import is atomic");
      assert.equal(await third.locator("#" + side + "-delimiter").inputValue(), "");
    }
    await selectHeader(third, "baseline", 4);
    await selectHeader(third, "candidate", 4);
    await checkTotals(third);
    assert.deepEqual(await completions(third), []);
    assert.deepEqual(requests, [], "input, mapping, compare, settings, share preview and download stay local");
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    await rm(folder, { recursive: true, force: true });
  }
}
