(() => {
  "use strict";

  const charts = new WeakMap();
  const labels = {
    en: {
      title: "Cumulative net P&L",
      description: "Trades follow CSV order. If a trade is excluded, the kept-trades line stays flat.",
      position: "Trade number",
      all: "All trades",
      kept: "Kept trades",
      start: "Before the first trade",
      after: number => "After trade " + number
    },
    ko: {
      title: "누적 순손익",
      description: "CSV 순서대로 거래를 반영합니다. 거래를 제외하면 포함 거래 선은 그대로 유지됩니다.",
      position: "거래 순번",
      all: "전체 거래",
      kept: "포함 거래",
      start: "첫 거래 전",
      after: number => number + "번째 거래 후"
    }
  };

  function element(tag, text, className) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    if (className) item.className = className;
    return item;
  }

  function scaleFor({ all, kept }) {
    let low = 0;
    let high = 0;
    for (let i = 0; i < all.length; i++) {
      low = Math.min(low, all[i], kept[i]);
      high = Math.max(high, all[i], kept[i]);
    }
    if (low === high) return { low: -100, high: 100, step: 100 };
    const interval = Math.max(1, (high - low) / 4);
    const power = 10 ** Math.floor(Math.log10(interval));
    const step = power * [1, 2, 5, 10].find(size => size * power >= interval);
    return { low: Math.floor(low / step) * step, high: Math.ceil(high / step) * step, step };
  }

  function formatTicks(locale, scale) {
    const large = Math.max(-scale.low, scale.high) >= 1_000_000;
    return new Intl.NumberFormat(locale, {
      notation: large ? "compact" : "standard",
      maximumFractionDigits: scale.step % 100 === 0 ? 0 : 2
    });
  }

  function draw(ctx, width, height, curve, scale, index, font, colors, tickFormat, countFormat) {
    ctx.clearRect(0, 0, width, height);
    ctx.font = "11px " + font;
    const ticks = [];
    for (let value = scale.low; value <= scale.high; value += scale.step) {
      ticks.push({ value, text: tickFormat.format(value / 100) });
    }
    const labelWidth = Math.max(...ticks.map(tick => ctx.measureText(tick.text).width));
    const left = Math.ceil(labelWidth) + 13;
    const right = width - 11;
    const top = 12;
    const bottom = height - 26;
    const last = curve.all.length - 1;
    const x = row => left + (right - left) * row / last;
    const y = cents => bottom - (bottom - top) * (cents - scale.low) / (scale.high - scale.low);

    ctx.lineWidth = 1;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = colors.muted;
    for (const { value, text } of ticks) {
      const lineY = y(value);
      ctx.strokeStyle = value === 0 ? colors.strongRule : colors.rule;
      ctx.beginPath();
      ctx.moveTo(left, lineY);
      ctx.lineTo(right, lineY);
      ctx.stroke();
      ctx.fillText(text, left - 7, lineY);
    }
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillText("0", left, bottom + 8);
    ctx.textAlign = "right";
    ctx.fillText(countFormat.format(last), right, bottom + 8);

    const cursorX = x(index);
    ctx.strokeStyle = colors.strongRule;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(cursorX, top);
    ctx.lineTo(cursorX, bottom);
    ctx.stroke();

    function drawPath(series, color, dash) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(left, y(series[0]));
      for (let row = 1; row <= last; row++) {
        const rowX = x(row);
        ctx.lineTo(rowX, y(series[row - 1]));
        ctx.lineTo(rowX, y(series[row]));
      }
      ctx.stroke();
    }

    drawPath(curve.all, colors.ink, []);
    drawPath(curve.kept, colors.accent, [5, 4]);
    ctx.setLineDash([]);

    ctx.fillStyle = colors.ink;
    ctx.beginPath();
    ctx.arc(cursorX, y(curve.all[index]), 4.5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.strokeStyle = colors.accent;
    ctx.fillStyle = colors.sheet;
    ctx.beginPath();
    ctx.arc(cursorX, y(curve.kept[index]), 3, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();

    return { left, right, last };
  }

  globalThis.renderLedgerChart = (container, curve, language) => {
    const previous = charts.get(container);
    const previousIndex = previous && previous.curve === curve ? Number(previous.slider.value) : null;
    previous?.disconnect();
    charts.delete(container);
    container.replaceChildren();
    if (!curve) return;

    const last = curve.all.length - 1;
    const terms = labels[language];
    const locale = language === "ko" ? "ko-KR" : "en-US";
    const count = new Intl.NumberFormat(locale);
    const money = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const scale = scaleFor(curve);
    const ticks = formatTicks(locale, scale);
    const figure = element("figure", "", "ledger-chart");
    const heading = element("h2", terms.title);
    heading.id = container.id + "-heading";
    const description = element("p", terms.description, "fine");
    description.id = container.id + "-description";
    figure.setAttribute("aria-labelledby", heading.id);
    figure.setAttribute("aria-describedby", description.id);
    const plot = element("canvas", "", "ledger-chart-plot");
    plot.setAttribute("aria-hidden", "true");
    const summary = element("div", "", "ledger-chart-controls");
    const control = element("label", "", "ledger-chart-position");
    const indexLabel = element("span", terms.position);
    indexLabel.id = container.id + "-position";
    const rowNumber = element("strong", "", "ledger-chart-index");
    rowNumber.dataset.equityIndex = "";
    const slider = element("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = String(last);
    slider.value = String(previousIndex ?? last);
    slider.dataset.equitySlider = "";
    slider.setAttribute("aria-labelledby", indexLabel.id);
    const readout = element("dl", "", "ledger-chart-readout");

    function seriesReadout(text, property, lineClass) {
      const pair = element("div");
      const caption = element("dt", text, lineClass);
      const value = element("dd");
      value.dataset[property] = "";
      pair.append(caption, value);
      readout.append(pair);
      return value;
    }

    const allValue = seriesReadout(terms.all, "equityAll", "ledger-chart-all");
    const keptValue = seriesReadout(terms.kept, "equityKept", "ledger-chart-kept");
    control.append(indexLabel, rowNumber, slider);
    summary.append(control, readout);
    figure.append(heading, description, plot, summary);
    container.append(figure);

    const context = plot.getContext("2d");
    const dark = matchMedia("(prefers-color-scheme: dark)");
    let bounds;

    function repaint() {
      if (!context || !plot.isConnected) return;
      const width = plot.clientWidth;
      const height = plot.clientHeight;
      if (!width || !height) return;
      const density = Math.min(devicePixelRatio || 1, 3);
      const pixelWidth = Math.round(width * density);
      const pixelHeight = Math.round(height * density);
      if (plot.width !== pixelWidth) plot.width = pixelWidth;
      if (plot.height !== pixelHeight) plot.height = pixelHeight;
      context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
      const style = getComputedStyle(plot);
      const color = name => style.getPropertyValue("--" + name).trim();
      const colors = {
        ink: color("ink"), accent: color("accent"), muted: color("muted"),
        rule: color("rule"), strongRule: color("strong-rule"), sheet: color("sheet")
      };
      bounds = draw(context, width, height, curve, scale, Number(slider.value), color("mono"), colors, ticks, count);
    }

    function update() {
      const index = Number(slider.value);
      const row = count.format(index);
      rowNumber.textContent = row;
      allValue.textContent = money.format(curve.all[index] / 100);
      keptValue.textContent = money.format(curve.kept[index] / 100);
      const position = index === 0 ? terms.start : terms.after(row);
      slider.setAttribute("aria-valuetext", [position, terms.all + " " + allValue.textContent,
        terms.kept + " " + keptValue.textContent].join(". "));
      repaint();
    }

    const resize = new ResizeObserver(repaint);
    resize.observe(plot);
    dark.addEventListener("change", repaint);
    slider.addEventListener("input", update);
    plot.addEventListener("click", event => {
      if (!bounds) return;
      const relative = event.clientX - plot.getBoundingClientRect().left;
      slider.value = String(Math.round((relative - bounds.left) / (bounds.right - bounds.left) * bounds.last));
      update();
    });
    charts.set(container, {
      curve,
      slider,
      disconnect() {
        resize.disconnect();
        dark.removeEventListener("change", repaint);
      }
    });
    update();
  };
})();
