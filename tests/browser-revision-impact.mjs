import assert from "node:assert/strict";
import { choosePairFiles } from "./browser-pair-files.mjs";

const csv = (name, rows) => ({
  name, mimeType: "text/csv", buffer: Buffer.from(["trade_id,gross,fees", ...rows].join("\n"))
});

export async function verifyRevisionImpact(browser, device, compareUrl) {
  assert.equal(new URL(compareUrl).hostname, "127.0.0.1");
  const context = await browser.newContext({...device, viewport: {width: 320, height: 500}, locale: "ko-KR"});
  const errors = [], requests = [];
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(compareUrl + "&example=revisions&share=direction#revision-impact");
    await page.route(/^https?:/, route => {
      requests.push(route.request().url());
      return route.abort();
    });
    const panel = page.locator("#revision-impact");
    const rows = page.locator("#revision-rows");
    const search = page.locator("#revision-search");
    const submit = page.locator("#compare-pair-submit");
    const group = kind => page.locator('#revision-groups button[data-kind="' + kind + '"]');
    const ids = () => rows.locator('th[scope="row"]').allTextContents();
    const numbers = async () => (await rows.locator("tr").first().locator("td").allTextContents()).slice(1).map(t => t.replace("−", "-"));
    const text = async id => (await page.locator(id).innerText()).replaceAll("−", "-");
    const outputs = () => page.evaluate(() => ({
      headline: document.querySelector("[data-net-delta]").textContent,
      report: document.getElementById("compare-report").href,
      link: document.getElementById("share-link-open").href,
      preview: document.getElementById("share-preview").value
    }));
    async function open() {
      await panel.locator("summary").tap();
      await page.waitForFunction(() => document.getElementById("revision-rows").rows.length > 0
        || !document.getElementById("revision-order").hidden);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    async function compareRevisions(first, second) {
      await choosePairFiles(page, [csv("base.csv", ["a,0,0"]), csv("PRIVATE_A.csv", first)]);
      await submit.tap();
      assert(await panel.isHidden());
      const [picker] = await Promise.all([
        page.waitForEvent("filechooser"), page.locator("#compare-replace-candidate").tap()
      ]);
      await picker.setFiles(csv("PRIVATE_B.csv", second));
      assert(await panel.isHidden());
      await submit.tap();
      await open();
    }

    await rows.locator("tr").first().waitFor();
    const demo = await outputs();
    assert.equal(demo.headline, "-55.00");
    assert.equal(new URL(demo.link).hash, "#v2.counts.down.4.2.end");
    assert.equal(await text("#revision-delta"), "-70.00");
    assert.deepEqual(await ids(), ["A", "B", "C", "D"]);
    assert.deepEqual(await numbers(), ["20.00", "-23.00", "-43.00"]);
    assert(await group("added").isDisabled());
    for (const control of [group("matched"), group("removed"), search]) {
      assert((await control.boundingBox()).height >= 44, "revision filters are touch-sized");
    }
    assert.match((await group("matched").innerText()).replace("−", "-"), /-71\.00/);
    assert.match(await group("removed").innerText(), /\+1\.00/);
    await group("removed").tap();
    assert.deepEqual(await ids(), ["C", "D"]);
    assert.deepEqual(await outputs(), demo, "revision filters leave the main comparison and exports intact");
    await page.locator("#previous-restore").tap();
    assert(await panel.isHidden());
    assert.deepEqual(await ids(), []);
    await submit.tap();
    await open();
    assert.equal(await text("#revision-delta"), "+70.00");
    assert.equal((await outputs()).headline, "+15.00");
    assert.deepEqual(await ids(), ["A", "B", "C", "D"]);
    await group("matched").tap();
    await search.fill("A");
    await page.locator("#compare-en").tap();
    assert.deepEqual(await ids(), ["A"]);
    assert.equal(await group("matched").getAttribute("aria-pressed"), "true");
    assert.equal(await text("#revision-subtotal"), "+43.00");
    assert(await page.locator("#revision-delta").evaluate(el => el.clientHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight))),
      "the English summary keeps the signed amount on one line");
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    // Equal candidate totals hide 15 offsetting changes. The matched subtotal spans two pages.
    const numbered = Array.from({length: 12}, (_, i) => "PRIVATE_R" + (i + 1));
    const literal = "[a.C]+", unsafe = "PRIVATE_" + literal + "_<b>trade</b>";
    await compareRevisions(
      [...numbered.map(id => id + ",1,1"), unsafe + ",1,1", "OLD,81,1", "a,100,1"],
      [...numbered.map((id, i) => id + "," + (i + 2) + ",1"), unsafe + ",0,1", "NEW,4,1", "a,100,1"]
    );
    const unchanged = await outputs();
    assert.equal(await text("#revision-delta"), "0.00");
    assert(await page.locator("#revision-order").isHidden());
    assert.match(await text("#revision-count"), /15/);
    assert(await rows.locator("th").first().evaluate(th => th.clientWidth > th.parentElement.clientWidth * .6),
      "trade IDs can use the space beside the mobile group label");
    assert.deepEqual(await ids(), ["OLD", ...numbered.slice(3).reverse()]);
    assert.match(await group("matched").locator(".group-count").innerText(), /14/);
    await group("matched").tap();
    assert.equal(await group("matched").getAttribute("aria-pressed"), "true");
    assert.match(await text("#revision-count"), /13/);
    assert.match(await text("#revision-subtotal"), /\+77\.00/);
    await page.locator("#revision-next").tap();
    assert.deepEqual((await ids()).sort(), [unsafe, ...numbered.slice(0, 2)].sort());
    assert.match(await text("#revision-subtotal"), /\+77\.00/);
    await page.locator("#revision-prev").tap();
    assert.deepEqual(await ids(), numbered.slice(2).reverse());
    await page.locator("#compare-contributors > summary").tap();
    await page.locator("#contributor-search").fill("NEW");
    await page.locator("#contributor-kind").selectOption("added");
    await search.fill("[A.c]+");
    assert.deepEqual(await ids(), []);
    await search.fill(literal);
    assert.deepEqual(await ids(), [unsafe]);
    assert.equal(await rows.locator("b").count(), 0);
    assert.deepEqual(await numbers(), ["0.00", "-1.00", "-1.00"]);
    assert.equal(await page.locator("#contributor-search").inputValue(), "NEW");
    assert.equal(await page.locator("#contributor-kind").inputValue(), "added");
    await search.fill("");
    for (const [kind, amounts] of [["added", ["—", "3.00", "+3.00"]], ["removed", ["80.00", "—", "-80.00"]]]) {
      await group(kind).tap();
      assert.equal((await ids()).length, 1);
      assert.deepEqual(await numbers(), amounts);
    }
    await group("removed").tap();
    assert.equal(await group("removed").getAttribute("aria-pressed"), "false");
    assert.equal((await ids()).length, 10);
    await search.fill(literal);
    await page.locator("#previous-forget").tap();
    assert(await panel.isHidden());
    assert.deepEqual(await ids(), []);
    assert.equal(await search.inputValue(), "");
    assert.doesNotMatch(await panel.textContent(), /PRIVATE/);
    assert.equal(await page.locator("#revision-delta").textContent(), "");
    assert.equal(await page.locator("#revision-subtotal").textContent(), "");
    assert.deepEqual(await outputs(), unchanged);

    await compareRevisions(["a,-1000000000,0", "b,-1000000000,0"], ["a,1000000000,0", "c,1000000000,0"]);
    assert.equal(await text("#revision-delta"), "+4,000,000,000.00");
    assert(await page.locator("#revision-delta, #revision-groups strong").evaluateAll(values => values.every(el =>
      el.clientHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight)) && el.scrollWidth <= el.clientWidth + 1)),
      "large amounts are legible on narrow screens");

    await compareRevisions(["a,-2,0", "b,5,0", "c,-3,0"], ["a,-2,0", "c,-3,0", "b,5,0"]);
    assert.deepEqual(await page.locator("#previous-totals [data-metric=drawdown] td").allTextContents(), ["3.00", "5.00"]);
    assert.deepEqual(await ids(), []);
    assert(await page.locator("#revision-order").isVisible());
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    console.log("PASS revision impacts: direct delta, reversal, offsetting trades, search, subtotals, drawdown order and export isolation");
  } finally {
    await context.close();
  }
}
