import assert from "node:assert/strict";

// Observe only the interface between the ledger UI and the counter.
export async function verifyFileCompletionHook(browser, device, compareUrl) {
  const context = await browser.newContext({ ...device });
  try {
    await context.route("**/pilot-metrics.js*", route => route.fulfill({
      contentType: "text/javascript",
      body: `window.completedCalls = [];
        window.PILOT_METRICS = { completed(...args) { window.completedCalls.push(args); } };`
    }));
    const page = await context.newPage();
    await page.goto(compareUrl + "&example=1");
    await page.locator("#compare-results").waitFor();
    const submit = () => page.locator("#compare-submit").click();
    const calls = () => page.evaluate(() => window.completedCalls);
    const csv = "trade_id,gross,fees\nPRIVATE_TRADE,12345.67,1.23\n";
    async function load(side, contents) {
      const name = "PRIVATE_" + side + ".csv";
      await page.locator("#" + side + "-file").setInputFiles({
        name, mimeType: "text/csv", buffer: Buffer.from(contents)
      });
      await page.locator("#" + side + "-status").getByText(name, {exact: false}).waitFor();
    }

    await submit();
    await page.locator("#compare-sample").click();
    await submit();
    assert.deepEqual(await calls(), [], "example mode and explicit comparison of sample data");

    await load("baseline", csv);
    await submit();
    assert.deepEqual(await calls(), [], "one uploaded file with one sample");

    await load("candidate", "trade_id,gross,fees\nPRIVATE_TRADE,invalid,0\n");
    await submit();
    assert.equal(await page.locator("#compare-results").isHidden(), true);
    assert.deepEqual(await calls(), [], "failed comparison of two files");

    await load("candidate", csv);
    await submit();
    assert.deepEqual(await calls(), [[]], "successful two-file comparison passes zero arguments");

    await page.locator("#candidate-paste > summary").click();
    await page.locator("#candidate-text").fill(csv + "EDITED,7,1\n");
    await submit();
    assert.equal(await page.locator("#compare-results").isVisible(), true);
    assert.deepEqual(await calls(), [[]], "editing the loaded CSV revokes file provenance");

    await page.locator("#compare-clear").click();
    await submit();
    assert.deepEqual(await calls(), [[]], "clear removes both file selections");

    // File inputs work as soon as the HTML is parsed, even while deferred scripts are loading.
    let releaseScript;
    const paused = new Promise(resolve => { releaseScript = resolve; });
    await page.route("**/compare-app.js*", async route => {
      await paused;
      await route.continue();
    });
    await page.goto(compareUrl + "&example=1", {waitUntil: "commit"});
    try {
      await page.locator("#baseline-file").setInputFiles({
        name: "early.csv", mimeType: "text/csv", buffer: Buffer.from(csv)
      });
    } finally { releaseScript(); }
    await page.waitForLoadState("load");
    assert.equal(await page.locator("#baseline-file").evaluate(node => node.files[0]?.name), "early.csv",
      "startup preserves a file selected before the deferred script ran");
    await page.locator("#baseline-status").getByText("early.csv", {exact: false}).waitFor({timeout: 5000});
    assert.equal(await page.locator("#candidate-text").inputValue(), "", "samples cannot mix with the early file");
    await load("candidate", csv);
    await submit();
    assert.deepEqual(await calls(), [[]], "the early file qualifies for the own-file completion");
  } finally {
    await context.close();
  }
}
