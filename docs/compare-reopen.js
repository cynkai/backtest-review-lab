(() => {
  "use strict";

  const labels = {
    ko: {
      file: n => n + "번 원본 찾아 적용", apply: n => n + "번을 수정본으로 적용",
      hint: "원본을 포함해 최대 6개를 고르세요. 내용이 같은 파일을 찾아 이 기기에서 다시 비교합니다.",
      ready: "적용하면 기준 원장과 다시 비교하고 공유 미리보기도 바뀝니다.",
      active: "현재 수정본입니다.", current: "현재 수정본", cancel: "취소",
      unavailable: "이 항목은 원본 확인이 어렵습니다. 수정본 파일을 직접 열어 비교하세요.",
      reading: "원본을 확인하고 있습니다.", limit: "한 번에 6개까지 선택하세요.",
      mismatch: "같은 내용의 원본이 없어 현재 수정본을 유지했습니다. 저장할 때 쓴 파일을 다시 골라 주세요.",
      error: "파일을 확인할 수 없어 현재 수정본을 유지했습니다. 원본 파일을 다시 골라 주세요.",
      blocked: "이 브라우저에서는 자동으로 바꿀 수 없습니다. 수정본 파일을 직접 열어 주세요."
    },
    en: {
      file: n => "Find file for #" + n, apply: n => "Use #" + n + " as candidate",
      hint: "Pick up to six files including the original. An exact match will be compared on this device.",
      ready: "Applying this revision compares it with the baseline and updates the share preview.",
      active: "This is the current candidate.", current: "Current candidate", cancel: "Cancel",
      unavailable: "This entry cannot be verified. Open the candidate file directly to compare it.",
      reading: "Checking for an exact match…", limit: "Choose up to six files at a time.",
      mismatch: "No exact match. The current candidate is unchanged. Try the original file you used.",
      error: "Could not verify the file. The current candidate is unchanged. Try the original again.",
      blocked: "This browser could not switch files. Open the candidate file directly."
    }
  };
  const get = id => document.getElementById("reopen" + (id ? "-" + id : ""));
  const file = get("file"), choose = get("choose"), cancel = get("cancel"), status = get("status");
  file.accept = document.getElementById("compare-pair-file").accept;
  let app, entry, mode, job, terms;

  // The list has no file handles. Bind a layout to the original bytes, independent
  // of names, encodings, and trades that fall outside the selected decline.
  async function proof(bytes, encoding) {
    try {
      const hash = await globalThis.crypto.subtle.digest("SHA-256", bytes);
      const digest = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
      return {digest, allowKorean: encoding === "euc-kr"};
    } catch {
      return null;
    }
  }

  function feedback(state = "") {
    if (state !== "reading") job = null;
    choose.disabled = !!job;
    cancel.hidden = !job;
    status.dataset.state = state;
    status.textContent = state ? terms[state] : "";
  }

  function hide() {
    entry = mode = null;
    file.value = "";
    feedback();
    get().hidden = choose.hidden = get("active").hidden = true;
    get("active").textContent = get("help").textContent = choose.textContent = "";
  }

  function render(selected, language, existing) {
    const next = app.mode(selected);
    if (entry !== selected || next !== mode || terms !== labels[language]) hide();
    entry = selected;
    mode = next;
    terms = labels[language];
    const current = existing && app.mode(existing) === "active";
    get("active").hidden = !current;
    get("active").textContent = current ? terms.current + " #" + existing.number + " · " + app.name() : "";
    get().hidden = mode === "baseline";
    choose.hidden = !["file", "demo", "previous"].includes(mode);
    choose.textContent = (mode === "file" ? terms.file : terms.apply)(entry.number);
    cancel.textContent = terms.cancel;
    get("help").textContent = mode === "file" ? terms.hint : choose.hidden ? terms[mode] ?? "" : terms.ready;
  }

  choose.addEventListener("click", () => {
    if (!entry || choose.disabled || choose.hidden) return;
    feedback();
    if (mode !== "file") {
      if (!app.activate(entry)) feedback("blocked");
      return;
    }
    job = {entry};
    file.click();
  });
  file.addEventListener("cancel", () => feedback());
  cancel.addEventListener("click", () => {
    feedback();
    choose.focus();
  });
  file.addEventListener("change", async () => {
    const request = job;
    const files = Array.from(file.files);
    file.value = "";
    if (!request || !files.length) return feedback();
    if (files.length > 6) return feedback("limit");
    feedback("reading");
    const {verification} = request.entry;
    let failed = false;
    for (const input of files) {
      if (input.size > globalThis.LEDGER_FILE.maxBytes) continue;
      try {
        const bytes = await input.arrayBuffer();
        if (job !== request) return;
        const check = await proof(bytes);
        if (job !== request) return;
        if (!check) return feedback("error");
        if (check.digest !== verification.digest) continue;
        const decoded = globalThis.LEDGER_FILE.decode(bytes, {allowKorean: verification.allowKorean});
        const text = decoded.text.replace(/\r\n?/g, "\n");
        const {columns, summary} = globalThis.COMPARE_FOLLOW.evaluate(text, verification.layout);
        if (Object.keys(summary).some(key => summary[key] !== request.entry[key])) return feedback("error");
        if (!app.activate(request.entry, {file: input, text, columns, encoding: decoded.encoding})) feedback("blocked");
        return;
      } catch {
        if (job !== request) return;
        failed = true;
      }
    }
    feedback(failed ? "error" : "mismatch");
  });

  globalThis.COMPARE_REOPEN = {setup(callbacks) { app = callbacks; }, proof, hide, render};
})();
