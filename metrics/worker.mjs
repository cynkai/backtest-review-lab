const pagesOrigin = "https://cynkai.github.io";
const noStore = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
const eventHeaders = { ...noStore, "Access-Control-Allow-Origin": pagesOrigin, "Vary": "Origin" };
const maxBodyBytes = 49; // complete.YYYY-MM.<32 lowercase hex digits>

async function readEvent(request) {
  if (!/^text\/plain(?:\s*;\s*charset\s*=\s*"?utf-8"?)?$/i.test(request.headers.get("Content-Type") ?? "")
      || request.headers.has("Content-Encoding")) return { error: 415 };
  if (Number(request.headers.get("Content-Length")) > maxBodyBytes) return { error: 413 };
  if (!request.body) return { error: 400 };

  const reader = request.body.getReader();
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > maxBodyBytes - text.length) {
        void reader.cancel().catch(() => {});
        return { error: 413 };
      }
      text += String.fromCharCode(...value);
    }
  } finally {
    reader.releaseLock();
  }

  const match = /^(open|complete|relay)\.(\d{4}-\d{2})\.([a-f0-9]{32})$/.exec(text);
  if (!match || match[0] !== text || match[2] !== new Date().toISOString().slice(0, 7)) return { error: 400 };
  return { month: match[2], receipt: match[3], completed: Number(match[1] === "complete"), relay: Number(match[1] === "relay") };
}

const prune = "DELETE FROM monthly_receipts WHERE month < strftime('%Y-%m', 'now')";
const pruneRelay = "DELETE FROM monthly_relay_receipts WHERE month < strftime('%Y-%m', 'now')";
async function record(db, { month, receipt, completed, relay }) {
  // D1 runs the batch sequentially in one transaction. Read the previous stage
  // before updating its receipt so a retry cannot advance either total twice.
  await db.batch([
    db.prepare(prune),
    db.prepare(pruneRelay),
    db.prepare(`INSERT INTO monthly_totals (month, opened, completed)
                SELECT ?1, 0, 0 WHERE ?1 = strftime('%Y-%m', 'now')
                ON CONFLICT (month) DO NOTHING`).bind(month),
    db.prepare(`UPDATE monthly_totals
                SET opened = opened + NOT EXISTS (
                      SELECT 1 FROM monthly_receipts WHERE month = ?1 AND receipt = ?2
                    ),
                    completed = completed + (?3 AND NOT EXISTS (
                      SELECT 1 FROM monthly_receipts WHERE month = ?1 AND receipt = ?2 AND completed = 1
                    ))
                WHERE month = ?1 AND month = strftime('%Y-%m', 'now')`).bind(month, receipt, completed),
    db.prepare(`INSERT INTO monthly_receipts (month, receipt, completed)
                SELECT ?1, ?2, ?3 WHERE ?1 = strftime('%Y-%m', 'now')
                ON CONFLICT (month, receipt) DO UPDATE SET completed = 1
                WHERE excluded.completed = 1 AND monthly_receipts.completed = 0`).bind(month, receipt, completed),
    db.prepare(`INSERT INTO monthly_relay_totals (month, relay_opened)
                SELECT ?1, 0 WHERE ?1 = strftime('%Y-%m', 'now')
                ON CONFLICT (month) DO NOTHING`).bind(month),
    db.prepare(`UPDATE monthly_relay_totals SET relay_opened = relay_opened + 1
                WHERE month = ?1 AND ?3 = 1 AND month = strftime('%Y-%m', 'now')
                  AND NOT EXISTS (SELECT 1 FROM monthly_relay_receipts WHERE month = ?1 AND receipt = ?2)`)
      .bind(month, receipt, relay),
    db.prepare(`INSERT INTO monthly_relay_receipts (month, receipt)
                SELECT ?1, ?2 WHERE ?3 = 1 AND ?1 = strftime('%Y-%m', 'now')
                ON CONFLICT (month, receipt) DO NOTHING`).bind(month, receipt, relay)
  ]);
}

async function eventResponse(request, env) {
  if (request.headers.get("Origin") !== pagesOrigin || request.headers.has("Referer")) {
    return new Response(null, { status: 403, headers: noStore });
  }
  if (request.method === "OPTIONS") {
    const allowedMethod = request.headers.get("Access-Control-Request-Method") === "POST";
    const requestedHeaders = request.headers.get("Access-Control-Request-Headers") ?? "";
    if (!allowedMethod || (requestedHeaders && requestedHeaders.toLowerCase().trim() !== "content-type")) {
      return new Response(null, { status: 403, headers: noStore });
    }
    return new Response(null, { status: 204, headers: {
      ...eventHeaders, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type"
    } });
  }
  if (request.method !== "POST") return new Response(null, { status: 405, headers: eventHeaders });
  let event;
  try {
    event = await readEvent(request);
  } catch {
    return new Response(null, { status: 400, headers: eventHeaders });
  }
  if (event.error) return new Response(null, { status: event.error, headers: eventHeaders });
  try {
    await record(env.DB, event);
    return new Response(null, { status: 204, headers: eventHeaders });
  } catch {
    return new Response(null, { status: 503, headers: eventHeaders });
  }
}

function authorized(header, key) {
  if (typeof key !== "string" || !key || !header?.startsWith("Bearer ") || header.length !== key.length + 7) return false;
  let mismatch = 0;
  for (let i = 0; i < key.length; i++) mismatch |= key.charCodeAt(i) ^ header.charCodeAt(i + 7);
  return mismatch === 0;
}

async function reportResponse(request, env) {
  if (request.method !== "GET") return new Response(null, { status: 405, headers: noStore });
  if (!authorized(request.headers.get("Authorization"), env.REPORT_KEY)) {
    return new Response(null, { status: 401, headers: noStore });
  }
  try {
    const reportMonth = new Date().toISOString().slice(0, 7);
    const batch = await env.DB.batch([
      env.DB.prepare(prune),
      env.DB.prepare(pruneRelay),
      env.DB.prepare(`INSERT INTO monthly_totals (month, opened, completed) VALUES (?1, 0, 0)
                      ON CONFLICT (month) DO NOTHING`).bind(reportMonth),
      env.DB.prepare(`INSERT INTO monthly_relay_totals (month, relay_opened) VALUES (?1, 0)
                      ON CONFLICT (month) DO NOTHING`).bind(reportMonth),
      env.DB.prepare(`SELECT t.month, t.opened, t.completed, r.relay_opened AS relayOpened
                      FROM monthly_totals t LEFT JOIN monthly_relay_totals r ON r.month = t.month
                      ORDER BY t.month DESC`)
    ]);
    return Response.json({ months: batch.at(-1).results, reportMonth, relayTracking: true }, { headers: noStore });
  } catch {
    return new Response(null, { status: 503, headers: noStore });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.search || url.hash) return new Response(null, { status: 400, headers: noStore });
    if (url.pathname === "/v1/event") return eventResponse(request, env);
    if (url.pathname === "/v1/report") return reportResponse(request, env);
    return new Response(null, { status: 404, headers: noStore });
  }
};
