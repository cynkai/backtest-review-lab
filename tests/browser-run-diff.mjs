import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const localFile = relative => fileURLToPath(new URL(relative, import.meta.url));
const cli = localFile("../scripts/audit-ledger.mjs");
const baseline = localFile("../docs/sample-baseline.csv");
const candidate = localFile("../docs/sample-candidate.csv");

async function pasteLedger(page, side, text) {
  const input = page.locator("#" + side + "-text");
  if (!await input.isVisible()) await page.locator("#" + side + "-paste > summary").click();
  await input.fill(text);
}

export async function verifyRunComparison(page, url) {
  await page.goto(url);
  const input = side => page.locator("#" + side + "-text");
  const results = page.locator("#compare-results");
  const report = page.locator("#compare-report");
  const delta = async () => Number((await results.locator("[data-net-delta]").innerText()).replace("−", "-"));
  const error = page.locator("#compare-error");
  const requests = [];
  const remember = request => { if (/^https?:/.test(request.url())) requests.push(request.method()); };
  page.on("request", remember);
  await page.context().setOffline(true);
  try {
    assert.equal(await results.isHidden(), true);
    await page.locator("#compare-sample").click();
    assert.equal(await input("baseline").inputValue(), await readFile(baseline, "utf8"));
    assert.equal(await input("candidate").inputValue(), await readFile(candidate, "utf8"));
    assert.equal(await delta(), -15);
    await page.locator("#compare-ko").click();
    assert.equal(await page.locator("html").getAttribute("lang"), "ko");
    assert.equal(await delta(), -15);
    const [download] = await Promise.all([page.waitForEvent("download"), report.click()]);
    assert.equal(download.suggestedFilename(), "backtest-run-comparison.md");
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    assert.deepEqual(Buffer.concat(chunks), execFileSync(process.execPath, [cli, "--lang", "ko", baseline, "--compare", candidate]));
    await page.locator("#compare-en").click();
    const header = "trade_id,gross,fees\n";
    await pasteLedger(page, "baseline", header);
    assert.equal(await results.isHidden(), true);
    assert.equal(await report.getAttribute("href"), null);
    await page.locator("#candidate-file").setInputFiles({
      name: "revised.csv", mimeType: "text/csv", buffer: Buffer.from(header + "X,2,0.25\n")
    });
    await page.waitForFunction(() => document.getElementById("candidate-text").value.includes("X,2,0.25"));
    await page.locator("#compare-submit").click();
    assert.equal(await delta(), 1.75);
    await pasteLedger(page, "candidate", header + "X,2,0.25\nX,0,0\n");
    await page.locator("#compare-submit").click();
    assert.equal(await results.isHidden(), true);
    assert.match(await error.innerText(), /candidate/i);
    assert.match(await error.innerText(), /3/);
    await page.locator("#compare-clear").click();
    assert.equal(await input("baseline").inputValue(), "");
    assert.equal(await input("candidate").inputValue(), "");
    await verifyMappedShare(page);
    assert.deepEqual(requests, []);
  } finally {
    page.off("request", remember);
    await page.context().setOffline(false);
  }
}

async function verifyMappedShare(page) {
  const header = "Ticket\tBefore costs\tExecution cost\tFlag\tPrivate note";
  const base = [header, "001\t15.25\t1.25\t1\tPRIVATE_NOTE", "002\t-1.50\t0.10\t1\t", "004\t90.00\t0\t0\t"].join("\n");
  await pasteLedger(page, "baseline", base);
  const mapping = page.locator("#baseline-columns");
  assert.equal(await mapping.evaluate(node => node.open), true);
  for (const [field, name] of Object.entries({trade_id:"Ticket", gross:"Before costs", fees:"Execution cost", kept:"Flag"})) {
    await page.locator("#baseline-column-" + field).selectOption(name);
  }
  await page.locator("#candidate-file").setInputFiles({
    name: "PRIVATE_STRATEGY.csv", mimeType: "text/csv",
    buffer: Buffer.from("거래번호;수수료 차감 전 손익;총수수료;포함\n001;17.25;1.25;1\n003;0.65;0.05;1\n")
  });
  await page.locator("#compare-ko").click();
  assert.equal(await page.locator("#baseline-column-trade_id").inputValue(), "Ticket");
  await page.locator("#compare-submit").click();
  assert.equal(await page.locator("[data-net-delta]").innerText(), "+4.20");
  await page.locator("#compare-share > details > summary").click();
  const summary = await page.locator("#share-preview").inputValue();
  for (const text of ["12.40", "16.60", "+4.20", "+0.60", "+1.60", "+2.00"]) assert.ok(summary.includes(text), text);
  assert.doesNotMatch(summary, /PRIVATE|001|002|003|004|Ticket|Before costs|Execution cost|거래번호/);
  assert.ok(!page.url().includes("Ticket"));
  // The browser suite disables the clipboard. The manual fallback must be usable offline.
  await page.locator("#share-copy").click();
  await page.locator("#share-preview").waitFor({state:"visible"});
  assert.equal(await page.locator("#share-preview").evaluate(node => node.selectionEnd - node.selectionStart), summary.length);
  const [image] = await Promise.all([page.waitForEvent("download"), page.locator("#share-image").click()]);
  assert.equal(image.suggestedFilename(), "backtest-comparison-ko.png");
  const chunks = [];
  for await (const chunk of await image.createReadStream()) chunks.push(chunk);
  const png = Buffer.concat(chunks);
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.ok(png.readUInt32BE(16) >= 1000);
  assert.ok(png.readUInt32BE(20) >= 600);
  await pasteLedger(page, "baseline", base.replace("15.25", "14.25"));
  assert.equal(await page.locator("#compare-results").isHidden(), true);
  assert.equal(await page.locator("#share-image").count(), 0);
  assert.equal(await page.locator("#baseline-column-gross").inputValue(), "Before costs");
  await page.locator("#compare-submit").click();
  assert.equal(await page.locator("[data-net-delta]").innerText(), "+5.20");
  await page.locator("#compare-clear").click();
  assert.equal(await page.locator("#baseline-columns").isHidden(), true);
}
