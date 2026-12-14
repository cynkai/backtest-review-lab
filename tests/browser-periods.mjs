import assert from "node:assert/strict";
import { choosePairFiles } from "./browser-pair-files.mjs";

const net = {A: 30, B: -12, C: 4, D: -7, E: 20, F: -4, G: 1, H: -3, I: 1, J: 1, K: 6, L: -7, M: 5, N: -1};
function ledger(name, order) {
  // An earlier partial match must not displace the exact match for TEST_C.
  const rows = [...order].map(key => [key === "B" ? "TEST_C_extra" : "TEST_" + key, net[key] + 1, 1, 1].join(","));
  rows.splice(2, 0, "TEST_SKIP,-9000,1,0");
  return {name, mimeType: "text/csv", buffer: Buffer.from(["trade_id,gross,fees,kept", ...rows].join("\n"))};
}

export async function verifyPeriods(browser, device, compareUrl) {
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
    const value = async name => (await part(name).innerText()).replaceAll("−", "-");
    const rows = part("trades button[data-index]");
    const indices = () => rows.evaluateAll(buttons => buttons.map(button => Number(button.dataset.index)));
    const outputs = () => page.evaluate(() => ({
      report: document.getElementById("compare-report").href,
      link: document.getElementById("share-link-open").href,
      preview: document.getElementById("share-preview").value,
      stored: JSON.stringify([localStorage, sessionStorage, history.state, location.href])
    }));
    async function show(name) {
      if (await part(name).getAttribute("aria-expanded") !== "true") await part(name).tap();
      assert.equal(await part('activities button[aria-expanded="true"]').getAttribute("id"), "drawdown-" + name);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    async function check(cursor, depth, landmarks) {
      assert.equal(await value("id"), "TEST_" + cursor);
      assert.equal(await value("depth"), depth);
      for (const [i, key] of ["peak", "trough", "recovery"].entries()) {
        assert((await value(key + " bdi")).endsWith("TEST_" + landmarks[i]), key);
      }
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }

    await choosePairFiles(page, [ledger("base.csv", "ABEDCFKGHIJMLN"), ledger("current.csv", "ABCDEFGHIJKLMN")]);
    await page.locator("#compare-pair-submit").tap();
    const initial = await outputs();
    assert.equal(new URL(initial.link).hash, "#v2.counts.flat.14.14.end");
    await page.locator("#inspect-drawdown").tap();
    await check("D", "15.00", "ADE");
    await show("decline");
    assert.deepEqual((await indices()).sort((a, b) => a - b), [2, 3, 4], "include the rebound and omit the peak");
    assert.deepEqual(await Promise.all(["gross-total", "fees-total", "net-total"].map(value)), ["-12.00", "-3.00", "-15.00"]);
    await part("worst").tap();
    assert.equal(await value("id"), "TEST_C_extra");
    assert.equal(await value("trade"), "-12.00");
    await part('trades button[data-index="3"]').tap();
    assert.equal(await part("decline").getAttribute("aria-expanded"), "true");
    await check("C", "8.00", "ADE");
    assert.equal(await value("trade"), "+4.00");
    await part("recovery").tap();
    await check("E", "0.00", "ADE");
    await show("periods");
    const peaks = () => part("period-list button").evaluateAll(buttons => buttons.map(button => Number(button.dataset.peak)));
    assert.deepEqual(await peaks(), [1, 11, 5]);
    await part("sort").selectOption("latest");
    assert.deepEqual(await peaks(), [11, 5, 1]);
    await part("sort").selectOption("span");
    assert.deepEqual(await peaks(), [5, 1, 11]);
    await part('period-list button[data-peak="5"]').tap();
    await check("H", "6.00", "EHK");
    await part("peak").tap();
    await check("E", "0.00", "EHK");
    await part("recovery").tap();
    await check("K", "0.00", "EHK");
    await part("position").fill("12");
    await check("L", "7.00", "KLN");
    assert.match(await value("status"), /3\.00/);
    assert.deepEqual(await outputs(), initial);

    await page.locator("#compare-en").tap();
    await check("L", "7.00", "KLN");
    const translated = await outputs();
    await show("find");
    const firstPage = await indices();
    await part("next-page").tap();
    assert.equal((await indices())[0], firstPage.length + 1);
    await part("prev-page").tap();
    assert.deepEqual(await indices(), firstPage);
    for (const query of ["TEST_SKIP", "test_c"]) {
      await part("search").fill(query);
      assert.deepEqual(await indices(), []);
    }
    await part("search").fill("TEST_C");
    assert.deepEqual(await indices(), [3, 2]);
    await rows.first().tap();
    assert.equal(await part("find").getAttribute("aria-expanded"), "true");
    await check("C", "8.00", "ADE");
    assert.deepEqual(await outputs(), translated, "private lookup leaves exports and storage unchanged");
    await part('peers button[data-peer="baseline"]').tap();
    assert.equal(await part("position").inputValue(), "5");
    assert.equal(await part("search").inputValue(), "");
    await show("find");
    await part("search").fill("TEST_C");
    const [picker] = await Promise.all([
      page.waitForEvent("filechooser"), page.locator("#compare-replace-candidate").tap()
    ]);
    await picker.setFiles(ledger("new.csv", "AL"));
    await page.locator("#compare-pair-submit").tap();
    assert.equal(await part("search").inputValue(), "");
    if (!await part("review").evaluate(el => el.open)) await part("review > summary").tap();
    await show("find");
    await part("search").fill("TEST_L");
    assert.deepEqual(await indices(), [2]);
    await page.locator("#compare-clear").tap();
    assert.equal(await part("search").inputValue(), "");
    assert.doesNotMatch(await part("review").textContent(), /TEST_/);
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    console.log("PASS drawdown periods, shared boundaries, signed decline, ID lookup and private state reset");
  } finally {
    await context.close();
  }
}
