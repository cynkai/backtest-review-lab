(() => {
  "use strict";

  const toolUrl = "https://cynkai.github.io/backtest-review-lab/compare.html";
  const words = {
    en: {
      currency: "Account currency", chooseCurrency: "Choose currency", currencyHelp: "Choose the unit used by both files. This labels the amounts without converting them.",
      title: "Share the comparison", note: "The preview contains your aggregate amounts and trade counts. Review it before sharing.",
      heading: "Backtest comparison", baseline: "Baseline", candidate: "Candidate", delta: "Change in net P&L",
      added: "Added trades", removed: "Removed trades", matched: "Trades in both",
      units: "Amounts in the same account currency, after fees.", direction: "Candidate minus baseline",
      native: "Share image…", shared: "Share dialog completed.", cancelled: "Share dialog closed.", shareFailed: "Sharing did not finish. Try again or download the image.",
      copy: "Copy summary", image: "Download image (.png)", text: "Preview text", copied: "Summary copied.",
      fallback: "Select and copy the summary below.", failed: "Image could not be prepared. You can copy the summary.",
      alt: "Share image showing the comparison's aggregate net P&L and trade counts. The same values appear in Preview text."
    },
    ko: {
      currency: "계좌 통화", chooseCurrency: "통화 선택", currencyHelp: "두 원장의 통화를 고르세요. 금액을 환산하지 않고 통화 단위를 표시합니다.",
      title: "비교 결과 공유", note: "미리보기에 집계 금액과 거래 수가 담깁니다. 공유할 내용을 확인하세요.",
      heading: "백테스트 비교", baseline: "기준 원장", candidate: "수정 원장", delta: "순손익 변화",
      added: "추가 거래", removed: "제외 거래", matched: "공통 거래",
      units: "금액은 같은 계좌 통화 단위이며 수수료를 차감했습니다.", direction: "수정 원장 − 기준 원장",
      native: "이미지 공유…", shared: "공유 창의 작업을 마쳤습니다.", cancelled: "공유 창을 닫았습니다.", shareFailed: "공유를 마치지 못했습니다. 다시 시도하거나 이미지를 내려받으세요.",
      copy: "요약 복사", image: "이미지 다운로드 (.png)", text: "복사할 내용 보기", copied: "요약을 복사했습니다.",
      fallback: "아래 요약을 선택해 복사하세요.", failed: "이미지를 준비하지 못했습니다. 요약을 복사할 수 있습니다.",
      alt: "공유 이미지에 두 원장의 순손익과 거래 수를 표시합니다. 복사할 내용 보기에서도 같은 수치를 확인할 수 있습니다."
    }
  };
  let revision = 0;
  let imageUrl;
  let currency = "";

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function snapshot(result, language) {
    const baseTerms = words[language];
    const terms = {...baseTerms, units: currency
      ? (language === "ko" ? "금액 단위 " + currency + " · 수수료 차감 후" : "Amounts in " + currency + ", after fees.")
      : baseTerms.units};
    const formatter = new Intl.NumberFormat(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const money = cents => formatter.format(cents / 100);
    const signed = cents => (cents > 0 ? "+" : "") + money(cents);
    const count = n => n.toLocaleString(language) + (language === "ko" ? "건" : n === 1 ? " trade" : " trades");
    const rows = ["added", "removed", "matched"].map(key => ({
      label: terms[key], count: count(result.attribution[key].count), value: signed(result.attribution[key].impact)
    }));
    const base = { value: money(result.baseline.net), count: count(result.baseline.count) };
    const candidate = { value: money(result.candidate.net), count: count(result.candidate.count) };
    const delta = signed(result.netDelta);
    const link = toolUrl + "?lang=" + language;
    const text = [
      terms.heading,
      terms.baseline + " · " + base.value + " · " + base.count,
      terms.candidate + " · " + candidate.value + " · " + candidate.count,
      terms.delta + " · " + delta + " (" + terms.direction + ")",
      "",
      ...rows.map(row => row.label + " · " + row.count + " · " + row.value),
      "", terms.units, "Backtest Review Lab", link
    ].join("\n");
    return {terms, base, candidate, delta, rows, text, link};
  }

  function drawCard(data) {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 1000;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable.");
    const palette = {paper: "#faf9f4", sheet: "#f2f0e7", ink: "#24231e", muted: "#5e5c53", rule: "#c6c2b4"};
    const sans = '"Instrument Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
    const serif = '"STIX Two Text", "Iowan Old Style", Georgia, "AppleMyungjo", "Batang", serif';
    function write(text, x, y, size, width, {align = "left", color = palette.ink, family = sans, weight = 500} = {}) {
      let actual = size;
      context.font = weight + " " + actual + "px " + family;
      while (context.measureText(text).width > width && actual > 16) {
        actual--;
        context.font = weight + " " + actual + "px " + family;
      }
      context.textAlign = align;
      context.fillStyle = color;
      context.fillText(text, x, y);
    }
    function line(y) {
      context.fillStyle = palette.rule;
      context.fillRect(64, y, 1072, 1);
    }
    context.fillStyle = palette.paper;
    context.fillRect(0, 0, canvas.width, canvas.height);
    write("Backtest Review Lab", 64, 70, 30, 1072, {family:serif, weight:600});
    line(94);
    write(data.terms.heading, 64, 162, 46, 1072, {family:serif, weight:600});
    write(data.terms.units, 64, 207, 23, 1072, {color:palette.muted});
    write(data.terms.baseline, 64, 275, 25, 490, {color:palette.muted});
    write(data.terms.candidate, 640, 275, 25, 490, {color:palette.muted});
    write(data.base.value, 64, 333, 48, 490, {family:serif, weight:600});
    write(data.candidate.value, 640, 333, 48, 496, {family:serif, weight:600});
    write(data.base.count, 64, 372, 24, 490, {color:palette.muted});
    write(data.candidate.count, 640, 372, 24, 496, {color:palette.muted});
    context.fillStyle = palette.sheet;
    context.fillRect(64, 410, 1072, 164);
    write(data.terms.delta, 88, 454, 27, 1024);
    write(data.terms.direction, 88, 492, 22, 440, {color:palette.muted});
    write(data.delta, 1112, 546, 64, 1024, {align:"right", family:serif, weight:600});
    for (const [index, row] of data.rows.entries()) {
      const y = 635 + index * 77;
      write(row.label, 64, y, 27, 440);
      write(row.count, 650, y, 25, 160, {align:"right", color:palette.muted});
      write(row.value, 1136, y, 30, 450, {align:"right", family:serif, weight:600});
      line(y + 24);
    }
    write(data.link, 64, 915, 22, 1072, {color:palette.muted});
    return canvas;
  }

  function render(result, language) {
    const host = document.getElementById("compare-share");
    if (!host) return;
    const current = ++revision;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = null;
    const wasOpen = host.querySelector("details")?.open ?? false;
    const textWasOpen = host.querySelector(".share-text")?.open ?? false;
    host.replaceChildren();
    host.hidden = !result;
    if (!result) {
      currency = "";
      return;
    }
    const data = snapshot(result, language);
    const terms = data.terms;
    const disclosure = element("details", undefined, "share-disclosure evidence");
    disclosure.open = wasOpen;
    disclosure.append(element("summary", terms.title));
    const body = element("div", undefined, "share-body");
    body.append(element("p", terms.note, "fine"));
    const currencyField = element("div", undefined, "share-currency-field");
    const currencyLabel = element("label", terms.currency);
    currencyLabel.htmlFor = "share-currency";
    const currencySelect = element("select");
    currencySelect.id = "share-currency";
    currencySelect.setAttribute("aria-describedby", "share-currency-help");
    for (const code of ["", "KRW", "USD", "EUR", "JPY", "GBP", "USDT"]) {
      const option = element("option", code || terms.chooseCurrency);
      option.value = code;
      currencySelect.append(option);
    }
    currencySelect.value = currency;
    const currencyHelp = element("p", terms.currencyHelp, "fine");
    currencyHelp.id = "share-currency-help";
    currencyField.append(currencyLabel, currencySelect, currencyHelp);
    body.append(currencyField);
    currencySelect.addEventListener("change", () => {
      currency = currencySelect.value;
      render(result, language);
      document.getElementById("share-currency").focus({preventScroll:true});
    });
    const image = element("img");
    image.id = "share-card-preview";
    image.width = 1200;
    image.height = 1000;
    image.alt = terms.alt;
    image.hidden = true;
    body.append(image);
    const actions = element("div", undefined, "share-actions");
    const copy = element("button", terms.copy, "action secondary");
    copy.id = "share-copy";
    copy.type = "button";
    const download = element("a", terms.image, "action secondary");
    download.id = "share-image";
    download.download = "backtest-comparison-" + language + ".png";
    download.hidden = true;
    const native = element("button", terms.native, "action secondary");
    native.id = "share-native";
    native.type = "button";
    native.hidden = true;
    let sharedFile;
    native.addEventListener("click", async () => {
      native.disabled = true;
      try {
        await navigator.share({files:[sharedFile]});
        if (current === revision) status.textContent = terms.shared;
      } catch (error) {
        if (current === revision) status.textContent = error.name === "AbortError" ? terms.cancelled : terms.shareFailed;
      } finally {
        if (current === revision) native.disabled = false;
      }
    });
    actions.append(copy, download, native);
    body.append(actions);
    const status = element("p", "", "fine");
    status.id = "share-status";
    status.setAttribute("role", "status");
    body.append(status);
    const textDetails = element("details", undefined, "share-text");
    textDetails.open = textWasOpen;
    textDetails.append(element("summary", terms.text));
    const preview = element("textarea");
    preview.id = "share-preview";
    preview.readOnly = true;
    preview.rows = 12;
    preview.value = data.text;
    preview.setAttribute("aria-label", terms.text);
    preview.spellcheck = false;
    textDetails.append(preview);
    body.append(textDetails);
    disclosure.append(body);
    host.append(disclosure);
    copy.addEventListener("click", async () => {
      copy.disabled = true;
      try {
        await navigator.clipboard.writeText(data.text);
        if (current === revision) status.textContent = terms.copied;
      } catch {
        if (current === revision) {
          status.textContent = terms.fallback;
          textDetails.open = true;
          preview.focus();
          preview.select();
        }
      } finally {
        if (current === revision) copy.disabled = false;
      }
    });
    try {
      drawCard(data).toBlob(blob => {
        if (current !== revision) return;
        if (!blob) {
          status.textContent = terms.failed;
          return;
        }
        imageUrl = URL.createObjectURL(blob);
        image.src = imageUrl;
        image.hidden = false;
        download.href = imageUrl;
        download.hidden = false;
        sharedFile = new File([blob], download.download, {type:"image/png"});
        try {
          native.hidden = !(typeof navigator.share === "function" && navigator.canShare?.({files:[sharedFile]}));
        } catch {
          native.hidden = true;
        }
      }, "image/png");
    } catch {
      status.textContent = terms.failed;
    }
  }

  globalThis.COMPARE_SHARE = {render};
})();
