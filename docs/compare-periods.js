(() => {
  "use strict";

  const labels = {
    en: {
      periods: "Periods", decline: "Breakdown", find: "Find ID",
      sort: "Order drawdowns", depth: "Deepest first", span: "Longest first", latest: "Latest first",
      spanNote: "Length counts closes after the peak through recovery or the end. Select a row to see its low.",
      period: (n, size) => "Period " + n + " · " + size + (size === "1" ? " close" : " closes"),
      range: (start, end) => "After the peak through the low · " + start + "–" + end,
      open: "Unrecovered", recovered: "Recovered", end: "End", start: "Start",
      gross: "Gross P&L", fees: "Fees deducted", net: "Net P&L", worst: "Largest loss",
      query: "Trade ID in this run · case-sensitive", none: "No matching trades",
      page: (from, to, size) => from + "–" + to + " of " + size,
      prev: "Previous page", next: "Next page"
    },
    ko: {
      periods: "낙폭 구간", decline: "하락 내역", find: "ID 찾기",
      sort: "낙폭 구간 정렬", depth: "낙폭 큰 순", span: "거래 수 많은 순", latest: "최근 순",
      spanNote: "고점 다음부터 회복 또는 마지막 거래까지 센 건수입니다. 구간을 누르면 저점으로 이동합니다.",
      period: (n, size) => "구간 " + n + " · " + size + "건",
      range: (start, end) => "고점 다음부터 저점까지 · " + start + "–" + end,
      open: "미회복", recovered: "회복", end: "마지막", start: "시작",
      gross: "차감 전 손익", fees: "수수료 차감", net: "순손익", worst: "가장 큰 손실",
      query: "이 원장의 거래 ID · 대소문자 구분", none: "일치하는 거래가 없습니다.",
      page: (from, to, size) => "전체 " + size + "건 중 " + from + "–" + to,
      prev: "이전 페이지", next: "다음 페이지"
    }
  };
  const get = id => document.getElementById("drawdown-" + id);
  const views = ["periods", "decline", "find"];
  const search = get("search"), sort = get("sort");
  const list = get("period-list"), trades = get("trades");
  const pageSize = 6;
  let path, period, cursor, terms, money, count, jump;
  let view, entries = [], offset = 0;
  const number = i => count.format(i);
  const position = i => i ? "#" + number(i) : terms.start;
  const signed = value => (value > 0 ? "+" : "") + money(value || 0);
  const net = i => path.equity[i] - path.equity[i - 1];

  function clear() {
    path = period = view = null;
    entries = [];
    offset = 0;
    search.value = "";
    sort.value = "depth";
    get("activities").hidden = get("explorer").hidden = true;
    for (const name of views) get(name).setAttribute("aria-expanded", "false");
    for (const name of ["period-list", "trades", "gross-total", "fees-total", "net-total", "range", "worst", "match-count"]) {
      get(name).replaceChildren();
    }
  }

  function configure(nextPath, language, format, numbers, onJump) {
    if (path !== nextPath) clear();
    path = nextPath;
    terms = labels[language];
    money = format;
    count = numbers;
    jump = onJump;
    get("activities").hidden = path.ids.length === 1;
    get("periods").disabled = !path.periods.length;
    get("periods").textContent = terms.periods + " " + number(path.periods.length);
    get("decline").textContent = terms.decline;
    get("find").textContent = terms.find;
    sort.setAttribute("aria-label", terms.sort);
    for (const option of sort.options) option.textContent = terms[option.value];
    get("span-note").textContent = terms.spanNote;
    for (const key of ["gross", "fees", "net", "query"]) get(key + "-label").textContent = terms[key];
    get("prev-page").setAttribute("aria-label", terms.prev);
    get("next-page").setAttribute("aria-label", terms.next);
    if (view) renderPage();
  }

  function update(current, index) {
    const changed = period !== current;
    period = current;
    cursor = index;
    get("decline").disabled = !period;
    if (changed && view === "decline") show(period ? "decline" : null);
    else if (view) markSelection();
  }

  function show(name) {
    if (name && get(name).disabled) return;
    view = name;
    for (const key of views) get(key).setAttribute("aria-expanded", String(key === view));
    get("explorer").hidden = !view;
    get("period-head").hidden = view !== "periods";
    get("breakdown").hidden = view !== "decline";
    get("lookup").hidden = view !== "find";
    if (view !== "find") search.value = "";
    if (view === "periods") {
      entries = path.periods.map((_, i) => i);
      const key = sort.value;
      entries.sort((a, b) => key === "latest" ? b - a : path.periods[b][key] - path.periods[a][key] || a - b);
    } else if (view === "decline") {
      entries = Array.from({length: period.trough - period.peak}, (_, i) => period.peak + 1 + i);
    } else {
      entries = [];
      if (view === "find") {
        const query = search.value;
        for (let i = 1; i < path.ids.length; i++) {
          if (path.ids[i] === query) entries.unshift(i);
          else if (path.ids[i].includes(query)) entries.push(i);
        }
      }
    }
    offset = 0;
    renderPage();
  }

  function add(parent, tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  }

  function periodRow(index) {
    const item = path.periods[index];
    const button = add(list, "button", "");
    button.type = "button";
    button.dataset.peak = item.peak;
    const detail = add(button, "span", terms.period(number(index + 1), number(item.span)));
    const to = item.recovery === null ? terms.end : position(item.recovery);
    add(detail, "small", position(item.peak) + " → " + to);
    const amount = add(button, "strong", money(item.depth));
    add(amount, "small", item.recovery === null ? terms.open : terms.recovered);
    button.addEventListener("click", () => jump(item.trough));
  }

  function tradeRow(i) {
    const button = add(trades, "button", "");
    button.type = "button";
    button.dataset.index = i;
    add(button, "small", position(i));
    add(button, "bdi", path.ids[i]);
    add(button, "strong", signed(net(i)));
    button.addEventListener("click", () => jump(i));
  }

  function markSelection() {
    for (const button of list.children) button.setAttribute("aria-pressed", String(Number(button.dataset.peak) === period?.peak));
    for (const button of trades.children) button.setAttribute("aria-pressed", String(Number(button.dataset.index) === cursor));
  }

  function renderPage() {
    list.replaceChildren();
    trades.replaceChildren();
    if (!view) return;
    if (view === "decline") {
      const {peak, trough, worst, depth} = period;
      const fees = entries.reduce((total, index) => total + path.fees[index], 0);
      get("range").textContent = terms.range(position(peak + 1), position(trough));
      get("gross-total").textContent = signed(fees - depth);
      get("fees-total").textContent = signed(-fees);
      get("net-total").textContent = signed(-depth);
      const loss = get("worst");
      loss.textContent = terms.worst + " · " + position(worst) + " ";
      add(loss, "bdi", path.ids[worst]);
      add(loss, "strong", signed(net(worst)));
    }
    const size = entries.length, end = Math.min(offset + pageSize, size);
    get("match-count").textContent = size ? terms.page(number(offset + 1), number(end), number(size)) : terms.none;
    get("prev-page").hidden = get("next-page").hidden = size <= pageSize;
    get("prev-page").disabled = offset === 0;
    get("next-page").disabled = end >= size;
    for (const i of entries.slice(offset, end)) {
      if (view === "periods") periodRow(i);
      else tradeRow(i);
    }
    markSelection();
  }

  for (const name of views) get(name).addEventListener("click", () => {
    show(name === view ? null : name);
    if (!view) return;
    if (view === "find") search.focus({preventScroll: true});
    const controls = get("activities");
    if (controls.getBoundingClientRect().top < 0 || get("explorer").getBoundingClientRect().bottom > innerHeight) {
      controls.scrollIntoView({block: "start"});
    }
  });
  for (const [id, direction] of [["prev-page", -1], ["next-page", 1]]) {
    get(id).addEventListener("click", () => {
      offset += direction * pageSize;
      renderPage();
    });
  }
  get("worst").addEventListener("click", () => jump(period.worst));
  sort.addEventListener("change", () => show("periods"));
  search.addEventListener("input", () => show("find"));
  search.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.isComposing && entries.length) {
      event.preventDefault();
      jump(entries[0]);
    }
  });
  globalThis.COMPARE_PERIODS = {configure, update, show, clear};
})();
