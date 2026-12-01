(() => {
  "use strict";
  const copy = {
    en: {
      heading: "Backtest comparison", intro: "Shared aggregate results, without individual trade records.",
      delta: "Net change", deltaNote: "Revised ledger minus baseline, after fees.", baseline: "Baseline ledger", candidate: "Revised ledger", net: "Net P&L", count: "Trades",
      directionIntro: "The sender hid the amounts. This link shows the direction of the net P&L change and the trade counts.", directionNote: "Revised net P&L compared with baseline, after fees.",
      up: "Increased", down: "Decreased", flat: "Unchanged", groupCounts: "Trades by group",
      groups: "Where the difference appears", groupsNote: "Added trades contribute their net P&L. Removing a trade subtracts its baseline net P&L, so removing a loss increases the total. Matched trades contribute the change in their net P&L. These figures do not establish what caused the change.",
      provenance: "These are sender-provided totals, not independently verified results. Anyone with this link can view them.",
      startNote: "Choose two CSV or TSV files on your device. Comparison runs in your browser without uploading your files.", own: "Compare my files", about: "About the lab",
      directionStartNote: "Compare two CSV or TSV files in your browser without uploading them. Your shared result will hide amounts by default.",
      counting: "Monthly counts cover link opens, own-file comparisons and opens of results shared by those recipients. Trades and amounts stay out of the count.", optOut: "Exclude this browser", excluded: "This browser is excluded from future counts.",
      missingTitle: "Open a shared result link", missing: "Ask the sender for the complete link, or compare your own files.", invalidTitle: "This result link cannot be opened", invalid: "The link may be incomplete or use an unsupported format. Ask the sender to create a new link. You can still compare your own files.",
      currency: "Currency", noCurrency: "Currency not specified by the sender. Amounts use the source files’ units.", added: "Added trades", removed: "Removed trades", matched: "Matched trades", skip: "Skip to comparison", summary: "Shared comparison totals"
    },
    ko: {
      heading: "백테스트 비교 결과", intro: "개별 거래 내역 없이 집계 결과만 공유했습니다.",
      delta: "순손익 변화", deltaNote: "수수료 차감 후, 수정 원장에서 기준 원장을 뺀 값입니다.", baseline: "기준 원장", candidate: "수정 원장", net: "순손익", count: "거래 수",
      directionIntro: "보낸 사람이 금액을 숨기고 순손익 변화 방향과 거래 수를 공유했습니다.", directionNote: "기준 원장과 비교한 수정 원장의 수수료 차감 후 순손익입니다.",
      up: "증가", down: "감소", flat: "변동 없음", groupCounts: "그룹별 거래 수",
      groups: "차이가 나타난 거래 그룹", groupsNote: "추가 거래는 순손익을 더하고, 제외 거래는 기준 원장의 순손익을 뺍니다. 손실 거래를 제외하면 그만큼 합계가 늘어납니다. 공통 거래는 두 원장의 순손익 차이를 반영합니다. 이 값은 그룹별 기여분으로, 변화의 원인을 입증하지는 않습니다.",
      provenance: "보낸 사람이 제공한 집계값으로, 별도로 검증된 결과는 아닙니다. 링크를 가진 누구나 볼 수 있습니다.",
      startNote: "기기에 있는 CSV 또는 TSV 파일 두 개를 선택하세요. 파일 업로드 없이 브라우저에서 비교합니다.", own: "내 파일로 비교하기", about: "프로젝트 소개",
      directionStartNote: "CSV 또는 TSV 파일 두 개를 업로드 없이 브라우저에서 비교하세요. 내 결과를 공유할 때도 기본으로 금액을 숨깁니다.",
      counting: "링크 열람, 자기 파일 비교 완료, 그 결과를 재공유한 링크의 열람을 브라우저별로 월 1회씩 셉니다. 거래 내역과 금액은 집계에 보내지 않습니다.", optOut: "집계에서 제외", excluded: "이 브라우저의 이후 활동은 집계에서 제외됩니다.",
      missingTitle: "공유받은 결과 링크를 열어 주세요", missing: "보낸 사람에게 전체 링크를 요청하거나, 내 파일로 비교해 보세요.", invalidTitle: "이 결과 링크를 열 수 없습니다", invalid: "링크가 잘렸거나 지원하지 않는 형식일 수 있습니다. 보낸 사람에게 새 링크를 요청해 주세요. 내 파일 비교는 바로 시작할 수 있습니다.",
      currency: "통화", noCurrency: "보낸 사람이 통화를 지정하지 않았습니다. 금액은 원본 파일의 단위를 따릅니다.", added: "추가된 거래", removed: "제외된 거래", matched: "공통 거래", skip: "비교 결과로 건너뛰기", summary: "공유된 비교 집계"
    }
  };
  const $ = id => document.getElementById(id);
  const ownFileLinks = [$("result-own-files"), $("result-own-files-bottom")];
  const kakaoLink = () => new URLSearchParams(location.search).get("via") === "kakao";
  const languageQuery = lang => {
    const params = new URLSearchParams(location.search);
    const query = new URLSearchParams({lang});
    if (kakaoLink()) {
      query.set("via", "kakao");
      if (params.get("relay") === "1") query.set("relay", "1");
    }
    return "?" + query;
  };
  const language = () => {
    if (location.protocol === "file:" && history.state?.resultLanguage) return history.state.resultLanguage;
    return new URLSearchParams(location.search).get("lang") === "ko" ? "ko" : "en";
  };
  const amount = (value, lang, signed = false) => {
    const absolute = Math.abs(value);
    const whole = Math.floor(absolute / 100).toLocaleString(lang === "ko" ? "ko-KR" : "en-US");
    const fraction = String(absolute % 100).padStart(2, "0");
    return `${value < 0 ? "−" : signed && value > 0 ? "+" : ""}${whole}.${fraction}`;
  };
  function recordVisibleResult() {
    if (document.visibilityState === "visible" && !document.prerendering && !$("result-counting").hidden && !globalThis.PILOT_METRICS.excluded()) {
      globalThis.PILOT_METRICS?.opened();
    }
  }
  function renderGroups(data, words, lang) {
    const countsOnly = data.mode === "direction";
    document.querySelector("[data-copy=groups]").textContent = countsOnly ? words.groupCounts : words.groups;
    document.querySelector("[data-copy=groupsNote]").hidden = countsOnly;
    for (const group of ["added", "removed", "matched"]) {
      const row = document.createElement("div");
      const label = document.createElement("dt");
      const value = document.createElement("dd");
      const { count, impact } = data.attribution[group];
      const n = count.toLocaleString(lang);
      const countText = lang === "ko" ? `${n}건` : `${n} ${count === 1 ? "trade" : "trades"}`;
      label.textContent = words[group];
      if (countsOnly) {
        value.textContent = countText;
      } else {
        const detail = document.createElement("span");
        detail.textContent = countText;
        label.append(detail);
        value.textContent = amount(impact, lang, true);
      }
      row.append(label, value);
      $("result-groups").append(row);
    }
    const note = globalThis.LEDGER_REPORT.idMatchNote(data, lang);
    $("result-id-note").textContent = note.join(" ");
    $("result-id-note").hidden = !note.length;
    $("result-attribution").hidden = false;
  }
  function render() {
    const lang = language();
    const words = copy[lang];
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-copy]").forEach(node => { node.textContent = words[node.dataset.copy]; });
    $("result-skip").textContent = words.skip;
    $("result-summary").setAttribute("aria-label", words.summary);
    for (const code of ["en", "ko"]) {
      const link = $("result-" + code);
      link.href = `?lang=${code}`;
      if (code === lang) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    $("result-home").href = $("result-about").href = `index.html?lang=${lang}`;
    for (const link of ownFileLinks) link.href = `compare.html?lang=${lang}`;
    $("result-own-files-bottom").hidden = true;
    $("result-counting").hidden = true;
    $("result-summary").hidden = true;
    document.querySelector("[data-copy=intro]").hidden = true;
    $("result-attribution").hidden = true;
    $("result-id-note").hidden = true;
    $("result-id-note").textContent = "";
    $("result-groups").replaceChildren();
    for (const id of ["delta-value", "baseline-net", "candidate-net", "baseline-count", "candidate-count", "currency"]) $("result-" + id).textContent = "";
    $("result-error").hidden = false;
    const missing = !location.hash;
    $("result-error-title").textContent = words[missing ? "missingTitle" : "invalidTitle"];
    $("result-error-copy").textContent = words[missing ? "missing" : "invalid"];
    if (missing) return;
    let data;
    try { data = globalThis.RESULT_LINK.decode(location.hash); } catch { return; }
    for (const code of ["en", "ko"]) $("result-" + code).href = languageQuery(code) + location.hash;
    const countsOnly = data.mode === "direction";
    $("result-summary").classList.toggle("result-direction", countsOnly);
    $("result-summary").classList.toggle("result-wide-amounts", !countsOnly && [data.netDelta, data.baseline.net, data.candidate.net].some(value => amount(value, lang, true).length > 16));
    for (const field of document.querySelectorAll("[data-exact]")) field.hidden = countsOnly;
    if (countsOnly) {
      for (const link of ownFileLinks) link.href += "&share=direction";
      document.querySelector("[data-copy=startNote]").textContent = words.directionStartNote;
      document.querySelector("[data-copy=intro]").textContent = words.directionIntro;
      document.querySelector("[data-copy=deltaNote]").textContent = words.directionNote;
      $("result-delta-value").textContent = words[data.direction];
    } else {
      $("result-delta-value").textContent = amount(data.netDelta, lang, true);
      $("result-currency").textContent = data.currency ? `${words.currency}: ${data.currency}` : words.noCurrency;
    }
    for (const run of ["baseline", "candidate"]) {
      if (!countsOnly) $("result-" + run + "-net").textContent = amount(data[run].net, lang);
      $("result-" + run + "-count").textContent = data[run].count.toLocaleString(lang === "ko" ? "ko-KR" : "en-US");
    }
    if (data.attribution) renderGroups(data, words, lang);
    $("result-error").hidden = true;
    $("result-summary").hidden = false;
    $("result-own-files-bottom").hidden = false;
    document.querySelector("[data-copy=intro]").hidden = false;
    if (kakaoLink() && location.protocol !== "file:" && globalThis.PILOT_METRICS) {
      const excluded = globalThis.PILOT_METRICS.excluded();
      $("result-counting-note").textContent = excluded ? words.excluded : words.counting;
      $("result-metrics-opt-out").hidden = excluded;
      $("result-counting").hidden = false;
      if (!excluded) {
        for (const link of ownFileLinks) link.href += "&from=kakao";
      }
    }
    recordVisibleResult();
  }
  function followOwnFiles(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!$("result-counting").hidden && !globalThis.PILOT_METRICS.excluded()) globalThis.PILOT_METRICS.follow();
  }
  for (const link of ownFileLinks) link.addEventListener("click", followOwnFiles);
  $("result-metrics-opt-out").addEventListener("click", () => {
    globalThis.PILOT_METRICS.optOut();
    render();
    $("result-own-files").focus({preventScroll:true});
  });
  for (const lang of ["en", "ko"]) $("result-" + lang).addEventListener("click", event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (language() === lang) return;
    if (location.protocol === "file:") history.pushState({ resultLanguage: lang }, "");
    else history.pushState(null, "", languageQuery(lang) + location.hash);
    render();
  });
  $("result-skip").addEventListener("click", event => {
    event.preventDefault();
    $("result-main").focus();
    $("result-main").scrollIntoView();
  });
  window.addEventListener("hashchange", render);
  window.addEventListener("popstate", render);
  document.addEventListener("visibilitychange", recordVisibleResult);
  document.addEventListener("prerenderingchange", recordVisibleResult);
  render();
})();
