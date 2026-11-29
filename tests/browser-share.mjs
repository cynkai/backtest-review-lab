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
  assert.ok(text.includes("https://cynkai.github.io/backtest-review-lab/result.html?lang=en#v1."));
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
  assert.deepEqual(await page.locator(".share-overview dd").allTextContents(), ["10.00 USD · 1 trade", "20.00 USD · 1 trade", "+10.00 USD"]);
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
    Object.defineProperty(navigator, "canShare", {configurable:true, value:() => true});
    globalThis.shareBlobs = [];
    HTMLCanvasElement.prototype.toBlob = function (callback) { original.call(this, blob => globalThis.shareBlobs.push(() => callback(blob))); };
    const csv = "trade_id,gross,fees\nA,0,0\n";
    const result = globalThis.LEDGER_AUDIT.compareRuns(csv,csv);
    globalThis.COMPARE_SHARE.render(result,"en");
    globalThis.COMPARE_SHARE.render(result,"ko");
    HTMLCanvasElement.prototype.toBlob = original;
  });
  await page.waitForFunction(() => globalThis.shareBlobs.length === 2);
  assert.equal(await page.locator("#share-native").evaluate(button => button.hidden), true);
  await page.evaluate(() => { globalThis.shareBlobs[1](); globalThis.shareBlobs[0](); });
  assert.equal(await page.locator("#share-currency").inputValue(), "");
  assert.equal(await page.locator("#share-image").getAttribute("download"), "backtest-comparison-ko.png");
  assert.ok((await page.locator("#share-preview").inputValue()).includes("순손익 변화 · 0.00"));
  await page.evaluate(() => {
    globalThis.textShareCalls = [];
    Object.defineProperty(navigator, "canShare", {configurable:true, value:payload => typeof payload.text === "string" && !payload.files});
    Object.defineProperty(navigator, "share", {configurable:true, value:async payload => {globalThis.textShareCalls.push(payload);}});
    const csv = "trade_id,gross,fees\nprivate-id-must-stay-local,11,1\n";
    globalThis.COMPARE_SHARE.render(globalThis.LEDGER_AUDIT.compareRuns(csv,csv), "ko");
    globalThis.COMPARE_SHARE.open();
  });
  assert.equal(await page.locator("#compare-share > details").evaluate(node => node.open), true);
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "비교 결과 공유");
  assert.equal(await page.locator("#share-native").innerText(), "요약 공유…");
  await page.locator("#share-image").waitFor({state:"visible"});
  await page.locator("#share-native").click();
  const sharedText = await page.locator("#share-preview").inputValue();
  assert.deepEqual(await page.evaluate(() => globalThis.textShareCalls), [{text:sharedText}]);
  assert.ok(!sharedText.includes("private-id-must-stay-local"));
  assert.ok((await page.locator("#share-help").innerText()).includes("카카오톡"));
  assert.equal(await page.locator("#share-full-size").getAttribute("href"), await page.locator("#share-image").getAttribute("href"));
  await page.evaluate(() => {
    Object.defineProperty(navigator, "canShare", {configurable:true, value:undefined});
    Object.defineProperty(navigator, "share", {configurable:true, value:payload => {
      globalThis.pendingSharePayload = payload;
      return new Promise(resolve => {globalThis.finishShare = resolve;});
    }});
    const csv = "trade_id,gross,fees\nA,0,0\n";
    globalThis.shareTestResult = globalThis.LEDGER_AUDIT.compareRuns(csv,csv);
    globalThis.COMPARE_SHARE.render(globalThis.shareTestResult,"en");
  });
  await page.locator("#share-native").click();
  await page.evaluate(() => globalThis.COMPARE_SHARE.render(globalThis.shareTestResult,"ko"));
  assert.equal(await page.locator("#share-native").isDisabled(), true);
  await page.evaluate(() => globalThis.finishShare());
  await page.waitForFunction(() => !document.getElementById("share-native").disabled);
  assert.equal(await page.locator("#share-status").innerText(), "");
  await page.evaluate(() => {
    Object.defineProperty(navigator,"share",{configurable:true,value:undefined});
    globalThis.COMPARE_SHARE.render(globalThis.shareTestResult,"ko");
  });
  assert.equal(await page.locator("#share-native").isHidden(), true);
  assert.equal(await page.locator("#share-copy").isVisible(), true);
  await page.locator("#share-image").waitFor({state:"visible"});
  assert.ok((await page.locator("#share-help").innerText()).includes("해당 파일을 첨부"));
  await page.evaluate(() => {
    const toBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = callback => callback(null);
    Object.defineProperty(navigator, "share", {configurable:true, value:async payload => {globalThis.fallbackPayload = payload;}});
    globalThis.COMPARE_SHARE.render(globalThis.shareTestResult, "en");
    HTMLCanvasElement.prototype.toBlob = toBlob;
  });
  assert.equal(await page.locator("#share-image").isHidden(), true);
  await page.locator("#share-native").click();
  assert.deepEqual(await page.evaluate(() => globalThis.fallbackPayload), {text:await page.locator("#share-preview").inputValue()});
  await page.evaluate(() => {
    Object.defineProperty(navigator,"share",{configurable:true,value:async () => {throw new Error("must not be called");}});
    Object.defineProperty(navigator,"canShare",{configurable:true,value:() => false});
    globalThis.COMPARE_SHARE.render(globalThis.shareTestResult,"en");
  });
  assert.equal(await page.locator("#share-native").isHidden(), true);
  assert.equal(await page.locator("#share-link-native").isHidden(), true);
  const address = page.url();
  await page.evaluate(() => {
    Object.defineProperty(navigator, "canShare", {configurable:true, value:payload => typeof payload.url === "string"});
    Object.defineProperty(navigator, "share", {configurable:true, value:async payload => {globalThis.sharedLinkPayload = payload;}});
    Object.defineProperty(navigator, "clipboard", {configurable:true, value:undefined});
    globalThis.COMPARE_SHARE.render(globalThis.shareTestResult,"en");
  });
  const link = await page.locator("#share-link-open").getAttribute("href");
  assert.ok(link.startsWith("https://cynkai.github.io/backtest-review-lab/result.html?lang=en#v1."));
  assert.equal(await page.locator("#share-link-groups").isChecked(), false);
  assert.equal(await page.locator("#share-link-overview > div").count(), 3);
  assert.equal(await page.evaluate(url => RESULT_LINK.decode(new URL(url).hash).attribution, link), null);
  await page.locator("#share-link-copy").click();
  assert.equal(await page.evaluate(() => document.activeElement.id), "share-link-preview");
  assert.equal(await page.locator("#share-link-preview").inputValue(), link);
  assert.equal(await page.locator("#share-link-preview").evaluate(node => node.selectionEnd - node.selectionStart), link.length);
  assert.equal(await page.locator("#share-link-preview").isVisible(), true);
  await page.locator("#share-link-native").click();
  assert.deepEqual(await page.evaluate(() => globalThis.sharedLinkPayload), {url:link});
  await page.evaluate(() => Object.defineProperty(navigator, "share", {configurable:true, value:async () => {throw new DOMException("Dismissed", "AbortError");}}));
  await page.locator("#share-link-native").click();
  assert.equal(await page.locator("#share-link-status").innerText(), "Share dialog closed.");
  assert.equal(await page.locator("#share-link-native").isEnabled(), true);
  await page.locator("#share-link-groups").check();
  assert.equal(await page.locator("#share-link-overview > div").count(), 6);
  const expandedLink = await page.locator("#share-link-open").getAttribute("href");
  assert.notEqual(expandedLink, link);
  assert.notEqual(await page.evaluate(url => RESULT_LINK.decode(new URL(url).hash).attribution, expandedLink), null);
  await page.locator("#share-currency").selectOption("KRW");
  await page.evaluate(() => COMPARE_SHARE.render(globalThis.shareTestResult, "ko"));
  assert.equal(await page.locator("#share-link-groups").isChecked(), true);
  assert.equal(await page.locator("#share-currency").inputValue(), "KRW");
  const koreanLink = await page.locator("#share-link-open").getAttribute("href");
  assert.ok(koreanLink.includes("?lang=ko#"));
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", {configurable:true, value:{writeText:async text => {globalThis.copiedShareText = text;}}}));
  await page.locator("#share-link-copy").click();
  assert.equal(await page.evaluate(() => globalThis.copiedShareText), koreanLink);
  assert.equal(page.url(), address);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", {configurable:true, value:payload => {
      globalThis.pendingSharePayload = payload;
      return new Promise(resolve => {globalThis.finishShare = resolve;});
    }});
  });
  await page.locator("#share-link-native").click();
  await page.evaluate(() => COMPARE_SHARE.render(globalThis.shareTestResult, "en"));
  assert.equal(await page.locator("#share-link-native").isDisabled(), true);
  await page.evaluate(() => globalThis.finishShare());
  await page.waitForFunction(() => !document.getElementById("share-link-native").disabled);
  assert.equal(await page.locator("#share-link-status").innerText(), "");
  await page.evaluate(() => {
    COMPARE_SHARE.render(null, "en");
    COMPARE_SHARE.render(globalThis.shareTestResult, "en");
  });
  assert.equal(await page.locator("#share-link-groups").isChecked(), false);
  assert.equal(await page.locator("#share-currency").inputValue(), "");
  await page.evaluate(() => {
    globalThis.COMPARE_SHARE.render(null,"ko");
    for (const [key, descriptor] of Object.entries(globalThis.shareNavigatorDescriptors)) {
      if (descriptor) Object.defineProperty(navigator,key,descriptor);
      else delete navigator[key];
    }
    delete globalThis.shareNavigatorDescriptors;
  });
}
