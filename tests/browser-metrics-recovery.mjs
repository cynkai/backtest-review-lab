import assert from "node:assert/strict";

const site = "https://cynkai.github.io/backtest-review-lab/";
const collector = "https://backtest-review-pilot-counts.minjun9349703571.chatgpt.site/v1/event";
const storageKey = "backtest-review:kakao:v1:month";

export async function verifyMetricsRecovery(browser, device, localOrigin) {
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(localOrigin).hostname));
  const context = await browser.newContext({ ...device, serviceWorkers: "block" });
  try {
    const source = await context.request.get(new URL("/pilot-metrics.js", localOrigin).href, { maxRedirects: 0 });
    assert.equal(source.status(), 200);
    let available = true;
    const attempts = [];
    // Exercise just the measurement client, without ever contacting the production collector.
    await context.route(/^https?:\/\//, async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.url() === collector && request.method() === "POST") {
        const status = available ? 204 : 503;
        attempts.push({ status, body: request.postData() });
        return route.fulfill({ status, headers: { "Access-Control-Allow-Origin": new URL(site).origin } });
      }
      if (url.href === site + "pilot-metrics.js") return route.fulfill({ response: source });
      if (url.origin === new URL(site).origin && request.isNavigationRequest()) {
        return route.fulfill({ contentType: "text/html", body: '<script src="pilot-metrics.js"></script>' });
      }
      return route.abort();
    });

    const page = await context.newPage();
    await page.clock.install({ time: new Date("2026-07-15T12:00:00Z") });
    const waitForAck = sent => page.waitForFunction(({ key, sent }) =>
      JSON.parse(localStorage.getItem(key))?.sent === sent, { key: storageKey, sent }, { timeout: 5000 });
    await page.goto(site + "result.html?via=kakao");
    await page.evaluate(() => PILOT_METRICS.opened());
    await waitForAck(1);
    await page.evaluate(() => PILOT_METRICS.follow());
    await page.goto(site + "compare.html?from=kakao", { waitUntil: "networkidle" });
    assert.equal(new URL(page.url()).search, "");

    available = false;
    await Promise.all([
      page.waitForResponse(response => response.url() === collector && response.status() === 503),
      page.evaluate(() => PILOT_METRICS.completed())
    ]);
    const pending = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey);
    assert.deepEqual([pending.sent, pending.wanted], [1, 2]);
    const open = "open." + pending.month + "." + pending.id;
    const complete = "complete." + pending.month + "." + pending.id;

    // Stay on this page with the service unavailable. Only one delayed attempt is allowed.
    await page.waitForLoadState("networkidle");
    await Promise.all([
      page.waitForResponse(response => response.url() === collector && response.status() === 503, { timeout: 5000 }),
      page.clock.fastForward(10000)
    ]);
    await page.waitForLoadState("networkidle");
    const third = page.waitForRequest(request => request.url() === collector, { timeout: 500 });
    await Promise.all([
      assert.rejects(third, {name: "TimeoutError"}, "no third attempt without a new recovery signal"),
      page.clock.fastForward(30000)
    ]);
    assert.deepEqual(attempts, [
      { status: 204, body: open }, { status: 503, body: complete }, { status: 503, body: complete }
    ]);

    available = true;
    const recover = async () => {
      await page.reload();
      await page.evaluate(() => window.dispatchEvent(new Event("online")));
      await page.waitForLoadState("networkidle");
    };
    await recover();
    await waitForAck(2);
    await recover();
    assert.deepEqual(attempts.filter(row => row.status === 204).map(row => row.body), [open, complete]);
    assert.ok(attempts.filter(row => row.status === 503).every(row => row.body === complete));

    const acceptedLength = attempts.length;
    for (const scenario of ["direct", "expired", "excluded", "old-month"]) {
      await page.evaluate(({ scenario, key, pending }) => {
        const excludedKey = "backtest-review:kakao:v1:excluded";
        localStorage.removeItem(excludedKey);
        if (scenario === "excluded") localStorage.setItem(excludedKey, "1");
        if (scenario === "old-month") pending.month = "2000-01";
        localStorage.setItem(key, JSON.stringify(pending));
        const issued = Date.now() - (scenario === "expired" ? 61 * 60000 : 0);
        history.replaceState(scenario === "direct" ? null : {backtestPilotJourney: issued}, "");
      }, { scenario, key: storageKey, pending });
      await recover();
      assert.equal(attempts.length, acceptedLength, scenario + " must not flush a pending receipt");
    }
  } finally {
    await context.close();
  }
}
