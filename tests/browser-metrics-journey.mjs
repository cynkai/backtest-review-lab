import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { choosePairFiles } from "./browser-pair-files.mjs";

// Observe only the interface between the ledger UI and the counter.
export async function verifyFileCompletionHook(browser, device, compareUrl) {
  const context = await browser.newContext({ ...device });
  try {
    await context.route("**/pilot-metrics.js*", route => route.fulfill({
      contentType: "text/javascript",
      body: `window.completedCalls = [];
        window.PILOT_METRICS = { completed(...args) { window.completedCalls.push(args); } };`
    }));
    const page = await context.newPage();
    await page.goto(compareUrl + "&example=1");
    await page.locator("#compare-results").waitFor();
    const submit = () => page.locator("#compare-submit").click();
    const calls = () => page.evaluate(() => window.completedCalls);
    const csv = "trade_id,gross,fees\nPRIVATE_TRADE,12345.67,1.23\n";
    async function load(side, contents, name = "PRIVATE_" + side + ".csv", korean = false) {
      await page.locator("#" + side + "-file").setInputFiles({
        name, mimeType: "text/csv", buffer: Buffer.from(contents)
      });
      if (korean) await page.locator("#" + side + "-retry-cp949").click();
      await page.locator("#" + side + "-status").getByText(name, {exact: false}).waitFor();
    }

    await submit();
    await page.locator("#compare-clear").click();
    await page.locator("#compare-sample").click();
    await submit();
    assert.deepEqual(await calls(), [], "example mode and explicit comparison of sample data");

    await page.goto(compareUrl + "&share=direction&example=revisions");
    const practiceFiles = [];
    for (const [name, delta, hash] of [["B", "-55.00", "#v2.counts.down.4.2.end"], ["A", "+15.00", "#v2.counts.up.4.4.end"]]) {
      if (name === "A") {
        await page.locator("#previous-restore").tap();
        await page.locator("#compare-pair-submit").tap();
      }
      await page.locator("#compare-previous").waitFor();
      assert.match(await page.locator("#compare-result-candidate-name").innerText(), new RegExp(name + "$"));
      assert.equal(await page.locator("[data-net-delta]").innerText(), delta);
      assert.equal(new URL(await page.locator("#share-link-open").getAttribute("href")).hash, hash);
      practiceFiles.push(await page.locator("#candidate-text").inputValue());
    }
    assert.deepEqual(await calls(), [], "switching practice revisions does not count as a file comparison");
    await page.locator("#compare-start-own").tap();
    await page.waitForURL(compareUrl + "&share=direction");
    assert(await page.locator("#compare-previous").isHidden());
    assert.equal(await page.locator("#baseline-text").inputValue(), "");
    assert.equal(await page.locator("#candidate-text").inputValue(), "");
    await load("baseline", csv);
    for (const contents of practiceFiles) {
      await load("candidate", contents, "renamed-revision.csv");
      await submit();
      assert(await page.locator("#compare-results").isVisible());
      assert.deepEqual(await calls(), [], "a downloaded revision stays excluded with a different baseline");
    }

    for (const [example, low, depth, recovery, hash] of [
      ["drawdown", "F", "18.00", "G", "#v2.counts.flat.10.10.end"],
      ["periods", "D", "15.00", "E", "#v2.counts.flat.14.14.end"]
    ]) {
      await page.goto(compareUrl + "&example=" + example + "&share=direction#drawdown-review");
      await page.locator("#drawdown-position").waitFor();
      assert.equal(await page.locator("#drawdown-id").innerText(), low);
      assert.equal(await page.locator("#drawdown-depth").innerText(), depth);
      if (example === "periods") {
        assert.equal(await page.locator("#drawdown-decline").getAttribute("aria-expanded"), "true");
        assert.equal(await page.locator("#drawdown-trades button[data-index]").count(), 3);
      }
      await page.locator("#drawdown-recovery").tap();
      assert.equal(await page.locator("#drawdown-id").innerText(), recovery);
      assert.equal(new URL(await page.locator("#share-link-open").getAttribute("href")).hash, hash);
      const files = await page.locator("#baseline-text, #candidate-text").evaluateAll(fields => fields.map(field => field.value));
      assert.deepEqual(await calls(), [], "inspecting the " + example + " example never counts as a completed comparison");
      await page.locator("#drawdown-start-own").tap();
      await page.waitForURL(compareUrl + "&share=direction");
      assert.equal(await page.locator("#candidate-text").inputValue(), "");
      for (const [index, contents] of files.entries()) {
        await load(index ? "candidate" : "baseline", contents, "renamed-" + example + ".csv");
        await load(index ? "baseline" : "candidate", csv);
        await submit();
        assert(await page.locator("#compare-results").isVisible());
        assert.deepEqual(await calls(), [], "renamed " + example + " examples stay excluded on either side");
      }
    }

    await page.goto(compareUrl + "&example=follow&share=direction#follow-review");
    await page.locator("#follow-review").waitFor();
    assert.equal(await page.locator("#follow-impact").innerText(), "+17.00");
    assert.equal(await page.locator("[data-net-delta]").innerText(), "-11.00");
    assert.equal(new URL(await page.locator("#share-link-open").getAttribute("href")).hash, "#v2.counts.down.7.7.end");
    const followFiles = await page.locator("#baseline-text, #candidate-text").evaluateAll(fields => fields.map(field => field.value));
    await page.locator("#previous-restore").tap();
    await page.locator("#compare-pair-submit").tap();
    followFiles.push(await page.locator("#candidate-text").inputValue());
    assert.equal(new Set(followFiles).size, 3);
    assert.deepEqual(await calls(), [], "following a practice decline across revisions stays out of completion counts");
    await page.locator("#follow-start-own").tap();
    await page.waitForURL(compareUrl + "&share=direction");
    assert(await page.locator("#follow-review").isHidden());
    await page.goto(compareUrl + "&example=shortlist&share=direction#shortlist-panel");
    await page.locator("#shortlist-panel").waitFor();
    assert.deepEqual(await page.locator('#shortlist-rows [data-metric="total"] td').allTextContents(), ["-3.00", "+14.00", "+17.00"]);
    assert.equal(await page.locator("[data-net-delta]").innerText(), "+6.00");
    assert.equal(new URL(await page.locator("#share-link-open").getAttribute("href")).hash, "#v2.counts.up.7.7.end");
    followFiles.push(await page.locator("#candidate-text").inputValue());
    assert.equal(new Set(followFiles).size, 4);
    assert.deepEqual(await calls(), [], "saved practice results never count as own files");
    await page.locator("#shortlist-start-own").tap();
    await page.waitForURL(compareUrl + "&share=direction");
    await page.goto(compareUrl + "&example=board&share=direction#revision-board");
    await page.locator("#revision-board").waitFor();
    assert.equal(await page.locator("#board-rows tr").count(), 3);
    assert.equal(await page.locator("[data-net-delta]").innerText(), "+1.00");
    await page.locator("#shortlist-against").selectOption("2");
    assert.deepEqual(await page.locator('#shortlist-rows [data-metric="total"] td').allTextContents(), ["-3.00", "+14.00", "+17.00"]);
    followFiles.push(await page.locator("#candidate-text").inputValue());
    assert.equal(new Set(followFiles).size, 5);
    followFiles.push(followFiles.find(text => text.includes("\nX,")).replace("\nX,", "\nY,"));
    assert.equal(new Set(followFiles).size, 6);
    assert.deepEqual(await calls(), [], "reviewing saved runs stays out of completion counts");
    await page.locator("#shortlist-start-own").tap();
    await page.waitForURL(compareUrl + "&share=direction");
    await page.goto(compareUrl + "&example=reopen&share=direction#shortlist-detail");
    for (const [entry, net, direction] of [["1", "-11.00", "down"], ["2", "+6.00", "up"], ["3", "+1.00", "up"]]) {
      await page.locator("#shortlist-picker").selectOption(entry);
      await page.locator("#reopen-choose").tap();
      assert.equal(await page.locator("[data-net-delta]").innerText(), net);
      assert.equal(new URL(await page.locator("#share-link-open").getAttribute("href")).hash, "#v2.counts." + direction + ".7.7.end");
      assert.equal(await page.locator("#board-rows tr.active").getAttribute("data-number"), entry);
      assert.deepEqual(await calls(), [], "applying a practice revision never counts as an own-file comparison");
    }
    await page.locator("#shortlist-start-own").tap();
    await page.waitForURL(compareUrl + "&share=direction");
    assert(await page.locator("#follow-review").isHidden());
    assert.equal(await page.locator("#baseline-text").inputValue(), "");
    assert.equal(await page.locator("#candidate-text").inputValue(), "");
    for (const [index, contents] of followFiles.entries()) {
      await load(index ? "candidate" : "baseline", contents, "renamed-follow.csv");
      await load(index ? "baseline" : "candidate", csv);
      await submit();
      assert(await page.locator("#compare-results").isVisible());
      assert.deepEqual(await calls(), [], "renamed baseline, four revisions and the near-match remain practice files");
    }

    await page.goto(compareUrl + "&share=direction&example=fees#compare-contributors");
    await page.locator("#contributor-subtotal").waitFor();
    assert.equal(await page.locator("#contributor-subtotal").innerText(), "-20.00");
    assert.deepEqual(await page.locator("#contributor-rows td:last-child").allTextContents(), ["-25.00", "+5.00"]);
    assert.equal(new URL(await page.locator("#share-link-open").getAttribute("href")).hash, "#v2.counts.flat.2.2.end");
    const feeFiles = await page.locator("#baseline-text, #candidate-text").evaluateAll(fields => fields.map(field => field.value));
    assert.deepEqual(await calls(), [], "opening the fee example never counts as a completed comparison");
    await page.locator("#trade-start-own").tap();
    await page.waitForURL(compareUrl + "&share=direction");
    assert.equal(await page.locator("#candidate-text").inputValue(), "");
    for (const [index, contents] of feeFiles.entries()) {
      await load(index ? "candidate" : "baseline", contents, "renamed-fee-sample.csv");
      await load(index ? "baseline" : "candidate", csv);
      await submit();
      assert(await page.locator("#compare-results").isVisible());
      assert.deepEqual(await calls(), [], "renamed fee examples stay excluded on either side");
    }

    await page.goto(compareUrl + "&example=ids");
    await page.locator("#compare-id-review").waitFor();
    const idExamples = {
      baseline: await page.locator("#baseline-text").inputValue(),
      candidate: await page.locator("#candidate-text").inputValue()
    };
    for (const side of ["baseline", "candidate"]) {
      await load(side, idExamples[side], "renamed-practice.csv");
      await load(side === "baseline" ? "candidate" : "baseline", csv);
      await submit();
      assert.equal(await page.locator("#compare-results").isVisible(), true);
      assert.deepEqual(await calls(), [], "either ID practice ledger excludes an otherwise eligible file pair");
    }

    const examplePaths = ["sample-baseline.csv", "sample-candidate.csv",
      "examples/korean-baseline.csv", "examples/korean-revision.txt"];
    for (const path of examplePaths) {
      const bytes = await readFile(new URL("../docs/" + path, import.meta.url));
      const decoded = await page.evaluate(bytes => globalThis.LEDGER_FILE.decode(
        new Uint8Array(bytes), {allowKorean: true}).text, [...bytes]);
      const canonical = decoded.replace(/\r\n?/g, "\n").replace(/\n+$/, "");
      for (const side of ["baseline", "candidate"]) {
        const other = side === "baseline" ? "candidate" : "baseline";
        await load(other, csv);
        for (const [variant, contents] of [
          ["original", bytes], ["LF", canonical],
          ["CRLF-BOM", "\ufeff" + canonical.replace(/\n/g, "\r\n") + "\r\n\r\n"],
          ["decoded-BOM", "\ufeff\ufeff" + canonical + "\n"],
          ["CR", canonical.replace(/\n/g, "\r") + "\r"]
        ]) {
          await load(side, contents, "renamed-example.csv", path === "examples/korean-baseline.csv" && variant === "original");
          await submit();
          assert.equal(await page.locator("#compare-results").isVisible(), true, path + " remains comparable");
          assert.deepEqual(await calls(), [], `${path} ${variant} on ${side} excluded`);
        }
        await load(side, "PRIVATE_ACCOUNT summary\n\n" + canonical, "private-prefixed.csv");
        const settings = page.locator("#" + side + "-columns");
        if (!await settings.evaluate(node => node.open)) await settings.locator("summary").click();
        await page.locator("#" + side + "-header-line").selectOption("3");
        await submit();
        assert.equal(await page.locator("#compare-results").isVisible(), true);
        assert.deepEqual(await calls(), [], `${path} with a title on ${side} remains a practice file`);
      }
      console.log("PASS example exclusion: " + path + " on either side, original/LF/CRLF-BOM/decoded-BOM/CR/prefixed");
    }
    await load("baseline", await readFile(new URL("../docs/sample-baseline.csv", import.meta.url)));
    await load("candidate", csv);
    const columns = page.locator("#baseline-columns");
    if (!await columns.evaluate(node => node.open)) await columns.locator("summary").click();
    await page.locator("#baseline-header-line").selectOption("2");
    for (const [field, name] of [["trade_id", "A"], ["gross", "11"], ["fees", "1"]]) {
      await page.locator("#baseline-column-" + field).selectOption(name);
    }
    await submit();
    assert.equal(await page.locator("#compare-results").isVisible(), true);
    assert.deepEqual(await calls(), [], "choosing a later row in an unchanged practice file does not make it an own file");
    await load("baseline", await readFile(new URL("../docs/examples/korean-baseline.csv", import.meta.url)), "기준.csv", true);
    await load("candidate", await readFile(new URL("../docs/examples/korean-revision.txt", import.meta.url)), "수정.txt");
    await submit();
    await page.locator("#compare-share-jump").click();
    assert.match(await page.locator("#share-preview").inputValue(), /-5\.00/);
    assert.deepEqual(await calls(), [], "two downloaded examples remain shareable without completion");

    const ownBaseline = (await readFile(new URL("../docs/sample-baseline.csv", import.meta.url), "utf8")).replace("A,", "OWN_A,");
    const ownCandidate = (await readFile(new URL("../docs/sample-candidate.csv", import.meta.url), "utf8")).replace("A,", "OWN_A,");
    const ownFile = { name: "PRIVATE_own.csv", mimeType: "text/csv", buffer: Buffer.from(csv) };
    for (const path of examplePaths) {
      const exampleFile = { name: "renamed-pair-example.csv", mimeType: "text/plain",
        buffer: await readFile(new URL("../docs/" + path, import.meta.url)) };
      for (const side of ["baseline", "candidate"]) {
        await choosePairFiles(page, side === "baseline" ? [exampleFile, ownFile] : [ownFile, exampleFile]);
        if (path === "examples/korean-baseline.csv") await page.locator("#" + side + "-retry-cp949").click();
        await page.locator("#" + side + "-status").getByText(exampleFile.name, {exact: false}).waitFor();
        const other = side === "baseline" ? "candidate" : "baseline";
        await page.locator("#" + other + "-status").getByText(ownFile.name, {exact: false}).waitFor();
        await submit();
        assert.equal(await page.locator("#compare-results").isVisible(), true);
        assert.deepEqual(await calls(), [], `${path} on ${side} from the pair chooser stays excluded`);
      }
    }
    await choosePairFiles(page, [
      { name: "sample-baseline.csv", mimeType: "text/csv", buffer: Buffer.from(ownBaseline) },
      { name: "sample-candidate.csv", mimeType: "text/csv", buffer: Buffer.from(ownCandidate) }
    ]);
    for (const side of ["baseline", "candidate"]) {
      await page.locator("#" + side + "-status").getByText("sample-" + side + ".csv", {exact: false}).waitFor();
    }
    await submit();
    assert.deepEqual(await calls(), [[]], "pair chooser own files record completion with no raw arguments");
    console.log("PASS pair completion: own files count with no arguments; all bundled files on either side excluded");
    await page.evaluate(() => { window.completedCalls = []; });
    await load("baseline", ownBaseline, "sample-baseline.csv");
    await load("candidate", ownCandidate, "sample-candidate.csv");
    await submit();
    assert.deepEqual(await calls(), [[]], "distinct own files with sample names and totals count with no raw arguments");
    console.log("PASS own files: distinct contents with sample filenames and totals count; examples compare and share");
    await page.evaluate(() => { window.completedCalls = []; });
    await page.locator("#compare-clear").click();
    await page.locator("#compare-sample").click();

    await load("baseline", csv);
    await submit();
    assert.deepEqual(await calls(), [], "one uploaded file with one sample");

    await load("candidate", "trade_id,gross,fees\nPRIVATE_TRADE,invalid,0\n");
    await submit();
    assert.equal(await page.locator("#compare-results").isHidden(), true);
    assert.deepEqual(await calls(), [], "failed comparison of two files");

    await load("candidate", csv.replace("12345.67", "12346.67"));
    await page.locator("#compare-swap").click();
    assert.deepEqual(await calls(), [], "swapping pending files does not record a completed comparison");
    await submit();
    assert.deepEqual(await calls(), [[]], "successful comparison of swapped local files passes zero arguments");
    await page.locator("#compare-swap").click();
    assert.deepEqual(await calls(), [[]], "reversing an existing result does not record another completion");

    await page.locator("#candidate-paste > summary").click();
    await page.locator("#candidate-text").fill(csv + "EDITED,7,1\n");
    await submit();
    assert.equal(await page.locator("#compare-results").isVisible(), true);
    assert.deepEqual(await calls(), [[]], "editing the loaded CSV revokes file provenance");

    await page.locator("#compare-clear").click();
    await submit();
    assert.deepEqual(await calls(), [[]], "clear removes both file selections");

    // A person can start entering a ledger before the deferred scripts initialize an example.
    async function enterBeforeStartup(enter) {
      let releaseScript;
      const paused = new Promise(resolve => { releaseScript = resolve; });
      await page.route("**/compare-app.js*", async route => {
        await paused;
        await route.continue();
      }, {times: 1});
      await page.goto(compareUrl + "&example=1", {waitUntil: "commit"});
      try { await enter(); } finally { releaseScript(); }
      await page.waitForLoadState("load");
    }
    await enterBeforeStartup(async () => {
      await page.locator("#baseline-paste > summary").click();
      await page.locator("#baseline-text").fill(csv);
    });
    assert.equal(await page.locator("#baseline-text").inputValue(), csv);
    assert.equal(await page.locator("#baseline-paste").evaluate(node => node.open), true);
    assert.equal(await page.locator("#candidate-text").inputValue(), "");
    assert.equal(await page.locator("#compare-sample-tab").isVisible(), true);

    await enterBeforeStartup(() => page.locator("#baseline-file").setInputFiles({
      name: "early.csv", mimeType: "text/csv", buffer: Buffer.from(csv)
    }));
    assert.equal(await page.locator("#baseline-file").evaluate(node => node.files[0]?.name), "early.csv",
      "startup preserves a file selected before the deferred script ran");
    await page.locator("#baseline-status").getByText("early.csv", {exact: false}).waitFor({timeout: 5000});
    assert.equal(await page.locator("#candidate-text").inputValue(), "", "samples cannot mix with the early file");
    await load("candidate", csv);
    await submit();
    assert.deepEqual(await calls(), [[]], "the early file qualifies for the own-file completion");
  } finally {
    await context.close();
  }
}
