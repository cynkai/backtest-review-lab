import assert from "node:assert/strict";
import { choosePairFiles } from "./browser-pair-files.mjs";

function ledger(ids, nets, name = "PRIVATE_revision.csv") {
  const rows = [...ids].map((id, i) => ["PRIVATE_" + id, nets[i] + 1, 1].join(","));
  return {name, mimeType: "text/csv", buffer: Buffer.from(["trade_id,gross,fees", ...rows].join("\n"))};
}

export async function verifyShortlist(browser, device, compareUrl) {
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
    const panel = el("shortlist-panel"), picker = el("shortlist-picker"), save = el("shortlist-save");
    const options = picker.locator("option");
    const submit = el("compare-pair-submit");

    async function replace(file, control = "follow-replace") {
      const [chooser] = await Promise.all([page.waitForEvent("filechooser"), el(control).tap()]);
      await chooser.setFiles(file);
    }
    async function checkEmpty() {
      assert(await panel.isHidden());
      assert.equal(await options.count(), 0);
      assert.doesNotMatch(await panel.textContent(), /PRIVATE_|17\.00|23\.00/);
    }
    async function checkComparison() {
      assert(await panel.isVisible());
      const expected = {
        impact: ["+17.00", "+8.00", "-9.00"],
        matched: ["+5.00", "+8.00", "+3.00"],
        missing: ["+12.00", "0.00", "-12.00"],
        outside: ["-20.00", "+6.00", "+26.00"],
        total: ["-3.00", "+14.00", "+17.00"],
        depth: ["23.00", "10.00", "-13.00"]
      };
      for (const [metric, values] of Object.entries(expected)) {
        const row = el("shortlist-rows").locator('tr[data-metric="' + metric + '"] td');
        assert.deepEqual((await row.allInnerTexts()).map(value => value.replaceAll("−", "-")), values, metric);
      }
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    const outputs = () => page.evaluate(async () => ({
      link: document.getElementById("share-link-open").href,
      preview: document.getElementById("share-preview").value,
      report: await (await fetch(document.getElementById("compare-report").href)).text(),
      stored: JSON.stringify([localStorage, sessionStorage, history.state, location.href])
    }));

    const baseline = ledger("ABCDEFG", [30, -12, 4, -7, 20, -8, 17], "PRIVATE_base.csv");
    const first = ledger("ABCDEFG", [30, -12, 4, -7, 20, -16, 17]);
    const revised = ledger("ADXCEFG", [30, -3, -20, 5, 20, -16, 17]);
    const balanced = ledger("ABCDEFG", [30, -7, 4, -4, 20, -10, 17]);
    await choosePairFiles(page, [baseline, first]);
    await submit.tap();
    await el("drawdown-review > summary").tap();
    await el("drawdown-periods").tap();
    await el('drawdown-period-list button[data-peak="1"]').tap();
    await el("drawdown-decline").tap();
    await el("follow-pin").tap();
    await replace(revised);
    await submit.tap();
    await checkEmpty();
    const beforeSave = await outputs();
    await save.tap();
    assert(await save.isDisabled());
    assert.equal(await options.count(), 1);
    const revisedOption = await picker.inputValue();
    assert.deepEqual(await outputs(), beforeSave);

    // A failed read must remove stale values from the page without losing the saved comparison.
    await replace({...balanced, buffer: Buffer.from([0xc1, 0xf6, 0xba, 0x20, 10])});
    await el("compare-pair-candidate-retry").waitFor();
    await checkEmpty();
    await replace(balanced, "compare-pair-candidate-change");
    await submit.tap();
    await checkComparison();
    await el("shortlist-share").tap();
    await el("share-link-overview").waitFor();
    assert(await el("share-hide-amounts").isChecked());
    assert.equal(new URL((await outputs()).link).hash, "#v2.counts.up.7.7.end");
    await el("compare-en").tap();
    await checkComparison();
    for (const source of ["candidate", "previous"]) {
      await el("previous-restore").tap();
      await submit.tap();
      assert.equal(await el("follow-review").getAttribute("data-source"), source);
      assert.equal(await el("shortlist-share").isVisible(), source === "previous");
      await checkComparison();
    }
    const live = await outputs();
    assert.equal(new URL(live.link).hash, "#v2.counts.up.7.7.end");
    assert.doesNotMatch(decodeURIComponent(live.link + live.preview + live.stored), /PRIVATE_|17\.00|23\.00|14\.00/);
    assert.doesNotMatch(live.report, /PRIVATE_|17\.00|23\.00/);
    await save.tap();
    assert(await save.isDisabled());
    assert.equal(await options.count(), 2);
    assert.equal(new Set(await options.allTextContents()).size, 2, "same-name revisions are distinguishable");
    await picker.selectOption(revisedOption);
    await checkComparison();
    const choices = await options.evaluateAll(items => items.map(item => item.value));
    await picker.selectOption(choices.find(value => value !== revisedOption));
    await el("shortlist-remove").tap();
    assert.equal(await options.count(), 1);
    await checkComparison();
    assert.deepEqual(await outputs(), live);
    await save.tap();
    for (let i = 0; i < 5; i++) {
      await replace(ledger("ABC", [3, -i, 2]));
      await submit.tap();
      if (i < 4) await save.tap();
    }
    assert.equal(await options.count(), 6);
    assert(await save.isDisabled());
    assert.equal(await picker.inputValue(), revisedOption, "a full list preserves the first selection");
    await el("shortlist-remove").tap();
    assert(await save.isEnabled());
    await save.tap();
    assert.equal(await options.count(), 6);
    await el("shortlist-clear").tap();
    await checkEmpty();
    await save.tap();
    await replace(ledger("XY", [1, -1]));
    await submit.tap();
    assert(await save.isDisabled(), "an unrelated ledger cannot be saved as an improvement");
    assert.equal(await options.count(), 1);
    await el("follow-source-chart").tap();
    await el("follow-back").tap();
    await el("follow-unpin").tap();
    await checkEmpty();
    await el("follow-pin").tap();
    await el("follow-review").waitFor();
    await checkEmpty();
    await replace(revised);
    await submit.tap();
    await save.tap();
    await replace({...balanced, buffer: Buffer.from([0xc1, 0xf6, 0xba, 0x20, 10])});
    await el("compare-pair-candidate-retry").waitFor();
    await el("previous-forget").tap();
    await replace(balanced, "compare-pair-candidate-change");
    await submit.tap();
    await el("compare-results").waitFor();
    assert(await el("follow-review").isHidden());
    await checkEmpty();
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    console.log("PASS saved comparisons, identical filenames, retry, restore, deletion and local-only summaries");
  } finally {
    await context.close();
  }
}
