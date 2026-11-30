import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const baseline = [
  "trade_id,gross,fees",
  '"PRIVATE_1,234","-1,234.56",1.23',
  'PRIVATE_1234,"2,345.67","1,001.45"'
].join("\n");
const candidate = [
  "trade_id\tgross\tfees",
  "PRIVATE_1,234\t-1200.10\t1",
  "PRIVATE_1234\t2500.87\t1,001.45"
].join("\n");
const reorderedBaseline = [
  "fees,trade_id,gross",
  '1.23,"PRIVATE_1,234","-1,234.56"',
  '"1,001.45",PRIVATE_1234,"2,345.67"'
].join("\n");
const reorderedCandidate = [
  "fees\tgross\ttrade_id",
  "1\t-1200.10\tPRIVATE_1,234",
  "1001.45\t2500.87\tPRIVATE_1234"
].join("\n");

async function choose(page, selector, file) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator(selector).click()]);
  await chooser.setFiles(file);
}

async function loadLedger(page, side, text) {
  const name = side === "baseline" ? "PRIVATE_baseline.csv" : "PRIVATE_candidate.tsv";
  await choose(page, "#" + side + "-file", { name, mimeType: "text/plain", buffer: Buffer.from(text) });
  await page.locator("#" + side + "-status").getByText(name, { exact: false }).waitFor();
}

async function download(page, selector) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator(selector).click()]);
  return file;
}

async function compareError(page, side, line, control) {
  await page.locator("#compare-submit").click();
  const error = await page.locator("#compare-error").innerText();
  const ko = await page.locator("html").getAttribute("lang") === "ko";
  const label = side === "baseline" ? (ko ? "기준" : "Baseline") : (ko ? "수정" : "Candidate");
  assert.ok(error.includes(label) && error.includes(ko ? line + "행" : "Line " + line + "."), error);
  assert.doesNotMatch(error, /PRIVATE_|23,45\.67/);
  assert.equal(await page.locator("#compare-results").isHidden(), true);
  assert.equal(await page.locator(":focus").getAttribute("id"), control === "repair-title" ? control : side + "-" + control);
}

async function verifyNet(page) {
  await page.locator("#compare-submit").click();
  assert.deepEqual(await page.locator("#totals-rows [data-metric=net] td").allTextContents(), ["108.43", "298.32"]);
  assert.equal(await page.locator("[data-net-delta]").textContent(), "+189.89");
}

export async function verifyGroupedAmounts(browser, device, compareUrl) {
  const context = await browser.newContext({ ...device });
  const folder = await mkdtemp(join(tmpdir(), "backtest-grouped-"));
  const network = [];
  const errors = [];
  async function openPage() {
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(compareUrl);
    await page.route(/^https?:\/\//, route => {
      network.push(route.request().url());
      return route.abort();
    });
    await page.evaluate(() => {
      window.completions = [];
      window.PILOT_METRICS = { completed(...args) { window.completions.push(args); } };
    });
    return page;
  }
  try {
    const first = await openPage();
    await loadLedger(first, "baseline", baseline);
    await loadLedger(first, "candidate", candidate);
    for (const [side, line] of [["baseline", 2], ["candidate", 3]]) {
      const format = first.locator("#" + side + "-amount-format");
      assert.equal(await format.inputValue(), "plain");
      await compareError(first, side, line, "amount-format");
      assert.equal(await format.isVisible(), true);
      const hint = first.locator("#" + side + "-amount-error");
      assert.match(await hint.innerText(), /1,234/);
      assert.ok(await hint.evaluate(node => {
        const rect = node.getBoundingClientRect();
        return rect.top >= -1 && rect.bottom <= innerHeight + 1;
      }), "The format explanation must be visible with the focused selector");
      await format.selectOption("grouped");
    }
    assert.deepEqual(await first.evaluate(() => window.completions), []);
    await verifyNet(first);
    assert.equal(await first.locator("#baseline-text").inputValue(), baseline);
    assert.equal(await first.locator("#candidate-text").inputValue(), candidate);
    assert.deepEqual((await first.locator("#contributor-rows th").allTextContents()).sort(), ["PRIVATE_1,234", "PRIVATE_1234"]);

    // A different layout starts plain. Going back to the last successful
    // layout still recovers its settings when the other file was never compared.
    await loadLedger(first, "candidate", "Reference;Before;Cost\nprivate-other;8;1");
    assert.equal(await first.locator("#candidate-amount-format").inputValue(), "plain");
    await loadLedger(first, "candidate", candidate.replace("1,001.45", "1001.45"));
    const format = first.locator("#candidate-amount-format");
    assert.equal(await format.inputValue(), "grouped");
    await format.selectOption("plain");
    await verifyNet(first);
    const settings = await download(first, "#column-settings-download");
    assert.equal(settings.suggestedFilename(), "backtest-columns.json");
    const json = await readFile(await settings.path(), "utf8");
    const mapping = { trade_id: "trade_id", gross: "gross", fees: "fees", kept: "" };
    assert.deepEqual(JSON.parse(json), {
      version: 2, baseline: { delimiter: ",", mapping, amountFormat: "grouped" },
      candidate: { delimiter: "\t", mapping, amountFormat: "plain" }
    });
    assert.deepEqual(await first.evaluate(() => window.completions), [[], []]);

    const second = await openPage();
    await loadLedger(second, "baseline", reorderedBaseline);
    await loadLedger(second, "candidate", reorderedCandidate);
    assert.equal(await second.locator("#baseline-amount-format").inputValue(), "plain");
    await second.locator("#column-settings > summary").click();
    await choose(second, "#column-settings-file", {
      name: "backtest-columns.json", mimeType: "application/json", buffer: Buffer.from(json)
    });
    await second.waitForFunction(() => document.getElementById("baseline-amount-format").value === "grouped");
    assert.equal(await second.locator("#candidate-amount-format").inputValue(), "plain");
    assert.equal(await second.locator("#compare-results").isHidden(), true);
    assert.deepEqual(await second.evaluate(() => window.completions), []);
    await verifyNet(second);

    const path = join(folder, "PRIVATE_candidate.tsv");
    await writeFile(path, reorderedCandidate);
    const cli = fileURLToPath(new URL("../scripts/audit-ledger.mjs", import.meta.url));
    const language = await second.locator("html").getAttribute("lang");
    const report = execFileSync(process.execPath, [cli, "--lang", language, "--column-settings", await settings.path(), "--compare", path, "-"],
      { input: reorderedBaseline, encoding: "utf8" });
    const saved = await download(second, "#compare-report");
    assert.equal(await readFile(await saved.path(), "utf8"), report);
    await second.locator("#compare-share-jump").click();
    const link = new URL(await second.locator("#share-link-open").getAttribute("href"));
    assert.equal(link.hash, "#v1.-.2.10843.2.29832.end");
    for (const shared of [report, link.href, await second.locator("#share-preview").inputValue()]) {
      assert.doesNotMatch(shared, /PRIVATE_|amountFormat|grouped|trade_id|1,234\.56|1001\.45/);
    }

    const malformed = reorderedBaseline.replace("2,345.67", "23,45.67");
    await loadLedger(second, "baseline", malformed);
    await compareError(second, "baseline", 3, "repair-title");
    assert.equal(await second.locator("#baseline-text").inputValue(), malformed);
    assert.deepEqual(await second.evaluate(() => window.completions), [[]]);
    assert.deepEqual(network, []);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    await rm(folder, { recursive: true, force: true });
  }
}
