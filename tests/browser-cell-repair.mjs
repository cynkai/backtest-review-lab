import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const filler = Array.from({ length: 473 }, (_, index) => "PRIVATE_FILL_" + index);
const oldId = "PRIVATE_A\npart";
const newId = 'PRIVATE_NEW;"value"';
const baseline = [
  "PRIVATE_BROKER export", "PRIVATE_PERIOD", "", "trade_id;gross;fees;kept",
  '"PRIVATE_A\npart";10;1;0',
  ...filler.map(id => id + ";2;1;1"),
  "PRIVATE_BAD;PRIVATE_BAD_AMOUNT;1;1", '"PRIVATE_A\npart";10;2;1'
].join("\n");
const fixedBaseline = baseline.replace("PRIVATE_BAD_AMOUNT", "20.00")
  .replace('"PRIVATE_A\npart";10;2;1', '"PRIVATE_NEW;""value""";10;2;1');
const candidate = [
  "trade_id,gross,fees", ...filler.map(id => id + ",3,1"),
  "PRIVATE_BAD,22,1", '"PRIVATE_NEW;""value""",14,2'
].join("\n");

async function expand(page, selector) {
  const details = page.locator(selector);
  if (!await details.evaluate(node => node.open)) await details.locator("summary").click();
}

async function choose(page, side, file) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator("#" + side + "-file").click()]);
  await chooser.setFiles(file);
  await page.locator("#" + side + "-status").getByText(/UTF-/).waitFor();
}

async function selectHeader(page) {
  await expand(page, "#baseline-columns");
  await page.locator("#baseline-header-line").selectOption("4");
}

async function downloadText(page, selector) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator(selector).click()]);
  return readFile(await download.path(), "utf8");
}

export async function verifyCellRepair(browser, device, compareUrl) {
  const context = await browser.newContext({ ...device });
  const folder = await mkdtemp(join(tmpdir(), "backtest-cell-repair-"));
  const baselineFile = join(folder, "PRIVATE_BASE.csv");
  const candidateFile = join(folder, "PRIVATE_REVISION.csv");
  const fixedFile = join(folder, "PRIVATE_FIXED.csv");
  const otherFile = join(folder, "PRIVATE_OTHER.csv");
  const baseBytes = Buffer.from("\ufeff" + baseline.replaceAll("\n", "\r\n"));
  const candidateBytes = Buffer.from("\ufeff" + candidate.replaceAll("\n", "\r\n"), "utf16le");
  const network = [], errors = [];
  async function openPage() {
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.on("pageerror", error => errors.push(error.message));
    const block = route => { network.push(route.request().url()); return route.abort(); };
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
  async function verifyError(page, line, value) {
    await page.locator("#repair-value").waitFor();
    assert.equal(await page.locator("#repair-value").inputValue(), value);
    assert.equal(await page.locator(":focus").getAttribute("id"), "repair-title");
    assert.match(await page.locator("#compare-error").innerText(), new RegExp("Line " + line + "\\.|" + line + "행"));
    assert.doesNotMatch(await page.locator("#compare-error").innerText(), /PRIVATE_/);
    assert.equal(await page.locator("#compare-results").isHidden(), true);
  }
  try {
    await writeFile(baselineFile, baseBytes);
    await writeFile(candidateFile, candidateBytes);
    await writeFile(fixedFile, fixedBaseline);
    await writeFile(otherFile, candidate + "\n");
    const page = await openPage();
    await choose(page, "baseline", baselineFile);
    await choose(page, "candidate", candidateFile);
    await selectHeader(page);
    await page.locator("#compare-submit").click();
    await verifyError(page, 480, "PRIVATE_BAD_AMOUNT");
    assert.equal(await page.locator("#baseline-paste").evaluate(node => node.open), false);
    const source = await page.locator("#baseline-text").inputValue();
    const otherSource = await page.locator("#candidate-text").inputValue();
    await page.locator("#repair-apply").click();
    assert.equal(await page.locator("#baseline-file").evaluate(node => node.files.length), 1);
    assert.equal(await page.locator("#baseline-text").inputValue(), source, "unchanged correction preserves the input");

    await page.locator("#repair-value").fill("20.00");
    const language = await page.locator("html").getAttribute("lang");
    await page.locator("#compare-" + (language === "ko" ? "en" : "ko")).click();
    assert.equal(await page.locator("#repair-value").inputValue(), "20.00", "changing language preserves the draft");
    await page.locator("#compare-" + language).click();
    await page.locator("#repair-apply").click();
    await verifyError(page, 481, oldId);
    assert.equal(await page.locator("#baseline-file").evaluate(node => node.files.length), 0);
    assert.equal(await page.locator("#baseline-text").inputValue(), source.replace("PRIVATE_BAD_AMOUNT", "20.00"));
    const duplicateNotice = await page.locator("#repair-title").locator("..").innerText();
    assert.match(duplicateNotice, /(?:line|Line) 5\b|5행/);
    await page.locator("#repair-value").fill(newId);
    await page.locator("#repair-apply").click();
    await page.locator("#compare-results").waitFor();
    assert.deepEqual(await page.locator("#totals-rows [data-metric=net] td").allTextContents(), ["500.00", "979.00"]);
    assert.equal(await page.locator("[data-net-delta]").innerText(), "+479.00");
    assert.deepEqual(await page.locator("#attr-rows [data-kind=matched] td").allTextContents(), ["475", "+479.00"]);
    assert.equal(await page.locator("#baseline-text").inputValue(), fixedBaseline);
    assert.equal(await page.locator("#candidate-text").inputValue(), otherSource);
    assert.equal(await page.locator("#baseline-header-line").inputValue(), "4");
    assert.equal(await page.locator("#repair-value").isHidden(), true);
    assert.equal(await page.locator("#repair-value").inputValue(), "");
    assert.match(await page.locator("#baseline-status").innerText(), /tab|탭/);
    await page.locator("#compare-submit").click();
    assert.deepEqual(await completions(page), [], "in-tab corrections remain outside own-file completions");

    const settings = await downloadText(page, "#column-settings-download");
    const report = await downloadText(page, "#compare-report");
    await page.locator("#compare-share-jump").click();
    const link = new URL(await page.locator("#share-link-open").getAttribute("href"));
    assert.equal(link.hash, "#v1.-.475.50000.475.97900.end");
    for (const output of [settings, report, link.href, await page.locator("#share-preview").inputValue(), page.url()]) {
      assert.doesNotMatch(output, /PRIVATE_|PRIVATE_BAD_AMOUNT|firstLine|start.*end/);
    }

    await expand(page, "#compare-format");
    const [practice] = await Promise.all([context.waitForEvent("page"), page.locator("#repair-example").click()]);
    try {
      await practice.locator("#repair-value").waitFor();
      assert.equal(await practice.locator("#repair-value").inputValue(), "?");
      await practice.locator("#repair-value").fill("11");
      await practice.locator("#repair-apply").click();
      assert.equal(await practice.locator("[data-net-delta]").innerText(), "-15.00");
    } finally { await practice.close(); }
    assert.equal(await page.locator("#baseline-text").inputValue(), fixedBaseline);

    const discard = page.locator("#baseline-restore-ledger");
    assert.equal(await discard.isVisible(), true);
    assert.equal(await page.locator("#candidate-restore-ledger").isHidden(), true);
    await discard.click();
    await verifyError(page, 480, "PRIVATE_BAD_AMOUNT");
    assert.equal(await page.locator("#baseline-text").inputValue(), source);
    assert.equal(await page.locator("#candidate-text").inputValue(), otherSource);
    assert.equal(await page.locator("#baseline-header-line").inputValue(), "4");
    assert.equal(await discard.isHidden(), true);
    assert.equal(await page.locator("#compare-report").getAttribute("href"), null);
    assert.deepEqual(await completions(page), []);

    await choose(page, "baseline", fixedFile);
    await choose(page, "candidate", candidateFile);
    await page.locator("#compare-submit").click();
    assert.deepEqual(await completions(page), [[]], "fresh valid native files still qualify");

    await choose(page, "baseline", baselineFile);
    await page.locator("#compare-submit").click();
    await verifyError(page, 480, "PRIVATE_BAD_AMOUNT");
    await page.locator("#repair-value").fill("PRIVATE_STALE_DRAFT");
    await choose(page, "candidate", otherFile);
    assert.equal(await page.locator("#repair-value").isHidden(), true);
    assert.equal(await page.locator("#repair-value").inputValue(), "");
    assert.equal(await page.locator("#baseline-text").inputValue(), source);
    await page.locator("#compare-submit").click();
    await verifyError(page, 480, "PRIVATE_BAD_AMOUNT");
    await page.locator("#repair-value").fill("PRIVATE_STALE_DRAFT");
    await expand(page, "#baseline-columns");
    await page.locator("#baseline-amount-format").selectOption("grouped");
    assert.equal(await page.locator("#repair-value").isHidden(), true);
    assert.equal(await page.locator("#repair-value").inputValue(), "");
    await page.locator("#compare-submit").click();
    await verifyError(page, 480, "PRIVATE_BAD_AMOUNT");
    await page.locator("#repair-value").fill("PRIVATE_STALE_DRAFT");
    await page.locator("#compare-clear").click();
    assert.equal(await page.locator("#repair-value").isHidden(), true);
    assert.equal(await page.locator("#repair-value").inputValue(), "");
    for (const side of ["baseline", "candidate"]) assert.equal(await page.locator("#" + side + "-text").inputValue(), "");
    assert.deepEqual(await completions(page), [[]]);
    await page.close();
    const fields = await openPage();
    for (const [side, text] of [
      ["baseline", "trade_id,gross,fees,kept\nPRIVATE_KEEP,10,1,1\nPRIVATE_OTHER,20,1,0"],
      ["candidate", 'trade_id,gross,fees,kept\nPRIVATE_KEEP,10,-1,maybe\n" PRIVATE_OTHER ",20,1,1']
    ]) {
      await choose(fields, side, {name: side + ".csv", mimeType: "text/csv", buffer: Buffer.from(text)});
    }
    await fields.locator("#compare-submit").click();
    await verifyError(fields, 2, "-1");
    await fields.locator("#repair-value").fill("-2");
    await fields.locator("#repair-apply").click();
    await verifyError(fields, 2, "-2");
    await fields.locator("#repair-value").fill("2");
    await fields.locator("#repair-apply").click();
    await verifyError(fields, 2, "maybe");
    await fields.locator("#repair-value").fill("1");
    await fields.locator("#repair-apply").click();
    await verifyError(fields, 3, " PRIVATE_OTHER ");
    await fields.locator("#repair-value").fill("PRIVATE_OTHER");
    await fields.locator("#repair-apply").click();
    assert.deepEqual(await fields.locator("#totals-rows [data-metric=net] td").allTextContents(), ["9.00", "27.00"]);
    assert.equal(await fields.locator("[data-net-delta]").innerText(), "+18.00");
    assert.deepEqual(await completions(fields), []);
    assert.doesNotMatch(await fields.evaluate(() => JSON.stringify({...localStorage})), /PRIVATE_/);
    assert.deepEqual(await readFile(baselineFile), baseBytes);
    assert.deepEqual(await readFile(candidateFile), candidateBytes);
    assert.deepEqual(network, [], "correction, settings and share flows send no requests");
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    await rm(folder, { recursive: true, force: true });
  }
}
