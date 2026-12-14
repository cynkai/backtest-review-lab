import assert from "node:assert/strict";
import { choosePairFiles } from "./browser-pair-files.mjs";

const file = (name, csv) => ({name, mimeType: "text/csv", buffer: Buffer.from(csv)});
const base = file("baseline.csv", "trade_id,gross,fees,alternate\nA,10,0,15\n");
const first = file("revision.csv", "trade_id,gross,fees,alternate\nA,100,1,20\nB,-6,1,-3\n");
const second = file("revision.csv", "trade_id,gross,fees\nA,8,1\n");

export async function verifyPreviousCandidate(browser, device, compareUrl) {
  assert.equal(new URL(compareUrl).hostname, "127.0.0.1");
  const context = await browser.newContext({...device, viewport: {width: 320, height: 500}, locale: "ko-KR"});
  const errors = [], requests = [];
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(compareUrl);
    await page.route(/^https?:\/\//, route => {
      requests.push(route.request().url());
      return route.abort();
    });
    const previous = page.locator("#compare-previous");
    const restore = page.locator("#previous-restore");
    const submit = page.locator("#compare-pair-submit");
    const inspect = page.locator("#revision-impact > summary");
    const impact = page.locator("#revision-subtotal");
    const totals = metric => page.locator("#previous-totals [data-metric=" + metric + "] td").allTextContents();
    async function assertForgotten(reason) {
      assert(await previous.isHidden(), reason);
      assert.equal(await page.locator("#previous-name").textContent(), "");
      assert.equal((await page.locator("#previous-totals td").allTextContents()).join(""), "");
    }
    async function replace(next) {
      const [picker] = await Promise.all([
        page.waitForEvent("filechooser"), page.locator("#compare-replace-candidate").tap()
      ]);
      await picker.setFiles(next);
      await previous.waitFor();
      assert(await page.locator("#compare-results").isHidden());
      assert(await page.locator("#previous-totals").isHidden());
    }
    async function restoreAndCompare(expected, gross, delta) {
      await restore.tap();
      assert(await page.locator("#compare-results").isHidden(), "review the restored file before comparing");
      assert.equal(await page.locator("#baseline-text").inputValue(), base.buffer.toString());
      assert.equal(await page.locator("#candidate-text").inputValue(), expected.buffer.toString());
      assert.equal(await page.locator("#candidate-file").evaluate(el => el.files[0].name), expected.name);
      assert.equal(await page.locator("#candidate-column-gross").inputValue(), gross);
      await submit.tap();
      assert.equal(await page.locator("[data-net-delta]").innerText(), delta);
    }

    // Two different revisions can have the same name and use different column layouts.
    await choosePairFiles(page, [base, first]);
    await page.locator("#candidate-columns > summary").tap();
    await page.locator("#candidate-column-gross").selectOption("alternate");
    await submit.tap();
    await assertForgotten("the first comparison has no history");
    await replace(second);
    assert.equal(await page.locator("#previous-name").innerText(), first.name);
    await submit.tap();
    assert.deepEqual(await totals("net"), ["15.00", "7.00"]);
    assert.deepEqual(await totals("drawdown"), ["4.00", "0.00"]);
    assert.deepEqual(await totals("count"), ["2", "1"]);
    await inspect.tap();
    await impact.waitFor();
    assert.equal(await impact.innerText(), "-8.00");
    assert.deepEqual(await page.locator("#revision-rows tr:first-child td").allTextContents().then(cells => cells.slice(1)),
      ["19.00", "7.00", "-12.00"], "the earlier revision retains its alternate gross column");
    await page.locator("#revision-search").fill("A");
    assert.match(await restore.innerText(), /[가-힣]/);
    await page.locator("#compare-en").tap();
    assert.match(await restore.innerText(), /[a-z]/i);
    assert.equal(await impact.innerText(), "-12.00");
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.locator("#candidate-file").evaluate(input => Object.defineProperty(input, "files", {
      configurable: true, get: Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "files").get,
      set() { throw new Error("Selection rejected"); }
    }));
    await restore.tap();
    assert(await page.locator("#previous-error").isVisible());
    assert.equal(await impact.innerText(), "-12.00", "rejected restore keeps the filtered view");
    assert.equal(await page.locator("#candidate-text").inputValue(), second.buffer.toString());
    assert.equal(await page.locator("[data-net-delta]").innerText(), "-3.00");
    await page.locator("#candidate-file").evaluate(input => delete input.files);
    await restoreAndCompare(first, "alternate", "+5.00");
    assert.deepEqual(await totals("net"), ["7.00", "15.00"]);
    await restoreAndCompare(second, "gross", "-3.00");
    const report = await page.locator("#compare-report").getAttribute("href");
    await page.locator("#previous-forget").tap();
    await assertForgotten("forget removes the previous comparison");
    assert(await page.locator("#compare-results").isVisible());
    assert.equal(await page.locator("#compare-report").getAttribute("href"), report);

    await replace(file("bad.csv", [0x80, 0x80]));
    await page.locator("#candidate-retry-cp949").waitFor();
    await restoreAndCompare(second, "gross", "-3.00");
    await assertForgotten("an unreadable file never replaces the last successful candidate");

    // A device read that finishes after restoration must not overwrite the restored result.
    await page.evaluate(() => {
      const read = File.prototype.arrayBuffer;
      File.prototype.arrayBuffer = function () {
        File.prototype.arrayBuffer = read;
        return new Promise(resolve => { window.finishReplacement = async () => resolve(await read.call(this)); });
      };
    });
    await replace(first);
    await page.waitForFunction(() => typeof window.finishReplacement === "function");
    await restoreAndCompare(second, "gross", "-3.00");
    await page.evaluate(() => window.finishReplacement());
    assert.equal(await page.locator("#candidate-text").inputValue(), second.buffer.toString());
    assert.equal(await page.locator("[data-net-delta]").innerText(), "-3.00");

    await replace(first);
    await submit.tap();
    await page.locator("#baseline-columns > summary").tap();
    await page.locator("#baseline-column-gross").selectOption("alternate");
    await assertForgotten("the baseline mapping changed");
    for (const action of ["swap", "clear", "both"]) {
      await choosePairFiles(page, [base, first]);
      await submit.tap();
      await replace(second);
      await submit.tap();
      assert(await previous.isVisible());
      if (action === "both") await choosePairFiles(page, [base, first]);
      else await page.locator("#compare-" + action).tap();
      await assertForgotten(action + " discards the previous comparison");
    }

    // A repaired draft has no File. Keep the correction and its undo source together.
    const broken = "trade_id,gross,fees\nA,?,1\n";
    await choosePairFiles(page, [base, file("needs-fix.csv", broken)]);
    await submit.tap();
    await page.locator("#repair-value").fill("19");
    await page.locator("#repair-apply").tap();
    await replace(second);
    await submit.tap();
    assert.deepEqual(await totals("net"), ["18.00", "7.00"]);
    await inspect.tap();
    await impact.waitFor();
    assert.equal(await impact.innerText(), "-11.00", "use the corrected draft in the previous revision");
    await restore.tap();
    assert.equal(await page.locator("#candidate-file").evaluate(el => el.files.length), 0);
    assert.equal(await page.locator("#candidate-text").inputValue(), broken.replace("?", "19"));
    await submit.tap();
    assert.equal(await page.locator("[data-net-delta]").innerText(), "+8.00");
    assert(await page.locator("#candidate-copy-download").isVisible());
    await restoreAndCompare(second, "gross", "-3.00");
    await restore.tap();
    await submit.tap();
    await page.locator("#candidate-restore-ledger").tap();
    assert.equal(await page.locator("#candidate-text").inputValue(), broken);
    assert(await page.locator("#compare-results").isHidden());
    await page.locator("#compare-clear").tap();
    await assertForgotten("clearing a repaired run removes the previous file");
    await choosePairFiles(page, [base, second]);
    await submit.tap();
    await replace(file("unrelated.csv", "trade_id,gross,fees\nZ,8,1\n"));
    await submit.tap();
    await inspect.tap();
    await page.locator("#revision-warning").waitFor();
    assert.equal(await impact.innerText(), "0.00");
    assert.equal(await page.locator("#revision-rows tr").count(), 2, "equal totals with unrelated IDs");
    assert(await page.locator("#revision-order").isHidden());
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    console.log("PASS previous candidate: same filename, column mapping, round trip, failed and delayed reads, scoped clearing");
  } finally {
    await context.close();
  }
}
