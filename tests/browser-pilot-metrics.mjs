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

async function selectFiles(page, amounts = ["9876.54", "8765.43"]) {
  for (const [index, side] of ["baseline", "candidate"].entries()) {
    const gross = amounts[index];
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
    await ctx.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {value:{writeText: async value => { window.clip = value; }}});
      Object.defineProperty(navigator, "canShare", {value: payload => typeof payload.url === "string"});
      Object.defineProperty(navigator, "share", {value: async payload => {
        if (window.cancelSheet) throw new DOMException("User cancelled", "AbortError");
        window.sharedPayload = payload;
      }});
    });
    return ctx;
  }

  try {
    const sending = await client();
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
    assert.equal(new URL(link).searchParams.has("relay"), false, "direct file comparison is not a relay");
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

    const relayStart = events.length;
    const forwarding = await client();
    const forwarder = await forwarding.newPage();
    const journeyTime = Date.UTC(2026, 5, 15, 12);
    await forwarder.clock.setFixedTime(journeyTime);
    await forwarder.goto(link);
    await forwarder.locator("#result-summary").waitFor();
    await forwarder.waitForFunction(() => JSON.parse(localStorage.getItem("backtest-review:kakao:v1:month"))?.sent === 1);
    await forwarder.locator("#result-own-files").click();
    await selectFiles(forwarder, ["10", "30"]);
    await forwarder.waitForFunction(() => JSON.parse(localStorage.getItem("backtest-review:kakao:v1:month"))?.sent === 2);

    async function exportedKakao(expectedRelay) {
      await forwarder.locator("#compare-share-jump").click();
      await forwarder.locator("#share-kakao-copy").click();
      const copiedUrl = await forwarder.evaluate(() => window.clip);
      await forwarder.locator("#share-kakao-native").click();
      assert.deepEqual(await forwarder.evaluate(() => window.sharedPayload), { url: copiedUrl });
      const url = new URL(copiedUrl);
      assert.equal(url.searchParams.get("via"), "kakao");
      assert.equal(url.searchParams.get("relay"), expectedRelay ? "1" : null);
      assert.deepEqual([...url.searchParams.keys()].sort(), expectedRelay ? ["lang", "relay", "via"] : ["lang", "via"]);
      assert.doesNotMatch(url.href, /PRIVATE/);
      return url;
    }

    const firstRelay = await exportedKakao(true);
    assert.equal(firstRelay.hash, "#v2.counts.up.1.1.end", "B shares B's aggregates, not A's decreasing result");
    await forwarder.locator("#share-hide-amounts").uncheck();
    assert.equal((await exportedKakao(true)).hash, "#v1.-.1.900.1.2900.end");
    await forwarder.locator("#share-hide-amounts").check();
    await forwarder.locator('[data-language="en"]').click();
    await forwarder.locator("#compare-submit").click();
    assert.equal((await exportedKakao(true)).hash, firstRelay.hash);

    const keptBaseline = await forwarder.locator("#baseline-text").inputValue();
    const replacementName = "PRIVATE_NAME_revised.csv";
    const [replacement] = await Promise.all([
      forwarder.waitForEvent("filechooser"), forwarder.locator("#compare-replace-candidate").click()
    ]);
    assert.equal(replacement.isMultiple(), false);
    await replacement.setFiles({
      name: replacementName, mimeType: "text/csv",
      buffer: Buffer.from("trade_id,gross,fees,PRIVATE_COLUMN\nPRIVATE_TRADE,2,1,PRIVATE_NOTE\nPRIVATE_NEW,4,1,PRIVATE_NOTE")
    });
    await forwarder.locator("#candidate-status").getByText(replacementName, {exact: false}).waitFor();
    assert.equal(await forwarder.locator("#baseline-text").inputValue(), keptBaseline);
    assert.equal(await forwarder.locator("#compare-results").isHidden(), true);
    assert.equal(await forwarder.locator("#compare-share").isHidden(), true);
    assert.equal(await forwarder.locator("#share-link-open, #share-kakao-copy, #share-kakao-native").count(), 0);
    await forwarder.locator("#compare-pair-submit").click();
    assert.equal(await forwarder.locator("[data-net-delta]").innerText(), "-5.00");
    await forwarder.locator("#revision-impact > summary").click();
    await forwarder.locator('#revision-groups [data-kind="matched"]').click();
    await forwarder.locator("#revision-search").fill("PRIVATE_TRADE");
    assert.equal(await forwarder.locator("#revision-delta").innerText(), "-25.00");
    assert.equal(await forwarder.locator("#revision-subtotal").innerText(), "-28.00");
    await forwarder.locator('#revision-metrics [data-metric="fees"]').click();
    assert.equal(await forwarder.locator("#revision-rows tr").count(), 0, "the matched trade has equal fees");
    await forwarder.locator("#revision-search").fill("");
    await forwarder.locator('#revision-groups [data-kind="added"]').click();
    assert.equal(await forwarder.locator("#revision-subtotal").innerText(), "-1.00");
    await forwarder.locator("#revision-search").fill("PRIVATE_NEW");
    await forwarder.locator("#drawdown-review summary").click();
    await forwarder.locator('#drawdown-runs [data-run="previous"]').click();
    assert.equal(await forwarder.locator("#drawdown-equity").innerText(), "29.00");
    assert.equal(await forwarder.locator("#drawdown-id").innerText(), "PRIVATE_TRADE");
    const relayLink = await exportedKakao(true);
    assert.equal(relayLink.hash, "#v2.counts.down.1.2.end", "only the revised comparison reaches the next reader");
    assert.deepEqual(await forwarder.locator("#previous-totals [data-metric=net] td").allTextContents(), ["29.00", "4.00"]);
    for (const expected of [firstRelay, relayLink]) {
      await forwarder.locator("#previous-restore").click();
      assert.equal(await forwarder.locator("#drawdown-id").textContent(), "");
      assert.equal(await forwarder.locator("#revision-search").inputValue(), "");
      assert.equal(await forwarder.locator("#revision-rows tr").count(), 0);
      assert.equal(await forwarder.locator("#share-kakao-copy").count(), 0);
      assert.equal(await forwarder.locator("#compare-report").getAttribute("href"), null);
      await forwarder.locator("#compare-pair-submit").click();
      assert(await forwarder.locator("#share-hide-amounts").isChecked());
      assert.equal((await exportedKakao(true)).hash, expected.hash);
      assert.doesNotMatch(await forwarder.locator("#share-preview").inputValue(), /PRIVATE|29\.00|4\.00|9\.00/);
      const storage = await forwarder.evaluate(() => JSON.stringify([localStorage, sessionStorage, history.state]));
      assert.doesNotMatch(storage, /PRIVATE|29\.00|4\.00|9\.00/);
    }
    assert.deepEqual(events.slice(relayStart).map(event => event.body.split(".")[0]), ["open", "complete"]);

    const onward = await client();
    const recipient = await onward.newPage();
    await recipient.goto(relayLink.href.split("#")[0] + "#invalid");
    await recipient.locator("#result-error").waitFor();
    await recipient.waitForLoadState("networkidle");
    assert.equal(events.length, relayStart + 2, "an invalid relay is not counted");
    await recipient.goto(relayLink.href);
    await recipient.locator("#result-summary").waitFor();
    assert.deepEqual(await recipient.locator("#result-baseline-count, #result-candidate-count").allTextContents(), ["1", "2"]);
    assert.equal(await recipient.evaluate(() => document.visibilityState), "visible");
    await recipient.waitForFunction(() => JSON.parse(localStorage.getItem("backtest-review:kakao:v1:month"))?.relaySent === true);
    const relayBody = events[relayStart + 2].body;
    assert.match(relayBody, /^relay\.\d{4}-\d{2}\.[a-f0-9]{32}$/);
    assert.notEqual(relayBody.split(".")[2], events[relayStart].body.split(".")[2], "C's receipt is independent from B's");
    await recipient.reload();
    for (const language of ["en", "ko"]) {
      await recipient.locator("#result-" + language).click();
      const translated = new URL(recipient.url());
      assert.equal(translated.searchParams.get("relay"), "1");
      assert.equal(translated.searchParams.get("via"), "kakao");
      assert.equal(translated.hash, relayLink.hash);
      await assertDirectionHandoff(recipient, true);
    }
    await recipient.waitForLoadState("networkidle");
    assert.deepEqual(events.slice(relayStart + 2).map(event => event.body), [relayBody], "C emits relay once, without an extra open");

    async function openExampleTab() {
      assert.equal(await forwarder.locator("#compare-sample").isHidden(), true);
      const link = forwarder.getByRole("link", {name: "Open example in new tab"});
      const [example] = await Promise.all([forwarding.waitForEvent("page"), link.click()]);
      try {
        await example.locator("#compare-results").waitFor();
        assert.equal(example.url(), site + "compare.html?lang=en&share=direction&example=1");
        assert.equal(await example.evaluate(() => window.opener), null);
        assert.equal(await example.locator("[data-net-delta]").innerText(), "-15.00");
        await example.locator("#compare-share-jump").click();
        await example.locator("#share-kakao-copy").click();
        const sharedExample = new URL(await example.evaluate(() => window.clip));
        assert.equal(sharedExample.hash, "#v2.counts.down.4.4.end");
        assert.equal(sharedExample.searchParams.has("relay"), false);
      } finally {
        await example.close();
      }
    }
    await openExampleTab();
    for (const [side, expected] of [["baseline", "PRIVATE_NAME_baseline.csv"], ["candidate", replacementName]]) {
      assert.equal(await forwarder.locator("#" + side + "-file").evaluate(node => node.files[0]?.name), expected);
    }
    assert.equal((await exportedKakao(true)).hash, relayLink.hash);
    await forwarder.locator("#baseline-paste > summary").click();
    await forwarder.locator("#baseline-text").fill("trade_id,gross,fees\nPRIVATE_TRADE,20,1");
    assert.equal(await forwarder.locator("#compare-results").isHidden(), true);
    await openExampleTab();
    assert.equal(await forwarder.locator("#baseline-text").inputValue(), "trade_id,gross,fees\nPRIVATE_TRADE,20,1");
    await forwarder.locator("#compare-submit").click();
    await exportedKakao(false);
    await selectFiles(forwarder, ["10", "30"]);
    await exportedKakao(true);
    await forwarder.locator("#baseline-file").setInputFiles({
      name: "PRIVATE_INVALID.csv", mimeType: "text/csv", buffer: Buffer.from("trade_id,gross,fees\nPRIVATE_TRADE,?,1")
    });
    await forwarder.locator("#baseline-status").getByText("PRIVATE_INVALID.csv", {exact: false}).waitFor();
    await forwarder.locator("#compare-submit").click();
    await forwarder.locator("#repair-value").waitFor();
    assert.equal(await forwarder.locator("#compare-results").isHidden(), true);
    assert.equal(await forwarder.locator("#share-kakao-copy").count(), 0, "invalid replacement removes the old share action");
    await forwarder.locator("#repair-value").fill("20");
    await forwarder.locator("#repair-apply").click();
    await forwarder.locator("#compare-results").waitFor();
    const corrected = await forwarder.locator("#baseline-text").inputValue();
    await openExampleTab();
    assert.equal(await forwarder.locator("#baseline-text").inputValue(), corrected);
    assert.equal(await forwarder.locator("#baseline-restore-ledger").isVisible(), true);
    await exportedKakao(false);
    await selectFiles(forwarder, ["10", "30"]);
    await exportedKakao(true);
    await forwarder.clock.setFixedTime(journeyTime + 60 * 60 * 1000 + 1);
    await exportedKakao(false);
    await forwarder.waitForLoadState("networkidle");
    assert.equal(events.length, relayStart + 3, "replacement, correction, resubmission and expiry add no duplicate events");

    for (const excludedPage of [declined, dnt]) {
      await excludedPage.locator("#share-kakao-copy").click();
      assert.equal(new URL(await excludedPage.evaluate(() => window.clip)).searchParams.has("relay"), false);
    }

    for (const { body, headers } of events) {
      assert.match(body, /^(?:open|complete|relay)\.\d{4}-\d{2}\.[a-f0-9]{32}$/);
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
