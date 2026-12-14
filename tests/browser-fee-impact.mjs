import assert from "node:assert/strict";
import { choosePairFiles } from "./browser-pair-files.mjs";

const csv = (name, rows) => ({
  name, mimeType: "text/csv", buffer: Buffer.from(["trade_id,gross,fees", ...rows].join("\n"))
});
const literal = "[a.C]+";
const id = "PRIVATE_" + literal;
const base = csv("PRIVATE_base.csv", [id + ",100,10", "PRIVATE_OLD,4,4"]);
const first = csv("PRIVATE_first.csv", [id + ",120,30", "PRIVATE_OLD,4,4"]);
const second = csv("PRIVATE_second.csv", [id + ",110,0", "PRIVATE_NEW,8,8"]);

export async function verifyFeeImpact(browser, device, compareUrl) {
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
    const at = selector => page.locator("#" + selector);
    const metric = (prefix, key) => at(prefix + '-metrics button[data-metric="' + key + '"]');
    const group = kind => at('revision-groups button[data-kind="' + kind + '"]');
    const value = async locator => (await locator.innerText()).replaceAll("−", "-");
    const rows = prefix => at(prefix + "-rows tr").evaluateAll(trades => trades.map(tr =>
      [tr.cells[0], ...Array.from(tr.cells).slice(2)].map(cell => cell.textContent.replaceAll("−", "-"))));
    const exports = () => page.evaluate(() => ({
      net: document.querySelector("[data-net-delta]").textContent,
      report: document.getElementById("compare-report").href,
      link: document.getElementById("share-link-open").href,
      preview: document.getElementById("share-preview").value
    }));
    async function checkMetrics(prefix, net, gross, fees) {
      for (const [key, expected] of Object.entries({net, gross, fees})) {
        const button = metric(prefix, key);
        assert.equal(await button.getAttribute("aria-pressed"), String(key === "net"));
        assert.equal(await value(button.locator("strong")), expected);
        assert((await button.boundingBox()).height >= 44);
      }
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }

    await choosePairFiles(page, [base, first]);
    await at("compare-pair-submit").tap();
    const flat = await exports();
    assert.equal(new URL(flat.link).hash, "#v2.counts.flat.2.2.end");
    assert(await at("fee-insight").isVisible());
    assert.match(await at("fee-insight-text").innerText(), /20\.00/);
    await at("compare-contributors > summary").tap();
    await checkMetrics("contributor", "0.00", "+20.00", "-20.00");
    assert.deepEqual(await rows("contributor"), [], "higher gross and fees offset exactly");
    await metric("contributor", "gross").tap();
    assert.deepEqual(await rows("contributor"), [[id, "100.00", "120.00", "+20.00"]]);
    await at("compare-contributors > summary").tap();
    await at("inspect-fees").tap();
    assert(await at("contributor-table").isVisible());
    assert.equal(await metric("contributor", "fees").getAttribute("aria-pressed"), "true");
    assert.deepEqual(await rows("contributor"), [[id, "10.00", "30.00", "-20.00"]]);
    assert.match(await at("contributor-table thead").textContent(), /수수료/);
    assert.deepEqual(await exports(), flat);

    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"), at("compare-replace-candidate").tap()
    ]);
    await chooser.setFiles(second);
    await at("compare-pair-submit").tap();
    const revised = await exports();
    assert.equal(new URL(revised.link).hash, "#v2.counts.up.2.2.end");
    assert(await at("fee-insight").isHidden());
    await at("compare-contributors > summary").tap();
    await checkMetrics("contributor", "+20.00", "+14.00", "+6.00");
    await metric("contributor", "gross").tap();
    await at("contributor-kind").selectOption("added");
    await at("revision-impact > summary").tap();
    await at("revision-rows tr").first().waitFor();
    await checkMetrics("revision", "+20.00", "-6.00", "+26.00");
    await metric("revision", "fees").tap();
    assert.deepEqual(await rows("revision"), [
      [id, "30.00", "0.00", "+30.00"], ["PRIVATE_NEW", "—", "8.00", "-8.00"], ["PRIVATE_OLD", "4.00", "—", "+4.00"]
    ]);
    for (const [kind, expected] of [["added", "-8.00"], ["removed", "+4.00"], ["matched", "+30.00"]]) {
      assert.equal(await value(group(kind).locator("strong")), expected);
    }
    await group("matched").tap();
    await at("revision-search").fill("[A.c]+");
    assert.deepEqual(await rows("revision"), []);
    await at("revision-search").fill(literal);
    assert.equal(await value(at("revision-subtotal")), "+30.00");
    await metric("revision", "gross").tap();
    assert.equal(await value(group("matched").locator("strong")), "-10.00");
    assert.equal(await value(at("revision-subtotal")), "-10.00");
    await metric("revision", "fees").tap();
    assert.deepEqual(await exports(), revised);

    await at("compare-en").tap();
    assert.equal(await group("matched").getAttribute("aria-pressed"), "true");
    assert.equal(await at("revision-search").inputValue(), literal);
    assert.equal(await metric("revision", "fees").getAttribute("aria-pressed"), "true");
    assert.match(await at("revision-table thead").textContent(), /fee/i);
    assert.match(await at("revision-rows .contributor-cell-label").first().getAttribute("data-label-text"), /fee/i);
    assert.deepEqual(await rows("revision"), [[id, "30.00", "0.00", "+30.00"]]);
    assert.deepEqual(await rows("contributor"), [["PRIVATE_NEW", "—", "8.00", "+8.00"]]);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const stored = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, history.state, location.href]));
    assert.doesNotMatch(decodeURIComponent(stored + revised.link + revised.preview), /PRIVATE|\[a\.C\]/);

    await at("previous-restore").tap();
    assert.equal(await at("revision-search").inputValue(), "");
    await at("compare-pair-submit").tap();
    await at("revision-impact > summary").tap();
    await at("revision-rows tr").first().waitFor();
    await checkMetrics("revision", "-20.00", "+6.00", "-26.00");
    await metric("revision", "fees").tap();
    await at("previous-forget").tap();
    assert.deepEqual(await rows("revision"), []);
    assert.doesNotMatch(await at("revision-impact").textContent(), /PRIVATE|26\.00/);
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    console.log("PASS fee impacts: net offsets, fee signs, absent vs zero, independent filters, restore and private exports");
  } finally {
    await context.close();
  }
}
