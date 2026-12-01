import assert from "node:assert/strict";

const site = "https://cynkai.github.io/backtest-review-lab/";
const endpoint = "https://backtest-review-pilot-counts.minjun9349703571.chatgpt.site/v1/event";

async function assertDirectionHandoff(page, measured) {
  for (const id of ["result-own-files", "result-own-files-bottom"]) {
    const url = new URL(await page.locator("#" + id).getAttribute("href"), page.url());
    assert.equal(url.hash, "");
    assert.equal(url.searchParams.get("share"), "direction");
    assert.equal(url.searchParams.get("from"), measured ? "kakao" : null);
    assert.deepEqual([...url.searchParams.keys()].sort(), measured ? ["from", "lang", "share"] : ["lang", "share"]);
  }
}

async function selectFiles(page) {
  for (const [side, gross] of [["baseline", "9876.54"], ["candidate", "8765.43"]]) {
    const name = "PRIVATE_NAME_" + side + ".csv";
    const rows = "trade_id,gross,fees,PRIVATE_COLUMN\nPRIVATE_TRADE," + gross + ",1,PRIVATE_NOTE";
    await page.locator("#" + side + "-file").setInputFiles({
      name, mimeType: "text/csv", buffer: Buffer.from(rows)
    });
    await page.locator("#" + side + "-status").getByText(name, { exact: false }).waitFor();
  }
  await page.locator("#compare-submit").click();
  await page.locator("#compare-results").waitFor();
}

export async function verifyPilotMetrics(browser, device, localOrigin) {
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(localOrigin).hostname), "use only a loopback fixture server");
  const events = [];
  const unexpected = [];
  const contexts = [];

  async function client() {
    const ctx = await browser.newContext({ ...device, locale: "ko-KR", serviceWorkers: "block" });
    contexts.push(ctx);
    // Intercept all HTTP(S) requests. WebKit can still open locally generated Blob URLs.
    await ctx.route(/^https?:\/\//, async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (req.url() === endpoint && req.method() === "POST") {
        events.push({ body: req.postData(), headers: await req.allHeaders() });
        await route.fulfill({ status: 204, headers: { "access-control-allow-origin": new URL(site).origin } });
      } else if (req.url().startsWith(site) && req.method() === "GET") {
        const fixture = new URL(url.pathname.slice(new URL(site).pathname.length), localOrigin + "/");
        fixture.search = url.search;
        assert.equal(fixture.origin, localOrigin);
        const response = await ctx.request.get(fixture.href, {maxRedirects: 0});
        await route.fulfill({ response });
      } else {
        unexpected.push(req.method() + " " + req.url());
        await route.abort();
      }
    });
    return ctx;
  }

  try {
    const sending = await client();
    await sending.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {value:{writeText: async value => { window.clip = value; }}});
      Object.defineProperty(navigator, "canShare", {value: payload => typeof payload.url === "string"});
      Object.defineProperty(navigator, "share", {value: async payload => {
        if (window.cancelSheet) throw new DOMException("User cancelled", "AbortError");
        window.sharedPayload = payload;
      }});
    });
    const sender = await sending.newPage();
    const compare = site + "compare.html?lang=ko";
    await sender.goto(compare);
    await selectFiles(sender);
    await sender.locator("#compare-share-jump").click();
    const exact = new URL(await sender.locator("#share-link-open").getAttribute("href"));
    exact.searchParams.set("via", "kakao");
    await sender.locator("#share-hide-amounts").check();
    await sender.evaluate(() => { window.cancelSheet = true; });
    await sender.locator("#share-kakao-native").click();
    await sender.waitForLoadState("networkidle");
    assert.deepEqual(await sender.evaluate(() => [window.clip, window.sharedPayload]), [undefined, undefined]);
    assert.deepEqual(events, [], "dismissing the sender's share sheet is not an open");
    await sender.evaluate(() => { window.cancelSheet = false; });
    await sender.locator("#share-kakao-copy").click();
    const copied = await sender.evaluate(() => window.clip);
    await sender.locator("#share-kakao-native").click();
    const shared = await sender.evaluate(() => window.sharedPayload);
    assert.deepEqual(shared, {url:copied});
    const link = shared.url;
    const preview = await sender.locator("#share-link-open").getAttribute("href");
    await sender.locator("#share-link-native").click();
    assert.deepEqual(await sender.evaluate(() => window.sharedPayload), {url:preview});
    assert.equal(new URL(link).searchParams.get("via"), "kakao");
    assert.equal(new URL(preview).searchParams.has("via"), false);
    assert.equal(new URL(link).hash, "#v2.counts.down.1.1.end");
    assert.equal(new URL(link).hash, new URL(preview).hash);
    assert.doesNotMatch(link, /PRIVATE/);
    assert.deepEqual(events, []);

    const receiving = await client();
    const page = await receiving.newPage();
    await page.goto(preview);
    await page.locator("#result-summary").waitFor();
    await page.goto(link.split("#")[0] + "#invalid");
    await page.locator("#result-error").waitFor();
    await page.goto(compare + "&from=kakao");
    await selectFiles(page);
    await page.waitForLoadState("networkidle");
    assert.deepEqual(events, [], "sender, ordinary preview, invalid link and copied compare address");

    await page.goto(link);
    await page.locator("#result-summary").waitFor();
    await assertDirectionHandoff(page, true);
    const waitForAck = level => page.waitForFunction(expected =>
      JSON.parse(localStorage.getItem("backtest-review:kakao:v1:month"))?.sent === expected, level);
    await waitForAck(1);
    assert.equal(events.length, 1);
    const month = await page.evaluate(() => new Date().toISOString().slice(0, 7));
    const [name, seenMonth, receipt] = events[0].body.split(".");
    assert.equal(name, "open");
    assert.equal(seenMonth, month);
    assert.match(receipt, /^[a-f0-9]{32}$/);
    await page.reload();
    await page.locator("#result-en").click();
    await assertDirectionHandoff(page, true);
    await page.locator("#result-own-files-bottom").click();
    await page.waitForURL(site + "compare.html?lang=en&share=direction");
    await page.locator("#compare-sample").click();
    await page.locator("#compare-submit").click();
    await page.waitForLoadState("networkidle");
    assert.equal(events.length, 1, "refresh, language switch, sample and resubmission");
    await page.locator('[data-language="ko"]').click();
    await selectFiles(page);
    await waitForAck(2);
    await page.locator("#compare-submit").click();
    await page.goto(copied);
    await page.locator("#result-summary").waitFor();
    await page.waitForLoadState("networkidle");
    assert.deepEqual(events.map(event => event.body), ["open." + month + "." + receipt, "complete." + month + "." + receipt]);

    const other = await client();
    const declined = await other.newPage();
    await declined.goto(exact.href);
    await declined.waitForFunction(() => JSON.parse(localStorage.getItem("backtest-review:kakao:v1:month"))?.sent === 1);
    assert.notEqual(events[2].body, events[0].body, "independent browser receipt");
    await declined.locator("#result-metrics-opt-out").click();
    await declined.reload();
    for (const id of ["result-own-files", "result-own-files-bottom"]) {
      const url = new URL(await declined.locator("#" + id).getAttribute("href"), declined.url());
      assert.equal(url.searchParams.has("share"), false, "exact-amount results do not seed direction sharing");
    }
    await declined.goto(link);
    await declined.locator("#result-summary").waitFor();
    await assertDirectionHandoff(declined, false);
    await declined.locator("#result-own-files-bottom").click();
    await selectFiles(declined);
    await declined.locator("#compare-share-jump").click();
    assert.equal(await declined.locator("#share-hide-amounts").isChecked(), true);
    await declined.waitForLoadState("networkidle");
    assert.equal(events.length, 3, "opt-out persists after reload and excludes further stages");

    const privacy = await client();
    await privacy.addInitScript(() => Object.defineProperty(navigator, "doNotTrack", { value: "1" }));
    const dnt = await privacy.newPage();
    await dnt.goto(link);
    await dnt.locator("#result-summary").waitFor();
    await assertDirectionHandoff(dnt, false);
    await dnt.locator("#result-own-files").click();
    await selectFiles(dnt);
    await dnt.locator("#compare-share-jump").click();
    assert.equal(await dnt.locator("#share-hide-amounts").isChecked(), true);
    await dnt.waitForLoadState("networkidle");
    assert.equal(events.length, 3, "DNT blocks counting and leaves file comparison usable");

    for (const { body, headers } of events) {
      assert.match(body, /^(?:open|complete)\.\d{4}-\d{2}\.[a-f0-9]{32}$/);
      assert.match(headers["content-type"], /^text\/plain(;\s*charset=utf-8)?$/i);
      assert.equal(headers.referer, undefined);
      assert.equal(headers.cookie, undefined);
      assert.equal(headers.authorization, undefined);
      if (headers.origin) assert.equal(headers.origin, new URL(site).origin);
      assert.doesNotMatch(JSON.stringify(headers), /PRIVATE|result\.html|compare\.html|#v[12]/);
    }
    assert.deepEqual(unexpected, []);
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
}
