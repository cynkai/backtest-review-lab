import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

async function chooseFile(page, side) {
  const file = fileURLToPath(new URL("../docs/sample-" + side + ".csv", import.meta.url));
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.locator("#" + side + "-file").tap()
  ]);
  await chooser.setFiles(file);
  await page.locator("#" + side + "-status").getByText("sample-" + side + ".csv", {exact:false}).waitFor();
}

export async function verifyPhoneFileFlow(page, url) {
  page.setDefaultTimeout(10_000);
  await page.goto(url);
  const errors = [];
  const remote = [];
  page.on("pageerror", error => errors.push(error.message));
  // Block network traffic while leaving WebKit's local File and Blob I/O available.
  const network = /^https?:\/\//;
  const block = route => {
    remote.push(route.request().method());
    return route.abort();
  };
  await page.route(network, block);
  try {
    const paste = page.locator("#candidate-paste");
    assert.equal(await paste.evaluate(node => node.open), false);
    await chooseFile(page, "baseline");
    assert.match(await page.locator("#compare-next-file").innerText(), /수정/);
    await page.locator("#compare-submit").tap();
    assert.equal(await paste.evaluate(node => node.open), false);
    assert.equal(await page.evaluate(() => document.activeElement.id), "candidate-file");
    await chooseFile(page, "candidate");
    assert.equal(await page.locator("#compare-next-file").isVisible(), false);
    await page.locator("#compare-submit").tap();
    assert.equal(Number((await page.locator("[data-net-delta]").innerText()).replace("−","-")), -15);
    await page.locator("#compare-share-jump").tap();
    assert.equal(await page.locator("#compare-share > details").evaluate(node => node.open), true);
    await page.locator("#share-currency").selectOption("KRW");
    const summary = await page.locator("#share-preview").inputValue();
    assert.ok(summary.includes("KRW") && summary.includes("-15.00"));
    assert.doesNotMatch(summary, /sample-(baseline|candidate)\.csv/);
    const [image] = await Promise.all([page.waitForEvent("download"), page.locator("#share-image").tap()]);
    assert.equal(image.suggestedFilename(), "backtest-comparison-ko.png");
    const chunks = [];
    for await (const chunk of await image.createReadStream()) chunks.push(chunk);
    const png = Buffer.concat(chunks);
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    await page.locator("#candidate-file").setInputFiles({
      name:"wrong-encoding.csv", mimeType:"text/csv", buffer:Buffer.from([0xff])
    });
    await page.waitForFunction(() => document.getElementById("compare-error").textContent.includes("UTF-8"));
    assert.equal(await page.locator("#compare-results").isHidden(), true);
    await page.evaluate(() => {
      const original = Object.getOwnPropertyDescriptor(File.prototype, "arrayBuffer");
      File.prototype.arrayBuffer = async () => {
        if (original) Object.defineProperty(File.prototype, "arrayBuffer", original);
        else delete File.prototype.arrayBuffer;
        throw new DOMException("Unavailable", "NotReadableError");
      };
    });
    await page.locator("#candidate-file").setInputFiles({
      name:"unavailable.csv", mimeType:"text/csv", buffer:Buffer.from("trade_id,gross,fees\n")
    });
    await page.waitForFunction(() => document.getElementById("compare-error").textContent.includes("다시 선택하거나"));
    assert.doesNotMatch(await page.locator("#compare-error").innerText(), /UTF-8/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(remote, []);
    assert.deepEqual(errors, []);
  } finally {
    await page.unroute(network, block);
  }
}
