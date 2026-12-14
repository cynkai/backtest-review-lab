import assert from "node:assert/strict";
import { choosePairFiles } from "./browser-pair-files.mjs";

function ledger(ids, nets, name = "PRIVATE_revision.csv") {
  const rows = [...ids].map((id, i) => ["PRIVATE_" + id, nets[i] + 1, 1].join(","));
  return {name, mimeType: "text/csv", buffer: Buffer.from(["trade_id,gross,fees", ...rows].join("\n"))};
}

export async function verifyBoard(browser, device, compareUrl) {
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
    const el = id => page.locator("#" + id);
    const submit = el("compare-pair-submit");
    const picker = el("shortlist-picker"), against = el("shortlist-against");
    const sort = el("board-sort"), full = el("board-full");
    const options = () => picker.locator("option").evaluateAll(items => items.map(item => item.value));
    const order = () => el("board-rows tr").evaluateAll(rows => rows.map(row => row.dataset.number));
    const outputs = () => page.evaluate(() => ({
      link: document.getElementById("share-link-open").href,
      preview: document.getElementById("share-preview").value,
      report: document.getElementById("compare-report").href,
      stored: JSON.stringify([localStorage, sessionStorage, history.state, location.href])
    }));
    async function choose(control, files) {
      const [chooser] = await Promise.all([page.waitForEvent("filechooser"), el(control).tap()]);
      assert.equal(chooser.isMultiple(), Array.isArray(files));
      await chooser.setFiles(files);
    }
    async function totals(expected) {
      const cells = el('shortlist-rows tr[data-metric="total"] td');
      assert.deepEqual((await cells.allInnerTexts()).map(text => text.replaceAll("−", "-")), expected);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    async function interruptBatch(action) {
      // Hold the second read after the first file has already been summarized.
      await page.evaluate(() => {
        const read = File.prototype.arrayBuffer;
        File.prototype.arrayBuffer = function () {
          if (this.name !== "PRIVATE_delayed.csv") return read.call(this);
          File.prototype.arrayBuffer = read;
          return new Promise(resolve => { window.finishBatch = async () => resolve(await read.call(this)); });
        };
      });
      await choose("batch-add", [balanced, {...revised, name: "PRIVATE_delayed.csv"}]);
      await page.waitForFunction(() => typeof window.finishBatch === "function");
      await el(action).tap();
      await page.evaluate(async () => {
        await window.finishBatch();
        delete window.finishBatch;
      });
      assert.equal(await el("batch-file").evaluate(input => input.files.length), 0);
    }

    const baseline = ledger("ABCDEFG", [30, -12, 4, -7, 20, -8, 17], "PRIVATE_base.csv");
    const first = ledger("ABCDEFG", [30, -12, 4, -7, 20, -16, 17]);
    const revised = ledger("ADXCEFG", [30, -3, -20, 5, 20, -16, 17]);
    const balanced = ledger("ABCDEFG", [30, -7, 4, -4, 20, -10, 17]);
    const steady = ledger("ABCDEFG", [30, -4, 4, -3, 5, -4, 17]);
    await choosePairFiles(page, [baseline, first]);
    await submit.tap();
    await el("drawdown-review > summary").tap();
    await el("drawdown-periods").tap();
    await el('drawdown-period-list button[data-peak="1"]').tap();
    await el("drawdown-decline").tap();
    await el("follow-pin").tap();

    const original = await outputs();
    await choose("batch-add", [
      revised, ledger("BB", [-6, 3], "PRIVATE_duplicate.csv"),
      balanced, ledger("XY", [2, -1], "PRIVATE_unrelated.csv")
    ]);
    await el("batch-errors li").nth(1).waitFor({state: "attached"});
    assert.equal(await el("batch-errors li").count(), 2);
    assert.deepEqual(await options(), ["1", "2"]);
    assert.deepEqual(await outputs(), original, "batch imports leave both active ledgers and exports intact");
    await interruptBatch("batch-cancel");
    assert.deepEqual(await options(), ["1", "2"]);
    await choose("batch-add", [balanced, balanced, balanced, balanced, balanced]);
    await page.waitForFunction(() => document.getElementById("batch-status").textContent.includes("5개"));
    assert.deepEqual(await options(), ["1", "2"], "over-capacity import cannot evict or partially load");

    await choose("follow-replace", steady);
    await submit.tap();
    await el("board-rows").waitFor();
    const active = await outputs();
    assert.equal(new URL(active.link).hash, "#v2.counts.up.7.7.end");
    assert.doesNotMatch(decodeURIComponent(active.link + active.preview + active.stored), /PRIVATE_|17\.00|23\.00/);
    await sort.selectOption("total");
    assert.deepEqual(await order(), ["2", "live", "1"]);
    await sort.selectOption("impact");
    assert.deepEqual(await order(), ["1", "live", "2"]);
    await sort.selectOption("depth");
    assert.deepEqual(await order(), ["live", "2", "1"]);
    await full.check();
    assert.deepEqual(await order(), ["live", "2"]);
    await full.uncheck();
    assert.deepEqual(await order(), ["live", "2", "1"]);

    await picker.selectOption("1");
    await against.selectOption("2");
    await totals(["-3.00", "+14.00", "+17.00"]);
    assert(await el("shortlist-share").isHidden());
    await against.selectOption("live");
    await totals(["-3.00", "+9.00", "+12.00"]);
    assert(await el("shortlist-share").isVisible());
    await sort.selectOption("total");
    await el('board-rows tr[data-number="2"] button').tap();
    assert.equal(await picker.inputValue(), "2");
    await totals(["+14.00", "+9.00", "-5.00"]);
    await el("shortlist-remove").tap();
    assert.deepEqual(await options(), ["1"], "deleting a sorted row uses its stable number");
    await totals(["-3.00", "+9.00", "+12.00"]);
    assert.deepEqual(await outputs(), active);

    await choose("batch-add", [balanced]);
    await el("shortlist-clear").waitFor();
    await interruptBatch("shortlist-clear");
    assert.deepEqual(await options(), []);
    await interruptBatch("follow-unpin");
    assert.deepEqual(await order(), []);
    assert.deepEqual(await options(), []);
    assert.equal(await el("batch-errors li").count(), 0);
    assert.doesNotMatch(await el("shortlist-panel").textContent(), /PRIVATE_|17\.00|23\.00/);
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    console.log("PASS batch errors, sorted revisions, full matches, saved pairs and active share isolation");
  } finally {
    await context.close();
  }
}
