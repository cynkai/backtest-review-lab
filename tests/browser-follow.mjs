import assert from "node:assert/strict";
import { choosePairFiles } from "./browser-pair-files.mjs";

function file(name, ids, nets) {
  const rows = [...ids].map((id, i) => ["PRIVATE_" + id, nets[i] + 1, 1].join(","));
  return {name, mimeType: "text/csv", buffer: Buffer.from(["trade_id,gross,fees", ...rows].join("\n"))};
}
const baseline = file("PRIVATE_base.csv", "ABCDEFG", [30, -12, 4, -7, 20, -8, 17]);
const first = file("PRIVATE_revision.csv", "ABCDEFG", [30, -12, 4, -7, 20, -16, 17]);
const revised = file("PRIVATE_revision.csv", "ADXCEFG", [30, -3, -20, 5, 20, -16, 17]);

export async function verifyFollow(browser, device, compareUrl) {
  assert.equal(new URL(compareUrl).hostname, "127.0.0.1");
  const context = await browser.newContext({...device, viewport: {width: 320, height: 500}, locale: "ko-KR"});
  const errors = [], requests = [];
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(compareUrl + "&share=direction");
    await page.route(/^https?:/, route => {
      requests.push(route.request().url());
      return route.abort();
    });
    const follow = name => page.locator("#follow-" + name);
    const chart = name => page.locator("#drawdown-" + name);
    const submit = page.locator("#compare-pair-submit");
    const review = follow("review");
    const outputs = () => page.evaluate(() => ({
      report: document.getElementById("compare-report").href,
      link: document.getElementById("share-link-open").href,
      preview: document.getElementById("share-preview").value,
      stored: JSON.stringify([localStorage, sessionStorage, history.state, location.href])
    }));
    async function roles(source, target) {
      await review.waitFor();
      assert.equal(await review.getAttribute("data-source"), source);
      assert.equal(await review.getAttribute("data-target"), target);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    async function checkRevision(source = "previous", target = "candidate") {
      await roles(source, target);
      const amounts = ["impact", "matched-impact", "missing-impact", "outside-impact", "total-impact"];
      const values = await Promise.all(amounts.map(async name => (await follow(name).innerText()).replaceAll("−", "-")));
      assert.deepEqual(values, ["+17.00", "+5.00", "+12.00", "-20.00", "-3.00"]);
    }
    async function checkRemoved() {
      assert(await review.isHidden());
      assert.doesNotMatch(await review.textContent(), /PRIVATE_/);
    }
    async function replace(control, files) {
      const [picker] = await Promise.all([page.waitForEvent("filechooser"), control.tap()]);
      await picker.setFiles(files);
    }

    await choosePairFiles(page, [baseline, first]);
    await submit.tap();
    const original = await outputs();
    await chart("review > summary").tap();
    assert.equal(await chart("id").innerText(), "PRIVATE_F");
    await chart("periods").tap();
    await chart('period-list button[data-peak="1"]').tap();
    await chart("decline").tap();
    await follow("pin").tap();
    await roles("candidate", "baseline");
    assert.deepEqual(await outputs(), original);

    await replace(follow("replace"), revised);
    await submit.tap();
    await checkRevision();
    const current = await outputs();
    assert.equal(new URL(current.link).hash, "#v2.counts.down.7.7.end");
    assert.doesNotMatch(decodeURIComponent(current.link + current.preview + current.stored), /PRIVATE_|17\.00|20\.00/);
    const rows = follow("rows");
    assert.match(await rows.innerText(), /PRIVATE_B/);
    assert.doesNotMatch(await rows.innerText(), /PRIVATE_X/);
    await follow("outside").tap();
    assert.match(await rows.innerText(), /PRIVATE_X/);
    assert.doesNotMatch(await rows.innerText(), /PRIVATE_B/);
    await rows.locator('button[data-side="candidate"][data-index="3"]').tap();
    assert.equal(await chart("id").innerText(), "PRIVATE_X");
    await follow("back").tap();
    await follow("selected").tap();
    await follow("source-chart").tap();
    assert.equal(await chart('runs button[data-run="previous"]').getAttribute("aria-pressed"), "true");
    assert.equal(await chart("id").innerText(), "PRIVATE_D");
    assert.equal(await chart("depth").innerText(), "15.00");
    await follow("back").tap();
    await checkRevision();
    assert.deepEqual(await outputs(), current, "local tracking leaves the baseline comparison and shared result intact");

    await page.locator("#compare-en").tap();
    await checkRevision();
    await replace(follow("replace"), []);
    await checkRevision();
    await replace(follow("replace"), {...revised, buffer: Buffer.from([0xc1, 0xf6, 0xba, 0x20, 10])});
    await page.locator("#compare-pair-candidate-retry").waitFor();
    await checkRemoved();
    await replace(page.locator("#compare-pair-candidate-change"), revised);
    await submit.tap();
    await checkRevision();
    await replace(follow("replace"), file("PRIVATE_revision.csv", "XY", [4, -8]));
    await submit.tap();
    await roles("previous", "candidate");
    assert(await follow("warning").isVisible());
    assert.equal(await follow("impact").innerText(), "—");
    assert.equal(await follow("missing-impact").innerText(), "+15.00");
    await replace(follow("replace"), revised);
    await submit.tap();
    await checkRevision();
    assert(await follow("warning").isHidden());
    for (const [source, target] of [["candidate", "previous"], ["previous", "candidate"]]) {
      await page.locator("#previous-restore").tap();
      await submit.tap();
      await checkRevision(source, target);
    }
    const [stale] = await Promise.all([page.waitForEvent("filechooser"), follow("replace").tap()]);
    await page.locator("#previous-forget").tap();
    await stale.setFiles(first);
    assert.equal(await page.locator("#candidate-text").inputValue(), revised.buffer.toString());
    assert(await page.locator("#compare-results").isVisible());
    await checkRemoved();
    if (!await chart("review").evaluate(el => el.open)) await chart("review > summary").tap();
    await chart('runs button[data-run="candidate"]').tap();
    if (await chart("decline").getAttribute("aria-expanded") !== "true") await chart("decline").tap();
    await follow("pin").tap();
    await roles("candidate", "baseline");
    await follow("unpin").tap();
    await checkRemoved();
    await follow("pin").tap();
    await replace(follow("replace"), first);
    await submit.tap();
    await roles("previous", "candidate");
    await replace(page.locator("#compare-replace-candidate"), revised);
    await submit.tap();
    await checkRemoved();

    await chart("review > summary").tap();
    await chart('runs button[data-run="baseline"]').tap();
    await chart("decline").tap();
    await follow("pin").tap();
    await roles("baseline", "candidate");
    for (const candidate of [first, revised]) {
      await replace(follow("replace"), candidate);
      await submit.tap();
      await roles("baseline", "candidate");
    }
    assert.equal(await follow("impact").innerText(), "+17.00");
    await page.locator("#compare-swap").tap();
    await checkRemoved();
    await page.locator("#compare-clear").tap();
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    console.log("PASS pinned decline, replacement, matched and missing trades, outside changes, restore and privacy");
  } finally {
    await context.close();
  }
}
