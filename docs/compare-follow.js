(() => {
  "use strict";

  const labels = {
    en: {
      pin: "Pin these trades", back: "Back to pinned trades", title: "Pinned decline", unpin: "Unpin",
      baseline: "Baseline", previous: "Previous", candidate: "Candidate", target: "Compare the pinned IDs with",
      caption: n => "Net change for " + n + (n === "1" ? " pinned trade" : " pinned trades"),
      matched: n => "Change on matched IDs (" + n + ")",
      missing: n => "Effect of absent IDs (" + n + ")",
      other: "Other trades", total: "Whole-run net change", depth: "Max drawdown",
      none: "No IDs match. Check the ID columns. The change comes entirely from trades missing in the other run.",
      scope: "Only IDs after the peak through the low are pinned. Shares and reports still compare the candidate with the baseline.",
      replace: "Compare another candidate", selected: "Pinned trades", outside: "Other changes", change: "Change",
      absent: "Absent", search: "Search ID · case-sensitive", noChanges: "No net changes outside the selection.",
      noMatches: "No matching trades.", prev: "Previous page", next: "Next page",
      help: "Select a trade amount to see it on the chart. Absent means the ID isn’t among included trades. Only the difference calculation treats it as zero.",
      local: "The pin stays in this tab while the source run is available.",
      keep: "Replace current and keep pin",
      keepNote: "This replaces the current file and keeps the pinned previous file for undo.",
      revisions: "Net change between revisions"
    },
    ko: {
      pin: "이 구간 거래 고정", back: "고정한 거래로 돌아가기", title: "고정한 하락 구간", unpin: "고정 해제",
      baseline: "기준 원장", previous: "이전 수정본", candidate: "수정 원장", target: "고정한 거래와 비교할 원장",
      caption: n => "고정한 " + n + "건의 순손익 변화",
      matched: n => "공통 거래 " + n + "건의 손익 변화",
      missing: n => "미포함 " + n + "건의 영향",
      other: "그 외 거래 변화", total: "전체 순손익 변화", depth: "최대 낙폭",
      none: "일치하는 ID가 없습니다. ID 열을 확인하세요. 고정한 거래의 변화는 모두 미포함으로 생긴 차이입니다.",
      scope: "고점 다음부터 저점까지의 거래 ID를 고정합니다. 공유와 보고서에는 기준 원장과 수정 원장의 전체 비교가 담깁니다.",
      replace: "수정 파일 바꿔 비교", selected: "고정 거래", outside: "그 외 변화", change: "변화",
      absent: "미포함", search: "ID 검색 · 대소문자 구분", noChanges: "고정한 거래 외에는 순손익 변화가 없습니다.",
      noMatches: "일치하는 거래가 없습니다.", prev: "이전 페이지", next: "다음 페이지",
      help: "금액을 누르면 차트로 이동합니다. 미포함은 해당 원장의 포함 거래에 ID가 없다는 뜻입니다. 차이를 계산할 때만 0으로 봅니다.",
      local: "고정은 현재 탭에 해당 원장이 남아 있을 때만 유지됩니다.",
      keep: "고정 유지하고 수정 파일 교체",
      keepNote: "현재 파일을 교체합니다. 되돌리면 고정한 이전 수정본이 열립니다.",
      revisions: "수정본 간 순손익 변화"
    }
  };
  const get = id => document.getElementById("follow-" + id);
  const review = get("review"), target = get("target"), search = get("search");
  const chart = globalThis.COMPARE_DRAWDOWN;
  const shortlist = globalThis.COMPARE_SHORTLIST;
  const sides = ["baseline", "previous", "candidate"];
  const pageSize = 6;
  let runs, terms, language, amount, count, demo, replaceable;
  let pinned, comparison, view = "selected", offset = 0;
  const money = cents => amount.format(cents / 100);
  const signed = cents => (cents > 0 ? "+" : "") + money(cents);
  const number = value => count.format(value);
  const text = (id, value) => { get(id).textContent = value; };

  function resetTable() {
    search.value = "";
    offset = 0;
    view = "selected";
  }

  function hide() {
    shortlist.hide();
    comparison = null;
    review.hidden = get("back").hidden = true;
    delete review.dataset.source;
    delete review.dataset.target;
    resetTable();
    for (const id of ["rows", "target", "source-chart", "from", "to", "subtotals", "caption", "impact", "matched",
      "missing", "matched-impact", "missing-impact", "outside-impact", "total-impact", "depths", "count", "selected", "outside"]) {
      get(id).replaceChildren();
    }
  }

  function clear() {
    pinned = null;
    shortlist.clear();
    hide();
  }

  function retain(keys) {
    if (pinned && !keys.includes(pinned.key)) clear();
  }

  function focusReview() {
    get("title").focus({preventScroll: true});
    review.scrollIntoView({block: "start"});
  }

  function pin(source, period) {
    if (!period || !runs?.[source]) return;
    if (pinned?.key !== runs[source].key || pinned.peak !== period.peak) shortlist.clear();
    // The marker holds no file, amounts or trade IDs. Only live ledger snapshots own those.
    pinned = {key: runs[source].key, source, peak: period.peak, target: source === "candidate" ? "baseline" : "candidate"};
    resetTable();
    refresh();
    focusReview();
  }

  function addValue(row, side, index, value) {
    const cell = row.insertCell();
    if (index === null) {
      cell.textContent = terms.absent;
      cell.className = "fine";
      return;
    }
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.side = side;
    button.dataset.index = index;
    button.textContent = signed(value);
    button.setAttribute("aria-label", terms[side] + " #" + number(index) + " · " + signed(value));
    button.addEventListener("click", () => chart.inspect(side, index));
    cell.append(button);
  }

  function renderTable() {
    const {rows, outside} = comparison;
    const selected = view === "selected";
    get("selected").setAttribute("aria-pressed", String(selected));
    get("outside").setAttribute("aria-pressed", String(!selected));
    const all = selected ? rows : outside;
    const filtered = search.value ? all.filter(row => row.id.includes(search.value)) : all;
    const size = filtered.length;
    const end = Math.min(offset + pageSize, size);
    get("controls").hidden = all.length <= pageSize;
    get("prev").disabled = offset === 0;
    get("next").disabled = end >= size;
    text("count", size ? number(offset + 1) + "–" + number(end) + " / " + number(size) : "");
    text("empty", search.value ? terms.noMatches : terms.noChanges);
    get("empty").hidden = size > 0;
    get("table").hidden = size === 0;
    const body = get("rows");
    body.replaceChildren();
    for (const entry of filtered.slice(offset, end)) {
      const row = body.insertRow();
      const id = document.createElement("th");
      id.scope = "row";
      id.dir = "auto";
      id.textContent = entry.id;
      row.append(id);
      addValue(row, pinned.source, entry.beforeIndex, entry.before);
      addValue(row, pinned.target, entry.afterIndex, entry.after);
      row.insertCell().textContent = signed(entry.impact);
    }
  }

  function refresh() {
    const from = pinned.source, to = pinned.target;
    const source = runs[from], other = runs[to];
    const period = source.path.periods.find(item => item.peak === pinned.peak);
    if (!period) return clear();
    comparison = globalThis.LEDGER_AUDIT.compareDecline(source.path, period, other.path);
    const info = comparison;
    review.dataset.source = from;
    review.dataset.target = to;
    review.hidden = get("back").hidden = false;
    text("source-chart", terms[from] + " #" + number(period.peak + 1) + "–" + number(period.trough));
    text("from", source.name);
    text("to", other.name);
    const choices = sides.filter(side => runs[side] && side !== from);
    target.replaceChildren(...choices.map(side => new Option(terms[side], side)));
    target.value = to;
    target.hidden = choices.length < 2;
    get("target-name").hidden = !target.hidden;
    text("target-name", terms[to]);
    text("caption", terms.caption(number(info.rows.length)));
    text("subtotals", signed(info.selectedBefore) + " → " + (info.matchedCount ? signed(info.selectedAfter) : "—"));
    text("impact", info.matchedCount ? signed(info.impact) : "—");
    get("warning").hidden = info.matchedCount !== 0;
    text("matched", terms.matched(number(info.matchedCount)));
    text("missing", terms.missing(number(info.missingCount)));
    text("matched-impact", info.matchedCount ? signed(info.matchedImpact) : "—");
    text("missing-impact", signed(info.missingImpact));
    text("outside-impact", signed(info.outsideImpact));
    text("total", from !== "baseline" && to !== "baseline" ? terms.revisions : terms.total);
    text("total-impact", signed(info.totalImpact));
    text("depths", money(source.depth) + " → " + money(other.depth));
    text("selected", terms.selected + " " + number(info.rows.length));
    text("outside", terms.outside + " " + number(info.outside.length));
    text("before", terms[from]);
    text("after", terms[to]);
    text("help", terms.help + " " + terms.local);
    text("replace", from === "previous" ? terms.keep : terms.replace);
    get("keep-note").hidden = demo || from !== "previous" || !replaceable;
    text("keep-note", get("keep-note").hidden ? "" : terms.keepNote);
    get("start-own").hidden = !demo;
    get("replace").hidden = demo || (from !== "baseline" && !replaceable);
    renderTable();
    shortlist.render(other, info, language, amount, demo, to === "candidate", terms[to]);
  }

  function render(next, lang, format, canReplace, practice) {
    runs = next;
    language = lang;
    terms = labels[language];
    amount = format;
    count = new Intl.NumberFormat(language);
    replaceable = canReplace;
    demo = practice;
    for (const id of ["pin", "back", "title", "unpin", "other", "total", "depth", "scope", "replace", "change"]) text(id, terms[id]);
    text("warning", terms.none);
    target.setAttribute("aria-label", terms.target);
    search.setAttribute("aria-label", terms.search);
    search.placeholder = terms.search;
    for (const id of ["prev", "next"]) get(id).setAttribute("aria-label", terms[id]);
    if (!runs && pinned && pinned.source !== "candidate") pinned.target = "candidate";
    if (!runs || !pinned) return hide();
    const source = sides.find(side => runs[side]?.key === pinned.key);
    if (!source) return clear();
    // Replacing moves the inspected candidate into the previous slot. Restoring
    // it swaps both slots while the comparison still runs in its original direction.
    if (source !== pinned.source) {
      pinned.source = source;
      pinned.target = source === "previous" ? "candidate" : runs.previous ? "previous" : "baseline";
      resetTable();
    }
    if (!runs[pinned.target]) {
      pinned.target = source === "candidate" ? "baseline" : "candidate";
      resetTable();
    }
    refresh();
  }

  get("pin").addEventListener("click", () => {
    const {side, period} = chart.selection();
    pin(side, period);
  });
  get("back").addEventListener("click", focusReview);
  get("unpin").addEventListener("click", () => {
    clear();
    document.getElementById("result-title").focus();
  });
  get("source-chart").addEventListener("click", () => {
    const period = runs[pinned.source].path.periods.find(item => item.peak === pinned.peak);
    chart.inspect(pinned.source, period.trough, true);
  });
  target.addEventListener("change", () => {
    pinned.target = target.value;
    resetTable();
    refresh();
  });
  for (const name of ["selected", "outside"]) get(name).addEventListener("click", () => {
    resetTable();
    view = name;
    renderTable();
  });
  search.addEventListener("input", () => {
    offset = 0;
    renderTable();
  });
  for (const [id, direction] of [["prev", -1], ["next", 1]]) get(id).addEventListener("click", () => {
    offset += direction * pageSize;
    renderTable();
  });

  function evaluate(text, layout) {
    const source = runs[pinned.source].path;
    const period = source.periods.find(item => item.peak === pinned.peak);
    return globalThis.LEDGER_AUDIT.evaluateRevision(source, period, text, {template: runs.candidate.columns, layout});
  }

  globalThis.COMPARE_FOLLOW = {render, pin, clear, retain, evaluate};
})();
