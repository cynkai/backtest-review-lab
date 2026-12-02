import assert from "node:assert/strict";

const site = "https://cynkai.github.io/backtest-review-lab/";
const header = "trade_id,gross,fees,PRIVATE_CUSTOM_COLUMN\n";
const baseline = "PRIVATE_KEEP,11,1,PRIVATE_NOTE\nPRIVATE_OLD,21,1,\nPRIVATE_X,-4,1,\nPRIVATE_Y,5,1,";
const candidate = "PRIVATE_KEEP,10,3,PRIVATE_NOTE\nPRIVATE_X,-4,1,\nPRIVATE_Y,5,1,\nPRIVATE_NEW,9,1,";

async function chooseLedger(page, side, rows) {
  const name = "PRIVATE_" + side + ".csv";
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.locator("#" + side + "-file").tap()
  ]);
  await chooser.setFiles({ name, mimeType: "text/csv", buffer: Buffer.from(header + rows) });
  await page.locator("#" + side + "-status").getByText(name, { exact: false }).waitFor();
}

async function copyResultLink(page) {
  await page.evaluate(() => { window.copiedResult = null; });
  await page.locator("#share-link-copy").tap();
  await page.waitForFunction(() => Boolean(window.copiedResult));
  const url = new URL(await page.evaluate(() => window.copiedResult));
  assert.equal(url.origin + url.pathname, site + "result.html");
  assert.equal(url.search, "?lang=ko");
  assert.equal(url.href, await page.locator("#share-link-open").getAttribute("href"));
  assert.doesNotMatch(decodeURIComponent(url.href), /PRIVATE|\.csv|trade_id|gross|fees/);
  return url;
}

export async function verifyResultLinkJourney(browser, device, compareUrl, server) {
  const sender = await browser.newContext({ ...device, locale: "ko-KR" });
  const recipient = await browser.newContext({ ...device, locale: "en-US" });
  const receivedRequests = [];
  const captureRequest = request => receivedRequests.push({
    method: request.method, url: request.url, referer: request.headers.referer || ""
  });
  const errors = [];
  try {
    await sender.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async value => { window.copiedResult = value; } } });
    });
    const from = await sender.newPage();
    from.on("pageerror", error => errors.push(error.message));
    await from.goto(compareUrl);
    await chooseLedger(from, "baseline", baseline);
    await chooseLedger(from, "candidate", candidate);
    await from.locator("#compare-submit").tap();
    await from.locator("#compare-share-jump").tap();
    await from.locator("#share-currency").selectOption("KRW");
    assert.equal(await from.locator("#share-link-groups").isChecked(), false);
    const totals = await copyResultLink(from);
    await from.locator("#share-link-groups").check();
    const groups = await copyResultLink(from);
    assert.notEqual(groups.href, totals.href);
    assert.equal(from.url(), compareUrl);
    await sender.close();

    const to = await recipient.newPage();
    to.on("pageerror", error => errors.push(error.message));
    const unexpectedOrigins = [];
    to.on("request", request => {
      const url = new URL(request.url());
      if (url.protocol.startsWith("http") && url.origin !== new URL(compareUrl).origin) unexpectedOrigins.push(url.origin);
    });
    // Keep the copied path, query and fragment; only map the public site's directory to the test server.
    const open = link => to.goto(new URL("result.html" + link.search + link.hash, compareUrl).href);
    server?.on("request", captureRequest);
    await open(totals);
    await to.reload();
    assert.equal(await to.locator("html").getAttribute("lang"), "ko");
    await to.locator("#result-summary").waitFor();
    for (const [field, value] of Object.entries({
      "baseline-net": "29.00", "candidate-net": "14.00", "delta-value": "−15.00", "baseline-count": "4", "candidate-count": "4"
    })) assert.equal(await to.locator("#result-" + field).innerText(), value);
    assert.match(await to.locator("#result-currency").innerText(), /KRW/);
    assert.doesNotMatch(await to.locator("body").innerText(), /PRIVATE/);
    assert.equal(await to.locator("#result-attribution").isHidden(), true);
    assert.equal(await to.locator("#result-groups dd").count(), 0);
    await to.locator("#result-en").tap();
    assert.equal(new URL(to.url()).hash, totals.hash);
    assert.equal(await to.locator("html").getAttribute("lang"), "en");
    await to.goBack();
    await to.waitForFunction(() => document.documentElement.lang === "ko");
    await open(groups);
    await to.locator("#result-attribution").waitFor();
    assert.deepEqual(await to.locator("#result-groups dd").allTextContents(), ["+8.00", "−20.00", "−3.00"]);
    assert.equal(await to.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    // A recipient in a short chat webview can read the result before choosing their own files.
    await to.setViewportSize({ width: 320, height: 500 });
    const tagged = new URL(groups);
    tagged.searchParams.set("via", "kakao");
    for (const [hash, delta] of [[groups.hash, "−15.00"], ["#v2.counts.down.4.4.1.1.3.end", "감소"]]) {
      tagged.hash = hash;
      await open(tagged);
      await to.locator("#result-delta-value").getByText(delta, { exact: true }).waitFor();
      const bounds = await to.evaluate(() => {
        const box = id => document.getElementById(id).getBoundingClientRect();
        return {
          deltaTop: box("result-delta-value").top,
          countsEnd: Math.max(box("result-baseline-count").bottom, box("result-candidate-count").bottom),
          actionTop: box("result-own-files").top, actionEnd: box("result-own-files").bottom,
          noticeTop: box("result-counting").top, optOutEnd: box("result-metrics-opt-out").bottom,
          groupsTop: box("result-attribution").top, height: innerHeight
        };
      });
      assert.ok(bounds.deltaTop >= 0 && bounds.countsEnd <= bounds.height, JSON.stringify(bounds));
      assert.ok(bounds.countsEnd <= bounds.actionTop && bounds.actionEnd <= bounds.noticeTop, JSON.stringify(bounds));
      assert.ok(bounds.noticeTop < bounds.optOutEnd && bounds.optOutEnd <= bounds.groupsTop, JSON.stringify(bounds));
    }
    tagged.hash = "#v1.KRW.10000.999999999999999.10000.0.end";
    await open(tagged);
    await to.locator("#result-summary.result-wide-amounts").waitFor();
    assert.ok(await to.evaluate(() => {
      const [base, revised] = document.querySelectorAll(".result-runs section");
      return base.getBoundingClientRect().bottom <= revised.getBoundingClientRect().top &&
        document.documentElement.scrollWidth <= innerWidth;
    }), "wide financial totals stack without horizontal scrolling");
    for (const fragment of ["#v9.unsupported", totals.hash.slice(0, -5), ""]) {
      const damaged = new URL(totals.href);
      damaged.hash = fragment;
      await open(damaged);
      await to.locator("#result-error").waitFor();
      assert.equal(await to.locator("#result-summary").isHidden(), true);
      assert.equal(await to.locator("#result-baseline-net").textContent(), "");
      assert.equal(await to.locator("#result-own-files").isVisible(), true);
      assert.ok(await to.evaluate(() => document.getElementById("result-error").getBoundingClientRect().bottom
        <= document.getElementById("result-own-files").getBoundingClientRect().top));
      assert.equal(await to.locator("#result-details").isVisible(), false);
    }
    await open(totals);
    await to.locator("#result-summary").waitFor();
    await to.locator("#result-own-files").tap();
    await to.waitForURL(compareUrl);
    for (const side of ["baseline", "candidate"]) {
      assert.equal(await to.locator("#" + side + "-text").inputValue(), "");
      assert.equal(await to.locator("#" + side + "-file").inputValue(), "");
    }
    assert.equal(await to.locator("#compare-results").isHidden(), true);
    await chooseLedger(to, "baseline", "MY_OWN,2,1,");
    await chooseLedger(to, "candidate", "MY_OWN,7,1,");
    await to.locator("#compare-submit").tap();
    assert.equal(await to.locator("[data-net-delta]").innerText(), "+5.00");
    assert.deepEqual(errors, []);
    assert.deepEqual(unexpectedOrigins, []);
    if (server) {
      assert.ok(receivedRequests.some(r => r.url === "/result.html?lang=ko"));
      for (const request of receivedRequests) {
        assert.equal(request.method, "GET");
        assert.doesNotMatch(request.url + request.referer, /#|v1\.|PRIVATE_|MY_OWN|2900|1400/);
      }
    }
    return { totals: totals.href, groups: groups.href };
  } finally {
    server?.off("request", captureRequest);
    await Promise.all([sender.close(), recipient.close()]);
  }
}
