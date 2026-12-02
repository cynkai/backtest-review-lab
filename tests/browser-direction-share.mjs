import assert from "node:assert/strict";

const publicSite = "https://cynkai.github.io/backtest-review-lab/";
const compare = "compare.html?lang=ko";

async function assertOwnFilesSeed(page, expected) {
  for (const id of ["result-own-files", "result-own-files-bottom"]) {
    const link = new URL(await page.locator("#" + id).getAttribute("href"), page.url());
    assert.equal(link.pathname.split("/").pop(), "compare.html");
    assert.equal(link.hash, "");
    assert.equal(link.searchParams.get("share"), expected);
    assert.deepEqual([...link.searchParams.keys()].sort(), expected ? ["lang", "share"] : ["lang"]);
  }
}

async function compareFiles(page, gross, fee = 1) {
  for (const [side, value] of [["baseline", gross], ["candidate", gross - fee]]) {
    const name = "PRIVATE_" + side + ".csv";
    const csv = "trade_id,gross,fees,PRIVATE_COLUMN\nPRIVATE_" + gross + "," + value + "," + fee + ",PRIVATE_NOTE";
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator("#" + side + "-file").click()]);
    await chooser.setFiles({ name, mimeType: "text/csv", buffer: Buffer.from(csv) });
    await page.locator("#" + side + "-status").getByText(name, { exact: false }).waitFor();
  }
  await page.locator("#compare-submit").click();
  await page.locator("#compare-results").waitFor();
}

async function assertKakaoActionsFit(page) {
  const actions = page.locator("#share-kakao-native, #share-kakao-copy");
  const inside = await actions.evaluateAll(buttons => buttons.map(button => {
    const box = button.getBoundingClientRect();
    return box.width > 0 && box.height >= 44 && box.x >= 0 && box.right <= innerWidth && box.y >= 0 && box.bottom <= innerHeight;
  }));
  assert.deepEqual(inside, [true, true], "both Kakao actions fit the 320 × 500 share view");
}

async function downloadCard(page) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#share-image").click()]);
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const png = Buffer.concat(chunks);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  return png;
}

// Exercise the ZIP offline with a clipboard that can delay or deny an explicit write.
async function verifyEarlierCopy(browser, device) {
  const context = await browser.newContext({ ...device, serviceWorkers: "block" });
  const requests = [];
  try {
    await context.route(/^https?:/, route => { requests.push(route.request().url()); return route.abort(); });
    await context.addInitScript(() => {
      window.copyMode = "ready";
      Object.defineProperties(navigator, {
        clipboard: { value: { writeText: async value => {
          if (window.copyMode === "denied") throw new Error("Clipboard denied");
          if (window.copyMode === "pending") await new Promise(resolve => { window.finishCopy = resolve; });
          window.lastCopy = value;
        } } },
        canShare: { value: () => true },
        share: { value: async () => { throw new DOMException("Cancelled", "AbortError"); } }
      });
    });
    const page = await context.newPage();
    await page.goto(new URL("../docs/compare.html?lang=ko", import.meta.url).href);
    await compareFiles(page, 32101, 19);
    await page.locator("#compare-share-jump").click();
    const hide = page.locator("#share-hide-amounts");
    const reminder = page.locator("#share-recopy");
    const update = page.locator("#share-kakao-recopy");
    await page.locator("#share-kakao-native").click();
    await hide.check();
    assert(await reminder.isHidden(), "native cancel alone leaves no copy");
    await hide.uncheck();

    await page.evaluate(() => { window.copyMode = "pending"; });
    await page.locator("#share-kakao-copy").click();
    await hide.check();
    assert(await page.locator("#share-link-copy").isDisabled(), "no overlapping write from a redrawn panel");
    await page.evaluate(() => { window.copyMode = "ready"; window.finishCopy(); });
    await reminder.waitFor();
    const exact = await page.evaluate(() => window.lastCopy);
    assert.match(exact, /via=kakao#v1\./);
    await page.locator('[data-language="en"]').click();
    await page.locator("#share-kakao-native").click();
    assert.match(await reminder.innerText(), /earlier link or summary/);
    assert.equal(await page.evaluate(() => window.lastCopy), exact);
    await hide.uncheck();
    assert(await reminder.isHidden());
    await hide.check();
    await page.evaluate(() => { window.copyMode = "denied"; });
    await update.click();
    const manual = page.locator("#share-link-preview");
    const safe = await manual.inputValue();
    assert.match(safe, /^https:\/\/cynkai\.github\.io\/backtest-review-lab\/result\.html\?lang=en&via=kakao#v2\.counts\./);
    assert(await manual.isVisible() && await reminder.isVisible());
    assert.equal(await page.evaluate(() => window.lastCopy), exact, "selecting a fallback does not overwrite the clipboard");
    await page.evaluate(() => { window.copyMode = "ready"; });
    await update.click();
    assert.equal(await page.evaluate(() => window.lastCopy), safe);
    assert(await reminder.isHidden());
    assert.match(await page.locator("#share-link-status").innerText(), /KakaoTalk link copied/);

    await hide.uncheck();
    await page.evaluate(() => { window.copyMode = "denied"; });
    await page.locator("#share-copy").click();
    assert(await page.locator("#share-preview").isVisible());
    await compareFiles(page, 1001, 1);
    await page.locator("#compare-share-jump").click();
    await hide.check();
    assert(await reminder.isVisible(), "an earlier manual exact summary may still be in the clipboard");
    await page.evaluate(() => { window.copyMode = "ready"; });
    await page.locator("#share-link-copy").click();
    assert(await reminder.isHidden(), "explicit safe standard link copy also replaces earlier contents");
    const standard = new URL(await page.evaluate(() => window.lastCopy));
    assert.equal(standard.origin + standard.pathname, publicSite + "result.html");
    assert.deepEqual([...standard.searchParams], [["lang", "en"]]);
    const [preview] = await Promise.all([context.waitForEvent("page"), page.locator("#share-link-open").click()]);
    await preview.locator("#result-summary").waitFor();
    assert.equal(preview.url(), new URL("../docs/result.html" + standard.search + standard.hash, import.meta.url).href);
    assert.equal(await preview.locator("#result-delta-value").innerText(), "Decreased");
    assert.equal(await preview.evaluate(() => window.opener), null);
    assert.deepEqual(requests, []);
  } finally { await context.close(); }
}

export async function verifyDirectionShare(browser, device, baseUrl) {
  await verifyEarlierCopy(browser, device);
  const context = await browser.newContext({ ...device, locale: "ko-KR", serviceWorkers: "block" });
  const errors = [];
  const readers = [];
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  try {
    await context.addInitScript(() => {
      Object.defineProperties(navigator, {
        clipboard: { value: { writeText: async text => { window.copied = text; } } },
        canShare: { value: () => true },
        share: { value: async payload => {
          window.shared = payload.files ? [...new Uint8Array(await payload.files[0].arrayBuffer())] : payload;
        } },
      });
    });
    const from = await context.newPage();
    await from.setViewportSize({ width: 320, height: 500 });
    await from.goto(new URL(compare, baseUrl).href);
    await compareFiles(from, 81749, 19);
    await from.locator("#compare-share-jump").click();
    await assertKakaoActionsFit(from);
    await from.locator("#share-currency").selectOption("KRW");
    const exact = await from.locator("#share-link-open").getAttribute("href");
    assert.match(exact, /#v1\.KRW\.1\.8173000/);
    const exactPng = await downloadCard(from);
    await from.locator("#share-hide-amounts").check();
    await from.locator("#compare-share-jump").click();
    await assertKakaoActionsFit(from);
    const counts = publicSite + "result.html?lang=ko#v2.counts.down.1.1.end";
    assert.equal(await from.locator("#share-link-open").getAttribute("href"), counts);
    const plainPng = await downloadCard(from);
    assert.notDeepEqual(plainPng, exactPng);
    await from.locator("#share-link-groups").check();
    const grouped = counts.replace(".end", ".0.0.1.end");
    assert.equal(await from.locator("#share-link-open").getAttribute("href"), grouped);
    const text = await from.locator("#share-preview").inputValue();
    assert.ok(text.includes(grouped));
    assert.doesNotMatch(text + await from.locator("#share-link-overview").innerText(), /KRW|PRIVATE|\.00|81,7/);
    await from.locator("#share-copy").click();
    assert.equal(await from.evaluate(() => window.copied), text);
    await from.locator("#share-kakao-copy").click();
    const tagged = grouped.replace("lang=ko", "lang=ko&via=kakao");
    assert.equal(await from.evaluate(() => window.copied), tagged);
    await from.locator("#share-kakao-native").click();
    const sent = await from.evaluate(() => window.shared);
    assert.deepEqual(sent, { url: tagged });
    const groupedPng = await downloadCard(from);
    assert.notDeepEqual(groupedPng, plainPng);
    await from.locator("#share-native").click();
    await from.waitForFunction(() => Array.isArray(window.shared));
    assert.deepEqual(Buffer.from(await from.evaluate(() => window.shared)), groupedPng);

    // Different source rows, fees and magnitudes must yield identical shared text and pixels.
    await compareFiles(from, 312, 7);
    await from.locator("#compare-share-jump").click();
    assert.equal(await from.locator("#share-hide-amounts").isChecked(), true);
    await from.locator("#share-link-groups").check();
    assert.equal(await from.locator("#share-preview").inputValue(), text);
    assert.deepEqual(await downloadCard(from), groupedPng);

    const to = await context.newPage();
    const open = link => {
      const url = new URL(link);
      return to.goto(new URL("result.html" + url.search + url.hash, baseUrl).href);
    };
    await open(exact);
    await to.locator("#result-summary").waitFor();
    assert.match(await to.locator("#result-currency").innerText(), /KRW/);
    await assertOwnFilesSeed(to, null);
    await open(grouped);
    await to.locator("#result-delta-value").getByText("감소", { exact: true }).waitFor();
    await assertOwnFilesSeed(to, "direction");
    assert.deepEqual(await to.locator("#result-groups dd").allTextContents().then(values => values.map(parseCount)), [0, 0, 1]);
    for (const id of ["result-baseline-net", "result-candidate-net", "result-currency"]) {
      assert.equal(await to.locator("#" + id).textContent(), "");
      assert.equal(await to.locator("#" + id).isVisible(), false);
    }
    await to.locator("#result-en").click();
    assert.equal(await to.locator("#result-delta-value").innerText(), "Decreased");
    await assertOwnFilesSeed(to, "direction");
    assert.equal(new URL(to.url()).hash, new URL(grouped).hash);
    await to.goBack();
    await to.locator("#result-delta-value").getByText("감소", { exact: true }).waitFor();
    await open(grouped.replace(".end", ".81730.end"));
    await to.locator("#result-error").waitFor();
    assert.equal(await to.locator("#result-summary").isVisible(), false);
    assert.equal(await to.locator("#result-own-files-bottom").isVisible(), false);
    await assertOwnFilesSeed(to, null);
    await open(publicSite + "result.html?lang=ko&share=direction");
    await to.locator("#result-error").waitFor();
    await assertOwnFilesSeed(to, null);
    await open(counts);
    await to.locator("#result-summary").waitFor();
    assert.equal(await to.locator("#result-attribution").isVisible(), false);
    await to.locator("#result-own-files-bottom").click();
    await to.waitForURL(new URL(compare + "&share=direction", baseUrl).href);
    assert.equal(await to.locator("#baseline-file").inputValue(), "");
    await compareFiles(to, 121, 3);
    assert.equal(await to.locator("[data-net-delta]").innerText(), "-3.00");

    // B receives A's actual grouped link in a new browser without usable storage.
    const receiving = await browser.newContext({ ...device, locale: "ko-KR", serviceWorkers: "block" });
    readers.push(receiving);
    await receiving.addInitScript(() => {
      for (const name of ["localStorage", "sessionStorage"]) Object.defineProperty(window, name, {
        get() { throw new DOMException("Storage denied", "SecurityError"); }
      });
      Object.defineProperties(navigator, {
        clipboard: { value: { writeText: async value => { window.relayCopied = value; } } },
        canShare: { value: payload => typeof payload.url === "string" },
        share: { value: async payload => { window.relayShared = payload; } },
      });
    });
    const recipient = await receiving.newPage();
    recipient.on("pageerror", error => errors.push(error.message));
    const received = new URL(sent.url);
    await recipient.goto(new URL("result.html" + received.search + received.hash, baseUrl).href);
    await recipient.locator("#result-summary").waitFor();
    await assertOwnFilesSeed(recipient, "direction");
    await recipient.locator("#result-own-files").click();
    await recipient.waitForURL(new URL(compare + "&share=direction", baseUrl).href);
    for (const side of ["baseline", "candidate"]) assert.equal(await recipient.locator("#" + side + "-file").inputValue(), "");
    await recipient.locator('[data-language="en"]').click();
    assert.equal(new URL(recipient.url()).searchParams.get("share"), "direction");
    await recipient.reload();
    assert.equal(new URL(recipient.url()).searchParams.get("share"), "direction");
    await recipient.setViewportSize({ width: 320, height: 500 });
    for (const [side, values] of [["baseline", [10, 20]], ["candidate", [50, 70, 90]]]) {
      const name = "RECEIVER_B_" + side + ".csv";
      const csv = "trade_id,gross,fees\n" + values.map((value, index) => "B_ONLY_" + index + "," + value + ",1").join("\n");
      const [chooser] = await Promise.all([recipient.waitForEvent("filechooser"), recipient.locator("#" + side + "-file").click()]);
      await chooser.setFiles({ name, mimeType: "text/csv", buffer: Buffer.from(csv) });
      await recipient.locator("#" + side + "-status").getByText(name, { exact: false }).waitFor();
    }
    await recipient.locator("#compare-submit").click();
    await recipient.locator("#compare-results").waitFor();
    await recipient.locator("#compare-share-jump").click();
    assert.equal(await recipient.locator("#share-hide-amounts").isChecked(), true);
    assert.equal(await recipient.locator("#share-link-groups").isChecked(), false);
    await assertKakaoActionsFit(recipient);
    const relay = publicSite + "result.html?lang=en&via=kakao#v2.counts.up.2.3.end";
    await recipient.locator("#share-kakao-copy").click();
    assert.equal(await recipient.evaluate(() => window.relayCopied), relay);
    await recipient.locator("#share-kakao-native").click();
    assert.deepEqual(await recipient.evaluate(() => window.relayShared), { url: relay });
    assert.doesNotMatch(await recipient.locator("#share-preview").inputValue(), /KRW|PRIVATE|RECEIVER_B|B_ONLY|81730|312/);

    // C reads B's delivered URL in another fresh browser, with no files or A state.
    const nextReader = await browser.newContext({ ...device, locale: "ko-KR", serviceWorkers: "block" });
    readers.push(nextReader);
    const last = await nextReader.newPage();
    last.on("pageerror", error => errors.push(error.message));
    const delivered = new URL(await recipient.evaluate(() => window.relayShared.url));
    await last.goto(new URL("result.html" + delivered.search + delivered.hash, baseUrl).href);
    await last.locator("#result-summary").waitFor();
    assert.equal(await last.locator("#result-delta-value").innerText(), "Increased");
    assert.equal(await last.locator("#result-baseline-count").innerText(), "2");
    assert.equal(await last.locator("#result-candidate-count").innerText(), "3");
    assert.equal(await last.locator("#result-attribution").isVisible(), false);
    for (const id of ["result-baseline-net", "result-candidate-net", "result-currency"]) {
      assert.equal(await last.locator("#" + id).textContent(), "");
      assert.equal(await last.locator("#" + id).isVisible(), false);
    }

    // An explicit override survives language rerenders and another comparison.
    await recipient.locator("#share-hide-amounts").uncheck();
    await recipient.locator("#compare-share-jump").click();
    await assertKakaoActionsFit(recipient);
    assert.equal(await recipient.locator("#share-currency").inputValue(), "");
    assert.match(await recipient.locator("#share-link-open").getAttribute("href"), /#v1\./);
    await recipient.locator('[data-language="ko"]').click();
    await recipient.locator("#compare-submit").click();
    await recipient.locator("#compare-share-jump").click();
    assert.equal(await recipient.locator("#share-hide-amounts").isChecked(), false);
    assert.match(await recipient.locator("#share-link-open").getAttribute("href"), /#v1\./);
    assert.deepEqual(errors, []);
  } finally {
    await Promise.all(readers.map(reader => reader.close()));
    await context.close();
  }
}

function parseCount(text) {
  const match = /^(\d+)\s*건$/.exec(text);
  assert.ok(match, text);
  return Number(match[1]);
}
