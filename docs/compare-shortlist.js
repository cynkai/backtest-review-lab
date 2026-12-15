(() => {
  "use strict";

  const limit = 6;
  const labels = {
    ko: {
      save: "비교 목록에 추가", savedAs: n => n + "번에 추가됨", jump: n => "목록 보기 (" + n + ")",
      title: "수정본 비교 목록", back: "고정 거래로 돌아가기", label: "저장한 비교",
      current: "현재", source: "고정 구간", metric: "항목", saved: "저장", live: "현재", diff: "차이",
      right: "비교 대상", top: "전체 목록으로", pair: "두 저장본을 비교 중입니다. 차이는 두 번째 값에서 첫 번째 값을 뺀 수치입니다. 현재 원장과 공유 결과는 그대로입니다.",
      pairMissing: (a, b) => "고정 거래 중 첫 번째는 " + a + "건, 두 번째는 " + b + "건이 빠졌습니다. 일치한 ID가 서로 다를 수 있습니다.",
      coverage: "일치 ID", impact: "고정 구간", matched: "공통 거래", missing: "미포함 영향",
      outside: "그 외 거래", total: "전체 손익", depth: "최대 낙폭",
      guide: "손익은 고정한 원장 대비 변화입니다. 차이는 현재 값에서 저장한 값을 뺀 수치로, 최대 낙폭의 차이가 음수면 낙폭이 줄었습니다.",
      partial: (a, b) => "고정 거래 중 빠진 건수는 저장본 " + a + "건, 현재 " + b + "건입니다. 두 원장에서 일치한 ID가 서로 다를 수 있습니다.",
      share: "현재 수정본 공유 미리보기", scope: "공유 대상 · ",
      applyFirst: n => n + "번을 공유하려면 먼저 수정본으로 적용하세요.",
      none: "고정한 ID가 하나도 없습니다. ID 열을 확인하세요.",
      next: "현재 결과입니다. 비교할 원장을 바꾸면 이 결과와의 차이가 표시됩니다.",
      remove: "선택 삭제", clear: "목록 비우기",
      full: "6개를 모두 채웠습니다. 목록에서 하나를 삭제하면 추가할 수 있습니다.",
      hint: "파일을 바꾸기 전에 이 탭에 결과를 최대 6개까지 남길 수 있습니다.",
      ready: "비교할 원장을 바꾸면 목록에서 차이를 볼 수 있습니다.",
      preview: (n, net, depth) => n + "번 대비 전체 손익 " + net + " · 최대 낙폭 " + depth,
      private: "파일명, 요약 수치, 원본 확인값과 열 설정은 이 탭의 목록에만 남습니다. 공유와 보고서에서 제외되며 고정 구간을 바꾸거나 해제하면 지워집니다. 새로고침해도 사라집니다."
    },
    en: {
      save: "Save comparison", savedAs: n => "Saved as #" + n, jump: n => "View list (" + n + ")",
      title: "Saved comparisons", back: "Back to pinned trades", label: "Saved result",
      current: "Current", source: "Pinned decline", metric: "Measure", saved: "Saved", live: "Current", diff: "Diff.",
      right: "Compare with", top: "Back to overview", pair: "Comparing two saved results. Diff. is second minus first. The active run and share preview stay unchanged.",
      pairMissing: (a, b) => "Absent pinned trades · " + a + " in the first, " + b + " in the second. Matched IDs may differ.",
      coverage: "IDs matched", impact: "Pinned", matched: "Matched", missing: "Absent", outside: "Other trades",
      total: "Total net", depth: "Max drawdown",
      guide: "P&L changes use the pinned run as the reference. Diff. is current minus saved. A smaller maximum drawdown means a shallower loss.",
      partial: (a, b) => "Absent pinned trades · " + a + " saved, " + b + " current. Each run may match a different set of IDs.",
      share: "Preview current vs. baseline", scope: "Sharing · ",
      applyFirst: n => "To share #" + n + ", apply it as the candidate first.",
      none: "No pinned IDs match. Check the ID columns.",
      next: "This is the current result. Change the other run to see how it compares.",
      remove: "Remove selected", clear: "Clear list",
      full: "All six slots are full. Remove a saved result to add another.",
      hint: "Save before replacing a file. Compare up to six results in this tab.",
      ready: "Change the other run to see the difference in the list.",
      preview: (n, net, depth) => "vs. #" + n + " · Net " + net + " · Max drawdown " + depth,
      private: "Names, summaries, file fingerprints and column settings stay in this tab. Shares and reports omit the list. Changing or removing the pin or reloading clears it."
    }
  };
  const get = id => document.getElementById("shortlist-" + id);
  const panel = get("panel"), picker = get("picker"), add = get("save");
  const against = get("against"), board = globalThis.COMPARE_BOARD, batch = globalThis.COMPARE_BATCH;
  const saved = [];
  let live, selected, otherSaved, terms, language, format, demo, canShare, current;
  let sequence = 0;
  const money = value => format.format(value / 100);
  const signed = value => (value > 0 ? "+" : "") + money(value);
  const name = item => item.names?.[language] ?? item.name;
  const text = (id, value) => { get(id).textContent = value; };

  function emptyPanel() {
    board.hide();
    globalThis.COMPARE_REOPEN.hide();
    text("scope", "");
    text("share-hint", "");
    panel.hidden = get("jump").hidden = true;
    for (const id of ["rows", "picker", "against", "current", "source", "warning", "jump", "saved", "live"]) get(id).replaceChildren();
    delete get("table").dataset.width;
  }

  function hide() {
    live = otherSaved = null;
    batch.hide();
    emptyPanel();
    add.disabled = true;
    text("save", "");
    text("status", "");
  }

  function clear() {
    saved.length = 0;
    sequence = 0;
    selected = otherSaved = null;
    board.reset();
    hide();
  }

  function renderTable() {
    const right = otherSaved ?? live;
    text("saved", saved.length > 1 ? "#" + selected.number : terms.saved);
    text("live", otherSaved ? "#" + otherSaved.number : terms.live);
    text("guide", otherSaved ? terms.pair : terms.guide);
    get("sharing").hidden = get("share").hidden = !canShare || !!otherSaved;
    const active = saved.find(item => item.key === live.key);
    text("scope", get("share").hidden ? "" : terms.scope + (active ? "#" + active.number + " · " : "") + name(live));
    text("share-hint", get("share").hidden || active === selected || document.getElementById("reopen-choose").hidden
      ? "" : terms.applyFirst(selected.number));
    const body = get("rows");
    body.replaceChildren();
    const same = selected.key === right.key;
    get("next").hidden = !same;
    get("table").hidden = get("guide").hidden = same;
    get("warning").hidden = same || (!selected.absent && !right.absent);
    const missing = otherSaved ? terms.pairMissing : terms.partial;
    text("warning", get("warning").hidden ? "" : right.coverage ? missing(selected.absent, right.absent) : terms.none);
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
      const display = counts ? n => n + "/" + (right.coverage + right.absent) : field === "depth" ? money : signed;
      const unavailable = !right.coverage && (field === "impact" || field === "matched");
      const diff = right[field] - selected[field];
      const difference = counts ? (diff > 0 ? "+" : "") + diff : signed(diff);
      const cells = {
        saved: display(selected[field]), live: unavailable ? "—" : display(right[field]),
        diff: unavailable ? "—" : difference
      };
      for (const [column, value] of Object.entries(cells)) {
        const cell = row.insertCell();
        cell.dataset.column = get(column).textContent;
        cell.textContent = value;
        longest = Math.max(longest, value.length);
      }
    }
    get("table").dataset.width = longest > 13 ? "long" : longest > 7 ? "medium" : "short";
  }

  function refresh() {
    batch.render(language, limit - saved.length, demo);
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
    const option = item => new Option("#" + item.number + " · " + name(item), item.number);
    picker.replaceChildren(...saved.map(option));
    picker.value = String(selected.number);
    globalThis.COMPARE_REOPEN.render(selected, language, existing);
    const choices = saved.filter(item => item !== selected && item !== existing);
    if (!choices.includes(otherSaved)) otherSaved = null;
    against.replaceChildren(new Option(current + " · " + name(live), "live"), ...choices.map(option));
    against.value = otherSaved ? String(otherSaved.number) : "live";
    get("right").hidden = against.hidden = !choices.length;
    get("current").hidden = !against.hidden;
    get("top").hidden = saved.length < 2;
    text("current", current + " · " + name(live));
    text("source", terms.source + " · " + document.getElementById("follow-from").textContent + " · "
      + document.getElementById("follow-source-chart").textContent);
    get("clear").hidden = saved.length < 2;
    board.render({saved, live, selected, language, name, signed, money, choose: inspect, current});
    if (demo) document.getElementById(saved.length > 1 ? "board-footer" : "shortlist-controls").append(get("start-own"));
    renderTable();
  }

  function render(other, info, lang, amount, practice, candidate, role) {
    demo = practice;
    canShare = !demo && candidate;
    if (live && live.key !== other.key) {
      otherSaved = null;
      globalThis.COMPARE_REOPEN.hide();
    }
    language = lang;
    format = amount;
    terms = labels[lang];
    current = candidate ? terms.current : role;
    for (const key of ["title", "label", "metric", "back", "right", "top", "diff", "next", "remove", "clear", "private", "share"]) {
      text(key, terms[key]);
    }
    get("start-own").hidden = !practice;
    // Keep only scalar summaries, local labels, identity and verification metadata.
    // Neither a file nor the paths and trade rows needed to compute these may survive here.
    live = {
      key: other.key, name: other.name, names: other.names, coverage: info.matchedCount, absent: info.missingCount,
      verification: other.verification, sample: other.sample,
      impact: info.impact, matched: info.matchedImpact, missing: info.missingImpact,
      outside: info.outsideImpact, total: info.totalImpact, depth: other.depth
    };
    refresh();
  }

  function append(entries) {
    if (!live || entries.length > limit - saved.length) return;
    for (const entry of entries) saved.push({...entry, number: ++sequence});
    selected ??= saved[0];
    refresh();
  }

  function save() {
    if (!live || add.disabled) return;
    batch.reset();
    append([live]);
  }

  function inspect(number) {
    selected = saved.find(item => item.number === number);
    otherSaved = null;
    refresh();
    picker.focus({preventScroll: true});
    get("detail").scrollIntoView({block: "start"});
  }

  function remove(all) {
    if (!selected) return;
    batch.reset();
    const index = saved.indexOf(selected);
    if (all) saved.length = 0;
    else saved.splice(index, 1);
    selected = saved[index] ?? saved.at(-1);
    otherSaved = null;
    if (!saved.length) board.reset();
    refresh();
    (selected ? picker : add.disabled ? document.getElementById("follow-title") : add).focus();
  }

  add.addEventListener("click", () => {
    save();
    get("jump").focus({preventScroll: true});
  });
  picker.addEventListener("change", () => {
    selected = saved.find(item => item.number === Number(picker.value));
    refresh();
  });
  against.addEventListener("change", () => {
    otherSaved = saved.find(item => item.number === Number(against.value));
    renderTable();
  });
  get("top").addEventListener("click", () => get("jump").click());
  get("jump").addEventListener("click", () => {
    get("title").focus({preventScroll: true});
    panel.scrollIntoView({block: "start"});
  });
  get("back").addEventListener("click", () => document.getElementById("follow-back").click());
  get("share").addEventListener("click", () => globalThis.COMPARE_SHARE.open());
  get("remove").addEventListener("click", () => remove(false));
  get("clear").addEventListener("click", () => remove(true));

  globalThis.COMPARE_SHORTLIST = {render, save, append, hide, clear};
})();
