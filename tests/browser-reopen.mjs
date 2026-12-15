import assert from "node:assert/strict";
import { choosePairFiles } from "./browser-pair-files.mjs";

function ledger(ids, nets, name = "PRIVATE_revision.csv") {
  const rows = [...ids].map((id, i) => ["PRIVATE_" + id, nets[i] + 1, 1].join(","));
  return {name, mimeType: "text/csv", buffer: Buffer.from(["trade_id,gross,fees", ...rows].join("\n"))};
}

export async function verifyReopen(browser, device, compareUrl) {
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
    const picker = el("shortlist-picker"), submit = el("compare-pair-submit");
    const outputs = () => page.evaluate(() => ({
      candidate: document.getElementById("candidate-text").value,
      filename: document.getElementById("candidate-file").files[0]?.name,
      net: document.querySelector("[data-net-delta]").textContent,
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
    async function checkActive(number, file, net, direction) {
      await el('board-rows tr.active[data-number="' + number + '"]').waitFor();
      assert.equal(await el("board-rows tr").count(), 2, "no extra live row after reopening");
      assert.equal(await el("follow-review").getAttribute("data-source"), "previous");
      assert(await el("reopen-choose").isHidden());
      const result = await outputs();
      assert.equal(result.net.replace("−", "-"), net);
      assert.equal(result.candidate, file.buffer.toString());
      assert.equal(result.filename, file.name);
      for (const id of ["shortlist-scope", "reopen-active"]) {
        assert(await el(id).isVisible());
        assert((await el(id).innerText()).includes(file.name), id + " identifies the actual candidate");
      }
      assert.equal(new URL(result.link).hash, "#v2.counts." + direction + ".7.7.end");
      assert.doesNotMatch(decodeURIComponent(result.link + result.preview + result.stored), /PRIVATE_|[a-f\d]{64}/i);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }

    const baseline = ledger("ABCDEFG", [30, -12, 4, -7, 20, -8, 17], "PRIVATE_base.csv");
    const first = ledger("ABCDEFG", [30, -12, 4, -7, 20, -16, 17]);
    const revised = ledger("ADXCEFG", [30, -3, -20, 5, 20, -16, 17]);
    const renamed = {...revised, name: "PRIVATE_renamed.csv"};
    const balanced = ledger("ABCDEFG", [30, -7, 4, -4, 20, -10, 17]);
    const steady = ledger("ABCDEFG", [30, -4, 4, -3, 5, -4, 17]);
    // Identical filename, byte length, drawdown and totals. Only an ID outside the pin differs.
    const decoy = {...revised, buffer: Buffer.from(revised.buffer.toString().replace("PRIVATE_X", "PRIVATE_Y"))};
    await choosePairFiles(page, [baseline, first]);
    await submit.tap();
    await el("drawdown-review > summary").tap();
    await el("drawdown-periods").tap();
    await el('drawdown-period-list button[data-peak="1"]').tap();
    await el("drawdown-decline").tap();
    await el("follow-pin").tap();
    await choose("batch-add", [revised, balanced]);
    await picker.locator('option[value="2"]').waitFor({state: "attached"});
    await choose("follow-replace", steady);
    await submit.tap();
    await picker.selectOption("1");
    const active = await outputs();
    assert.match(await el("shortlist-share-hint").innerText(), /1/);
    assert.equal(active.net, "+1.00");
    assert.equal(new URL(active.link).hash, "#v2.counts.up.7.7.end");
    await choose("reopen-choose", [decoy]);
    await el('reopen-status[data-state="mismatch"]').waitFor();
    assert.deepEqual(await outputs(), active);
    await choose("reopen-choose", [renamed, ...Array(6).fill(decoy)]);
    await el('reopen-status[data-state="limit"]').waitFor();
    assert.deepEqual(await outputs(), active, "an over-limit batch cannot apply even the first match");
    await el("candidate-file").evaluate(input => Object.defineProperty(input, "files", {
      configurable: true, get: Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "files").get,
      set() { throw new Error("Selection rejected"); }
    }));
    try {
      await choose("reopen-choose", [renamed]);
      await el('reopen-status[data-state="blocked"]').waitFor();
      assert.deepEqual(await outputs(), active, "rejected file assignment leaves the current comparison intact");
    } finally {
      await el("candidate-file").evaluate(input => delete input.files);
    }

    for (const action of ["cancel", "switch"]) {
      await page.evaluate(() => {
        const read = File.prototype.arrayBuffer;
        File.prototype.arrayBuffer = function () {
          File.prototype.arrayBuffer = read;
          return new Promise(resolve => { window.finishReopen = async () => resolve(await read.call(this)); });
        };
      });
      await choose("reopen-choose", [revised]);
      await page.waitForFunction(() => typeof window.finishReopen === "function");
      if (action === "cancel") await el("reopen-cancel").tap();
      else await picker.selectOption("2");
      await page.evaluate(async () => {
        await window.finishReopen();
        delete window.finishReopen;
      });
      assert.deepEqual(await outputs(), active, action + " prevents a late read from replacing the active file");
      await picker.selectOption("1");
    }

    await choose("reopen-choose", [decoy, renamed]);
    await checkActive(1, renamed, "-11.00", "down");
    assert.match(await el("shortlist-scope").innerText(), /#1/);
    assert.equal(await el("shortlist-share-hint").textContent(), "");
    await el("shortlist-share").tap();
    await el("share-link-overview").waitFor();
    assert(await el("share-hide-amounts").isChecked());
    const shared = await outputs();
    assert.equal(new URL(shared.link).hash, "#v2.counts.down.7.7.end");
    assert.doesNotMatch(decodeURIComponent(shared.link + shared.preview + shared.stored), /PRIVATE_|[a-f\d]{64}/i);
    await picker.selectOption("2");
    await choose("reopen-choose", [balanced]);
    await checkActive(2, balanced, "+6.00", "up");
    await el("previous-restore").tap();
    await submit.tap();
    assert.equal(await el("candidate-text").inputValue(), first.buffer.toString());
    // C now occupies the previous slot. Return to it without a second file chooser.
    await el("reopen-choose").tap();
    await checkActive(2, balanced, "+6.00", "up");
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    console.log("PASS exact local reopen, stale reads, hidden share and pinned original restore");
  } finally {
    await context.close();
  }
}
