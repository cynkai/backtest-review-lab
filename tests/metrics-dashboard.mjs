import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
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
  assert.equal(await page.locator("#relay-note").isHidden(), true);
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
  assert.deepEqual(await page.locator("#months tr > *").allTextContents(), [currentMonth,"0","0","—","미측정"]);
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
  report = {months:[], relayTracking:true};
  await page.locator("#refresh").click();
  await page.waitForFunction(() => document.querySelector("#months tr td:last-child")?.textContent === "0");
  assert.deepEqual(await page.locator("#months tr > *").allTextContents(), [currentMonth,"0","0","—","0"]);
  // An observed zero month stays visible across rollover. The server supplies the UTC month.
  const december = {month:"2001-12",opened:0,completed:0,relayOpened:0};
  const january = {...december, month:"2002-01"};
  report = {months:[december], reportMonth:december.month, relayTracking:true};
  await page.locator("#refresh").click();
  await page.waitForFunction(() => document.querySelector("#months th")?.textContent === "2001-12");
  assert.match(await page.locator("#status").textContent(), /아직 집계된 참여가 없습니다/);
  assert.equal(await page.locator("#months tr").count(), 1);
  report = {months:[january,december], reportMonth:january.month, relayTracking:true};
  await page.locator("#refresh").click();
  await page.waitForFunction(() => document.querySelector("#months th")?.textContent === "2002-01");
  assert.deepEqual(await page.locator("#months tr > *").allTextContents(), ["2002-01","0","0","—","0","2001-12","0","0","—","0"]);
  assert.match(await page.locator("#status").textContent(), /아직 집계된 참여가 없습니다/);
  report = {months:[{month:currentMonth,opened:3,completed:1,relayOpened:2}], reportMonth:currentMonth, relayTracking:true};
  await page.locator("#refresh").click();
  await page.waitForFunction(() => document.getElementById("months").textContent.includes("33.3%"));
  await page.locator('[data-lang="en"]').click();
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  assert.equal(await page.locator('[data-text="relayOpened"]').textContent(), "Reshared link opens");
  assert.deepEqual(await page.locator("#months tr > *").allTextContents(), [currentMonth,"3","1","33.3%","2"]);
  assert.match(await page.locator("#relay-note").textContent(), /included in Opened and can exceed Compared/);
  assert.equal(requests.length, 6);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  if (process.env.DASHBOARD_EVIDENCE_DIR) {
    await mkdir(process.env.DASHBOARD_EVIDENCE_DIR, {recursive:true});
    for (const width of [320,390,1440]) {
      await page.setViewportSize({width,height:900});
      for (const colorScheme of ["light","dark"]) {
        await page.emulateMedia({colorScheme});
        for (const lang of ["ko","en"]) {
          await page.locator('[data-lang="' + lang + '"]').click();
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
          await page.screenshot({path:join(process.env.DASHBOARD_EVIDENCE_DIR, `dashboard-${width}-${colorScheme}-${lang}.png`), fullPage:true});
        }
      }
    }
  }
  // Legacy rows stay unmeasured; a measured zero is distinct from missing/null.
  report = {months:[{month:currentMonth,opened:3,completed:1},{month:"2000-01",opened:4,completed:2,relayOpened:null}], relayTracking:true};
  await page.locator("#refresh").click();
  await page.waitForFunction(() => document.querySelector("#months tr td:last-child")?.textContent === "Not measured");
  assert.deepEqual(await page.locator("#months tr td:last-child").allTextContents(), ["Not measured","Not measured"]);
  for (const relayOpened of [-1,4,1.5,"2",true,Number.MAX_SAFE_INTEGER + 1]) {
    report = {months:[{month:currentMonth,opened:3,completed:1,relayOpened}]};
    await page.locator("#refresh").click();
    await page.waitForFunction(() => document.getElementById("status").textContent.includes("could not be loaded"));
    assert.equal(await page.locator("#report").isHidden(), true);
    assert.equal(await page.locator("#relay-note").isHidden(), true);
    assert.equal(await page.locator("#months tr").count(), 0);
  }
  reportStatus = 503;
  await page.locator("#refresh").click();
  await page.waitForFunction(() => document.getElementById("status").textContent.includes("could not be loaded"));
  assert.equal(await page.locator("#report").isHidden(), true);
  assert.equal(await page.locator("#months tr").count(), 0);
  const beforeReload = requests.length;
  await page.reload();
  assert.equal(requests.length, beforeReload);
  assert.ok(requests.slice(1).every(r => r.authorized));
  assert.ok(requests.every(r => r.method === "GET" && !r.referer && !r.cookie));
  assert.deepEqual(errors, []);
  console.log("Dashboard passed locked, denied, stripped bookmark, legacy/current empty month, reshare subset exceeding completers, bilingual labels, legacy missing/null, invalid reshare counts, conversion, narrow screen and failed-report checks.");
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
