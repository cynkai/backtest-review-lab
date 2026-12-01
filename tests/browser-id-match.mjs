import assert from "node:assert/strict";

async function chooseCsv(page, side, csv) {
  const name = "PRIVATE_" + side + ".csv";
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator("#" + side + "-file").click()]);
  await chooser.setFiles({ name, mimeType: "text/csv", buffer: Buffer.from(csv) });
  await page.locator("#" + side + "-status").getByText(name, { exact: false }).waitFor();
}

async function reviewIds(page, baseline, candidate) {
  const review = page.locator("#compare-id-review");
  await review.locator("details > summary").click();
  await review.locator("#baseline-match-id").selectOption(baseline);
  await review.locator("#candidate-match-id").selectOption(candidate);
}

async function checkGroups(page, expected) {
  assert.equal(await page.locator("[data-net-delta]").innerText(), "+10.00");
  const rows = await page.locator("#attr-rows tr").evaluateAll(rows =>
    rows.map(row => [row.dataset.kind, ...[...row.querySelectorAll("td")].map(cell => cell.textContent)]));
  assert.deepEqual(rows, expected);
}

const disjoint = [["added", "2", "+90.00"], ["removed", "2", "-80.00"], ["matched", "0", "0.00"]];
const paired = [["added", "0", "0.00"], ["removed", "0", "0.00"], ["matched", "2", "+10.00"]];

async function savedSettings(page) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator("#column-settings-download").click()]);
  const chunks = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk);
  return Buffer.concat(chunks);
}

export async function verifyIdMatch(browser, device, compareUrl) {
  const plain = new URL("compare.html?lang=ko", compareUrl);
  const practice = new URL(plain);
  practice.searchParams.set("example", "ids");
  const context = await browser.newContext({ ...device, viewport: { width: 320, height: 740 }, serviceWorkers: "block" });
  context.setDefaultTimeout(12_000);
  const unexpected = [];
  await context.route(/^https?:/, route => {
    const request = route.request();
    if (new URL(request.url()).origin === plain.origin && request.method() === "GET") return route.continue();
    unexpected.push(request.method() + " " + request.url());
    return route.abort();
  });
  try {
    const from = await context.newPage();
    const review = from.locator("#compare-id-review");
    const submit = from.locator("#compare-submit");
    const apply = from.locator("#compare-match-apply");
    const share = from.locator("#share-link-open");
    const preview = from.locator("#share-preview");
    await from.goto(practice.href);
    await review.waitFor();
    await checkGroups(from, disjoint);
    await reviewIds(from, "fill_ref", "fill_ref");
    await checkGroups(from, disjoint);
    await apply.click();
    await checkGroups(from, paired);
    assert.equal(await review.isHidden(), true);
    assert.equal(await from.evaluate(() => document.activeElement.id), "result-title");

    // Native files use different alternate ID columns. 001 and 1 must remain distinct identifiers.
    await from.goto(plain.href);
    await from.evaluate(() => {
      window.completionCalls = [];
      window.PILOT_METRICS = { completed(...args) { window.completionCalls.push(args); } };
    });
    const base = "trade_id,PRIVATE_order,gross,fees,kept\n001,F-001,101,1,1\n002,F-002,-19,1,1\n";
    const next = "trade_id;fees;PRIVATE_fill;gross;kept\n1;1;F-001;111;1\n2;1;F-002;-19;1\n";
    await chooseCsv(from, "baseline", base);
    await chooseCsv(from, "candidate", next);
    await submit.click();
    await review.waitFor();
    await checkGroups(from, disjoint);
    await from.locator("#compare-share-jump").click();
    const exactTotals = await share.getAttribute("href");
    assert.match(await preview.inputValue(), /공통 거래 ID가 없습니다/);
    await from.locator("#share-link-groups").check();
    const exactGroups = await share.getAttribute("href");
    await from.locator("#share-hide-amounts").check();
    const hiddenGroups = await share.getAttribute("href");
    await from.locator("#share-link-groups").uncheck();
    const hiddenTotals = await share.getAttribute("href");
    assert.doesNotMatch(await preview.inputValue(), /공통 거래 ID가 없습니다|PRIVATE|F-00|\.00/);
    await from.locator("#share-link-groups").check();
    assert.match(await preview.inputValue(), /공통 거래 ID가 없습니다/);
    assert.doesNotMatch(await preview.inputValue(), /PRIVATE|F-00|\.00/);

    const to = await context.newPage();
    const note = to.locator("#result-id-note");
    const open = href => {
      const url = new URL(href);
      assert.doesNotMatch(url.href, /PRIVATE|F-00/);
      return to.goto(new URL("result.html" + url.search + url.hash, plain).href);
    };
    await open(exactGroups);
    await note.waitFor();
    assert.match(await note.innerText(), /공통 거래 ID가 없습니다/);
    await to.locator("#result-en").click();
    assert.match(await note.innerText(), /No trade IDs matched/);
    await to.goBack();
    await to.waitForFunction(() => document.documentElement.lang === "ko");
    await open(exactTotals);
    await note.waitFor({ state: "hidden" });
    await open(hiddenGroups);
    await note.waitFor();
    assert.equal(await to.locator("#result-baseline-net").isHidden(), true);
    await open(hiddenTotals);
    await note.waitFor({ state: "hidden" });

    await reviewIds(from, "PRIVATE_order", "PRIVATE_fill");
    await apply.click();
    await checkGroups(from, paired);
    assert.equal(await review.isHidden(), true);
    assert.deepEqual(await from.evaluate(() => window.completionCalls), [[]], "only the original file submission records completion");
    assert.equal(await from.locator("#share-hide-amounts").isChecked(), true);
    assert.equal(new URL(await share.getAttribute("href")).hash, "#v2.counts.up.2.2.0.0.2.end");
    assert.doesNotMatch(await preview.inputValue(), /공통 거래 ID가 없습니다|PRIVATE|F-00|\.00/);
    await open(await share.getAttribute("href"));
    await to.locator("#result-summary").waitFor();
    assert.equal(await note.isHidden(), true);
    const settings = await savedSettings(from);
    const mapping = JSON.parse(settings);
    assert.equal(mapping.baseline.mapping.trade_id, "PRIVATE_order");
    assert.equal(mapping.candidate.mapping.trade_id, "PRIVATE_fill");
    assert.doesNotMatch(settings.toString(), /F-001|PRIVATE_baseline\.csv|101,1/);

    await from.reload();
    await chooseCsv(from, "baseline", base);
    await chooseCsv(from, "candidate", next);
    await from.locator("#column-settings > summary").click();
    await from.locator("#column-settings-file").setInputFiles({ name: "settings.json", mimeType: "application/json", buffer: settings });
    await from.waitForFunction(() => document.getElementById("candidate-column-trade_id").value === "PRIVATE_fill");
    await submit.click();
    await checkGroups(from, paired);
    assert.equal(await review.isHidden(), true);

    // An alternate column can also contain duplicate keys. Recover through the ordinary mapping controls.
    await chooseCsv(from, "baseline",
      "trade_id,PRIVATE_order,gross,fees,kept,PRIVATE_repeat\n001,F-001,101,1,1,X\n002,F-002,-19,1,1,X\n");
    await submit.click();
    await review.waitFor();
    await reviewIds(from, "PRIVATE_repeat", "PRIVATE_fill");
    await apply.click();
    await from.locator("#repair-id-column").waitFor();
    assert.equal(await from.locator("#compare-results").isHidden(), true);
    assert.equal(await share.count(), 0, "a rejected mapping removes the previous share link");
    await from.locator("#repair-id-column").click();
    assert.equal(await from.evaluate(() => document.activeElement.id), "baseline-column-trade_id");
    await from.locator("#baseline-column-trade_id").selectOption("PRIVATE_order");
    await submit.click();
    await checkGroups(from, paired);

    // A shared ID with zero financial impact still counts as a match; an empty included set is also valid.
    const header = "trade_id,gross,fees,kept\n";
    await chooseCsv(from, "baseline", header + "SAME,5,1,1\nOTHER,2,0,1\n");
    for (const rows of ["SAME,5,1,1\nDIFFERENT,8,0,1\n", "DIFFERENT,8,0,0\n", ""]) {
      await chooseCsv(from, "candidate", header + rows);
      await submit.click();
      await from.locator("#compare-results").waitFor();
      assert.equal(await review.isHidden(), true);
    }
    assert.equal(await from.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(unexpected, []);
  } finally {
    await context.close();
  }
}
