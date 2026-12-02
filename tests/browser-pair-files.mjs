import assert from "node:assert/strict";

export async function choosePairFiles(page, files) {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"), page.locator("#compare-pair-file").tap()
  ]);
  assert.equal(chooser.isMultiple(), true);
  await chooser.setFiles(files);
}

const payload = (name, contents) => ({ name, mimeType: "text/csv", buffer: Buffer.from(contents) });
const baseline = payload("PRIVATE_original.csv", ",trade_id,gross,fees\n0,PRIVATE_A,30,2\n1,PRIVATE_OLD,12,1\n");
const candidate = payload("PRIVATE_revision.csv", "trade_id,gross,fees,\nPRIVATE_A,42,3,PRIVATE_note\nPRIVATE_NEW,-4,1,PRIVATE_note\n");

async function ready(page, side, name) {
  await page.locator("#" + side + "-status").getByText(name, { exact: false }).waitFor();
}

async function selection(page) {
  return page.evaluate(() => ["baseline", "candidate"].map(side => ({
    name: document.getElementById(side + "-file").files[0]?.name ?? "",
    text: document.getElementById(side + "-text").value,
    status: document.getElementById(side + "-status").textContent,
    columns: [...document.querySelectorAll("#" + side + "-columns select")].map(node => node.value)
  })));
}

export async function verifyPairFiles(browser, device, compareUrl) {
  const context = await browser.newContext({ ...device, locale: "ko-KR" });
  const errors = [];
  const requests = [];
  try {
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: {
        writeText: async text => { window.copiedPairLink = text; }
      } });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(compareUrl);
    await page.route(/^https?:\/\//, route => {
      requests.push(route.request().url());
      return route.abort();
    });

    await choosePairFiles(page, [baseline, candidate]);
    await ready(page, "baseline", baseline.name);
    await ready(page, "candidate", candidate.name);
    assert.deepEqual((await selection(page)).map(side => side.name), [baseline.name, candidate.name]);
    assert.equal(await page.locator("#compare-results").isHidden(), true, "selection requires explicit comparison");
    await page.locator("#compare-submit").tap();
    await page.locator("#compare-results").waitFor();
    assert.deepEqual(await page.locator("#totals-rows [data-metric=net] td").allTextContents(), ["39.00", "34.00"]);
    assert.equal(await page.locator("[data-net-delta]").textContent(), "-5.00");
    await page.locator("#compare-share-jump").tap();
    await page.locator("#share-currency").selectOption("KRW");
    await page.locator("#share-kakao-copy").tap();
    const shared = await page.evaluate(() => window.copiedPairLink);
    assert.equal(shared, "https://cynkai.github.io/backtest-review-lab/result.html?lang=ko&via=kakao#v1.KRW.2.3900.2.3400.end");
    assert.doesNotMatch(await page.locator("#share-preview").inputValue(), /PRIVATE_|original\.csv|revision\.csv/);

    // A wrong nonzero count cannot replace either selected file or its existing result.
    const originalSelection = await selection(page);
    for (const files of [[baseline], [baseline, candidate, payload("third.csv", "trade_id,gross,fees\nC,1,0")]]) {
      await choosePairFiles(page, files);
      assert.equal(await page.locator("#compare-pair-file").getAttribute("aria-invalid"), "true");
      assert.deepEqual(await selection(page), originalSelection);
      assert.equal(await page.locator("#compare-results").isVisible(), true);
      assert.equal(await page.locator("[data-net-delta]").textContent(), "-5.00");
      assert.equal(await page.locator("#share-link-open").getAttribute("href"), shared.replace("&via=kakao", ""));
    }

    await page.locator("#compare-swap").tap();
    assert.deepEqual((await selection(page)).map(side => side.name), [candidate.name, baseline.name]);
    assert.equal(await page.locator("[data-net-delta]").textContent(), "+5.00");
    // Repeating the exact native picker selection restores its delivered order.
    await choosePairFiles(page, [baseline, candidate]);
    await ready(page, "baseline", baseline.name);
    await ready(page, "candidate", candidate.name);
    assert.equal(await page.locator("#compare-pair-file").inputValue(), "");
    assert.notEqual(await page.locator("#compare-pair-file").getAttribute("aria-invalid"), "true");
    assert.deepEqual((await selection(page)).map(({ name, text, status }) => ({ name, text, status })),
      originalSelection.map(({ name, text, status }) => ({ name, text, status })));
    assert.equal(await page.locator("#compare-results").isHidden(), true);
    console.log("PASS pair chooser: delivered roles, aggregate Kakao link, rejected counts preserve result, swap and same-pair reselection");

    const korean = payload("PRIVATE_CP949.csv", Buffer.concat([
      Buffer.from("trade_id,gross,fees\nPRIVATE_"), Buffer.from([0x81, 0x41]), Buffer.from(",30,2\n")
    ]));
    await choosePairFiles(page, [korean, candidate]);
    await page.locator("#baseline-retry-cp949").waitFor();
    await ready(page, "candidate", candidate.name);
    const retained = (await selection(page))[1];
    await page.locator("#baseline-retry-cp949").tap();
    await ready(page, "baseline", korean.name);
    assert.deepEqual((await selection(page))[1], retained, "CP949 retry preserves the other side");
    await page.locator("#compare-submit").tap();
    await page.locator("#compare-results").waitFor();
    assert.equal(await page.locator("[data-net-delta]").textContent(), "+6.00");

    // Inject only the OS read failure, then recover through the ordinary individual picker.
    await page.evaluate(() => {
      const read = File.prototype.arrayBuffer;
      File.prototype.arrayBuffer = function () {
        if (this.name !== "unreadable.csv") return read.call(this);
        File.prototype.arrayBuffer = read;
        return Promise.reject(new DOMException("Unavailable", "NotReadableError"));
      };
    });
    await choosePairFiles(page, [baseline, { ...candidate, name: "unreadable.csv" }]);
    await ready(page, "baseline", baseline.name);
    await page.locator("#compare-error").waitFor();
    const goodSide = (await selection(page))[0];
    const [retry] = await Promise.all([
      page.waitForEvent("filechooser"), page.locator("#candidate-file").tap()
    ]);
    await retry.setFiles(candidate);
    await ready(page, "candidate", candidate.name);
    assert.deepEqual((await selection(page))[0], goodSide);
    await page.locator("#compare-submit").tap();
    await page.locator("#compare-results").waitFor();
    assert.equal(await page.locator("[data-net-delta]").textContent(), "-5.00");
    console.log("PASS pair recovery: CP949 retry and unreadable one-side replacement retain the other ledger");

    // Obsolete reads finish after a second pair has already been selected and compared.
    await page.evaluate(() => {
      const read = File.prototype.arrayBuffer;
      window.pendingPairReads = [];
      File.prototype.arrayBuffer = function () {
        if (!this.name.startsWith("stale-")) return read.call(this);
        return new Promise(resolve => window.pendingPairReads.push(async () => resolve(await read.call(this))));
      };
      window.restorePairReader = () => { File.prototype.arrayBuffer = read; };
    });
    await choosePairFiles(page, [{ ...candidate, name: "stale-baseline.csv" }, { ...baseline, name: "stale-candidate.csv" }]);
    await page.waitForFunction(() => window.pendingPairReads.length === 2);
    await choosePairFiles(page, [baseline, candidate]);
    await ready(page, "baseline", baseline.name);
    await ready(page, "candidate", candidate.name);
    await page.locator("#compare-submit").tap();
    await page.locator("#compare-results").waitFor();
    const latest = await selection(page);
    await page.evaluate(async () => {
      await Promise.all(window.pendingPairReads.map(release => release()));
      window.restorePairReader();
    });
    assert.deepEqual(await selection(page), latest);
    assert.equal(await page.locator("[data-net-delta]").textContent(), "-5.00");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(requests, [], "paired local files and Kakao link preparation stay offline");
    assert.deepEqual(errors, []);
    console.log("PASS pair replacement: obsolete pending reads cannot overwrite the latest files or result");
  } finally {
    await context.close();
  }
}
