(() => {
  "use strict";

  const labels = {
    ko: {
      sort: "수정본 정렬", order: "목록에 추가한 순", total: "전체 손익 변화 큰 순",
      depth: "최대 낙폭 작은 순", impact: "고정 구간 변화 큰 순",
      filter: "고정 ID 모두 일치", name: "수정본", coverage: "일치 ID",
      columns: ["고정 구간", "전체 손익", "최대 낙폭"],
      context: file => file + " 대비 순손익 변화와 각 원장의 최대 낙폭입니다.",
      tip: "저장한 이름을 누르면 아래에서 차이를 볼 수 있습니다. 필터는 이 표에만 적용됩니다.",
      empty: "고정 ID가 모두 일치하는 원장이 없습니다. 필터를 해제하면 전체를 볼 수 있습니다."
    },
    en: {
      sort: "Sort revisions", order: "Order added", total: "Largest net change",
      depth: "Smallest drawdown", impact: "Largest pinned change",
      filter: "All pinned IDs match", name: "Revision", coverage: "IDs",
      columns: ["Pinned", "Total net", "Max drawdown"],
      context: file => "Net changes vs. " + file + " and each run’s maximum drawdown.",
      tip: "Select a saved name to inspect the difference below. The filter only affects this table.",
      empty: "No run matches every pinned ID. Clear the filter to show all runs."
    }
  };
  const get = id => document.getElementById("board-" + id);
  const board = document.getElementById("revision-board");
  const rows = get("rows"), sort = get("sort"), full = get("full");
  let model;

  function hide() {
    board.hidden = true;
    model = null;
    rows.replaceChildren();
    get("context").textContent = get("count").textContent = "";
    delete board.dataset.width;
  }

  function reset() {
    hide();
    sort.value = "order";
    full.checked = false;
  }

  function draw() {
    if (!model) return;
    const {items, terms, signed, money, selected, live, choose, current} = model;
    const shown = items.filter(item => !full.checked || !item.absent);
    const field = sort.value;
    if (field === "impact") shown.sort((a, b) => Number(!a.coverage) - Number(!b.coverage) || b.impact - a.impact);
    else if (field === "total") shown.sort((a, b) => b.total - a.total);
    else if (field === "depth") shown.sort((a, b) => a.depth - b.depth);
    get("count").textContent = shown.length + " / " + items.length;
    get("table").hidden = !shown.length;
    get("empty").hidden = !!shown.length;
    rows.replaceChildren();
    let longest = 0;
    for (const item of shown) {
      const row = rows.insertRow();
      row.dataset.number = item.number ?? "live";
      row.classList.toggle("active", item.key === live.key);
      row.classList.toggle("many", item.coverage + item.absent >= 100);
      const header = document.createElement("th");
      header.scope = "row";
      const label = document.createElement(item.number ? "button" : "span");
      if (item.number) {
        label.type = "button";
        label.setAttribute("aria-pressed", String(item.key === selected.key));
        label.setAttribute("aria-controls", "shortlist-detail");
        label.addEventListener("click", () => choose(item.number));
        label.append("#" + item.number + " · ");
      }
      if (item.key === live.key) label.append(current + " · ");
      const name = document.createElement("bdi");
      name.textContent = item.name;
      label.append(name);
      header.append(label);
      row.append(header);
      const coverage = row.insertCell();
      coverage.textContent = item.coverage + "/" + (item.coverage + item.absent);
      coverage.className = item.absent ? "partial" : "";
      const values = [item.coverage ? signed(item.impact) : "—", signed(item.total), money(item.depth)];
      for (const [index, value] of values.entries()) {
        const cell = row.insertCell();
        cell.textContent = value;
        cell.dataset.column = terms.columns[index];
        longest = Math.max(longest, value.length);
      }
    }
    board.dataset.width = longest > 12 ? "long" : longest > 9 ? "medium" : "short";
  }

  function render({saved, live, selected, language, name, signed, money, choose, current}) {
    if (saved.length < 2) return reset();
    const terms = labels[language];
    // The active target may already be saved. Show that run once, with both labels.
    const entries = saved.some(item => item.key === live.key) ? saved : [...saved, live];
    const items = entries.map(item => ({...item, name: name(item)}));
    model = {items, terms, signed, money, selected, live, choose, current};
    board.hidden = false;
    for (const id of ["filter", "name", "coverage", "tip", "empty"]) get(id).textContent = terms[id];
    for (const [index, key] of ["impact", "total", "depth"].entries()) get(key).textContent = terms.columns[index];
    get("context").textContent = terms.context(document.getElementById("follow-from").textContent);
    sort.setAttribute("aria-label", terms.sort);
    for (const option of sort.options) option.textContent = terms[option.value];
    draw();
  }

  sort.addEventListener("change", draw);
  full.addEventListener("change", draw);
  globalThis.COMPARE_BOARD = {render, hide, reset};
})();
