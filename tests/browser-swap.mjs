import assert from "node:assert/strict";

const baseName = "PRIVATE_original.csv";
const revisionName = "PRIVATE_revision.tsv";
const baseline = "가 PRIVATE_REPORT\n\nref;gross;fees\nPRIVATE-A;10;1\nPRIVATE-LOSS;-20;1";
const cp949 = Buffer.concat([Buffer.from([0xb0, 0xa1]), Buffer.from(baseline.slice(1))]);
const revision = "fees\ttrade_id\tgross\n1\tPRIVATE-A\t12";
const utf16 = Buffer.from("\ufeff" + revision, "utf16le");

async function choose(page, side, name, buffer) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator("#" + side + "-file").click()]);
  await chooser.setFiles({ name, mimeType: "text/plain", buffer });
}

async function expand(page, selector) {
  const details = page.locator(selector);
  if (!await details.evaluate(node => node.open)) await details.locator(":scope > summary").click();
}

async function filenames(page) {
  return page.locator("#baseline-file, #candidate-file").evaluateAll(inputs =>
    inputs.map(input => input.files[0]?.name ?? ""));
}

async function download(page, selector) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator(selector).click()]);
  const chunks = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk);
  return { name: file.suggestedFilename(), text: new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)) };
}

async function checkResult(page, reversed) {
  await page.locator("#compare-results").waitFor();
  assert.equal(await page.locator("[data-net-delta]").innerText(), reversed ? "-23.00" : "+23.00");
  const impacts = reversed
    ? [["1", "-21.00"], ["0", "0.00"], ["1", "-2.00"]]
    : [["0", "0.00"], ["1", "+21.00"], ["1", "+2.00"]];
  for (const [i, kind] of ["added", "removed", "matched"].entries()) {
    assert.deepEqual(await page.locator('#attr-rows [data-kind="' + kind + '"] td').allTextContents(), impacts[i]);
  }
}

async function shareHash(page) {
  return new URL(await page.locator("#share-link-open").getAttribute("href")).hash;
}

export async function verifySwap(browser, device, compareUrl) {
  const context = await browser.newContext({ ...device, viewport: { width: 320, height: 740 } });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(compareUrl);
    await page.evaluate(() => {
      window.completions = [];
      window.PILOT_METRICS = { completed(...args) { window.completions.push(args); } };
    });
    const completions = () => page.evaluate(() => window.completions);
    const swap = page.locator("#compare-swap");
    assert.equal(await swap.isHidden(), true);

    // The user picked the baseline in the second slot. Its pending encoding choice must move too.
    await page.evaluate(() => {
      const read = File.prototype.arrayBuffer;
      File.prototype.arrayBuffer = async function () {
        File.prototype.arrayBuffer = read;
        await new Promise(resolve => { window.resumeFileRead = resolve; });
        return read.call(this);
      };
    });
    await choose(page, "candidate", baseName, cp949);
    await page.waitForFunction(() => typeof window.resumeFileRead === "function");
    assert.equal(await swap.isDisabled(), true, "a pending file read stays with its selected side");
    await page.evaluate(() => window.resumeFileRead());
    await page.locator("#candidate-retry-cp949").waitFor();
    await swap.click();
    assert.deepEqual(await filenames(page), [baseName, ""]);
    assert.equal(await page.locator("#compare-results").isHidden(), true);
    assert.equal(await page.locator("#candidate-retry-cp949").isHidden(), true);
    await page.locator("#baseline-retry-cp949").click();
    await page.locator("#baseline-status").getByText(/CP949/).waitFor();
    await expand(page, "#baseline-columns");
    await page.locator("#baseline-header-line").selectOption("3");
    await page.locator("#baseline-column-trade_id").selectOption("ref");
    await choose(page, "candidate", revisionName, utf16);
    await page.locator("#candidate-status").getByText(/UTF-16/).waitFor();
    await page.locator("#compare-submit").click();
    await checkResult(page, false);
    assert.deepEqual(await completions(), [[]]);
    await page.locator("#compare-share-jump").click();
    await page.locator("#share-currency").selectOption("USD");
    await page.locator("#share-link-groups").check();
    const exact = "#v1.USD.2.-1200.1.1100.0.0.1.2100.1.200.end";
    assert.equal(await shareHash(page), exact);
    await page.locator("#share-hide-amounts").check();
    assert.equal(await shareHash(page), "#v2.counts.up.2.1.0.1.1.end");

    await swap.click();
    await checkResult(page, true);
    assert.deepEqual(await filenames(page), [revisionName, baseName]);
    const bytes = await page.locator("#baseline-file, #candidate-file").evaluateAll(inputs =>
      Promise.all(inputs.map(async input => [...new Uint8Array(await input.files[0].arrayBuffer())])));
    assert.deepEqual(bytes, [[...utf16], [...cp949]], "the native file controls retain the original encoded bytes");
    assert.match(await page.locator("#candidate-status").innerText(), /CP949/);
    assert.match(await page.locator("#baseline-status").innerText(), /UTF-16/);
    assert.equal(await page.locator("#candidate-column-trade_id").inputValue(), "ref");
    assert.equal(await page.locator("#share-hide-amounts").isChecked(), true);
    assert.equal(await shareHash(page), "#v2.counts.down.1.2.1.0.1.end");
    assert.doesNotMatch(await page.locator("#share-preview").inputValue(), /PRIVATE|USD|23\.00/);
    const settings = JSON.parse((await download(page, "#column-settings-download")).text);
    assert.equal(settings.baseline.delimiter, "\t");
    assert.equal(settings.candidate.headerLine, 3);
    assert.equal(settings.candidate.mapping.trade_id, "ref");
    await page.locator("#share-hide-amounts").uncheck();
    assert.equal(await shareHash(page), "#v1.USD.1.1100.2.-1200.1.-2100.0.0.1.-200.end");

    await swap.click();
    await checkResult(page, false);
    assert.deepEqual(await filenames(page), [baseName, revisionName]);
    assert.equal(await shareHash(page), exact);
    assert.deepEqual(await completions(), [[]], "swapping or switching sharing options adds no completion");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

    // A corrected pasted ledger follows its source, including the original text for Discard corrections.
    await expand(page, "#baseline-paste");
    const invalid = baseline.replace(";10;", ";?;");
    await page.locator("#baseline-text").fill(invalid);
    await page.locator("#compare-submit").click();
    await page.locator("#repair-value").fill("10");
    await page.locator("#repair-apply").click();
    await checkResult(page, false);
    await swap.click();
    await checkResult(page, true);
    assert.deepEqual(await filenames(page), [revisionName, ""]);
    assert.equal(await page.locator("#baseline-copy-download").isHidden(), true);
    assert.deepEqual(await download(page, "#candidate-copy-download"), { name: "backtest-candidate-corrected.csv", text: baseline });
    await page.locator("#candidate-restore-ledger").click();
    assert.equal(await page.locator("#candidate-text").inputValue(), invalid);
    assert.equal(await page.locator("#repair-value").inputValue(), "?");
    assert.equal(await page.locator("#compare-results").isHidden(), true);
    assert.deepEqual(await completions(), [[]]);
    await page.locator("#compare-clear").click();
    assert.equal(await swap.isHidden(), true);
    assert.deepEqual(await filenames(page), ["", ""]);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}
