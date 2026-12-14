import assert from "node:assert/strict";
import { choosePairFiles } from "./browser-pair-files.mjs";

const csv = (name, rows) => ({
  name, mimeType: "text/csv", buffer: Buffer.from(["trade_id,gross,fees,kept", ...rows].join("\n"))
});
const lowId = "PRIVATE_" + "D".repeat(48) + "_<b>low</b>";
const a = "PRIVATE_A,7,1,1", b = "PRIVATE_B,-2,1,1", c = "PRIVATE_C,6,2,1";
const d = lowId + ",-4,1,1", e = "PRIVATE_E,3,1,1", skip = "PRIVATE_SKIP,-900,1,0";
// Same included trades and final P&L, different closing order and recovery.
const base = csv("PRIVATE_base.csv", [a, b, c, d, skip, e]);
const first = csv("PRIVATE_first.csv", [b, skip, d, c, a, e]);
const second = csv("PRIVATE_flat.csv", ["PRIVATE_NEW,5,1,1", "PRIVATE_LAST,1,1,1"]);

export async function verifyDrawdown(browser, device, compareUrl) {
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
    const part = name => page.locator("#drawdown-" + name);
    const run = side => part('runs button[data-run="' + side + '"]');
    const peer = side => part('peers button[data-peer="' + side + '"]');
    const slider = part("position");
    const text = async name => (await part(name).innerText()).replaceAll("−", "-");
    const outputs = () => page.evaluate(() => ({
      net: document.querySelector("[data-net-delta]").textContent,
      report: document.getElementById("compare-report").href,
      link: document.getElementById("share-link-open").href,
      preview: document.getElementById("share-preview").value,
      stored: JSON.stringify([localStorage, sessionStorage, history.state, location.href])
    }));
    async function open() {
      if (!await part("review").evaluate(el => el.open)) await part("review > summary").tap();
      await slider.waitFor();
    }
    async function checkPoint(index, id, net, equity, depth) {
      assert.equal(await slider.inputValue(), String(index));
      assert.equal(await part("id").textContent(), id);
      assert.equal(await text("trade"), net);
      assert.equal(await text("equity"), equity);
      assert.equal(await text("depth"), depth);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }

    await choosePairFiles(page, [base, first]);
    await page.locator("#compare-pair-submit").tap();
    const initial = await outputs();
    assert.equal(new URL(initial.link).hash, "#v2.counts.flat.5.5.end");
    await part("insight").waitFor();
    await page.locator("#inspect-drawdown").tap();
    await slider.waitFor();
    assert.equal(await run("candidate").getAttribute("aria-pressed"), "true");
    assert.equal(await run("baseline").locator("strong").innerText(), "5.00");
    assert.equal(await run("candidate").locator("strong").innerText(), "8.00");
    assert(await run("previous").isHidden());
    assert.equal(await slider.getAttribute("min"), "0");
    assert.equal(await slider.getAttribute("max"), "5", "excluded rows do not occupy a step");
    await checkPoint(2, lowId, "-5.00", "-8.00", "8.00");
    assert.equal(await part("id b").count(), 0);
    assert.doesNotMatch(await part("review").textContent(), /PRIVATE_SKIP/);
    assert.match(await text("status"), /[가-힣]/);
    assert.match(await peer("baseline").innerText(), /#4/);
    await peer("baseline").tap();
    await checkPoint(4, lowId, "-5.00", "2.00", "5.00");
    await peer("candidate").tap();
    await checkPoint(2, lowId, "-5.00", "-8.00", "8.00");
    await part("peak").tap();
    assert.equal(await slider.inputValue(), "0");
    assert(await part("peers").isHidden());
    assert.equal(await text("equity"), "0.00");
    assert(await part("back").isDisabled());
    await part("next").tap();
    await checkPoint(1, "PRIVATE_B", "-3.00", "-3.00", "3.00");
    await part("trough").tap();
    await checkPoint(2, lowId, "-5.00", "-8.00", "8.00");
    await part("recovery").tap();
    await checkPoint(4, "PRIVATE_A", "+6.00", "2.00", "0.00");
    await peer("baseline").tap();
    await checkPoint(1, "PRIVATE_A", "+6.00", "6.00", "0.00");
    await peer("candidate").tap();
    await checkPoint(4, "PRIVATE_A", "+6.00", "2.00", "0.00");
    await part("back").tap();
    await checkPoint(3, "PRIVATE_C", "+4.00", "-4.00", "4.00");
    assert.deepEqual(await outputs(), initial, "path navigation is local and leaves the result intact");
    await page.locator("#compare-en").tap();
    await checkPoint(3, "PRIVATE_C", "+4.00", "-4.00", "4.00");
    assert.match(await text("status"), /[a-z]/i);
    const translated = await outputs();
    await run("baseline").tap();
    assert.equal(await run("baseline").getAttribute("aria-pressed"), "true");
    await checkPoint(4, lowId, "-5.00", "2.00", "5.00");
    await part("peak").tap();
    await checkPoint(3, "PRIVATE_C", "+4.00", "7.00", "0.00");
    await part("recovery").tap();
    await checkPoint(5, "PRIVATE_E", "+2.00", "4.00", "3.00");
    assert(await part("next").isDisabled());
    await slider.fill("2");
    await checkPoint(2, "PRIVATE_B", "-3.00", "3.00", "3.00");
    assert.deepEqual(await outputs(), translated);

    const [picker] = await Promise.all([
      page.waitForEvent("filechooser"), page.locator("#compare-replace-candidate").tap()
    ]);
    await picker.setFiles(second);
    await page.locator("#compare-pair-submit").tap();
    const revised = await outputs();
    assert.equal(new URL(revised.link).hash, "#v2.counts.flat.5.2.end");
    await open();
    assert.equal(await run("candidate").locator("strong").innerText(), "0.00");
    await checkPoint(2, "PRIVATE_LAST", "0.00", "4.00", "0.00");
    assert(await peer("baseline").isDisabled());
    assert(await peer("previous").isDisabled());
    assert.equal(await run("previous").locator("strong").innerText(), "8.00");
    await run("previous").tap();
    await checkPoint(2, lowId, "-5.00", "-8.00", "8.00");
    assert.deepEqual(await outputs(), revised);
    assert.doesNotMatch(decodeURIComponent(revised.link + revised.preview + revised.stored), /PRIVATE|8\.00/);
    await page.locator("#previous-forget").tap();
    assert(await run("previous").isHidden());
    assert.equal((await part("review").textContent()).includes(lowId), false);
    await page.locator("#compare-clear").tap();
    assert(await part("review").isHidden());
    assert.doesNotMatch(await part("review").textContent(), /PRIVATE/);
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    console.log("PASS drawdowns: included closing order, peak, trough, recovery, cursor, revision and export isolation");
  } finally {
    await context.close();
  }
}
