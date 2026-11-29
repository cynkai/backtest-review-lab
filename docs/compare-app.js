(() => {
  "use strict";

  const copy = {
    en: {
      skip: "Skip to comparison", back: "← Audit one ledger", title: "Compare backtest runs",
      intro: "Match trades by ID to see where net P&L changed. Both CSVs are processed in this tab.",
      format: "CSV format and example files",
      guide: "Use the same account currency and list closed trades in closing order. Provide up to 10,000 trades per UTF-8 file (1 MB).",
      idField: "Use one unique ID per row. A trade shared across runs must have the same ID in both files.",
      grossField: "Profit or loss before fees, up to two decimal places.",
      feesField: "Total fees for the trade, zero or more.",
      keptField: "Optional. Enter 1 to include a trade or 0 to exclude it. Without this column, all trades are included.",
      baseDownload: "Baseline CSV", candDownload: "Candidate CSV", baseline: "Baseline", candidate: "Candidate",
      file: "Choose a CSV file", paste: "Or paste CSV", compare: "Compare runs", sample: "Try the example", clear: "Clear",
      netChange: "Change in net P&L", direction: "Candidate minus baseline, after fees.",
      attribution: "Where the change came from", measure: "Measure", group: "Group", count: "Trades", impact: "Impact",
      added: "Added", removed: "Removed", matched: "In both",
      attrNote: "Added trades contribute their candidate net P&L. Removed trades reverse their baseline net P&L. Trades in both runs contribute the difference.",
      summary: "Run totals", winRate: "Win rate", gross: "Gross P&L", fees: "Fees", net: "Net P&L", drawdown: "Max drawdown",
      ddNote: "Drawdown follows each run’s closing order, starting from zero.",
      contributors: "Inspect individual trades",
      contributorCount: (shown, total) => "Showing " + shown + " of " + total + " trades with a nonzero impact, largest absolute change first.",
      noChanges: "No individual trade changed net P&L.",
      report: "Download report (.md)", reportNote: "The report contains aggregate figures only.", feedback: "Send feedback",
      reading: "Reading file…", ready: "CSV loaded.", line: n => "Line " + n + ".",
      tooLarge: "Use a file up to 1 MB or paste up to one million characters.",
      tooMany: "Use at most 10,000 trades per run.", empty: "Add CSV headers. A header-only file represents a run with zero trades.",
      header: "Include trade_id, gross and fees. Each header must be unique and nonempty.",
      shape: "Check the number of fields.", syntax: "Check the CSV quoting or line endings.",
      grossError: "Gross must be between −1,000,000,000 and 1,000,000,000 with up to two decimal places.",
      feesError: "Fees must be between 0 and 1,000,000,000 with up to two decimal places.",
      kept: "Use 1 or 0 for kept.", tradeId: "Enter a trade ID without leading or trailing whitespace.",
      duplicateId: "The trade ID appears more than once in this file.", fileRead: "Read failed. Select a UTF-8 CSV.",
      unknown: "The comparison could not run. Reload the page and try again."
    },
    ko: {
      skip: "비교로 건너뛰기", back: "← 거래 원장 검토", title: "두 백테스트 비교",
      intro: "거래 ID를 맞춰 어떤 거래에서 순손익 차이가 생겼는지 살펴봅니다. 두 CSV 모두 이 탭에서 처리합니다.",
      format: "CSV 형식과 예제 파일",
      guide: "두 원장의 통화를 맞추고 거래를 청산 순서로 적으세요. UTF-8 파일 하나당 최대 1MB, 거래 10,000건까지 읽습니다.",
      idField: "원장 안에서는 행마다 고유한 ID를 씁니다. 두 원장에서 같은 거래에는 같은 ID를 쓰세요.",
      grossField: "수수료 차감 전 손익. 소수점 아래 두 자리까지 입력합니다.",
      feesField: "거래에 든 총수수료. 0 이상입니다.",
      keptField: "선택 열입니다. 1이면 거래를 포함하고 0이면 제외합니다. 열을 생략하면 모든 거래를 포함합니다.",
      baseDownload: "기준 CSV", candDownload: "수정 CSV", baseline: "기준 원장", candidate: "수정 원장",
      file: "CSV 파일 선택", paste: "또는 CSV 붙여넣기", compare: "두 원장 비교", sample: "예제로 비교", clear: "지우기",
      netChange: "순손익 변화", direction: "수정 원장의 순손익에서 기준 원장의 순손익을 뺀 값입니다.",
      attribution: "차이가 생긴 거래", measure: "항목", group: "구분", count: "거래 수", impact: "손익 기여",
      added: "추가", removed: "제외", matched: "공통",
      attrNote: "추가 거래는 수정 원장의 순손익을 더하고, 제외 거래는 기준 원장의 순손익을 뺍니다. 공통 거래는 두 원장의 차액을 반영합니다.",
      summary: "원장별 집계", winRate: "승률", gross: "수수료 차감 전 손익", fees: "수수료", net: "순손익", drawdown: "최대 낙폭",
      ddNote: "최대 낙폭은 각 원장의 누적 순손익을 0에서 시작해 청산 순서대로 계산합니다.",
      contributors: "개별 거래 살펴보기",
      contributorCount: (shown, total) => "손익 차이가 있는 " + total + "건 중 차액의 절댓값이 큰 순서로 " + shown + "건을 표시합니다.",
      noChanges: "순손익 차이가 있는 거래가 없습니다.",
      report: "리포트 다운로드 (.md)", reportNote: "리포트에는 집계 수치만 담깁니다.", feedback: "의견 보내기",
      reading: "파일 읽는 중…", ready: "CSV를 불러왔습니다.", line: n => n + "행.",
      tooLarge: "파일은 1MB 이하, 붙여넣는 텍스트는 100만 자 이하로 줄여 주세요.",
      tooMany: "원장당 거래 10,000건까지 입력해 주세요.", empty: "열 이름을 입력하세요. 열 이름만 있으면 거래 0건으로 계산합니다.",
      header: "열 이름에 trade_id, gross, fees를 포함하고 빈칸이나 중복된 이름이 있는지 확인하세요.",
      shape: "행의 열 개수를 확인하세요.", syntax: "CSV의 따옴표와 줄바꿈을 확인하세요.",
      grossError: "수수료 차감 전 손익은 −10억부터 10억까지 소수점 아래 두 자리 이내로 입력하세요.",
      feesError: "수수료는 0부터 10억까지 소수점 아래 두 자리 이내로 입력하세요.",
      kept: "kept에는 1 또는 0을 입력하세요.", tradeId: "앞뒤 공백 없이 거래 ID를 입력하세요.",
      duplicateId: "같은 원장에서 거래 ID가 중복됩니다.", fileRead: "파일을 읽지 못했습니다. UTF-8 CSV를 선택하세요.",
      unknown: "비교를 실행하지 못했습니다. 페이지를 다시 열고 시도하세요."
    }
  };

  const samples = {
    baseline: "trade_id,gross,fees\nA,11,1\nB,21,1\nC,-4,1\nD,5,1\n",
    candidate: "trade_id,gross,fees\nA,10,3\nC,-4,1\nD,5,1\nE,9,1\n"
  };
  const get = id => document.getElementById(id);
  const sides = ["baseline", "candidate"];
  const inputs = Object.fromEntries(sides.map(side => [side, {
    file: get(side + "-file"), text: get(side + "-text"), status: "", revision: 0, failure: null
  }]));
  const results = get("compare-results");
  const report = get("compare-report");
  const details = get("compare-contributors");
  let language, terms, result, reportUrl, failure;

  function messages() {
    const problem = inputs.baseline.failure ?? inputs.candidate.failure ?? failure;
    const messageKey = { gross: "grossError", fees: "feesError" }[problem?.code] ?? problem?.code;
    const prefix = problem?.side ? terms[problem.side] + " · " : "";
    const line = problem?.line ? terms.line(problem.line) + " " : "";
    get("compare-error").textContent = problem ? prefix + line + (terms[messageKey] ?? terms.unknown) : "";
    for (const side of sides) {
      const input = inputs[side];
      get(side + "-status").textContent = terms[input.status] ?? "";
      if (problem?.side === side) input.text.setAttribute("aria-invalid", "true");
      else input.text.removeAttribute("aria-invalid");
    }
    get("compare-submit").disabled = sides.some(side => inputs[side].status === "reading");
  }

  function row(tableBody, label, ...values) {
    const tr = tableBody.insertRow();
    const th = document.createElement("th");
    th.scope = "row";
    th.textContent = label;
    tr.append(th);
    for (const value of values) tr.insertCell().textContent = value;
    return tr;
  }

  function renderResult() {
    results.hidden = !result;
    const totals = get("totals-rows");
    const attribution = get("attr-rows");
    const contributors = get("contributor-rows");
    totals.replaceChildren();
    attribution.replaceChildren();
    contributors.replaceChildren();
    get("contributor-count").textContent = "";
    const delta = results.querySelector("[data-net-delta]");
    delta.textContent = "";
    if (reportUrl) URL.revokeObjectURL(reportUrl);
    reportUrl = null;
    report.removeAttribute("href");
    if (!result) {
      details.open = false;
      return;
    }
    const amount = new Intl.NumberFormat(language, {minimumFractionDigits: 2, maximumFractionDigits: 2});
    const percent = new Intl.NumberFormat(language, {style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1});
    const money = n => amount.format(n / 100);
    const signed = n => (n > 0 ? "+" : "") + money(n);
    const winRate = run => run.count ? percent.format(run.wins / run.count) : "—";
    delta.textContent = signed(result.netDelta);
    for (const key of ["added", "removed", "matched"]) {
      const group = result.attribution[key];
      row(attribution, terms[key], group.count.toLocaleString(language), signed(group.impact)).dataset.kind = key;
    }
    for (const key of ["count", "winRate", "gross", "fees", "net", "drawdown"]) {
      const values = sides.map(side => {
        const run = result[side];
        if (key === "count") return run.count.toLocaleString(language);
        if (key === "winRate") return winRate(run);
        return money(run[key]);
      });
      row(totals, terms[key], ...values).dataset.metric = key;
    }
    const top = result.trades.slice(0, 10);
    get("contributor-count").textContent = top.length ? terms.contributorCount(top.length, result.trades.length) : terms.noChanges;
    get("contributor-table").hidden = !top.length;
    for (const trade of top) row(contributors, trade.id, terms[trade.kind], signed(trade.impact));
    const markdown = globalThis.LEDGER_REPORT.compareMarkdown(result, language);
    reportUrl = URL.createObjectURL(new Blob([markdown], {type: "text/markdown;charset=utf-8"}));
    report.href = reportUrl;
  }

  function invalidate() {
    result = null;
    failure = null;
    renderResult();
    messages();
  }

  function compare(focusResult = true) {
    failure = null;
    result = null;
    if (!sides.some(side => inputs[side].failure || inputs[side].status === "reading")) {
      try {
        result = globalThis.LEDGER_AUDIT.compareRuns(inputs.baseline.text.value, inputs.candidate.text.value, {includeTrades: true});
      } catch (error) {
        failure = error;
      }
    }
    renderResult();
    messages();
    if (focusResult) {
      if (result) get("result-title").focus();
      else if (failure?.side) inputs[failure.side].text.focus();
    }
  }

  function setBoth(values) {
    for (const side of sides) {
      const input = inputs[side];
      input.revision++;
      input.status = "";
      input.failure = null;
      input.file.value = "";
      input.text.value = values[side];
    }
    invalidate();
  }

  async function loadFile(side) {
    const input = inputs[side];
    const file = input.file.files[0];
    if (!file) return;
    const revision = ++input.revision;
    input.text.value = "";
    input.failure = null;
    input.status = "reading";
    invalidate();
    if (file.size > 1_000_000) {
      input.failure = {code: "tooLarge", side};
    } else {
      try {
        const bytes = await file.arrayBuffer();
        if (revision !== input.revision) return;
        input.text.value = new TextDecoder("utf-8", {fatal: true}).decode(bytes);
      } catch {
        if (revision !== input.revision) return;
        input.failure = {code: "fileRead", side};
      }
    }
    if (input.failure) input.file.value = "";
    input.status = input.failure ? "" : "ready";
    messages();
  }

  function setLanguage(next) {
    language = next;
    terms = copy[language];
    document.documentElement.lang = language;
    document.title = terms.title + " · Backtest Review Lab";
    get("compare-languages").setAttribute("aria-label", language === "ko" ? "언어" : "Language");
    get("compare-home").href = "index.html?lang=" + language;
    get("compare-back").href = "ledger.html?lang=" + language;
    get("contributor-table").setAttribute("aria-label", terms.contributors);
    for (const node of document.querySelectorAll("[data-label]")) node.textContent = terms[node.dataset.label];
    for (const link of document.querySelectorAll("[data-language]")) {
      if (link.dataset.language === language) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    messages();
    renderResult();
  }

  for (const side of sides) {
    const input = inputs[side];
    input.file.addEventListener("change", () => loadFile(side));
    input.text.addEventListener("input", () => {
      input.revision++;
      input.file.value = "";
      input.failure = null;
      input.status = "";
      invalidate();
    });
  }
  get("compare-form").addEventListener("submit", event => {
    event.preventDefault();
    compare();
  });
  get("compare-sample").addEventListener("click", () => {
    setBoth(samples);
    compare();
  });
  get("compare-clear").addEventListener("click", () => {
    setBoth({baseline: "", candidate: ""});
    inputs.baseline.text.focus();
  });
  const fromUrl = () => new URLSearchParams(location.hash.startsWith("#?") ? location.hash.slice(2) : location.search).get("lang") === "ko" ? "ko" : "en";
  for (const link of document.querySelectorAll("[data-language]")) {
    link.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const next = link.dataset.language;
      if (language === next) return;
      history.pushState(null, "", (location.protocol === "file:" ? "#?lang=" : "?lang=") + next);
      setLanguage(next);
    });
  }
  window.addEventListener("popstate", () => setLanguage(fromUrl()));
  setLanguage(fromUrl());
  if (new URLSearchParams(location.search).get("example") === "1") {
    setBoth(samples);
    compare(false);
  }
})();
