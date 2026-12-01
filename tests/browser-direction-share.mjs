import assert from "node:assert/strict";

const publicSite = "https://cynkai.github.io/backtest-review-lab/";
const compare = "compare.html?lang=ko";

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

async function downloadCard(page) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#share-image").click()]);
  const chunks = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk);
  const png = Buffer.concat(chunks);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  return png;
}

export async function verifyDirectionShare(browser, device, baseUrl) {
  const context = await browser.newContext({ ...device, locale: "ko-KR", serviceWorkers: "block" });
  const errors = [];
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
    await from.goto(new URL(compare, baseUrl).href);
    await compareFiles(from, 81749, 19);
    await from.locator("#compare-share-jump").click();
    await from.locator("#share-currency").selectOption("KRW");
    const exact = await from.locator("#share-link-open").getAttribute("href");
    assert.match(exact, /#v1\.KRW\.1\.8173000/);
    const exactPng = await downloadCard(from);
    await from.locator("#share-hide-amounts").check();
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
    assert.deepEqual(await from.evaluate(() => window.shared), { url: tagged });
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
    await open(grouped);
    await to.locator("#result-delta-value").getByText("감소", { exact: true }).waitFor();
    assert.deepEqual(await to.locator("#result-groups dd").allTextContents().then(values => values.map(parseCount)), [0, 0, 1]);
    for (const id of ["result-baseline-net", "result-candidate-net", "result-currency"]) {
      assert.equal(await to.locator("#" + id).textContent(), "");
      assert.equal(await to.locator("#" + id).isVisible(), false);
    }
    await to.locator("#result-en").click();
    assert.equal(await to.locator("#result-delta-value").innerText(), "Decreased");
    assert.equal(new URL(to.url()).hash, new URL(grouped).hash);
    await to.goBack();
    await to.locator("#result-delta-value").getByText("감소", { exact: true }).waitFor();
    await open(grouped.replace(".end", ".81730.end"));
    await to.locator("#result-error").waitFor();
    assert.equal(await to.locator("#result-summary").isVisible(), false);
    assert.equal(await to.locator("#result-own-files-bottom").isVisible(), false);
    await open(counts);
    await to.locator("#result-summary").waitFor();
    assert.equal(await to.locator("#result-attribution").isVisible(), false);
    await to.locator("#result-own-files-bottom").click();
    await to.waitForURL(new URL(compare, baseUrl).href);
    assert.equal(await to.locator("#baseline-file").inputValue(), "");
    await compareFiles(to, 121, 3);
    assert.equal(await to.locator("[data-net-delta]").innerText(), "-3.00");
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

function parseCount(text) {
  const match = /^(\d+)\s*건$/.exec(text);
  assert.ok(match, text);
  return Number(match[1]);
}
