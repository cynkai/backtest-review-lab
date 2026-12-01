(() => {
  "use strict";
  const endpoint = "https://backtest-review-pilot-counts.minjun9349703571.chatgpt.site/v1/event";
  const base = "/backtest-review-lab/";
  const hosted = location.origin === "https://cynkai.github.io";
  const resultPage = hosted && location.pathname === base + "result.html";
  const comparePage = hosted && location.pathname === base + "compare.html";
  const params = new URLSearchParams(location.search);
  const tagged = resultPage && params.get("via") === "kakao";
  const relay = tagged && params.get("relay") === "1";
  const prefix = "backtest-review:kakao:v1:";
  const monthlyKey = prefix + "month";
  const disabledKey = prefix + "excluded";
  const handoffKey = prefix + "handoff";
  const historyKey = "backtestPilotJourney";
  const hour = 60 * 60 * 1000;
  const monthNow = () => new Date().toISOString().slice(0, 7);
  let openedMonth = "";
  let qualified = false;
  let retryTimer;
  let queue = Promise.resolve();

  function excluded() {
    try {
      return navigator.globalPrivacyControl === true || ["1", "yes"].includes(navigator.doNotTrack)
        || !navigator.locks || typeof crypto.randomUUID !== "function" || localStorage.getItem(disabledKey) === "1";
    } catch { return true; }
  }

  // Keep the handoff in this tab. A copied compare URL or a later direct visit starts fresh.
  if (comparePage && params.has("from")) {
    try {
      const issued = Number(sessionStorage.getItem(handoffKey));
      sessionStorage.removeItem(handoffKey);
      const state = { ...history.state };
      delete state[historyKey];
      const age = Date.now() - issued;
      if (params.get("from") === "kakao" && issued > 0 && age >= 0 && age < 60000 && !excluded()) {
        state[historyKey] = issued;
      }
      params.delete("from");
      const search = params.toString();
      history.replaceState(state, "", location.pathname + (search ? "?" + search : ""));
    } catch { /* The file comparison also works without browser storage. */ }
  }

  function currentJourney() {
    const issued = history.state?.[historyKey];
    const age = Date.now() - issued;
    return comparePage && Number.isSafeInteger(issued) && age >= 0 && age <= hour
      && new Date(issued).toISOString().startsWith(monthNow());
  }

  // The same-origin lock gives two simultaneously opened tabs the same monthly receipt.
  function updateReceipt(month, change, create = false) {
    return navigator.locks.request(monthlyKey, () => {
      if (excluded() || monthNow() !== month) return null;
      let row;
      try { row = JSON.parse(localStorage.getItem(monthlyKey)); } catch { /* Replace unreadable state. */ }
      if (row?.month !== month || typeof row.id !== "string" || !/^[0-9a-f]{32}$/.test(row.id)
          || ![0, 1, 2].includes(row.sent) || ![0, 1, 2].includes(row.wanted) || row.sent > row.wanted) {
        if (!create) return null;
        row = { month, id: crypto.randomUUID().replaceAll("-", ""), sent: 0, wanted: 0 };
      }
      // Older receipts have only the ordered open/complete stages.
      row.relaySent = row.relaySent === true;
      row.relayWanted = row.relayWanted === true || row.relaySent;
      change(row);
      localStorage.setItem(monthlyKey, JSON.stringify(row));
      return row;
    });
  }

  async function send(stage, month) {
    if (excluded() || monthNow() !== month) return;
    const row = await updateReceipt(month, current => {
      if (stage === "relay") {
        current.wanted = Math.max(current.wanted, 1);
        current.relayWanted = true;
      } else current.wanted = Math.max(current.wanted, stage);
    }, stage !== 0);
    if (!row || excluded()) return;
    const types = [];
    if (row.relayWanted && !row.relaySent) types.push("relay");
    if (row.sent < row.wanted && (row.wanted === 2 || !types.length)) {
      types.push(row.wanted === 2 ? "complete" : "open");
    }
    let retry = false;
    for (const type of types) {
      if (excluded() || monthNow() !== month) return;
      let response;
      try {
        response = await fetch(endpoint, {
          method: "POST", mode: "cors", credentials: "omit", referrerPolicy: "no-referrer",
          cache: "no-store", redirect: "error", keepalive: true,
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          body: type + "." + month + "." + row.id
        });
      } catch { retry = true; continue; }
      if (response.status >= 500) retry = true;
      if (response.status === 204) {
        await updateReceipt(month, current => {
          if (current.id !== row.id) return;
          if (type === "relay") current.relaySent = true;
          current.sent = Math.max(current.sent, type === "complete" ? 2 : 1);
        });
      }
    }
    if (retry) return "retry";
  }

  function canResume() {
    return ((tagged && openedMonth === monthNow()) || currentJourney())
      && document.visibilityState === "visible" && !excluded();
  }

  function record(stage, allowRetry = true) {
    const month = monthNow();
    queue = queue.then(async () => {
      const outcome = await send(stage, month);
      if (outcome !== "retry" || !allowRetry || retryTimer || !canResume()) return;
      // One delayed attempt per interruption; further recovery waits for navigation or connectivity.
      retryTimer = setTimeout(() => {
        retryTimer = undefined;
        if (month === monthNow() && canResume()) record(0, false);
      }, 4000);
    }).catch(() => {});
  }

  function resumePending() {
    // Stage zero only delivers work already saved by a valid open or successful file comparison.
    if (canResume()) record(0);
  }

  function opened() {
    if (!tagged || document.visibilityState !== "visible" || excluded()) return;
    openedMonth = monthNow();
    record(relay ? "relay" : 1);
  }
  function follow() {
    if (!tagged || openedMonth !== monthNow() || excluded()) return;
    try { sessionStorage.setItem(handoffKey, String(Date.now())); } catch { /* Optional measurement. */ }
  }
  function completed() {
    if (currentJourney() && !excluded()) record(2);
  }
  function qualify(value) { qualified = value === true; }
  function relayEligible() { return qualified && currentJourney() && !excluded(); }
  function optOut() {
    try {
      localStorage.setItem(disabledKey, "1");
      localStorage.removeItem(monthlyKey);
      sessionStorage.removeItem(handoffKey);
    } catch { /* Storage-restricted browsers are already excluded. */ }
    openedMonth = "";
    qualified = false;
    clearTimeout(retryTimer);
    retryTimer = undefined;
  }

  window.addEventListener("online", resumePending);
  if (comparePage) {
    window.addEventListener("pageshow", resumePending);
    document.addEventListener("visibilitychange", resumePending);
  }
  globalThis.PILOT_METRICS = Object.freeze({ opened, follow, completed, excluded, optOut, qualify, relayEligible });
})();
