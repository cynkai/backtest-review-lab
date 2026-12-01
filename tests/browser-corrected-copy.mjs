import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const mapping = { trade_id: "Order ref", gross: "Before costs", fees: "Total costs", kept: "Use row" };
const baseline = [
  "PRIVATE_REPORT", "PRIVATE_PERIOD", "", "Order ref\tBefore costs\tTotal costs\tUse row\tMemo",
  '"PRIVATE_A\npart"\tPRIVATE_AMOUNT\t4.50\t1\t"PRIVATE_NOTE\t""quoted"""',
  "PRIVATE_OLD\t10\t1\t1\tPRIVATE_NOTE", "PRIVATE_SKIP\t10,000\t0\t0\tPRIVATE_UNUSED"
].join("\n");
const fixedBaseline = baseline.replace("PRIVATE_AMOUNT", "1,234.50");
const candidate = [
  "Total costs;Order ref;Before costs;Use row;Memo",
  '5;"PRIVATE_A\npart";1250;1;PRIVATE_CANDIDATE',
  "2;PRIVATE_NEW;20;1;PRIVATE_NOTE"
].join("\n");
const invalidCandidate = candidate.replace("2;PRIVATE_NEW", "-2;PRIVATE_NEW");

async function expand(page, selector) {
  const details = page.locator(selector);
  if (!await details.evaluate(node => node.open)) await details.locator(":scope > summary").click();
}

async function choose(page, selector, file) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator(selector).click()]);
  await chooser.setFiles(file);
}

async function ledger(page, side, file) {
  await choose(page, "#" + side + "-file", file);
  await page.locator("#" + side + "-status").getByText(/UTF-/).waitFor();
}

async function download(page, selector, folder) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator(selector).click()]);
  const target = join(folder, file.suggestedFilename());
  await file.saveAs(target);
  return { path: target, name: file.suggestedFilename(), bytes: await readFile(target) };
}

async function checkTotals(page) {
  await page.locator("#compare-results").waitFor();
  assert.deepEqual(await page.locator("#totals-rows [data-metric=net] td").allTextContents(), ["1,239.00", "1,263.00"]);
  assert.equal(await page.locator("[data-net-delta]").innerText(), "+24.00");
  assert.deepEqual(await page.locator("#attr-rows [data-kind=matched] td").allTextContents(), ["1", "+15.00"]);
}

export async function verifyCorrectedCopy(browser, device, compareUrl) {
  const context = await browser.newContext({ ...device });
  const folder = await mkdtemp(join(tmpdir(), "backtest-corrected-copy-"));
  const basePath = join(folder, "PRIVATE_BASE.txt");
  const candidatePath = join(folder, "PRIVATE_CANDIDATE.csv");
  const invalidPath = join(folder, "PRIVATE_INVALID.csv");
  const baseBytes = Buffer.from("\ufeff" + baseline.replaceAll("\n", "\r\n"), "utf16le");
  const candidateBytes = Buffer.from(candidate);
  const errors = [], requests = [];
  async function openPage(url = compareUrl) {
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.on("pageerror", error => errors.push(error.message));
    const block = route => { requests.push(route.request().url()); return route.abort(); };
    if (new URL(url).protocol === "file:") await page.route(/^https?:\/\//, block);
    await page.goto(url);
    if (new URL(url).protocol !== "file:") await page.route(/^https?:\/\//, block);
    await page.evaluate(() => {
      window.completions = [];
      window.PILOT_METRICS = { completed(...args) { window.completions.push(args); } };
    });
    return page;
  }
  const completions = page => page.evaluate(() => window.completions);
  try {
    await writeFile(basePath, baseBytes);
    await writeFile(candidatePath, candidateBytes);
    await writeFile(invalidPath, invalidCandidate);
    const first = await openPage();
    const downloads = [];
    first.on("download", file => downloads.push(file.suggestedFilename()));
    await ledger(first, "baseline", basePath);
    await ledger(first, "candidate", candidatePath);
    for (const side of ["baseline", "candidate"]) {
      await expand(first, "#" + side + "-columns");
      if (side === "baseline") await first.locator("#baseline-header-line").selectOption("4");
      for (const [field, name] of Object.entries(mapping)) await first.locator("#" + side + "-column-" + field).selectOption(name);
    }
    await first.locator("#baseline-amount-format").selectOption("grouped");
    await first.locator("#compare-submit").click();
    for (const side of ["baseline", "candidate"]) assert.equal(await first.locator("#" + side + "-copy-download").isVisible(), false);
    await first.locator("#repair-value").fill("1,234.50");
    await first.locator("#repair-apply").click();
    await checkTotals(first);
    assert.equal(await first.locator("#candidate-copy-download").isVisible(), false);
    assert.deepEqual(downloads, [], "a successful correction never downloads automatically");
    assert((await first.locator("#baseline-copy-download").boundingBox()).height >= 44);
    const overflow = await first.evaluate(() => {
      if (document.documentElement.scrollWidth <= innerWidth) return null;
      const boxes = [...document.querySelectorAll("body *")].filter(node => {
        const rect = node.getBoundingClientRect();
        return rect.width && (rect.right + scrollX > innerWidth + 0.5 || node.scrollWidth > node.clientWidth + 1);
      }).map(node => ({
        element: node.id || node.className || node.tagName, parent: node.parentElement.id,
        width: node.clientWidth, content: node.scrollWidth, right: Math.round(node.getBoundingClientRect().right + scrollX)
      }));
      return { viewport: innerWidth, page: document.documentElement.scrollWidth, boxes };
    });
    assert.equal(overflow, null, "The corrected comparison must fit the viewport: " + JSON.stringify(overflow));
    const baseCopy = await download(first, "#baseline-copy-download", folder);
    assert.equal(baseCopy.name, "backtest-baseline-corrected.tsv");
    assert.equal(new TextDecoder("utf-8", { fatal: true }).decode(baseCopy.bytes), fixedBaseline);
    assert.equal(await first.locator("#baseline-text").inputValue(), fixedBaseline);
    assert.equal(await first.locator("#baseline-file").evaluate(node => node.files.length), 0);
    assert.deepEqual(await completions(first), [], "saving a corrected file does not count as a file comparison");

    await ledger(first, "candidate", invalidPath);
    assert.equal(await first.locator("#baseline-copy-download").isVisible(), false);
    await first.locator("#compare-submit").click();
    assert.equal(await first.locator("#repair-value").inputValue(), "-2");
    await first.locator("#repair-value").fill("2");
    await first.locator("#repair-apply").click();
    await checkTotals(first);
    assert.deepEqual(downloads, ["backtest-baseline-corrected.tsv"]);
    const language = await first.locator("html").getAttribute("lang");
    await first.locator("#compare-" + (language === "ko" ? "en" : "ko")).click();
    assert.equal(await first.locator("#baseline-copy-download").isVisible(), true);
    assert.equal(await first.locator("#candidate-copy-download").isVisible(), true);
    await first.locator("#compare-" + language).click();
    const revisionCopy = await download(first, "#candidate-copy-download", folder);
    assert.equal(revisionCopy.name, "backtest-candidate-corrected.csv");
    assert.equal(new TextDecoder("utf-8", { fatal: true }).decode(revisionCopy.bytes), candidate);
    const baseAgain = await download(first, "#baseline-copy-download", folder);
    assert.deepEqual(baseAgain.bytes, baseCopy.bytes);
    const settings = await download(first, "#compare-copies #column-settings-download", folder);
    const config = JSON.parse(settings.bytes.toString("utf8"));
    assert.equal(config.version, 3);
    assert.equal(config.baseline.headerLine, 4);
    assert.equal(config.baseline.amountFormat, "grouped");
    assert.equal(config.candidate.delimiter, ";");
    assert.deepEqual(config.baseline.mapping, mapping);
    const report = await download(first, "#compare-report", folder);
    await first.locator("#compare-share-jump").click();
    for (const output of [settings.bytes.toString("utf8"), report.bytes.toString("utf8"),
      await first.locator("#share-preview").inputValue(), await first.locator("#share-link-open").getAttribute("href"), first.url()]) {
      assert.doesNotMatch(output, /PRIVATE_|1,234\.50|PRIVATE_PERIOD/);
    }
    assert.deepEqual(await completions(first), []);
    await first.locator("#baseline-restore-ledger").click();
    assert.equal(await first.locator("#baseline-text").inputValue(), baseline);
    for (const side of ["baseline", "candidate"]) assert.equal(await first.locator("#" + side + "-copy-download").isVisible(), false);
    await first.locator("#compare-submit").click();
    await first.locator("#repair-value").fill("1,234.50");
    await first.locator("#repair-apply").click();
    await checkTotals(first);
    await expand(first, "#baseline-columns");
    await first.locator("#baseline-amount-format").selectOption("plain");
    assert.equal(await first.locator("#baseline-copy-download").isVisible(), false);
    await first.locator("#compare-clear").click();
    for (const side of ["baseline", "candidate"]) assert.equal(await first.locator("#" + side + "-copy-download").isVisible(), false);
    await first.close();

    const second = await openPage();
    await ledger(second, "baseline", baseCopy.path);
    await ledger(second, "candidate", revisionCopy.path);
    await expand(second, "#column-settings");
    await choose(second, "#column-settings-file", settings.path);
    await second.waitForFunction(() => document.getElementById("baseline-header-line").value === "4");
    await second.locator("#compare-submit").click();
    await checkTotals(second);
    assert.deepEqual(await completions(second), [[]], "downloaded copies qualify after a fresh native-file comparison");
    for (const side of ["baseline", "candidate"]) assert.equal(await second.locator("#" + side + "-copy-download").isVisible(), false);
    const cli = fileURLToPath(new URL("../scripts/audit-ledger.mjs", import.meta.url));
    const cliReport = execFileSync(process.execPath, [cli, "--lang", language, "--column-settings", settings.path,
      baseCopy.path, "--compare", revisionCopy.path], { encoding: "utf8" });
    assert.equal(cliReport, report.bytes.toString("utf8"));
    await second.close();

    const practiceUrl = new URL(compareUrl);
    practiceUrl.searchParams.set("example", "repair");
    const practice = await openPage(practiceUrl.href);
    await practice.locator("#repair-value").fill("11");
    await practice.locator("#repair-apply").click();
    const sample = await download(practice, "#baseline-copy-download", folder);
    const sampleRevision = await practice.locator("#candidate-text").inputValue();
    assert.equal(await practice.locator("[data-net-delta]").innerText(), "-15.00");
    assert.deepEqual(await completions(practice), []);
    await practice.locator("#compare-clear").click();
    await ledger(practice, "baseline", sample.path);
    await ledger(practice, "candidate", { name: "renamed-practice.csv", mimeType: "text/csv", buffer: Buffer.from(sampleRevision) });
    await practice.locator("#compare-submit").click();
    assert.equal(await practice.locator("[data-net-delta]").innerText(), "-15.00");
    assert.deepEqual(await completions(practice), [], "the corrected official practice copy stays outside completion counts");
    assert.doesNotMatch(await practice.evaluate(() => JSON.stringify({ ...localStorage })), /PRIVATE_/);
    assert.deepEqual(await readFile(basePath), baseBytes);
    assert.deepEqual(await readFile(candidatePath), candidateBytes);
    assert.deepEqual(requests, [], "local corrections, download, replay and share preview issue no network requests");
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    await rm(folder, { recursive: true, force: true });
  }
}
