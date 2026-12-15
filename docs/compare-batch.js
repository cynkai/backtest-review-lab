(() => {
  "use strict";

  const labels = {
    ko: {
      add: "여러 파일 추가", cancel: "읽기 취소",
      help: n => "수정 파일을 " + n + "개까지 골라 목록에만 추가합니다. 현재 비교와 공유 결과는 유지됩니다.",
      full: "목록을 다 채웠습니다. 저장한 결과를 삭제하면 더 추가할 수 있습니다.",
      limit: (n, room) => n + "개를 선택했습니다. " + room + "개 이하로 다시 선택하세요. 아직 추가한 파일은 없습니다.",
      progress: (i, n) => "파일 읽는 중 " + i + "/" + n,
      added: (n, all) => all + "개 중 " + n + "개 추가", cancelled: "읽기를 취소했습니다. 목록은 그대로입니다.",
      unmatched: "고정한 거래와 일치하는 ID가 없습니다.",
      fileEncoding: "CP949를 선택하고 이 파일을 다시 추가하세요.",
      spreadsheetFile: "시트를 CSV로 저장한 뒤 추가하세요.",
      duplicateId: "거래 ID가 중복됩니다.", tooLarge: "파일 크기가 1 MB를 넘습니다.",
      tooMany: "거래가 10,000건을 넘습니다.", mapping: "이 파일을 따로 열어 거래 ID와 손익 열을 확인하세요.",
      invalid: "이 파일만 따로 열어 열 이름과 값을 확인하세요.",
      line: n => n + "행"
    },
    en: {
      add: "Add multiple files", cancel: "Cancel import",
      help: n => "Add up to " + n + " files to this list. The active comparison and share preview stay unchanged.",
      full: "The list is full. Remove a saved result to make room.",
      limit: (n, room) => "You picked " + n + " files. Pick up to " + room + " instead. No files were added.",
      progress: (i, n) => "Reading file " + i + " of " + n,
      added: (n, all) => "Added " + n + " of " + all, cancelled: "Import cancelled. The list is unchanged.",
      unmatched: "No pinned IDs match.", fileEncoding: "Select CP949 and add this file again.",
      spreadsheetFile: "Export the sheet as a CSV first.", duplicateId: "Duplicate trade ID.",
      tooMany: "More than 10,000 trades.", mapping: "Open this file separately to check the ID and P&L columns.",
      tooLarge: "File exceeds 1 MB.", invalid: "Open this file separately to check its columns and values.",
      line: n => "Line " + n
    }
  };
  const get = id => document.getElementById("batch-" + id);
  const file = get("file"), add = get("add"), korean = get("korean");
  const controls = get("controls"), cancel = get("cancel");
  file.accept = document.getElementById("compare-pair-file").accept;
  let terms, room, request, message;
  let errors = [];

  function feedback() {
    add.disabled = !room || !!request?.reading;
    cancel.hidden = !request?.reading;
    korean.disabled = !!request?.reading;
    get("help").textContent = room ? terms.help(room) : terms.full;
    get("status").textContent = message ? message(terms) : "";
    get("errors").replaceChildren(...errors.map(({name, code, line}) => {
      const item = document.createElement("li");
      const label = document.createElement("bdi");
      label.textContent = name;
      item.append(label, " · ", line ? terms.line(line) + " · " : "", terms[code]);
      return item;
    }));
  }

  function reset() {
    request = message = null;
    errors = [];
    file.value = "";
    if (terms) feedback();
  }

  function hide() {
    reset();
    controls.hidden = true;
    korean.checked = false;
  }

  function render(language, available, practice) {
    terms = labels[language];
    room = available;
    controls.hidden = practice;
    add.textContent = terms.add;
    cancel.textContent = terms.cancel;
    feedback();
  }

  add.addEventListener("click", () => {
    request = {allowKorean: korean.checked};
    file.click();
  });
  file.addEventListener("cancel", () => { request = null; });
  cancel.addEventListener("click", () => {
    request = null;
    message = t => t.cancelled;
    feedback();
    add.focus();
  });

  file.addEventListener("change", async () => {
    const job = request;
    const files = Array.from(file.files);
    file.value = "";
    if (!job || !files.length) return;
    const count = files.length;
    errors = [];
    if (count > room) {
      request = null;
      const capacity = room;
      message = t => t.limit(count, capacity);
      feedback();
      return;
    }
    job.reading = true;
    // Commit once. Changing the pin, editing either file or cancelling invalidates this job.
    const results = [], failures = [];
    for (const [index, input] of files.entries()) {
      message = t => t.progress(index + 1, count);
      feedback();
      const name = input.name;
      if (input.size > globalThis.LEDGER_FILE.maxBytes) {
        failures.push({name, code: "tooLarge"});
        continue;
      }
      try {
        const bytes = await input.arrayBuffer();
        if (job !== request) return;
        const decoded = globalThis.LEDGER_FILE.decode(bytes, {allowKorean: job.allowKorean});
        const {columns, summary} = globalThis.COMPARE_FOLLOW.evaluate(decoded.text.replace(/\r\n?/g, "\n"));
        if (!summary.coverage) {
          failures.push({name, code: "unmatched"});
          continue;
        }
        const proof = await globalThis.COMPARE_REOPEN.proof(bytes, decoded.encoding);
        if (job !== request) return;
        const verification = proof && {...proof, layout: globalThis.LEDGER_AUDIT.revisionLayout(columns)};
        results.push({key: {}, name, verification, ...summary});
      } catch (error) {
        if (job !== request) return;
        const code = ["fileEncoding", "spreadsheetFile", "duplicateId", "tooLarge", "tooMany", "mapping"].includes(error.code)
          ? error.code : "invalid";
        failures.push({name, code, line: error.line});
      }
    }
    request = null;
    const added = results.length;
    message = t => t.added(added, count);
    errors = failures;
    if (added) globalThis.COMPARE_SHORTLIST.append(results);
    feedback();
    if (added && !failures.length) document.getElementById("shortlist-jump").click();
  });

  globalThis.COMPARE_BATCH = {render, hide, reset};
})();
