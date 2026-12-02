import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { mock } from "node:test";
import worker from "../metrics/worker.mjs";

const sql = new DatabaseSync(":memory:");
sql.exec(await readFile(new URL("../metrics/schema.sql", import.meta.url), "utf8"));
const migration = await readFile(new URL("../metrics/0002-relay.sql", import.meta.url), "utf8");
sql.exec("INSERT INTO monthly_totals VALUES ('2000-01', 7, 3)");
sql.exec("INSERT INTO monthly_receipts VALUES ('2000-01', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 1)");
sql.exec(migration);
sql.exec(migration); // Safe to reapply to a populated production schema.
assert.deepEqual({ ...sql.prepare("SELECT * FROM monthly_totals").get() }, {
  month: "2000-01", opened: 7, completed: 3
});
assert.equal(sql.prepare("SELECT completed FROM monthly_receipts").get().completed, 1);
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
  const body = await response.json();
  assert.equal(body.relayTracking, true);
  assert.equal(body.reportMonth, new Date().toISOString().slice(0, 7));
  return body.months;
}

function emptyMonth(month) { return { month, opened: 0, completed: 0, relayOpened: 0 }; }
const legacy = { month: "2000-01", opened: 7, completed: 3, relayOpened: null };
for (const key of [undefined, "", "Bearer ", "Bearer bad", "Basic " + env.REPORT_KEY]) {
  assert.equal((await report(key)).status, 401);
}
assert.equal((await worker.fetch(new Request(service + "/v1/report", {
  headers: { Authorization: "Bearer undefined" }
}), { DB: env.DB })).status, 401);
assert.equal(sql.prepare("SELECT count(*) AS n FROM monthly_totals").get().n, 1);
assert.equal(sql.prepare("SELECT count(*) AS n FROM monthly_relay_totals").get().n, 0);
assert.equal(sql.prepare("SELECT count(*) AS n FROM monthly_receipts").get().n, 1);

// Read an empty December, refresh across the UTC year boundary, then skip February.
mock.timers.enable({apis: ["Date"], now: Date.parse("2001-12-31T23:59:59Z")});
try {
  assert.deepEqual(await months(), [emptyMonth("2001-12"), legacy]);
  mock.timers.tick(1000);
  const january = [emptyMonth("2002-01"), emptyMonth("2001-12"), legacy];
  assert.deepEqual(await months(), january);
  assert.deepEqual(await months(), january);
  mock.timers.setTime(Date.parse("2002-03-01T00:00:00Z"));
  sql.exec("CREATE TRIGGER fail_observation BEFORE INSERT ON monthly_relay_totals BEGIN SELECT RAISE(ABORT, 'test failure'); END");
  assert.equal((await report("Bearer " + env.REPORT_KEY)).status, 503);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM monthly_totals WHERE month = '2002-03'").get().n, 0);
  sql.exec("DROP TRIGGER fail_observation");
  assert.deepEqual(await months(), [emptyMonth("2002-03"), ...january]);
} finally {
  mock.timers.reset();
}
assert.equal(sql.prepare("SELECT count(*) AS n FROM monthly_receipts").get().n, 0);
assert.equal(sql.prepare("SELECT count(*) AS n FROM monthly_relay_receipts").get().n, 0);
sql.exec("DELETE FROM monthly_totals; DELETE FROM monthly_relay_totals");
sql.prepare("INSERT INTO monthly_totals VALUES (?, 2, 1)").run(month);
assert.deepEqual(await months(), [{ month, opened: 2, completed: 1, relayOpened: 0 }]);
sql.exec("DELETE FROM monthly_totals; DELETE FROM monthly_relay_totals");
for (const [body, headers, path, status] of [
  [open, { Origin: "https://another.example" }, undefined, 403],
  [open, { Referer: origin + "/private-file" }, undefined, 403],
  [open, {}, "/v1/event?amount=1200", 400],
  [open, { "Content-Type": "application/json" }, undefined, 415],
  [JSON.stringify({ type: open, amount: 1 }), {}, undefined, 413],
  [open + "\n", {}, undefined, 400],
  [open + "x", {}, undefined, 400],
  ["open." + lastMonth + "." + receiptA, {}, undefined, 400],
  ["relay." + lastMonth + "." + receiptA, {}, undefined, 400],
  [`relay.${month}.${receiptA}.1`, {}, undefined, 400],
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
assert.equal(sql.prepare("SELECT count(*) AS n FROM monthly_totals").get().n, 0);
assert.deepEqual(await months(), [emptyMonth(month)]);

const retry = body => post(body).then(async response => {
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), origin);
  assert.equal(await response.text(), "");
});
await Promise.all([retry(open), retry(open), retry(open)]);
assert.deepEqual(await months(), [{ month, opened: 1, completed: 0, relayOpened: 0 }]);
await Promise.all([retry(complete), retry(complete), retry(open)]);
await retry(complete.replace(receiptA, receiptB)); // Completion arrived before its delayed open.
await retry(open.replace(receiptA, receiptB));
await retry(open.replace(receiptA, receiptC));
assert.deepEqual(await months(), [{ month, opened: 3, completed: 2, relayOpened: 0 }]);
assert.equal(sql.prepare("SELECT count(*) AS n FROM monthly_receipts").get().n, 3);

const relay = `relay.${month}.${receiptA}`;
await Promise.all([retry(relay), retry(relay), retry(complete), retry(open)]);
assert.deepEqual(await months(), [{ month, opened: 3, completed: 2, relayOpened: 1 }]);
await retry(relay.replace(receiptA, receiptC));
await retry(complete.replace(receiptA, receiptC));
assert.deepEqual(await months(), [{ month, opened: 3, completed: 3, relayOpened: 2 }]);
const receiptD = "d".repeat(32);
await retry(relay.replace(receiptA, receiptD)); // A relay is also an open when it arrives first.
await Promise.all([retry(relay.replace(receiptA, receiptD)), retry(open.replace(receiptA, receiptD))]);
assert.deepEqual(await months(), [{ month, opened: 4, completed: 3, relayOpened: 3 }]);
assert.equal(sql.prepare("SELECT count(*) AS n FROM monthly_relay_receipts").get().n, 3);
sql.exec(migration);
assert.deepEqual(await months(), [{ month, opened: 4, completed: 3, relayOpened: 3 }]);

// Previous months keep only totals; visits and authenticated reporting both trigger expiry.
sql.prepare("INSERT INTO monthly_totals VALUES (?, 5, 1)").run(lastMonth);
const oldReceipt = sql.prepare("INSERT INTO monthly_receipts VALUES (?, ?, 0)");
const oldCount = sql.prepare("SELECT count(*) AS n FROM monthly_receipts WHERE month = ?");
const oldRelay = sql.prepare("INSERT INTO monthly_relay_receipts VALUES (?, ?)");
const oldRelayCount = sql.prepare("SELECT count(*) AS n FROM monthly_relay_receipts WHERE month = ?");
sql.prepare("INSERT INTO monthly_relay_totals VALUES (?, 2)").run(lastMonth);
oldReceipt.run(lastMonth, receiptA);
oldRelay.run(lastMonth, receiptA);
await retry(open);
assert.equal(oldCount.get(lastMonth).n, 0);
assert.equal(oldRelayCount.get(lastMonth).n, 0);
oldReceipt.run(lastMonth, receiptB);
oldRelay.run(lastMonth, receiptB);
assert.deepEqual(await months(), [
  { month, opened: 4, completed: 3, relayOpened: 3 }, { month: lastMonth, opened: 5, completed: 1, relayOpened: 2 }
]);
assert.equal(oldCount.get(lastMonth).n, 0);
assert.equal(oldRelayCount.get(lastMonth).n, 0);

// A failed relay write rolls back the entire event, including the ordinary open.
sql.exec("CREATE TRIGGER fail_relay BEFORE INSERT ON monthly_relay_receipts BEGIN SELECT RAISE(ABORT, 'test failure'); END");
assert.equal((await post(relay.replace(receiptA, "e".repeat(32)))).status, 503);
assert.deepEqual((await months())[0], { month, opened: 4, completed: 3, relayOpened: 3 });
assert.equal(sql.prepare("SELECT count(*) AS n FROM monthly_receipts").get().n, 4);
sql.exec("DROP TRIGGER fail_relay");

assert.equal((await post(open, {}, "/v1/event", {})).status, 503);
sql.exec("DROP TABLE monthly_receipts");
assert.equal((await post(open)).status, 503);
assert.equal((await report("Bearer " + env.REPORT_KEY)).status, 503);
sql.close();
console.log("Metrics worker passed: additive migration preserves old data; relay first/open/complete ordering and retries count independently; relay is a subset of opens; atomic rollback; monthly receipt expiry preserves aggregates; authenticated zero-month observations survive UTC rollover without receipts or gap backfill; exact private event schema and authenticated report.");
