import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dashboard } from "../metrics/dashboard.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const key = randomBytes(32).toString("hex");
const currentMonth = new Date().toISOString().slice(0, 7);
let report = {months: []};
let reportStatus = 200;
const requests = [];
const server = createServer(async (req, res) => {
  if (req.url === "/v1/report") {
    requests.push({
      authorized: req.headers.authorization === "Bearer " + key,
      method: req.method, referer: req.headers.referer, cookie: req.headers.cookie
    });
    const allowed = requests.at(-1).authorized;
    res.writeHead(allowed ? reportStatus : 401, {"Content-Type":"application/json","Cache-Control":"no-store"});
    res.end(JSON.stringify(allowed ? report : {}));
    return;
  }
  const response = dashboard(new Request("http://localhost" + req.url, {method: req.method}));
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(await response.text());
});
await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port;
let browser;
try {
  browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:320, height:740}});
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));
  const initial = await page.goto(origin);
  assert.equal(initial.headers()["cache-control"], "no-store");
  assert.equal(initial.headers()["referrer-policy"], "no-referrer");
  assert.match(initial.headers()["content-security-policy"], /connect-src 'self'/);
  assert.equal(await page.locator("#report").isHidden(), true);
  assert.equal(requests.length, 0);
  await page.locator("#read-key").fill("0".repeat(64));
  await page.locator("#access button").click();
  await page.waitForFunction(() => document.getElementById("status").textContent.includes("이 키로는"));
  assert.equal(await page.locator("#months tr").count(), 0);
  assert.equal(await page.locator("#read-key").inputValue(), "");
  // Load a bookmarked operator link as a new document.
  await page.goto("about:blank");
  await page.goto(origin + "/#key=" + key);
  await page.waitForFunction(() => document.getElementById("status").textContent.includes("아직"));
  assert.equal(page.url(), origin + "/");
  assert.deepEqual(await page.locator("#months tr > *").allTextContents(), [currentMonth,"0","0","—"]);
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
  report = {months:[{month:currentMonth,opened:3,completed:1}]};
  await page.locator("#refresh").click();
  await page.waitForFunction(() => document.getElementById("months").textContent.includes("33.3%"));
  await page.locator('[data-lang="en"]').click();
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  assert.equal(requests.length, 3);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  reportStatus = 503;
  await page.locator("#refresh").click();
  await page.waitForFunction(() => document.getElementById("status").textContent.includes("could not be loaded"));
  assert.equal(await page.locator("#report").isHidden(), true);
  assert.equal(await page.locator("#months tr").count(), 0);
  await page.reload();
  assert.equal(requests.length, 4);
  assert.ok(requests.slice(1).every(r => r.authorized));
  assert.ok(requests.every(r => r.method === "GET" && !r.referer && !r.cookie));
  assert.deepEqual(errors, []);
  console.log("Dashboard passed locked, denied, stripped bookmark, empty month, conversion, language, narrow screen and failed-report checks.");
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
