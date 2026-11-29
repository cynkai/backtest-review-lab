import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import worker from "../metrics/worker.mjs";

const sql = new DatabaseSync(":memory:");
sql.exec(await readFile(new URL("../metrics/schema.sql", import.meta.url), "utf8"));
const env = {
  REPORT_KEY: "test-key-for-private-report",
  DB: {
    prepare(query) {
      const statement = { run: () => sql.prepare(query).all() };
      statement.bind = (...args) => {
        const params = Object.fromEntries(args.map((value, i) => ["?" + (i + 1), value]));
        return { run: () => sql.prepare(query).all(params) };
      };
      return statement;
    },
    async batch(statements) {
      sql.exec("BEGIN IMMEDIATE");
      try {
        const result = statements.map(statement => ({ results: statement.run() }));
        sql.exec("COMMIT");
        return result;
      } catch (error) {
        sql.exec("ROLLBACK");
        throw error;
      }
    }
  }
};

const origin = "https://cynkai.github.io";
const service = "https://worker.example";
const month = new Date().toISOString().slice(0, 7);
const receiptA = "a".repeat(32);
const receiptB = "b".repeat(32);
const receiptC = "c".repeat(32);
const open = `open.${month}.${receiptA}`;
const complete = `complete.${month}.${receiptA}`;
const prior = new Date(month + "-01T00:00:00Z");
prior.setUTCMonth(prior.getUTCMonth() - 1);
const lastMonth = prior.toISOString().slice(0, 7);

function post(body, headers = {}, path = "/v1/event", bindings = env) {
  return worker.fetch(new Request(service + path, {
    method: "POST", headers: { Origin: origin, "Content-Type": "text/plain;charset=UTF-8", ...headers },
    body, duplex: "half"
  }), bindings);
}
function report(auth) {
  const headers = auth === undefined ? {} : { Authorization: auth };
  return worker.fetch(new Request(service + "/v1/report", { headers }), env);
}
async function months() {
  const response = await report("Bearer " + env.REPORT_KEY);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  return (await response.json()).months;
}

assert.deepEqual(await months(), []);
for (const key of [undefined, "", "Bearer ", "Bearer bad", "Basic " + env.REPORT_KEY]) {
  assert.equal((await report(key)).status, 401);
}
assert.equal((await worker.fetch(new Request(service + "/v1/report", {
  headers: { Authorization: "Bearer undefined" }
}), { DB: env.DB })).status, 401);
for (const [body, headers, path, status] of [
  [open, { Origin: "https://another.example" }, undefined, 403],
  [open, { Referer: origin + "/private-file" }, undefined, 403],
  [open, {}, "/v1/event?amount=1200", 400],
  [open, { "Content-Type": "application/json" }, undefined, 415],
  [JSON.stringify({ type: open, amount: 1 }), {}, undefined, 413],
  [open + "\n", {}, undefined, 400],
  [open + "x", {}, undefined, 400],
  ["open." + lastMonth + "." + receiptA, {}, undefined, 400],
  ["open.9999-01." + receiptA, {}, undefined, 400],
  [open.replace(receiptA, receiptA.toUpperCase()), {}, undefined, 400],
  [open.replace("open", "trade"), {}, undefined, 400],
  ["", {}, undefined, 400],
  [new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(30));
      controller.enqueue(new Uint8Array(25));
      controller.close();
    }
  }), {}, undefined, 413]
]) {
  const response = await post(body, headers, path);
  assert.equal(response.status, status);
  assert.equal(await response.text(), "");
}
const cors = await worker.fetch(new Request(service + "/v1/event", {
  method: "OPTIONS", headers: { Origin: origin, "Access-Control-Request-Method": "POST" }
}), env);
assert.equal(cors.status, 204);
assert.equal(cors.headers.get("Access-Control-Allow-Origin"), origin);
assert.equal(cors.headers.get("Access-Control-Allow-Credentials"), null);
assert.deepEqual(await months(), []);

const retry = body => post(body).then(async response => {
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), origin);
  assert.equal(await response.text(), "");
});
await Promise.all([retry(open), retry(open), retry(open)]);
assert.deepEqual(await months(), [{ month, opened: 1, completed: 0 }]);
await Promise.all([retry(complete), retry(complete), retry(open)]);
await retry(complete.replace(receiptA, receiptB)); // Completion arrived before its delayed open.
await retry(open.replace(receiptA, receiptB));
await retry(open.replace(receiptA, receiptC));
assert.deepEqual(await months(), [{ month, opened: 3, completed: 2 }]);
assert.equal(sql.prepare("SELECT count(*) AS n FROM monthly_receipts").get().n, 3);

// Previous months keep only totals; visits and authenticated reporting both trigger expiry.
sql.prepare("INSERT INTO monthly_totals VALUES (?, 5, 1)").run(lastMonth);
const oldReceipt = sql.prepare("INSERT INTO monthly_receipts VALUES (?, ?, 0)");
const oldCount = sql.prepare("SELECT count(*) AS n FROM monthly_receipts WHERE month = ?");
oldReceipt.run(lastMonth, receiptA);
await retry(open);
assert.equal(oldCount.get(lastMonth).n, 0);
oldReceipt.run(lastMonth, receiptB);
assert.deepEqual(await months(), [
  { month, opened: 3, completed: 2 }, { month: lastMonth, opened: 5, completed: 1 }
]);
assert.equal(oldCount.get(lastMonth).n, 0);

assert.equal((await post(open, {}, "/v1/event", {})).status, 503);
sql.exec("DROP TABLE monthly_receipts");
assert.equal((await post(open)).status, 503);
assert.equal((await report("Bearer " + env.REPORT_KEY)).status, 503);
sql.close();
console.log("Metrics worker passed: exact private event schema, idempotent funnel, monthly expiry and protected report.");
