// This function runs as the document's first script, before any report request.
function startDashboard() {
  const bookmark = /^#key=([a-f0-9]{64})$/.exec(location.hash);
  let key = bookmark?.[1] || "";
  if (location.hash) history.replaceState(null, "", location.pathname);

  document.addEventListener("DOMContentLoaded", () => {
    const words = {
      ko: {
        title: "공유 링크 참여 현황", lead: "카톡용 링크를 연 브라우저 중, 같은 달에 자기 파일 두 개로 비교를 마친 비율입니다.",
        label: "운영자 열람 키", show: "집계 보기", refresh: "새로고침", month: "월 (UTC)", opened: "링크 열람", completed: "비교 완료", rate: "전환율", relayOpened: "재공유 링크 열람", unmeasured: "미측정",
        locked: "운영자 북마크를 열거나 열람 키를 입력하세요.", loading: "월별 집계를 불러오는 중입니다.", empty: "아직 집계된 참여가 없습니다.",
        invalid: "열람 키 64자리를 확인하세요.", denied: "이 키로는 집계를 열 수 없습니다. 운영자 열람 키를 확인하세요.",
        failed: "집계를 불러오지 못했습니다. 잠시 후 다시 시도하세요.",
        relayNote: "재공유 링크 열람은 비교 완료 후 다시 공유한 카톡용 링크를 연 브라우저 수이며, 링크 열람에 포함됩니다. 다른 브라우저가 열 수 있어 비교 완료 수보다 클 수 있습니다. 미측정은 해당 월의 재공유 열람 집계가 없다는 뜻입니다.",
        note: "한 브라우저는 UTC 기준 매달 단계별로 한 번 셉니다. 한 사람이 여러 기기를 쓰면 각각 집계될 수 있습니다. 카톡용 링크는 다른 앱에서도 열 수 있습니다."
      },
      en: {
        title: "Shared link participation", lead: "Of the browsers that opened a KakaoTalk link, how many compared two of their own files in the same month?",
        label: "Operator read key", show: "View report", refresh: "Refresh", month: "Month (UTC)", opened: "Opened", completed: "Compared", rate: "Conversion", relayOpened: "Reshared link opens", unmeasured: "Not measured",
        locked: "Open the operator bookmark or enter the read key.", loading: "Loading monthly totals…", empty: "No participation recorded yet.",
        invalid: "Check the 64-character read key.", denied: "This key does not grant access. Check the operator read key.",
        failed: "The report could not be loaded. Try again shortly.",
        relayNote: "Reshared link opens counts browsers that opened a KakaoTalk link shared again after a completed comparison. It is included in Opened and can exceed Compared because other browsers can open it. Not measured means no reshare total is available for that month.",
        note: "Each browser counts once per stage per UTC month. One person using several devices can count more than once. Links prepared for KakaoTalk can also open in other apps."
      }
    };
    let lang = "ko";
    let state = "locked";
    let months = [];
    const get = id => document.getElementById(id);
    const form = get("access");
    const field = get("read-key");

    function render() {
      document.documentElement.lang = lang;
      document.title = words[lang].title + " · Backtest Review Lab";
      for (const el of document.querySelectorAll("[data-text]")) el.textContent = words[lang][el.dataset.text];
      for (const button of document.querySelectorAll("[data-lang]")) button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
      form.hidden = Boolean(key);
      get("refresh").hidden = !key;
      get("refresh").disabled = state === "loading";
      get("status").textContent = words[lang][state] || "";
      const hasReport = state === "ready" || state === "empty";
      get("report").hidden = !hasReport;
      get("relay-note").hidden = !hasReport;
      const rows = get("months");
      rows.replaceChildren();
      if (!hasReport) return;
      const numbers = new Intl.NumberFormat(lang);
      const percent = new Intl.NumberFormat(lang, { style: "percent", maximumFractionDigits: 1 });
      for (const month of months) {
        const row = rows.insertRow();
        const heading = document.createElement("th");
        heading.scope = "row";
        heading.textContent = month.month;
        row.append(heading);
        for (const [label, value] of [
          ["opened", numbers.format(month.opened)],
          ["completed", numbers.format(month.completed)],
          ["rate", month.opened ? percent.format(month.completed / month.opened) : "—"],
          ["relayOpened", month.relayOpened == null ? words[lang].unmeasured : numbers.format(month.relayOpened)]
        ]) {
          const cell = row.insertCell();
          cell.dataset.label = words[lang][label];
          cell.textContent = value;
        }
      }
    }

    async function load() {
      state = "loading";
      months = [];
      render();
      try {
        const res = await fetch("/v1/report", {
          headers: {Authorization: "Bearer " + key}, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", redirect: "error"
        });
        if (res.status === 401 || res.status === 403) {
          key = "";
          state = "denied";
        } else {
          if (!res.ok) throw new Error("report unavailable");
          const data = await res.json();
          if (!Array.isArray(data.months) || !data.months.every(row =>
            row && /^\d{4}-(0[1-9]|1[0-2])$/.test(row.month)
              && Number.isSafeInteger(row.opened) && row.opened >= 0
              && Number.isSafeInteger(row.completed) && row.completed >= 0 && row.completed <= row.opened
              && (row.relayOpened == null || (Number.isSafeInteger(row.relayOpened) && row.relayOpened >= 0 && row.relayOpened <= row.opened)))) throw new Error("invalid report");
          months = data.months.slice();
          if (data.reportMonth === undefined) {
            // Older collectors only return months with activity.
            const current = new Date().toISOString().slice(0, 7);
            if (!months.some(row => row.month === current)) months.push({month: current, opened: 0, completed: 0, relayOpened: data.relayTracking === true ? 0 : null});
          } else if (!months.some(row => row.month === data.reportMonth)) throw new Error("missing report month");
          months.sort((a, b) => b.month.localeCompare(a.month));
          state = months.some(row => row.opened > 0) ? "ready" : "empty";
        }
      } catch {
        state = "failed";
      }
      render();
    }

    form.addEventListener("submit", event => {
      event.preventDefault();
      const entered = field.value.trim();
      field.value = "";
      if (!/^[a-f0-9]{64}$/.test(entered)) {
        state = "invalid";
        render();
        field.focus();
        return;
      }
      key = entered;
      load();
    });
    get("refresh").addEventListener("click", load);
    for (const button of document.querySelectorAll("[data-lang]")) button.addEventListener("click", () => {
      lang = button.dataset.lang;
      render();
    });
    if (key) load();
    else render();
  });
}

const css = `
:root{color-scheme:light dark;--paper:#faf9f4;--ink:#24231e;--muted:#5e5c53;--rule:#c6c2b4;--accent:#a83620;--serif:"STIX Two Text","Iowan Old Style",Georgia,"AppleMyungjo","Batang",serif;--sans:"Instrument Sans",-apple-system,BlinkMacSystemFont,"Segoe UI","Apple SD Gothic Neo",sans-serif}
@media(prefers-color-scheme:dark){:root{--paper:#1e1e1b;--ink:#f4f1e8;--muted:#bfbcb2;--rule:#57564c;--accent:#ffb5a3}}
*{box-sizing:border-box} [hidden]{display:none!important}
body{max-width:56rem;margin:auto;padding:0 clamp(1rem,5vw,3rem) 3rem;background:var(--paper);color:var(--ink);font:1rem/1.55 var(--sans);word-break:keep-all;overflow-wrap:anywhere}
header{min-height:4.2rem;border-bottom:4px double var(--ink);display:flex;align-items:center;justify-content:space-between;gap:.5rem}
.brand{font:700 clamp(1.12rem,3vw,1.55rem)/1.1 var(--serif);letter-spacing:-.04em}nav{display:flex;align-items:center}
button,input{font:inherit;color:inherit}button{min-height:44px;cursor:pointer}button:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
nav button{padding:0 .5rem;background:transparent;border:0;font-size:.85rem;color:var(--muted)}nav [aria-pressed="true"]{color:var(--accent);text-decoration:underline}
main{padding-top:clamp(1.7rem,6vw,3.7rem)}h1{font:600 clamp(2rem,6vw,3.5rem)/1.22 var(--serif);letter-spacing:-.05em;margin:0}p{max-width:63ch;margin:.85rem 0}
#access{margin:1.7rem 0 .75rem}label{display:block;font-weight:650;margin-bottom:.35rem}.controls{display:flex;flex-wrap:wrap;gap:.5rem}
input{width:min(100%,24rem);min-height:44px;padding:.4rem .6rem;border:1px solid var(--muted);background:var(--paper)}
.action{padding:.45rem .9rem;border:1px solid var(--ink);background:var(--ink);color:var(--paper);border-radius:2px}#refresh{margin-top:.55rem}
#status{color:var(--muted)}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;margin:1.4rem 0}
th,td{padding:.65rem .2rem;text-align:right;border-bottom:1px solid var(--rule)}thead th{color:var(--muted);font-size:.84rem;border-top:1px solid var(--ink)}tbody th{font-weight:550}
th:first-child{text-align:left}footer{margin-top:2rem;padding-top:.4rem;border-top:1px solid var(--rule);color:var(--muted);font-size:.9rem}
@media(max-width:24rem){body{padding-inline:.85rem}th,td{font-size:.87rem}thead th{font-size:.76rem}}
@media(max-width:36rem){
thead{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
table,tbody,tr,tbody th,td{display:block}tbody tr{margin-bottom:1.4rem}tbody th{text-align:left;border-top:1px solid var(--ink)}
td{display:flex;justify-content:space-between;gap:.5rem;white-space:nowrap}td::before{content:attr(data-label);color:var(--muted);white-space:normal;text-align:left}
}
`;

export function dashboard(request) {
  const url = new URL(request.url);
  if (url.pathname !== "/" || url.search) return new Response(null, {status: 404});
  if (request.method !== "GET") return new Response(null, {status: 405, headers: {Allow: "GET"}});
  const nonce = crypto.randomUUID().replaceAll("-", "");
  return new Response(`<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow">
<script nonce="${nonce}">(${startDashboard.toString()})()</script>
<title>공유 링크 참여 현황 · Backtest Review Lab</title><style nonce="${nonce}">${css}</style></head>
<body><header><span class="brand">Backtest Review <i>Lab</i></span><nav aria-label="Language"><button data-lang="en" lang="en">EN</button><button data-lang="ko" lang="ko">한국어</button></nav></header>
<main><h1 data-text="title">공유 링크 참여 현황</h1><p data-text="lead"></p>
<form id="access" method="post" autocomplete="off"><label for="read-key" data-text="label">운영자 열람 키</label><div class="controls">
<input id="read-key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="64" required><button class="action" data-text="show">집계 보기</button></div></form>
<button id="refresh" class="action" data-text="refresh" hidden>새로고침</button><p id="status" role="status"></p>
<table id="report" aria-describedby="relay-note" hidden><thead><tr><th scope="col" data-text="month"></th><th scope="col" data-text="opened"></th><th scope="col" data-text="completed"></th><th scope="col" data-text="rate"></th><th scope="col" data-text="relayOpened"></th></tr></thead><tbody id="months"></tbody></table>
<p id="relay-note" data-text="relayNote" hidden></p>
<noscript>집계를 보려면 JavaScript를 켜 주세요. Enable JavaScript to read this report.</noscript>
</main><footer><p data-text="note"></p></footer></body></html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow",
      "Content-Security-Policy": "default-src 'none'; script-src 'nonce-" + nonce + "'; style-src 'nonce-" + nonce + "'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
    }
  });
}
