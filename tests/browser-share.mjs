import assert from "node:assert/strict";

export async function verifyComparisonSharing(page) {
  const host = page.locator("#compare-share");
  await page.evaluate(() => {
    globalThis.shareNavigatorDescriptors = Object.fromEntries(["share", "canShare", "clipboard"].map(key => [key, Object.getOwnPropertyDescriptor(navigator, key)]));
    document.getElementById("compare-results").hidden = false;
    Object.defineProperty(navigator, "canShare", {configurable:true, value:({files}) => files.length === 1 && files[0].type === "image/png"});
    Object.defineProperty(navigator, "share", {configurable:true, value:async ({files}) => {
      globalThis.sharedImageBytes = [...new Uint8Array(await files[0].arrayBuffer())];
    }});
    const csv = "trade_id,gross,fees\nprivate-id-must-stay-local,11,1\n";
    globalThis.COMPARE_SHARE.render(globalThis.LEDGER_AUDIT.compareRuns(csv, csv.replace("11,1", "21,1"), {includeTrades:true}), "en");
  });
  await host.locator("details").first().locator("summary").first().click();
  await page.locator("#share-image").waitFor({state:"visible"});
  const text = await page.locator("#share-preview").inputValue();
  assert.ok(text.includes("+10.00"));
  assert.ok(!text.includes("private-id-must-stay-local"));
  assert.ok(text.includes("https://cynkai.github.io/backtest-review-lab/compare.html?lang=en"));
  assert.equal(await page.locator("#share-image").getAttribute("href"), await page.locator("#share-card-preview").getAttribute("src"));
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#share-image").click()]);
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const png = Buffer.concat(chunks);
  assert.deepEqual([...png.subarray(0, 8)], [137,80,78,71,13,10,26,10]);
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 1000);
  await page.locator("#share-native").click();
  await page.waitForFunction(() => document.getElementById("share-status").textContent === "Share dialog completed.");
  assert.deepEqual(Buffer.from(await page.evaluate(() => globalThis.sharedImageBytes)), png);
  await page.evaluate(() => Object.defineProperty(navigator, "share", {configurable:true, value:async () => {throw new DOMException("Dismissed", "AbortError");}}));
  await page.locator("#share-native").click();
  await page.waitForFunction(() => document.getElementById("share-status").textContent === "Share dialog closed.");
  assert.equal(await page.locator("#share-native").isEnabled(), true);
  await page.evaluate(() => Object.defineProperty(navigator, "share", {configurable:true, value:async () => {throw new Error("Rejected");}}));
  await page.locator("#share-native").click();
  await page.waitForFunction(() => document.getElementById("share-status").textContent.includes("Sharing did not finish"));
  assert.equal(await page.locator("#share-native").isEnabled(), true);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {configurable:true, value:{writeText:async () => {throw new Error("Permission denied");}}}));
  await page.locator("#share-copy").click();
  await page.waitForFunction(() => document.activeElement.id === "share-preview");
  assert.equal(await page.locator("#share-preview").evaluate(node => node.selectionEnd - node.selectionStart), text.length);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {configurable:true, value:{writeText:async text => {globalThis.copiedShareText = text;}}}));
  await page.locator("#share-copy").click();
  assert.equal(await page.evaluate(() => globalThis.copiedShareText), text);
  assert.equal(await page.locator("#share-status").innerText(), "Summary copied.");
  assert.equal(await page.locator("#share-currency").inputValue(), "");
  await page.locator("#share-currency").selectOption("USD");
  assert.equal(await page.evaluate(() => document.activeElement.id), "share-currency");
  assert.ok((await page.locator("#share-preview").inputValue()).includes("Amounts in USD, after fees."));
  assert.ok((await page.locator("#share-preview").inputValue()).includes("+10.00"));
  await page.evaluate(() => Object.defineProperty(navigator, "share", {configurable:true, value:async ({files}) => {
    globalThis.sharedImageBytes = [...new Uint8Array(await files[0].arrayBuffer())];
  }}));
  await page.locator("#share-image").waitFor({state:"visible"});
  const [currencyDownload] = await Promise.all([page.waitForEvent("download"), page.locator("#share-image").click()]);
  const currencyChunks = [];
  for await (const chunk of await currencyDownload.createReadStream()) currencyChunks.push(chunk);
  await page.locator("#share-native").click();
  await page.waitForFunction(() => document.getElementById("share-status").textContent === "Share dialog completed.");
  assert.deepEqual(Buffer.from(await page.evaluate(() => globalThis.sharedImageBytes)), Buffer.concat(currencyChunks));
  await page.evaluate(() => {
    const csv = "trade_id,gross,fees\nA,0,0\n";
    globalThis.COMPARE_SHARE.render(globalThis.LEDGER_AUDIT.compareRuns(csv,csv),"ko");
  });
  assert.equal(await page.locator("#share-currency").inputValue(), "USD");
  assert.ok((await page.locator("#share-preview").inputValue()).includes("금액 단위 USD"));
  await page.evaluate(() => globalThis.COMPARE_SHARE.render(null, "en"));
  assert.equal(await host.isHidden(), true);
  assert.equal(await page.locator("#share-image").count(), 0);
  assert.equal(await page.locator("#share-preview").count(), 0);
  await page.evaluate(() => {
    const original = HTMLCanvasElement.prototype.toBlob;
    globalThis.shareBlobs = [];
    HTMLCanvasElement.prototype.toBlob = function (callback) { original.call(this, blob => globalThis.shareBlobs.push(() => callback(blob))); };
    const csv = "trade_id,gross,fees\nA,0,0\n";
    const result = globalThis.LEDGER_AUDIT.compareRuns(csv,csv);
    globalThis.COMPARE_SHARE.render(result,"en");
    globalThis.COMPARE_SHARE.render(result,"ko");
    HTMLCanvasElement.prototype.toBlob = original;
  });
  await page.waitForFunction(() => globalThis.shareBlobs.length === 2);
  await page.evaluate(() => { globalThis.shareBlobs[1](); globalThis.shareBlobs[0](); });
  assert.equal(await page.locator("#share-currency").inputValue(), "");
  assert.equal(await page.locator("#share-image").getAttribute("download"), "backtest-comparison-ko.png");
  assert.ok((await page.locator("#share-preview").inputValue()).includes("순손익 변화 · 0.00"));
  await page.evaluate(() => {
    globalThis.COMPARE_SHARE.render(null,"ko");
    for (const [key, descriptor] of Object.entries(globalThis.shareNavigatorDescriptors)) {
      if (descriptor) Object.defineProperty(navigator,key,descriptor);
      else delete navigator[key];
    }
    delete globalThis.shareNavigatorDescriptors;
  });
}
