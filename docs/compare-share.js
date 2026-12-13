(() => {
  "use strict";

  const toolUrl = "https://cynkai.github.io/backtest-review-lab/compare.html";
  const words = {
    en: {
      currency: "Account currency", chooseCurrency: "Choose currency", currencyHelp: "Choose the unit used by both files. This labels the amounts without converting them.",
      shareResult: "Share this result", hiddenResult: "Preview my link with amounts hidden",
      title: "Share the comparison", note: "Anyone with the link can see the amounts and trade counts below.",
      hideAmounts: "Hide amounts", hiddenScope: "Share only the direction of the net P&L change and trade counts in links, images and text.",
      copiedAmounts: "If you copied the earlier link or summary, it still includes amounts. Copy the updated link before pasting into your chat.", recopy: "Copy KakaoTalk link with amounts hidden",
      previousRun: "Earlier copies don’t update automatically. Copy this result before pasting it into your chat.",
      sharedPreview: "Preview of your comparison", forwardNote: "Anyone with the link can view and forward this summary.",
      hiddenUnits: "Net P&L after fees · amounts hidden", up: "Increased", down: "Decreased", flat: "Unchanged",
      groupCounts: "Include counts of added, removed and matched trades", hiddenAlt: "Share image showing the direction of the net P&L change and trade counts. The same details appear in Preview text.",
      heading: "Backtest comparison", baseline: "Baseline", candidate: "Candidate", delta: "Change in net P&L",
      added: "Added trades", removed: "Removed trades", matched: "Trades in both",
      units: "Amounts in the same account currency, after fees.", direction: "Candidate minus baseline",
      native: "Share image…", nativeText: "Share summary…", shared: "Share dialog completed.", cancelled: "Share dialog closed.", shareFailed: "Sharing did not finish. Try again, copy the summary or download the image.",
      imageHelp: "Choose KakaoTalk in the share sheet, then a chat. If it is missing, save the image and attach that file in KakaoTalk.",
      textHelp: "Choose KakaoTalk in the share sheet, then a chat. You can also copy the summary and paste it into your chat.",
      localHelp: "Save the image and attach that file in KakaoTalk, or copy the summary and paste it into a chat.",
      linkNote: "The figures travel with the link when it’s forwarded. Trade rows, IDs and filenames stay private.",
      groups: "Include added, removed and shared trade totals", linkCopy: "Copy standard link", linkNative: "Share standard link…", linkOpen: "Open recipient preview ↗", linkPreview: "Result link", linkCopied: "Standard link copied.", linkFallback: "Copy the selected link and paste it into your chat. On a phone, touch and hold the link to copy it.", linkHelp: "The recipient can open the results without your files, then compare their own files.", otherExports: "Image and text exports include the grouped totals below.",
      kakaoNative: "Share KakaoTalk link…", kakaoChoose: "Choose KakaoTalk in the share sheet.",
      kakaoFailed: "Sharing did not finish. Copy the KakaoTalk link below and paste it into your chat.",
      kakaoRetryCopy: "Sharing did not finish. Tap Copy KakaoTalk link, then paste it into your chat.",
      kakaoCopy: "Copy KakaoTalk link", kakaoCopied: "KakaoTalk link copied. Paste it into your chat.",
      kakaoHelp: "Monthly counts cover link opens, own-file comparisons and opens of results shared by those recipients. The counter receives no trades or amounts.",
      fullSize: "Open the image at full size",
      copy: "Copy summary", image: "Download image (.png)", text: "Preview text", copied: "Summary copied.",
      fallback: "Select and copy the summary below.", failed: "Image could not be prepared. You can copy the summary.",
      alt: "Share image showing the comparison's aggregate net P&L and trade counts. The same values appear in Preview text."
    },
    ko: {
      currency: "계좌 통화", chooseCurrency: "통화 선택", currencyHelp: "두 원장의 통화를 고르세요. 금액을 환산하지 않고 통화 단위를 표시합니다.",
      shareResult: "이 결과 공유", hiddenResult: "금액 숨긴 내 링크 미리보기",
      title: "비교 결과 공유", note: "링크를 가진 사람은 아래 집계 금액과 거래 수를 볼 수 있습니다.",
      hideAmounts: "금액 숨기기", hiddenScope: "링크, 이미지, 복사할 요약에 순손익의 변화 방향과 거래 수만 담습니다.",
      copiedAmounts: "앞선 링크나 요약을 복사했다면 그 내용에는 금액이 남아 있습니다. 채팅방에 붙여넣기 전에 새 링크를 복사하세요.", recopy: "금액 숨긴 카톡 링크 복사",
      previousRun: "이전에 복사한 내용은 자동으로 바뀌지 않습니다. 이번 결과를 보내려면 다시 복사하세요.",
      sharedPreview: "내 비교 결과 미리보기", forwardNote: "링크를 가진 사람은 이 요약을 보고 다시 전달할 수 있습니다.",
      hiddenUnits: "수수료 차감 후 순손익 · 금액 비공개", up: "증가", down: "감소", flat: "변동 없음",
      groupCounts: "추가·제외·공통 거래 건수도 포함", hiddenAlt: "순손익의 변화 방향과 거래 수가 담긴 공유 이미지입니다. 복사할 내용 보기에서도 확인할 수 있습니다.",
      heading: "백테스트 비교", baseline: "기준 원장", candidate: "수정 원장", delta: "순손익 변화",
      added: "추가 거래", removed: "제외 거래", matched: "공통 거래",
      units: "금액은 같은 계좌 통화 단위이며 수수료를 차감했습니다.", direction: "수정 원장 − 기준 원장",
      native: "이미지 공유…", nativeText: "요약 공유…", shared: "공유 창의 작업을 마쳤습니다.", cancelled: "공유 창을 닫았습니다.", shareFailed: "공유를 마치지 못했습니다. 다시 시도하거나 요약 복사·이미지 저장을 이용하세요.",
      imageHelp: "공유 창에서 카카오톡과 보낼 채팅방을 고르세요. 카카오톡이 없으면 이미지를 저장한 뒤 채팅방에서 해당 파일을 첨부하세요.",
      textHelp: "공유 창에서 카카오톡과 보낼 채팅방을 고르세요. 요약을 복사해 채팅방에 붙여넣을 수도 있습니다.",
      localHelp: "이미지를 저장한 뒤 카카오톡 채팅방에서 해당 파일을 첨부하거나, 요약을 복사해 붙여넣으세요.",
      linkNote: "링크를 전달하면 그 안에 담긴 수치도 함께 전달됩니다. 거래 행·식별자·파일명은 포함되지 않습니다.",
      groups: "추가·제외·공통 거래의 건수와 변화 금액도 포함", linkCopy: "일반 링크 복사", linkNative: "일반 링크 공유…", linkOpen: "받는 사람 화면 미리보기 ↗", linkPreview: "결과 링크", linkCopied: "일반 링크를 복사했습니다.", linkFallback: "선택된 주소를 복사해 채팅방에 붙여넣으세요. 휴대폰에서는 주소를 길게 눌러 복사할 수 있습니다.", linkHelp: "받은 사람은 파일 없이 결과를 열고, 바로 자기 파일로 비교할 수 있습니다.", otherExports: "이미지와 텍스트 요약에는 아래의 그룹별 집계도 포함됩니다.",
      kakaoNative: "카톡용 링크 공유…", kakaoChoose: "공유 창에서 카카오톡을 고르세요.",
      kakaoFailed: "공유를 마치지 못했습니다. 아래 카톡용 링크를 복사해 채팅방에 붙여넣으세요.",
      kakaoRetryCopy: "공유를 마치지 못했습니다. 카톡용 링크 복사를 누른 뒤 채팅방에 붙여넣으세요.",
      kakaoCopy: "카톡용 링크 복사", kakaoCopied: "카톡용 링크를 복사했습니다. 채팅방에 붙여넣으세요.",
      kakaoHelp: "카톡용 링크 열람, 자기 파일 비교 완료, 그 결과를 재공유한 링크의 열람을 브라우저별로 월 1회씩 셉니다. 거래 내역과 금액은 집계에 보내지 않습니다.",
      fullSize: "이미지 크게 보기",
      copy: "요약 복사", image: "이미지 다운로드 (.png)", text: "복사할 내용 보기", copied: "요약을 복사했습니다.",
      fallback: "아래 요약을 선택해 복사하세요.", failed: "이미지를 준비하지 못했습니다. 요약을 복사할 수 있습니다.",
      alt: "공유 이미지에 두 원장의 순손익과 거래 수를 표시합니다. 복사할 내용 보기에서도 같은 수치를 확인할 수 있습니다."
    }
  };
  let revision = 0;
  let imageUrl;
  let currency = "";
  let sharePending = false;
  let clipboardPending = false;
  let lastCopyMayContainAmounts = false;
  let inputGeneration = 0;
  let copiedVersion = null;
  let includeGroups = false;
  let hideAmounts = new URLSearchParams(globalThis.location.search).get("share") === "direction"
    || (location.protocol === "file:" && history.state?.compareShareHidden === true);

  function inputsChanged() {
    inputGeneration++;
  }

  // Remember only the input revision and disclosure settings, never the copied content.
  function copyVersion() {
    return [inputGeneration, hideAmounts, includeGroups, hideAmounts ? "" : currency].join("/");
  }

  function syncClipboardControls() {
    const host = document.getElementById("compare-share");
    for (const button of host.querySelectorAll("[data-copy-result]")) button.disabled = clipboardPending;
    const reminder = host.querySelector("#share-recopy");
    if (!reminder) return;
    reminder.hidden = !(hideAmounts && lastCopyMayContainAmounts);
    const previous = host.querySelector("#share-previous-run");
    previous.hidden = !reminder.hidden || copiedVersion === null || copiedVersion === copyVersion();
    host.querySelector("#share-kakao-copy").setAttribute("aria-describedby",
      previous.hidden ? "share-kakao-help" : "share-kakao-help share-previous-run");
    host.querySelector("#share-hide-amounts").setAttribute("aria-describedby",
      reminder.hidden ? "share-amount-note" : "share-amount-note share-recopy-note");
  }

  async function writeResultCopy(text, includesAmounts) {
    const source = copyVersion();
    clipboardPending = true;
    syncClipboardControls();
    try {
      await navigator.clipboard.writeText(text);
      // A pending write can finish after the user changes a file or sharing option.
      copiedVersion = source;
      lastCopyMayContainAmounts = includesAmounts;
    } finally {
      clipboardPending = false;
      syncClipboardControls();
    }
  }

  function supportedShare(payload) {
    if (typeof navigator.share !== "function") return false;
    try {
      return typeof navigator.canShare === "function" ? navigator.canShare(payload) : !payload.files;
    } catch {
      return false;
    }
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function snapshot(result, language) {
    const terms = words[language];
    const count = n => n.toLocaleString(language) + (language === "ko" ? "건" : n === 1 ? " trade" : " trades");
    const groups = ["added", "removed", "matched"];
    const fragment = hideAmounts
      ? globalThis.RESULT_LINK.encodeDirection(result, includeGroups)
      : globalThis.RESULT_LINK.encode(result, currency, includeGroups);
    let base, candidate, delta, rows, units, idNote;
    if (hideAmounts) {
      // Every outgoing format uses the same fields a recipient could read from the link.
      const shared = globalThis.RESULT_LINK.decode(fragment);
      base = {count: count(shared.baseline.count)};
      candidate = {count: count(shared.candidate.count)};
      delta = terms[shared.direction];
      rows = shared.attribution ? groups.map(key => ({label: terms[key], count: count(shared.attribution[key].count)})) : [];
      units = terms.hiddenUnits;
      idNote = globalThis.LEDGER_REPORT.idMatchNote(shared, language);
    } else {
      const formatter = new Intl.NumberFormat(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const money = cents => formatter.format(cents / 100);
      const signed = cents => (cents > 0 ? "+" : "") + money(cents);
      base = {value: money(result.baseline.net), count: count(result.baseline.count)};
      candidate = {value: money(result.candidate.net), count: count(result.candidate.count)};
      delta = signed(result.netDelta);
      rows = groups.map(key => ({
        label: terms[key], count: count(result.attribution[key].count), value: signed(result.attribution[key].impact)
      }));
      idNote = globalThis.LEDGER_REPORT.idMatchNote(result, language);
      units = currency ? (language === "ko" ? "금액 단위 " + currency + " · 수수료 차감 후" : "Amounts in " + currency + ", after fees.") : terms.units;
    }
    const toolLink = toolUrl + "?lang=" + language;
    const link = "https://cynkai.github.io/backtest-review-lab/result.html?lang=" + language + fragment;
    const text = [
      terms.heading,
      terms.baseline + " · " + entryText(base),
      terms.candidate + " · " + entryText(candidate),
      terms.delta + " · " + delta + " (" + terms.direction + ")",
      "",
      ...rows.map(row => row.label + " · " + row.count + (row.value === undefined ? "" : " · " + row.value)),
      ...(idNote.length ? [idNote.join(" ")] : []),
      ...(rows.length ? [""] : []),
      units, "Backtest Review Lab", link
    ].join("\n");
    const cardHeight = rows.length ? 1000 : 720;
    return {terms, base, candidate, delta, rows, units, idNote, text, link, toolLink, hideAmounts, cardHeight};
  }

  function entryText(entry, unit = "") {
    return entry.value === undefined ? entry.count : entry.value + unit + " · " + entry.count;
  }

  function drawCard(data) {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = data.cardHeight;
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
    write(data.units, 64, 207, 23, 1072, {color:palette.muted});
    write(data.terms.baseline, 64, 275, 25, 490, {color:palette.muted});
    write(data.terms.candidate, 640, 275, 25, 490, {color:palette.muted});
    write(data.base.value ?? data.base.count, 64, 333, 48, 490, {family:serif, weight:600});
    write(data.candidate.value ?? data.candidate.count, 640, 333, 48, 496, {family:serif, weight:600});
    if (!data.hideAmounts) {
      write(data.base.count, 64, 372, 24, 490, {color:palette.muted});
      write(data.candidate.count, 640, 372, 24, 496, {color:palette.muted});
    }
    context.fillStyle = palette.sheet;
    context.fillRect(64, 410, 1072, 164);
    write(data.terms.delta, 88, 454, 27, 1024);
    write(data.terms.direction, 88, 492, 22, 440, {color:palette.muted});
    write(data.delta, 1112, 546, 64, 1024, {align:"right", family:serif, weight:600});
    for (const [index, row] of data.rows.entries()) {
      const y = 635 + index * 77;
      write(row.label, 64, y, 27, 440);
      if (row.value !== undefined) write(row.count, 650, y, 25, 160, {align:"right", color:palette.muted});
      write(row.value ?? row.count, 1136, y, 30, 450, {align:"right", family:serif, weight:600});
      line(y + 24);
    }
    data.idNote.forEach((sentence, index) => {
      write(sentence, 64, 850 + index * 30, 23, 1072, {color:palette.muted});
    });
    write(data.toolLink, 64, canvas.height - 85, 22, 1072, {color:palette.muted});
    return canvas;
  }

  function checkbox(id, text, checked, description, change) {
    const label = element("label", undefined, "share-group-choice");
    const input = element("input");
    input.type = "checkbox";
    input.id = id;
    input.checked = checked;
    input.setAttribute("aria-describedby", description);
    input.addEventListener("change", () => change(input.checked));
    label.append(input, element("span", text));
    return label;
  }

  function currencyField(terms, refresh) {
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
    currencySelect.addEventListener("change", () => {
      currency = currencySelect.value;
      refresh("share-currency");
    });
    return currencyField;
  }

  function render(result, language, preserveHiddenSharing) {
    const host = document.getElementById("compare-share");
    if (!host) return;
    const current = ++revision;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = null;
    const wasOpen = host.querySelector("details")?.open ?? false;
    const textWasOpen = host.querySelector(".share-text")?.open ?? false;
    host.replaceChildren();
    host.hidden = !result;
    document.getElementById("compare-share-jump").textContent = hideAmounts ? words[language].hiddenResult : words[language].shareResult;
    if (!result) {
      currency = "";
      includeGroups = false;
      return;
    }
    const data = snapshot(result, language);
    const terms = data.terms;
    const disclosure = element("details", undefined, "share-disclosure evidence");
    disclosure.open = wasOpen;
    disclosure.append(element("summary", terms.title));
    const body = element("div", undefined, "share-body");
    function refresh(id) {
      render(result, language, preserveHiddenSharing);
      document.getElementById(id).focus({preventScroll:true});
    }
    const amountNote = element("p", hideAmounts ? terms.hiddenScope : terms.note, "fine");
    amountNote.id = "share-amount-note";
    body.append(checkbox("share-hide-amounts", terms.hideAmounts, hideAmounts, amountNote.id, checked => {
      hideAmounts = checked;
      if (checked) preserveHiddenSharing?.();
      refresh("share-hide-amounts");
    }), amountNote);
    const reminder = element("div");
    reminder.id = "share-recopy";
    const previousCopy = element("p", terms.copiedAmounts, "fine");
    previousCopy.id = "share-recopy-note";
    previousCopy.setAttribute("role", "status");
    const recopy = element("button", terms.recopy, "action secondary");
    recopy.id = "share-kakao-recopy";
    recopy.type = "button";
    recopy.setAttribute("aria-describedby", previousCopy.id);
    reminder.append(previousCopy, recopy);
    body.append(reminder);
    const previewHeading = element("h3", terms.sharedPreview, "share-link-heading");
    previewHeading.id = "share-link-heading";
    body.append(previewHeading);
    const linkNote = element("p", hideAmounts ? terms.forwardNote : terms.linkNote, "fine");
    linkNote.id = "share-link-disclosure";
    const overview = element("dl", undefined, "share-overview");
    overview.id = "share-link-overview";
    overview.setAttribute("aria-labelledby", previewHeading.id);
    const unit = !hideAmounts && currency ? " " + currency : "";
    const sharedRows = [
      [terms.baseline, entryText(data.base, unit)],
      [terms.candidate, entryText(data.candidate, unit)],
      [terms.delta, data.delta + unit]
    ];
    if (includeGroups) sharedRows.push(...data.rows.map(row => [row.label, entryText(row, unit)]));
    for (const [label, value] of sharedRows) {
      const row = element("div");
      row.append(element("dt", label), element("dd", value));
      overview.append(row);
    }
    body.append(overview, element("p", data.units, "fine"));
    const kakaoActions = element("div", undefined, "share-actions");
    const linkActions = element("div", undefined, "share-actions share-standard-actions");
    function kakaoUrl() {
      const url = new URL(data.link);
      url.searchParams.set("via", "kakao");
      if (globalThis.PILOT_METRICS?.relayEligible?.()) url.searchParams.set("relay", "1");
      return url.href;
    }
    const canShareKakaoLink = supportedShare({url:kakaoUrl()});
    const kakaoHelp = element("p", canShareKakaoLink ? terms.kakaoChoose + " " + terms.kakaoHelp : terms.kakaoHelp, "fine");
    kakaoHelp.id = "share-kakao-help";
    const kakaoNative = element("button", terms.kakaoNative, "action");
    kakaoNative.id = "share-kakao-native";
    kakaoNative.type = "button";
    kakaoNative.hidden = !canShareKakaoLink;
    kakaoNative.disabled = sharePending;
    kakaoNative.setAttribute("aria-describedby", kakaoHelp.id);
    const kakaoCopy = element("button", terms.kakaoCopy, canShareKakaoLink ? "action secondary" : "action");
    kakaoCopy.id = "share-kakao-copy";
    kakaoCopy.type = "button";
    const previousRun = element("p", terms.previousRun, "fine");
    previousRun.id = "share-previous-run";
    previousRun.setAttribute("role", "status");
    const linkCopy = element("button", terms.linkCopy, "action secondary");
    linkCopy.id = "share-link-copy";
    linkCopy.type = "button";
    const linkNative = element("button", terms.linkNative, "action secondary");
    linkNative.id = "share-link-native";
    linkNative.type = "button";
    linkNative.hidden = !supportedShare({url:data.link});
    linkNative.disabled = sharePending;
    const linkOpen = element("a", terms.linkOpen, "action secondary");
    linkOpen.id = "share-link-open";
    const publicLink = new URL(data.link);
    linkOpen.href = location.protocol === "file:"
      ? new URL("result.html" + publicLink.search + publicLink.hash, location.href).href : data.link;
    linkOpen.target = "_blank";
    linkOpen.rel = "noopener noreferrer";
    kakaoActions.append(kakaoNative, kakaoCopy);
    linkActions.append(linkCopy, linkNative, linkOpen);
    const linkStatus = element("p", "", "fine");
    linkStatus.id = "share-link-status";
    linkStatus.setAttribute("role", "status");
    const linkPreview = element("textarea");
    linkPreview.id = "share-link-preview";
    linkPreview.readOnly = true;
    linkPreview.rows = 5;
    linkPreview.value = data.link;
    linkPreview.setAttribute("aria-label", terms.linkPreview);
    linkPreview.setAttribute("aria-describedby", linkStatus.id);
    linkPreview.spellcheck = false;
    linkPreview.hidden = true;
    body.append(kakaoActions, previousRun, linkStatus, linkPreview, linkNote, kakaoHelp);
    if (!hideAmounts) body.append(currencyField(terms, refresh));
    body.append(checkbox("share-link-groups", hideAmounts ? terms.groupCounts : terms.groups, includeGroups, linkNote.id, checked => {
      includeGroups = checked;
      refresh("share-link-groups");
    }));
    body.append(linkActions, element("p", terms.linkHelp, "fine"));
    let linkAction = 0;
    function startLinkAction(actions) {
      actions.after(linkStatus, linkPreview);
      linkStatus.textContent = "";
      linkPreview.hidden = true;
      return ++linkAction;
    }
    function offerManualCopy(field) {
      if (!data.hideAmounts) {
        lastCopyMayContainAmounts = true;
        syncClipboardControls();
      }
      field.focus();
      field.select();
    }
    function selectLink(url, message) {
      linkStatus.textContent = message;
      linkPreview.value = url;
      linkPreview.hidden = false;
      offerManualCopy(linkPreview);
      linkPreview.scrollIntoView({block:"nearest"});
    }
    async function copyLink(url, copiedMessage, actions) {
      if (current !== revision || clipboardPending) return;
      const action = startLinkAction(actions);
      try {
        await writeResultCopy(url, !data.hideAmounts);
        if (current === revision && action === linkAction) {
          linkStatus.textContent = copiedMessage;
          if (actions === reminder) document.getElementById("share-hide-amounts").focus({preventScroll:true});
        }
      } catch {
        if (current === revision && action === linkAction) selectLink(actions === linkActions ? url : kakaoUrl(), terms.linkFallback);
      }
    }
    recopy.addEventListener("click", () => copyLink(kakaoUrl(), terms.kakaoCopied, reminder));
    kakaoCopy.addEventListener("click", () => copyLink(kakaoUrl(), terms.kakaoCopied, kakaoActions));
    linkCopy.addEventListener("click", () => copyLink(data.link, terms.linkCopied, linkActions));
    function setSharePending(value) {
      sharePending = value;
      for (const button of host.querySelectorAll("#share-native, #share-link-native, #share-kakao-native")) button.disabled = value;
    }
    async function share(payload, feedback, actions) {
      if (current !== revision || sharePending || !payload) return;
      const action = actions ? startLinkAction(actions) : null;
      setSharePending(true);
      linkPreview.hidden = true;
      try {
        await navigator.share(payload);
        if (current === revision && (!actions || action === linkAction)) feedback.textContent = terms.shared;
      } catch (error) {
        if (current !== revision || (actions && action !== linkAction)) return;
        if (error?.name === "AbortError") feedback.textContent = terms.cancelled;
        else if (actions === kakaoActions) {
          if (typeof navigator.clipboard?.writeText === "function") {
            feedback.textContent = terms.kakaoRetryCopy;
            kakaoCopy.focus();
          } else selectLink(kakaoUrl(), terms.kakaoFailed);
        }
        else feedback.textContent = terms.shareFailed;
      } finally {
        setSharePending(false);
      }
    }
    kakaoNative.addEventListener("click", () => share({url:kakaoUrl()}, linkStatus, kakaoActions));
    linkNative.addEventListener("click", () => share({url:data.link}, linkStatus, linkActions));
    if (!hideAmounts) body.append(element("p", terms.otherExports, "share-other-exports fine"));
    const image = element("img");
    image.id = "share-card-preview";
    image.width = 1200;
    image.height = data.cardHeight;
    image.alt = [hideAmounts ? terms.hiddenAlt : terms.alt, ...data.idNote].join(" ");
    image.hidden = true;
    const imageLink = element("a");
    imageLink.id = "share-full-size";
    imageLink.target = "_blank";
    imageLink.rel = "noopener";
    imageLink.setAttribute("aria-label", terms.fullSize);
    imageLink.hidden = true;
    imageLink.append(image);
    imageLink.append(element("span", terms.fullSize, "share-image-caption"));
    const actions = element("div", undefined, "share-actions");
    const copy = element("button", terms.copy, "action secondary");
    copy.id = "share-copy";
    copy.type = "button";
    const download = element("a", terms.image, "action secondary");
    download.id = "share-image";
    download.download = "backtest-comparison-" + (hideAmounts ? "direction-" : "") + language + ".png";
    download.hidden = true;
    const native = element("button", terms.nativeText, "action");
    native.id = "share-native";
    native.type = "button";
    native.hidden = true;
    native.disabled = sharePending;
    let sharePayload;
    native.addEventListener("click", () => share(sharePayload, status));
    actions.append(native, copy, download);
    body.append(actions);
    const help = element("p", terms.localHelp, "fine");
    help.id = "share-help";
    body.append(help);
    const status = element("p", "", "fine");
    status.id = "share-status";
    status.setAttribute("role", "status");
    body.append(status);
    body.append(imageLink);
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
    for (const field of [preview, linkPreview]) field.addEventListener("copy", () => {
      if (current !== revision || field.selectionStart === field.selectionEnd) return;
      // A manual copy can prompt a reminder, but cannot confirm that it replaced an older copy.
      const version = copyVersion();
      copiedVersion = copiedVersion === null || copiedVersion === version ? version : "unknown";
      if (!data.hideAmounts) lastCopyMayContainAmounts = true;
      syncClipboardControls();
    });
    textDetails.append(preview);
    body.append(textDetails);
    disclosure.append(body);
    for (const button of [recopy, kakaoCopy, linkCopy, copy]) button.dataset.copyResult = "";
    host.append(disclosure);
    syncClipboardControls();
    copy.addEventListener("click", async () => {
      if (current !== revision || clipboardPending) return;
      try {
        await writeResultCopy(data.text, !data.hideAmounts);
        if (current === revision) status.textContent = terms.copied;
      } catch {
        if (current === revision) {
          status.textContent = terms.fallback;
          textDetails.open = true;
          offerManualCopy(preview);
        }
      }
    });
    function prepareSharing(blob) {
      if (current !== revision) return;
      const text = {text:data.text};
      sharePayload = supportedShare(text) ? text : null;
      if (blob && typeof File === "function" && typeof navigator.canShare === "function") {
        try {
          const file = new File([blob], download.download, {type:"image/png"});
          const filePayload = {files:[file]};
          if (supportedShare(filePayload)) sharePayload = filePayload;
        } catch {
          // Browsers without a usable File constructor can still share the summary.
        }
      }
      native.hidden = !sharePayload;
      native.textContent = sharePayload?.files ? terms.native : terms.nativeText;
      help.textContent = sharePayload?.files ? terms.imageHelp : sharePayload ? terms.textHelp : terms.localHelp;
    }
    try {
      drawCard(data).toBlob(blob => {
        if (current !== revision) return;
        if (!blob) {
          status.textContent = terms.failed;
          prepareSharing(null);
          return;
        }
        imageUrl = URL.createObjectURL(blob);
        image.src = imageUrl;
        image.hidden = false;
        imageLink.href = imageUrl;
        imageLink.hidden = false;
        download.href = imageUrl;
        download.hidden = false;
        prepareSharing(blob);
      }, "image/png");
    } catch {
      status.textContent = terms.failed;
      prepareSharing(null);
    }
  }

  function open() {
    const host = document.getElementById("compare-share");
    const disclosure = host?.querySelector(".share-disclosure");
    if (!disclosure || host.hidden) return;
    disclosure.open = true;
    host.scrollIntoView({block:"start"});
    disclosure.querySelector("summary").focus({preventScroll:true});
  }

  globalThis.COMPARE_SHARE = {render, open, inputsChanged, hidesAmounts: () => hideAmounts};
})();
