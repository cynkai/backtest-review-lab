import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function choose(page, input, name, buffer) {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"), page.locator(input).tap()
  ]);
  await chooser.setFiles({ name, buffer, mimeType: "application/octet-stream" });
}

async function blockNetwork(page, requests) {
  await page.route(/^https?:\/\//, route => {
    requests.push(route.request().method());
    return route.abort();
  });
}

async function downloadExample(page, selector, filename) {
  const [download] = await Promise.all([
    page.waitForEvent("download"), page.locator(selector).tap()
  ]);
  assert.equal(download.suggestedFilename(), filename);
  return readFile(await download.path());
}

export async function verifyLedgerFileEncodings(browser, device, compareUrl) {
  const context = await browser.newContext({ ...device, locale: "ko-KR" });
  const requests = [];
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    await page.goto(compareUrl);
    await page.locator("#compare-format-summary").tap();
    const exampleBase = await downloadExample(page, "#korean-baseline-download", "korean-baseline.csv");
    const exampleRevision = await downloadExample(page, "#korean-revision-download", "korean-revision.txt");
    await blockNetwork(page, requests);
    await page.evaluate(() => {
      window.completionCalls = [];
      window.PILOT_METRICS = { completed(...args) { window.completionCalls.push(args); } };
    });
    await choose(page, "#baseline-file", "korean-baseline.csv", exampleBase);
    await page.locator("#baseline-retry-cp949").tap();
    await choose(page, "#candidate-file", "korean-revision.txt", exampleRevision);
    await page.locator("#candidate-status").getByText(/UTF-16LE/).waitFor();
    await page.locator("#compare-submit").tap();
    await page.locator("#compare-results").waitFor();
    assert.deepEqual(await page.locator("#totals-rows [data-metric=net] td").allTextContents(), ["39.00", "34.00"]);
    assert.deepEqual(await page.evaluate(() => window.completionCalls), [], "downloaded practice files");
    await page.locator("#compare-clear").tap();
    // 81 41 encodes 갂 in Windows-949, outside the original KS X 1001 Hangul set.
    const cp949 = Buffer.concat([Buffer.from("trade_id,gross,fees\r\nPRIVATE_"),
      Buffer.from([0x81, 0x41]), Buffer.from(",30,2\r\nPRIVATE_OLD,12,1\r\n")]);
    const utf16 = Buffer.from("\ufeff총수수료\t거래번호\t수수료 차감 전 손익\r\n3\tPRIVATE_갂\t42\r\n1\tPRIVATE_NEW\t-4\r\n", "utf16le");
    await choose(page, "#baseline-file", "기준.csv", cp949);
    const retry = page.locator("#baseline-retry-cp949");
    await retry.waitFor();
    await choose(page, "#candidate-file", "수정.txt", utf16);
    await page.locator("#candidate-status").getByText(/UTF-16LE/).waitFor();
    await page.locator("#compare-submit").tap();
    assert.equal(await page.locator("#compare-results").isHidden(), true);
    assert.deepEqual(await page.evaluate(() => window.completionCalls), []);
    await retry.tap();
    await page.locator("#baseline-status").getByText(/기준\.csv.*CP949/).waitFor();
    await page.locator("#compare-submit").tap();
    await page.locator("#compare-results").waitFor();
    assert.deepEqual(await page.locator("#totals-rows [data-metric=net] td").allTextContents(), ["39.00", "34.00"]);
    assert.deepEqual(await page.locator("#attr-rows [data-kind=matched] td").allTextContents(), ["1", "+11.00"]);
    assert.equal(await page.locator("[data-net-delta]").textContent(), "-5.00");
    assert.deepEqual(await page.evaluate(() => window.completionCalls), [[]]);
    await page.locator("#compare-share-jump").tap();
    const preview = await page.locator("#share-preview").inputValue();
    assert.match(preview, /-5\.00/);
    assert.doesNotMatch(preview, /PRIVATE_|기준\.csv|수정\.txt/);
    await choose(page, "#baseline-file", "통합문서.xlsx", Buffer.from([0x50, 0x4b, 3, 4, 0, 0]));
    await page.locator("#compare-error").getByText(/CSV/).waitFor();
    assert.equal(await retry.isHidden(), true);
    assert.equal(await page.locator("#compare-results").isHidden(), true);
    assert.equal(await page.locator("#share-preview").count(), 0);

    const ledger = await context.newPage();
    await ledger.goto(new URL("ledger.html?lang=ko", compareUrl).href);
    await blockNetwork(ledger, requests);
    const csv = Buffer.concat([Buffer.from("gross,fees,kept,memo\n12,2,1,"), Buffer.from([0x81, 0x41])]);
    await choose(ledger, "#ledger-file", "메모.csv", csv);
    await ledger.locator("#ledger-retry-cp949").tap();
    await ledger.locator("#ledger-status").getByText(/CP949/).waitFor();
    assert.match(await ledger.locator("#ledger-text").inputValue(), /갂/);
    await ledger.locator("#audit-ledger").tap();
    assert.equal(await ledger.locator("[data-metric=net] [data-column=all]").textContent(), "10.00");
    assert.deepEqual(requests, [], "opening, comparing and preparing the share preview work offline");
  } finally {
    await context.close();
  }
}
