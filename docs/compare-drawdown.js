(() => {
  "use strict";

  const labels = {
    en: {
      start: "Start", end: "End", recovery: "Recovery", before: "Before the first trade",
      back: "Previous trade", next: "Next trade", position: "Included trades in closing order",
      step: (i, n) => "Trade " + i + " of " + n,
      equal: (from, to) => "Net P&L is unchanged. Max drawdown went from " + from + " to " + to + ".",
      summary: (from, to) => "Baseline " + from + " → Candidate " + to,
      empty: "No included trades.", flat: "Cumulative net P&L never fell below its peak.", absent: "absent",
      high: "At a running high. Select a period to review a decline.",
      period: amount => "Period depth " + amount + ".",
      decline: n => n + (n === 1 ? " trade" : " trades") + " from peak to low.",
      recovered: n => "Recovered " + n + (n === 1 ? " trade" : " trades") + " later.",
      open: gap => "Unrecovered. " + gap + " below the peak at the end."
    },
    ko: {
      start: "시작", end: "마지막", recovery: "회복", before: "첫 거래 전",
      back: "이전 거래", next: "다음 거래", position: "포함된 거래의 청산 순번",
      step: (i, n) => "전체 " + n + "건 중 " + i + "번째",
      equal: (from, to) => "순손익은 같고 최대 낙폭은 " + from + "에서 " + to + "로 바뀌었습니다.",
      summary: (from, to) => "기준 " + from + " → 수정 " + to,
      empty: "포함된 거래가 없습니다.", flat: "누적 순손익이 고점 아래로 내려간 적이 없습니다.", absent: "없음",
      high: "현재 고점입니다. 낙폭 구간을 선택해 하락 내역을 확인하세요.",
      period: amount => "구간 낙폭 " + amount + " ·",
      decline: n => "저점까지 " + n + "건 ·",
      recovered: n => "저점에서 회복까지 " + n + "건",
      open: gap => "미회복 (마지막에 " + gap + " 부족)"
    }
  };
  const get = id => document.getElementById("drawdown-" + id);
  const panel = get("review");
  const slider = get("position");
  const plot = get("chart");
  const runButtons = [...get("runs").querySelectorAll("button")];
  const peers = [...get("peers").querySelectorAll("button")];
  const jumps = ["peak", "trough", "recovery"];
  const dark = matchMedia("(prefers-color-scheme: dark)");
  let runs, terms, amount, count, side = "candidate", bounds, period;
  const explorer = globalThis.COMPARE_PERIODS;
  const money = cents => amount.format(cents / 100);
  const last = path => path.equity.length - 1;

  // A common vertical scale keeps the two runs visually comparable. The x axis
  // follows the selected file's own closing order, even for different ID sets.
  function scale() {
    let min = 0, max = 0;
    for (const run of Object.values(runs)) {
      if (!run) continue;
      for (const value of run.path.equity) {
        min = Math.min(value, min);
        max = Math.max(value, max);
      }
    }
    if (max === min) return {low: -100, high: 100, step: 100};
    const interval = Math.max(1, (max - min) / 3);
    const power = 10 ** Math.floor(Math.log10(interval));
    const step = [1, 2, 5, 10].find(size => size * power >= interval) * power;
    return {low: Math.floor(min / step) * step, high: Math.ceil(max / step) * step, step};
  }

  function draw() {
    if (!panel.open || !runs || !plot.clientWidth) return;
    const width = plot.clientWidth, height = plot.clientHeight;
    const ratio = window.devicePixelRatio || 1;
    const ctx = plot.getContext("2d");
    if (!ctx) return;
    plot.width = Math.round(width * ratio);
    plot.height = Math.round(height * ratio);
    ctx.scale(ratio, ratio);
    const style = getComputedStyle(plot);
    const color = name => style.getPropertyValue("--" + name).trim();
    ctx.font = "11px " + color("mono");
    const {path} = runs[side];
    const {equity} = path;
    const {peak = null, trough = null, recovery = null} = period ?? {};
    const {low, high, step} = scale();
    const tick = new Intl.NumberFormat(document.documentElement.lang, {
      notation: Math.max(-low, high) >= 1000000 ? "compact" : "standard",
      maximumFractionDigits: step % 100 ? 2 : 0
    });
    const ticks = [];
    for (let v = low; v <= high; v += step) ticks.push([v, tick.format(v / 100)]);
    const left = Math.ceil(Math.max(...ticks.map(([, label]) => ctx.measureText(label).width))) + 12;
    const right = width - 8, top = 11, bottom = height - 22;
    const end = last(path), cursor = Number(slider.value);
    const x = i => left + (right - left) * i / Math.max(end, 1);
    const y = v => top + (high - v) / (high - low) * (bottom - top);
    bounds = {left, right, end};
    function line(x1, y1, x2, y2, stroke, dash = []) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = color(stroke);
      ctx.setLineDash(dash);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = color("muted");
    ctx.textAlign = "right";
    for (const [v, label] of ticks) {
      line(left, y(v), right, y(v), v === 0 ? "strong-rule" : "rule", v === 0 ? [] : [2, 4]);
      ctx.fillText(label, left - 9, y(v) + 4);
    }
    ctx.textAlign = "left";
    ctx.fillText("0", left - 3, height - 4);
    if (end) {
      ctx.textAlign = "right";
      ctx.fillText(count.format(end), right + 3, height - 4);
    }
    function trace(from, to) {
      ctx.beginPath();
      ctx.moveTo(x(from), y(equity[from]));
      for (let i = from + 1; i <= to; i++) {
        ctx.lineTo(x(i), y(equity[i - 1]));
        ctx.lineTo(x(i), y(equity[i]));
      }
    }
    if (peak !== null) {
      const until = recovery ?? end;
      const level = y(equity[peak]);
      trace(peak, until);
      ctx.lineTo(x(until), level);
      ctx.closePath();
      ctx.fillStyle = color("accent");
      ctx.globalAlpha = .12;
      ctx.fill();
      ctx.globalAlpha = 1;
      line(x(peak), level, x(until), level, "accent", [4, 3]);
    }
    trace(0, end);
    ctx.lineWidth = 2;
    ctx.strokeStyle = color("ink");
    ctx.stroke();
    if (peak !== null) {
      trace(peak, trough);
      ctx.strokeStyle = color("accent");
      ctx.stroke();
    }
    line(x(cursor), top, x(cursor), bottom, "muted", [2, 3]);
    for (const i of [peak, trough, recovery, cursor]) {
      if (i === null) continue;
      ctx.beginPath();
      ctx.arc(x(i), y(equity[i]), i === cursor ? 5 : 3, 0, 2 * Math.PI);
      ctx.fillStyle = color(i === trough || i === cursor ? "accent" : "ink");
      ctx.fill();
      ctx.strokeStyle = color("paper");
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function showPeers(id) {
    get("peers").hidden = id === null;
    for (const button of peers) {
      const other = button.dataset.peer;
      button.hidden = id === null || !runs[other] || side === other;
      if (button.hidden) {
        button.textContent = "";
        continue;
      }
      const match = runs[other].path.ids.indexOf(id);
      const label = runButtons.find(item => item.dataset.run === other).firstElementChild.textContent;
      button.disabled = match < 0;
      button.textContent = label + " " + (match < 0 ? terms.absent : "#" + count.format(match));
    }
  }

  function showPeriod(path, current) {
    const end = last(path);
    const {peak, trough, recovery} = current ?? {};
    get("points").hidden = !current;
    get("recovery").firstElementChild.textContent = recovery === null ? terms.end : terms.recovery;
    for (const key of jumps) {
      const i = current?.[key] ?? end;
      get(key).querySelector("bdi").textContent = !current ? "" : i ? "#" + count.format(i) + " · " + path.ids[i] : terms.start;
    }
    if (current) {
      const outcome = recovery === null ? terms.open(money(path.equity[peak] - path.equity[end]))
        : terms.recovered(recovery - trough);
      const steps = recovery === null ? "" : terms.decline(trough - peak) + " ";
      get("status").textContent = terms.period(money(current.depth)) + " " + steps + outcome;
    } else {
      get("status").textContent = !end ? terms.empty : path.periods.length ? terms.high : terms.flat;
    }
  }

  function move(index, refresh = false) {
    if (!runs) return;
    const path = runs[side].path;
    const i = Math.max(0, Math.min(last(path), index));
    slider.value = String(i);
    get("back").disabled = i === 0;
    get("next").disabled = i === last(path);
    const net = path.equity[i];
    const change = i ? net - path.equity[i - 1] : 0;
    // A recovery can also be the next peak. Keep the selected period at that boundary.
    const contains = item => item.peak <= i && i <= (item.recovery ?? last(path));
    const current = period && contains(period) ? period : path.periods.find(contains);
    if (refresh || current !== period) showPeriod(path, current);
    period = current;
    const depth = period ? Math.max(0, path.equity[period.peak] - net) : 0;
    const step = i ? terms.step(count.format(i), count.format(last(path))) : terms.before;
    get("number").textContent = step;
    get("id").textContent = path.ids[i] ?? "";
    get("trade").textContent = i ? (change > 0 ? "+" : "") + money(change) : "—";
    get("equity").textContent = money(net);
    get("depth").textContent = money(depth);
    showPeers(path.ids[i]);
    slider.setAttribute("aria-valuetext", [step, path.ids[i]].filter(Boolean).join(" · "));
    for (const name of jumps) {
      get(name).setAttribute("aria-pressed", String(!!period && (period[name] ?? last(path)) === i));
    }
    explorer.update(period, i);
    draw();
  }

  function jump(index) {
    move(index);
    slider.focus({preventScroll: true});
    const chart = get("chart");
    if (chart.getBoundingClientRect().top < 0 || get("readout").getBoundingClientRect().bottom > innerHeight) {
      chart.scrollIntoView({block: "start"});
    }
  }

  function select(run, position) {
    side = run;
    const {path, name} = runs[side];
    const end = last(path);
    get("name").textContent = name;
    for (const button of runButtons) button.setAttribute("aria-pressed", String(button.dataset.run === side));
    if (!path.periods.includes(period)) period = null;
    explorer.configure(path, document.documentElement.lang, money, count, jump);
    slider.disabled = !end;
    slider.max = String(end);
    move(position ?? path.trough ?? end, true);
  }

  function render(next, language, format) {
    const same = next && runs && runs.candidate.path === next.candidate.path;
    runs = next;
    terms = labels[language];
    amount = format;
    count = new Intl.NumberFormat(language);
    const changed = runs && runs.baseline.depth !== runs.candidate.depth;
    const equalNet = runs && runs.baseline.path.equity.at(-1) === runs.candidate.path.equity.at(-1);
    get("insight").hidden = !changed || !equalNet;
    get("insight-text").textContent = changed && equalNet ? terms.equal(money(runs.baseline.depth), money(runs.candidate.depth)) : "";
    get("comparison").textContent = runs ? terms.summary(money(runs.baseline.depth), money(runs.candidate.depth)) : "";
    for (const button of runButtons) {
      const item = runs?.[button.dataset.run];
      button.hidden = !item;
      button.querySelector("strong").textContent = item ? money(item.depth) : "";
    }
    if (!same) panel.open = false;
    bounds = null;
    plot.width = 0;
    if (!runs) {
      period = null;
      explorer.clear();
      showPeers(null);
      slider.max = slider.value = "0";
      slider.removeAttribute("aria-valuetext");
      for (const key of ["name", "status", "number", "id", "trade", "equity", "depth"]) get(key).textContent = "";
      for (const key of jumps) get(key).querySelector("bdi").textContent = "";
      return;
    }
    slider.setAttribute("aria-label", terms.position);
    get("back").setAttribute("aria-label", terms.back);
    get("next").setAttribute("aria-label", terms.next);
    if (same && runs[side]) select(side, Number(slider.value));
    else select("candidate");
  }

  function open(view) {
    panel.open = true;
    if (view === "decline") explorer.show(view);
    panel.querySelector("summary").focus({preventScroll: true});
    panel.scrollIntoView({block: "start"});
  }

  for (const button of runButtons) button.addEventListener("click", () => select(button.dataset.run));
  for (const button of peers) button.addEventListener("click", () => {
    const other = button.dataset.peer;
    const id = runs[side].path.ids[Number(slider.value)];
    const match = runs[other].path.ids.indexOf(id);
    if (match > 0) {
      select(other, match);
      slider.focus({preventScroll: true});
    }
  });
  for (const name of jumps) get(name).addEventListener("click", () => {
    if (period) move(period[name] ?? last(runs[side].path));
  });
  get("back").addEventListener("click", () => move(Number(slider.value) - 1));
  get("next").addEventListener("click", () => move(Number(slider.value) + 1));
  slider.addEventListener("input", () => move(Number(slider.value)));
  plot.addEventListener("click", event => {
    if (!bounds) return;
    const offset = event.clientX - plot.getBoundingClientRect().left;
    move(Math.round((offset - bounds.left) / (bounds.right - bounds.left) * bounds.end));
  });
  document.getElementById("inspect-drawdown").addEventListener("click", open);
  panel.addEventListener("toggle", () => {
    if (!panel.open) return;
    draw();
    panel.scrollIntoView({block: "start"});
  });
  new ResizeObserver(draw).observe(plot);
  dark.addEventListener("change", draw);
  function inspect(run, index, breakdown = false) {
    select(run, index);
    open(breakdown ? "decline" : undefined);
  }

  globalThis.COMPARE_DRAWDOWN = {render, open, inspect, selection: () => ({side, period})};
})();
