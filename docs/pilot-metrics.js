(() => {
  "use strict";
  const endpoint = "https://backtest-review-pilot-counts.minjun9349703571.chatgpt.site/v1/event";
  const base = "/backtest-review-lab/";
  const hosted = location.origin === "https://cynkai.github.io";
  const resultPage = hosted && location.pathname === base + "result.html";
  const comparePage = hosted && location.pathname === base + "compare.html";
  const params = new URLSearchParams(location.search);
  const tagged = resultPage && params.get("via") === "kakao";
  const prefix = "backtest-review:kakao:v1:";
  const monthlyKey = prefix + "month";
  const disabledKey = prefix + "excluded";
  const handoffKey = prefix + "handoff";
  const historyKey = "backtestPilotJourney";
  const hour = 60 * 60 * 1000;
  const monthNow = () => new Date().toISOString().slice(0, 7);
  let openedMonth = "";
  let lastStage = 0;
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
  function updateReceipt(change) {
    return navigator.locks.request(monthlyKey, () => {
      if (excluded()) return null;
      const month = monthNow();
      let row;
      try { row = JSON.parse(localStorage.getItem(monthlyKey)); } catch { /* Replace unreadable state. */ }
      if (row?.month !== month || typeof row.id !== "string" || !/^[0-9a-f]{32}$/.test(row.id)
          || ![0, 1, 2].includes(row.sent) || ![0, 1, 2].includes(row.wanted) || row.sent > row.wanted) {
        row = { month, id: crypto.randomUUID().replaceAll("-", ""), sent: 0, wanted: 0 };
      }
      change(row);
      localStorage.setItem(monthlyKey, JSON.stringify(row));
      return row;
    });
  }

  async function send(stage, month) {
    if (excluded() || monthNow() !== month) return;
    const row = await updateReceipt(current => { current.wanted = Math.max(current.wanted, stage); });
    if (!row || row.month !== month || row.sent >= row.wanted || excluded()) return;
    const type = row.wanted === 2 ? "complete" : "open";
    const response = await fetch(endpoint, {
      method: "POST", mode: "cors", credentials: "omit", referrerPolicy: "no-referrer",
      cache: "no-store", redirect: "error", keepalive: true,
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: type + "." + month + "." + row.id
    });
    if (response.status === 204) {
      await updateReceipt(current => {
        if (current.month === month && current.id === row.id) current.sent = Math.max(current.sent, row.wanted);
      });
    }
  }

  function record(stage) {
    const month = monthNow();
    lastStage = stage;
    queue = queue.then(() => send(stage, month)).catch(() => {});
  }

  function opened() {
    if (!tagged || document.visibilityState !== "visible" || excluded()) return;
    openedMonth = monthNow();
    record(1);
  }
  function follow() {
    if (!tagged || openedMonth !== monthNow() || excluded()) return;
    try { sessionStorage.setItem(handoffKey, String(Date.now())); } catch { /* Optional measurement. */ }
  }
  function completed() {
    if (currentJourney() && !excluded()) record(2);
  }
  function optOut() {
    try {
      localStorage.setItem(disabledKey, "1");
      localStorage.removeItem(monthlyKey);
      sessionStorage.removeItem(handoffKey);
    } catch { /* Storage-restricted browsers are already excluded. */ }
    openedMonth = "";
    lastStage = 0;
  }

  window.addEventListener("online", () => {
    if ((lastStage === 1 && tagged && openedMonth === monthNow()) || (lastStage === 2 && currentJourney())) record(lastStage);
  });
  globalThis.PILOT_METRICS = Object.freeze({ opened, follow, completed, excluded, optOut });
})();
