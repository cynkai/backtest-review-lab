(() => {
  "use strict";

  const limit = 6;
  const labels = {
    ko: {
      save: "비교 목록에 추가", savedAs: n => n + "번에 추가됨", jump: n => "목록 보기 (" + n + ")",
      title: "수정본 비교 목록", back: "고정 거래로 돌아가기", label: "저장한 비교",
      current: "현재", source: "고정 구간", metric: "항목", saved: "저장", live: "현재", diff: "차이",
      coverage: "일치 ID", impact: "고정 구간", matched: "공통 거래", missing: "미포함 영향",
      outside: "그 외 거래", total: "전체 손익", depth: "최대 낙폭",
      guide: "손익은 고정한 원장 대비 변화입니다. 차이는 현재 값에서 저장한 값을 뺀 수치로, 최대 낙폭의 차이가 음수면 낙폭이 줄었습니다.",
      partial: (a, b) => "고정 거래 중 빠진 건수는 저장본 " + a + "건, 현재 " + b + "건입니다. 두 원장에서 일치한 ID가 서로 다를 수 있습니다.",
      share: "기준 원장과 비교한 결과 공유하기",
      none: "고정한 ID가 하나도 없습니다. ID 열을 확인하세요.",
      next: "현재 결과입니다. 비교할 원장을 바꾸면 이 결과와의 차이가 표시됩니다.",
      remove: "선택 삭제", clear: "목록 비우기",
      full: "6개를 모두 채웠습니다. 목록에서 하나를 삭제하면 추가할 수 있습니다.",
      hint: "파일을 바꾸기 전에 이 탭에 결과를 최대 6개까지 남길 수 있습니다.",
      ready: "비교할 원장을 바꾸면 목록에서 차이를 볼 수 있습니다.",
      preview: (n, net, depth) => n + "번 대비 전체 손익 " + net + " · 최대 낙폭 " + depth,
      private: "목록에는 파일명과 요약 수치만 남습니다. 공유와 보고서에서는 제외됩니다. 고정 구간을 바꾸거나 해제하면 지워지며 새로고침해도 사라집니다."
    },
    en: {
      save: "Save comparison", savedAs: n => "Saved as #" + n, jump: n => "View list (" + n + ")",
      title: "Saved comparisons", back: "Back to pinned trades", label: "Saved result",
      current: "Current", source: "Pinned decline", metric: "Measure", saved: "Saved", live: "Current", diff: "Diff.",
      coverage: "IDs matched", impact: "Pinned", matched: "Matched", missing: "Absent", outside: "Other trades",
      total: "Total net", depth: "Max drawdown",
      guide: "P&L changes use the pinned run as the reference. Diff. is current minus saved. A smaller maximum drawdown means a shallower loss.",
      partial: (a, b) => "Absent pinned trades · " + a + " saved, " + b + " current. Each run may match a different set of IDs.",
      share: "Preview sharing current vs. baseline",
      none: "No pinned IDs match. Check the ID columns.",
      next: "This is the current result. Change the other run to see how it compares.",
      remove: "Remove selected", clear: "Clear list",
      full: "All six slots are full. Remove a saved result to add another.",
      hint: "Save before replacing a file. Compare up to six results in this tab.",
      ready: "Change the other run to see the difference in the list.",
      preview: (n, net, depth) => "vs. #" + n + " · Net " + net + " · Max drawdown " + depth,
      private: "Only names and summary numbers stay in this list. Shares and reports omit the list. Changing or removing the pin or reloading clears it."
    }
  };
  const get = id => document.getElementById("shortlist-" + id);
  const panel = get("panel"), picker = get("picker"), add = get("save");
  const saved = [];
  let live, selected, terms, language, format;
  let sequence = 0;
  const money = value => format.format(value / 100);
  const signed = value => (value > 0 ? "+" : "") + money(value);
  const name = item => item.names?.[language] ?? item.name;
  const text = (id, value) => { get(id).textContent = value; };

  function emptyPanel() {
    panel.hidden = get("jump").hidden = true;
    for (const id of ["rows", "picker", "current", "source", "warning", "jump"]) get(id).replaceChildren();
    delete get("table").dataset.width;
  }

  function hide() {
    live = null;
    emptyPanel();
    add.disabled = true;
    text("save", "");
    text("status", "");
  }

  function clear() {
    saved.length = 0;
    sequence = 0;
    selected = null;
    hide();
  }

  function renderTable() {
    const body = get("rows");
    body.replaceChildren();
    const same = selected.key === live.key;
    get("next").hidden = !same;
    get("table").hidden = get("guide").hidden = same;
    get("warning").hidden = same || (!selected.absent && !live.absent);
    text("warning", get("warning").hidden ? "" : live.coverage ? terms.partial(selected.absent, live.absent) : terms.none);
    if (same) return;

    let longest = 0;
    for (const field of ["coverage", "impact", "matched", "missing", "outside", "total", "depth"]) {
      const row = body.insertRow();
      row.dataset.metric = field;
      const header = document.createElement("th");
      header.scope = "row";
      header.textContent = terms[field];
      row.append(header);
      const counts = field === "coverage";
      const display = counts ? n => n + "/" + (live.coverage + live.absent) : field === "depth" ? money : signed;
      const unavailable = !live.coverage && (field === "impact" || field === "matched");
      const diff = live[field] - selected[field];
      const difference = counts ? (diff > 0 ? "+" : "") + diff : signed(diff);
      const cells = {
        saved: display(selected[field]), live: unavailable ? "—" : display(live[field]),
        diff: unavailable ? "—" : difference
      };
      for (const [column, value] of Object.entries(cells)) {
        const cell = row.insertCell();
        cell.dataset.column = terms[column];
        cell.textContent = value;
        longest = Math.max(longest, value.length);
      }
    }
    get("table").dataset.width = longest > 13 ? "long" : longest > 7 ? "medium" : "short";
  }

  function refresh() {
    const existing = saved.find(item => item.key === live.key);
    add.disabled = !!existing || !live.coverage || saved.length >= limit;
    text("save", existing ? terms.savedAs(existing.number) : terms.save);
    let status = terms.hint;
    if (!live.coverage) status = terms.none;
    else if (!existing && saved.length >= limit) status = terms.full;
    else if (selected && selected !== existing) {
      status = terms.preview(selected.number, signed(live.total - selected.total), signed(live.depth - selected.depth));
    } else if (existing) status = terms.ready;
    text("status", status);
    if (!saved.length) return emptyPanel();
    text("jump", terms.jump(saved.length));
    panel.hidden = get("jump").hidden = false;
    picker.replaceChildren(...saved.map(item => new Option("#" + item.number + " · " + name(item), item.number)));
    picker.value = String(selected.number);
    text("current", terms.current + " · " + name(live));
    text("source", terms.source + " · " + document.getElementById("follow-from").textContent + " · "
      + document.getElementById("follow-source-chart").textContent);
    get("clear").hidden = saved.length < 2;
    renderTable();
  }

  function render(other, info, lang, amount, practice) {
    language = lang;
    format = amount;
    terms = labels[lang];
    for (const key of ["title", "label", "metric", "back", "saved", "live", "diff", "guide", "next", "remove", "clear", "private", "share"]) {
      text(key, terms[key]);
    }
    get("start-own").hidden = !practice;
    // Copy only display names, an opaque identity token and scalar summaries.
    // Neither a file nor the paths and trade rows needed to compute these may survive here.
    live = {
      key: other.key, name: other.name, names: other.names, coverage: info.matchedCount, absent: info.missingCount,
      impact: info.impact, matched: info.matchedImpact, missing: info.missingImpact,
      outside: info.outsideImpact, total: info.totalImpact, depth: other.depth
    };
    refresh();
  }

  function save() {
    if (!live || add.disabled) return;
    const entry = {...live, number: ++sequence};
    saved.push(entry);
    selected ??= entry;
    refresh();
  }

  function remove(all) {
    if (!selected) return;
    const index = saved.indexOf(selected);
    if (all) saved.length = 0;
    else saved.splice(index, 1);
    selected = saved[index] ?? saved.at(-1);
    refresh();
    (selected ? picker : add.disabled ? document.getElementById("follow-title") : add).focus();
  }

  add.addEventListener("click", () => {
    save();
    get("jump").focus({preventScroll: true});
  });
  picker.addEventListener("change", () => {
    selected = saved[picker.selectedIndex];
    refresh();
  });
  get("jump").addEventListener("click", () => {
    get("title").focus({preventScroll: true});
    panel.scrollIntoView({block: "start"});
  });
  get("back").addEventListener("click", () => document.getElementById("follow-back").click());
  get("share").addEventListener("click", () => globalThis.COMPARE_SHARE.open());
  get("remove").addEventListener("click", () => remove(false));
  get("clear").addEventListener("click", () => remove(true));

  globalThis.COMPARE_SHORTLIST = {render, save, hide, clear};
})();
