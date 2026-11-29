import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const baseFields = { trade_id: "Order ref", gross: "Before commissions", fees: "All costs", kept: "In strategy" };
const revisedFields = { trade_id: "체결 참조", gross: "원본 손익", fees: "비용액", kept: "사용할 행" };
const baseline = "Order ref;Before commissions;All costs;In strategy;PRIVATE_UNUSED\nPRIVATE_KEEP;30;2;1;PRIVATE_NOTE\nPRIVATE_OLD;12;1;1;x\nPRIVATE_SKIP;8182.73;0;0;x";
const candidate = "비용액\t사용할 행\t체결 참조\t원본 손익\n3\t1\tPRIVATE_KEEP\t42\n1\t1\tPRIVATE_NEW\t-4";
const nextBase = "All costs;In strategy;Order ref;Before commissions\n2;1;PRIVATE_KEEP;20\n1;1;PRIVATE_OLD;9";
const nextRevision = "원본 손익\t체결 참조\t비용액\t추가 메모\t사용할 행\n35\tPRIVATE_KEEP\t3\tx\t1\n-3\tPRIVATE_NEW\t1\tx\t1\n73\tPRIVATE_SKIP\t0\tx\t0";

async function pick(page, selector, name, bytes) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator(selector).tap()]);
  await chooser.setFiles({ name, mimeType: "application/octet-stream", buffer: Buffer.from(bytes) });
}

async function ledger(page, side, contents) {
  const name = "PRIVATE_" + side + ".txt";
  await pick(page, "#" + side + "-file", name, contents);
  await page.locator("#" + side + "-status").getByText(/UTF-8/).waitFor();
}

async function expand(page, selector) {
  const details = page.locator(selector);
  if (!await details.evaluate(node => node.open)) await details.locator(":scope > summary").tap();
}

async function download(page, selector) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator(selector).tap()]);
  return file;
}

export async function verifyColumnSettings(browser, device, url) {
  const context = await browser.newContext({ ...device, locale: "ko-KR" });
  const folder = await mkdtemp(join(tmpdir(), "backtest-columns-"));
  const requests = [];
  async function freshPage() {
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    await page.goto(url);
    await page.route(/^https?:\/\//, route => { requests.push(route.request().method()); return route.abort(); });
    await page.evaluate(() => {
      window.completions = [];
      window.PILOT_METRICS = { completed(...args) { window.completions.push(args); } };
    });
    return page;
  }
  try {
    const first = await freshPage();
    for (const [side, csv, fields] of [["baseline", baseline, baseFields], ["candidate", candidate, revisedFields]]) {
      await ledger(first, side, csv);
      await expand(first, "#" + side + "-columns");
      for (const [field, name] of Object.entries(fields)) {
        await first.locator("#" + side + "-column-" + field).selectOption(name);
      }
    }
    await first.locator("#compare-submit").tap();
    assert.equal(await first.locator("[data-net-delta]").innerText(), "-5.00");
    const file = await download(first, "#column-settings-download");
    assert.equal(file.suggestedFilename(), "backtest-columns.json");
    const json = await readFile(await file.path(), "utf8");
    assert.deepEqual(JSON.parse(json), { version: 1, baseline: { delimiter: ";", mapping: baseFields },
      candidate: { delimiter: "\t", mapping: revisedFields } });
    await ledger(first, "baseline", baseline.replace("PRIVATE_KEEP;30", "PRIVATE_KEEP;25"));
    assert.equal(await first.locator("#baseline-column-kept").inputValue(), baseFields.kept);
    await first.locator("#compare-submit").tap();
    assert.equal(await first.locator("[data-net-delta]").innerText(), "0.00");
    await first.close();

    const second = await freshPage();
    await ledger(second, "baseline", nextBase);
    await ledger(second, "candidate", nextRevision);
    assert.equal(await second.locator("#baseline-column-gross").inputValue(), "");
    await expand(second, "#column-settings");
    await pick(second, "#column-settings-file", file.suggestedFilename(), json);
    await second.waitForFunction(name => document.getElementById("candidate-column-gross").value === name, revisedFields.gross);
    assert.equal(await second.locator("#compare-results").isHidden(), true);
    assert.deepEqual(await second.evaluate(() => window.completions), []);
    await second.locator("#compare-submit").tap();
    assert.deepEqual(await second.locator("#totals-rows [data-metric=net] td").allTextContents(), ["26.00", "28.00"]);
    assert.equal(await second.locator("[data-net-delta]").innerText(), "+2.00");
    assert.deepEqual(await second.evaluate(() => window.completions), [[]]);

    const revisionFile = join(folder, "PRIVATE_revision.txt");
    await writeFile(revisionFile, nextRevision);
    const cli = fileURLToPath(new URL("../scripts/audit-ledger.mjs", import.meta.url));
    const report = execFileSync(process.execPath, [cli, "--lang", "ko", "--column-settings", await file.path(),
      "--compare", revisionFile, "-"], { input: nextBase, encoding: "utf8" });
    const browserReport = await download(second, "#compare-report");
    assert.equal(await readFile(await browserReport.path(), "utf8"), report);
    assert.doesNotMatch(report, /PRIVATE_|Order ref|체결 참조/);
    await second.locator("#compare-share-jump").tap();
    assert.doesNotMatch(await second.locator("#share-preview").inputValue(), /PRIVATE_|Order ref|체결 참조/);

    const mismatch = JSON.parse(json);
    mismatch.baseline.mapping.gross = baseFields.fees;
    mismatch.baseline.mapping.fees = baseFields.gross;
    mismatch.candidate.mapping.trade_id = "PRIVATE_MISSING_HEADER";
    await pick(second, "#column-settings-file", "PRIVATE_settings.json", JSON.stringify(mismatch));
    await second.waitForFunction(() => document.getElementById("column-settings-error").textContent.trim() !== "");
    const error = await second.locator("#column-settings-error").innerText();
    assert.match(error, /수정/);
    assert.doesNotMatch(error, /PRIVATE_/);
    assert.equal(await second.locator("#baseline-column-gross").inputValue(), baseFields.gross);
    assert.equal(await second.locator("#candidate-column-trade_id").inputValue(), revisedFields.trade_id);
    assert.deepEqual(await second.evaluate(() => window.completions), [[]]);

    // Hold a file read until Clear has discarded the inputs it targeted.
    await second.evaluate(() => {
      const read = File.prototype.arrayBuffer;
      File.prototype.arrayBuffer = async function () {
        const bytes = await read.call(this);
        if (this.name === "pending.json") await new Promise(resolve => { window.releaseSettings = resolve; });
        return bytes;
      };
    });
    await pick(second, "#column-settings-file", "pending.json", json);
    await second.waitForFunction(() => typeof window.releaseSettings === "function");
    await second.locator("#compare-clear").tap();
    await second.evaluate(() => window.releaseSettings());
    assert.equal(await second.locator("#baseline-text").inputValue(), "");
    assert.equal(await second.locator("#column-settings-status").innerText(), "");
    assert.equal(await second.locator("#column-settings-error").innerText(), "");
    assert.equal(await second.locator("#compare-results").isHidden(), true);
    assert.deepEqual(requests, [], "settings, files, report and share preview stayed local after page load");
  } finally {
    await context.close();
    await rm(folder, { recursive: true, force: true });
  }
}
