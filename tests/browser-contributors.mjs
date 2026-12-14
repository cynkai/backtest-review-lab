import assert from "node:assert/strict";

const numbered = Array.from({ length: 21 }, (_, i) => "PRIVATE_R" + (i + 1));
const literal = "[a.C]+";
const added = "PRIVATE_" + literal + "_added";
const removed = "PRIVATE_" + literal + "_removed";
const matched = "PRIVATE_" + literal + "_<b>matched</b>";
const otherCase = "PRIVATE_[A.c]+";
const baseline = [...numbered.map(id => id + ",1,1"), removed + ",1.72,1", matched + ",1,1", "PRIVATE_same,2,1"];
const candidate = [...numbered.map((id, i) => id + "," + (i + 2) + ",1"), added + ",1.81,1",
  matched + ",0.37,1", otherCase + ",1.60,1", "PRIVATE_same,2,1"];

async function chooseLedger(page, side, rows, name) {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.locator("#" + side + "-file").click()
  ]);
  const buffer = Buffer.from(["trade_id,gross,fees", ...rows].join("\n"));
  await chooser.setFiles({ name, mimeType: "text/csv", buffer });
  await page.locator("#" + side + "-status").getByText(name, { exact: false }).waitFor();
}

export async function verifyContributors(page, url) {
  await page.goto(url);
  const search = page.locator("#contributor-search");
  const kind = page.locator("#contributor-kind");
  const prev = page.locator("#contributor-prev");
  const next = page.locator("#contributor-next");
  const count = page.locator("#contributor-count");
  const subtotal = page.locator("#contributor-subtotal");
  const table = page.locator("#contributor-rows");
  const ids = () => table.locator('th[scope="row"]').allTextContents();
  const inspect = page.locator("#compare-contributors > summary");
  const report = page.locator("#compare-report");
  const errors = [];
  const onError = error => errors.push(error.message);
  const requests = [];
  const http = /^https?:\/\//;
  const blockNetwork = route => {
    requests.push(route.request().url());
    return route.abort();
  };
  page.on("pageerror", onError);
  await page.route(http, blockNetwork);
  try {
    await chooseLedger(page, "baseline", baseline, "PRIVATE_baseline.csv");
    await chooseLedger(page, "candidate", candidate, "PRIVATE_candidate.csv");
    await page.locator("#compare-submit").click();
    await inspect.click();
    for (const control of [search, kind]) {
      assert.ok((await control.boundingBox()).height >= 44, "Trade lookup controls need a full-size touch target");
    }
    const largestFirst = [...numbered].reverse();
    assert.deepEqual(await ids(), largestFirst.slice(0, 10));
    assert.match(await count.innerText(), /25/);
    assert.equal(await prev.isDisabled(), true);
    await next.click();
    assert.deepEqual(await ids(), largestFirst.slice(10, 20));
    await next.click();
    assert.deepEqual(await ids(), [numbered[0], added, removed, matched, otherCase]);
    assert.match(await count.innerText(), /21–25/);
    assert.equal(await subtotal.innerText(), "+231.06", "all three pages contribute to the subtotal");
    assert.equal(await next.isDisabled(), true);
    await prev.click();
    assert.deepEqual(await ids(), largestFirst.slice(10, 20));

    await search.fill("PRIVATE_R");
    await kind.selectOption("matched");
    assert.deepEqual(await ids(), largestFirst.slice(0, 10));
    await next.click();
    const otherLanguage = (await page.locator("html").getAttribute("lang")) === "en" ? "ko" : "en";
    await page.locator("#compare-" + otherLanguage).click();
    assert.equal(await page.locator("html").getAttribute("lang"), otherLanguage);
    assert.equal(await search.inputValue(), "PRIVATE_R");
    assert.equal(await kind.inputValue(), "matched");
    assert.deepEqual(await ids(), largestFirst.slice(10, 20));
    assert.match(await count.innerText(), /11–20/);
    assert.equal(await subtotal.innerText(), "+231.00");

    const address = page.url();
    const reportUrl = await report.getAttribute("href");
    const shareLink = page.locator("#share-link-open");
    const link = await shareLink.getAttribute("href");
    const preview = await page.locator("#share-preview").inputValue();
    await kind.selectOption("");
    await search.fill(literal);
    assert.deepEqual(await ids(), [added, removed, matched]);
    assert.equal(await subtotal.innerText(), "-0.54");
    assert.equal(await table.locator("b").count(), 0);
    for (const [group, id, amounts] of [
      ["added", added, ["—", "0.81", "+0.81"]],
      ["removed", removed, ["0.72", "—", "-0.72"]],
      ["matched", matched, ["0.00", "-0.63", "-0.63"]]
    ]) {
      await kind.selectOption(group);
      assert.deepEqual(await ids(), [id]);
      const values = await table.locator("td").allTextContents();
      assert.deepEqual(values.slice(1).map(value => value.replace("−", "-")), amounts);
    }
    await search.fill("[A.c]+");
    assert.deepEqual(await ids(), []);
    const noMatches = (await count.innerText()).trim();
    assert.ok(noMatches);
    await kind.selectOption("added");
    assert.deepEqual(await ids(), [otherCase]);
    await search.fill("");
    assert.deepEqual(await ids(), [added, otherCase]);
    await search.fill(otherCase);
    assert.deepEqual(await ids(), [otherCase]);
    assert.equal(page.url(), address);
    assert.doesNotMatch(decodeURIComponent(address), /PRIVATE|\[a\.c\]/i);
    assert.equal(await report.getAttribute("href"), reportUrl);
    assert.equal(await shareLink.getAttribute("href"), link);
    assert.equal(await page.locator("#share-preview").inputValue(), preview);
    assert.match(preview, /231\.06/);
    await page.locator("#compare-share-jump").click();
    await page.locator("#share-link-groups").check();
    const groupedLink = await shareLink.getAttribute("href");
    assert.notEqual(groupedLink, link);
    const [download] = await Promise.all([page.waitForEvent("download"), report.click()]);
    const chunks = [];
    for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    const markdown = Buffer.concat(chunks).toString("utf8");
    assert.match(markdown, /231\.06/);
    for (const shared of [preview, decodeURIComponent(link), decodeURIComponent(groupedLink), markdown]) {
      assert.doesNotMatch(shared, /PRIVATE|\[a\.c\]/i);
    }

    await chooseLedger(page, "candidate", baseline, "PRIVATE_identical.csv");
    assert.equal(await page.locator("#compare-results").isHidden(), true);
    assert.deepEqual(await ids(), []);
    await page.locator("#compare-submit").click();
    await inspect.click();
    assert.equal(await search.inputValue(), "");
    assert.equal(await kind.inputValue(), "");
    assert.deepEqual(await ids(), []);
    const noChanges = (await count.innerText()).trim();
    assert.ok(noChanges);
    assert.notEqual(noChanges, noMatches);
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
  } finally {
    page.off("pageerror", onError);
    await page.unroute(http, blockNetwork);
  }
}
