(() => {
  "use strict";

  const maxInputLength = 1_000_000;
  const maxHeaderLine = 50;
  const maxTrades = 10_000;
  const maxCents = 100_000_000_000;
  const amountPattern = /^-?[0-9]+(?:\.[0-9]{1,2})?$/;
  const groupedAmountPattern = /^-?[1-9][0-9]{0,2}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?$/;

  function fail(code, message, line) {
    const error = new Error(message);
    error.code = code;
    if (line !== undefined) error.line = line;
    throw error;
  }

  function* csvRows(csv, delimiter, offset, headerLine) {
    if (offset === 0 && csv.charCodeAt(0) === 0xFEFF) offset++;
    let line = headerLine || 1;

    function consumeLineEnding(allowBareCR = headerLine > 0) {
      if (csv[offset] === "\n") offset++;
      else if (csv[offset] === "\r" && csv[offset + 1] === "\n") offset += 2;
      else if (allowBareCR && csv[offset] === "\r") offset++;
      else return false;
      line++;
      return true;
    }

    function readField(rowLine) {
      if (csv[offset] !== '"') {
        const start = offset;
        while (offset < csv.length && csv[offset] !== delimiter && !"\r\n".includes(csv[offset])) {
          if (csv[offset] === '"') fail("syntax", "Unexpected quote in CSV field.", rowLine);
          offset++;
        }
        return csv.slice(start, offset);
      }
      let start = ++offset;
      let value = "";
      while (offset < csv.length) {
        if (csv[offset] === '"') {
          value += csv.slice(start, offset++);
          if (csv[offset] !== '"') return value;
          value += '"';
          start = ++offset;
        } else if (!consumeLineEnding(true)) {
          offset++;
        }
      }
      fail("syntax", "Unclosed quote in CSV field.", rowLine);
    }

    while (offset < csv.length) {
      if (consumeLineEnding()) continue;
      const rowLine = line;
      const starts = [offset];
      const fields = [readField(rowLine)];
      while (csv[offset] === delimiter) {
        offset++;
        starts.push(offset);
        fields.push(readField(rowLine));
      }
      const rowEnd = offset;
      if (offset < csv.length && !consumeLineEnding()) {
        fail("syntax", "Expected a comma or line ending after the CSV field.", rowLine);
      }
      yield { fields, starts, rowEnd, line: rowLine };
    }
  }

  const columnAliases = {
    trade_id: ["trade_id", "trade id", "tradeid", "거래 id", "거래id", "거래_id", "거래번호", "거래 번호"],
    gross: ["gross", "gross pnl", "gross p&l", "gross profit", "gross_profit", "gross_pnl", "수수료 차감 전 손익", "수수료차감전손익"],
    fees: ["fees", "fee", "commission", "commissions", "total fees", "total_fees", "수수료", "총수수료", "총 수수료"],
    kept: ["kept", "included", "포함", "포함여부", "포함 여부"]
  };

  function matchingColumns(headers, field) {
    return headers.filter(name => columnAliases[field].includes(name.trim().toLowerCase()));
  }

  function checkInput(csvText) {
    if (typeof csvText !== "string") fail("empty", "Provide the ledger as CSV text.");
    if (csvText.length > maxInputLength) fail("tooLarge", "CSV text exceeds 1,000,000 characters.");
  }

  function rawCell(text, cell) {
    checkInput(text);
    if (!cell || !["gross", "fees", "kept", "trade_id"].includes(cell.field)
        || !Number.isInteger(cell.start) || !Number.isInteger(cell.end)
        || cell.start < 0 || cell.end < cell.start || cell.end > text.length) {
      fail("cell", "Select a valid field from the current ledger.");
    }
    const raw = text.slice(cell.start, cell.end);
    const valid = raw.startsWith('"') ? /^"(?:[^"]|"")*"$/u.test(raw) : !/["\r\n]/u.test(raw);
    if (!valid) fail("cell", "Select a valid field from the current ledger.");
    return raw;
  }

  function cellValue(text, cell) {
    const raw = rawCell(text, cell);
    return raw.startsWith('"') ? raw.slice(1, -1).replaceAll('""', '"') : raw;
  }

  function replaceCell(text, cell, value, delimiter) {
    const raw = rawCell(text, cell);
    if (typeof value !== "string") fail("cell", "Provide the replacement field as text.");
    checkDelimiter(delimiter);
    if (value.length > maxInputLength) fail("tooLarge", "CSV text exceeds 1,000,000 characters.");
    const quoted = raw.startsWith('"') || value.includes(delimiter) || /["\r\n]/u.test(value);
    const replacement = quoted ? '"' + value.replaceAll('"', '""') + '"' : value;
    if (text.length - raw.length + replacement.length > maxInputLength) {
      fail("tooLarge", "CSV text exceeds 1,000,000 characters.");
    }
    return text.slice(0, cell.start) + replacement + text.slice(cell.end);
  }

  function* headerLines(csvText) {
    const endings = /\r\n?|\n/g;
    let start = 0;
    for (let line = 1; line <= maxHeaderLine && start < csvText.length; line++) {
      const ending = endings.exec(csvText);
      const label = csvText.slice(start, ending?.index ?? csvText.length).trim();
      yield { line, start, label };
      if (!ending) break;
      start = endings.lastIndex;
    }
  }

  function headerLineOptions(csvText) {
    checkInput(csvText);
    const options = [];
    for (const { line, label } of headerLines(csvText)) {
      if (!label) continue;
      const preview = label.length <= 80 ? label : label.slice(0, 79).replace(/[\uD800-\uDBFF]$/u, "") + "…";
      options.push({ line, preview });
    }
    return options;
  }

  function checkHeaderLine(headerLine) {
    if (!Number.isInteger(headerLine) || headerLine < 0 || headerLine > maxHeaderLine) {
      fail("headerLine", "Choose a header from the first 50 physical lines.");
    }
  }

  function headerOffset(csvText, headerLine = 0) {
    checkInput(csvText);
    checkHeaderLine(headerLine);
    if (headerLine === 0) return 0;
    for (const { line, start, label } of headerLines(csvText)) {
      if (line === headerLine) {
        if (label) return start;
        break;
      }
    }
    fail("headerLine", "The selected header line is blank or missing.", headerLine);
  }

  function detectDelimiter(csvText, start, headerLine) {
    const found = new Set();
    let quoted = false;
    let started = false;
    if (start === 0 && csvText.charCodeAt(0) === 0xFEFF) start++;
    for (let offset = start; offset < csvText.length; offset++) {
      const character = csvText[offset];
      if (!started && (character === "\r" || character === "\n")) continue;
      started = true;
      if (character === '"') {
        if (quoted && csvText[offset + 1] === '"') offset++;
        else quoted = !quoted;
      } else if (!quoted) {
        if (character === "\r" || character === "\n") break;
        if ([",", "\t", ";"].includes(character)) found.add(character);
      }
    }
    if (found.size > 1) fail("delimiter", "Choose the delimiter used by this file.", headerLine || undefined);
    return found.values().next().value ?? ",";
  }

  function checkDelimiter(delimiter) {
    if (![",", "\t", ";"].includes(delimiter)) fail("delimiter", "Choose comma, tab or semicolon.");
  }

  function readHeader(csvText, delimiter, headerLine = 0, allowUnnamed = false) {
    const offset = headerOffset(csvText, headerLine);
    delimiter ??= detectDelimiter(csvText, offset, headerLine);
    checkDelimiter(delimiter);
    const rows = csvRows(csvText, delimiter, offset, headerLine);
    const header = rows.next().value;
    if (!header) fail("empty", "The CSV needs a header row.");
    const namedHeaders = header.fields.filter(name => name.trim());
    const hasUnnamed = namedHeaders.length !== header.fields.length;
    if (new Set(namedHeaders).size !== namedHeaders.length || (hasUnnamed && (!allowUnnamed || namedHeaders.length < 3))) {
      fail("header", "Use unique, nonempty column names.", header.line);
    }
    return { rows, header, namedHeaders, delimiter };
  }

  function checkAmountFormat(format = "plain") {
    if (format !== "plain" && format !== "grouped") fail("amountFormat", "Choose a supported amount format.");
    return format;
  }

  function inspectColumns(csvText, { delimiter: selectedDelimiter, mapping: selectedMapping, amountFormat, headerLine } = {}) {
    const { header, namedHeaders: headers, delimiter } = readHeader(csvText, selectedDelimiter, headerLine, true);
    let mapping;
    if (selectedMapping === undefined) {
      mapping = {};
      for (const field of Object.keys(columnAliases)) {
        const matches = matchingColumns(headers, field);
        mapping[field] = headers.includes(field) ? field : matches.length === 1 ? matches[0] : "";
      }
    } else {
      mapping = mappedNames(headers, selectedMapping, header.line);
    }
    const columns = { headers, delimiter, mapping, requiresKept: matchingColumns(headers, "kept").length > 0 };
    if (checkAmountFormat(amountFormat) === "grouped") columns.amountFormat = amountFormat;
    if (headerLine) columns.headerLine = headerLine;
    return columns;
  }

  function mappedNames(headers, mapping, line) {
    const fields = ["trade_id", "gross", "fees", "kept"];
    if (!mapping || fields.some(field => typeof mapping[field] !== "string")) {
      fail("mapping", "Choose columns for trade ID, gross P&L and fees.", line);
    }
    const required = fields.slice(0, 3);
    if (matchingColumns(headers, "kept").length) required.push("kept");
    const selected = fields.map(field => mapping[field]).filter(name => name !== "");
    if (required.some(field => !mapping[field]) || selected.some(name => !headers.includes(name)) || new Set(selected).size !== selected.length) {
      fail("mapping", "Choose a different existing column for each field, including an existing inclusion column.", line);
    }
    return mapping;
  }

  function readCents(value, column, line, amountFormat) {
    const negative = value.startsWith("-");
    const message = column === "gross" ? "Gross must be a signed decimal amount with up to two decimal places."
      : "Fees must be a nonnegative decimal amount with up to two decimal places.";
    const grouped = value.includes(",");
    const valid = grouped ? amountFormat !== undefined && groupedAmountPattern.test(value) : amountPattern.test(value);
    if (!valid || (column === "fees" && negative)) fail(column, message, line);
    if (grouped) value = value.replaceAll(",", "");
    const [whole, fraction = ""] = (negative ? value.slice(1) : value).split(".");
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    if (cents > maxCents) fail(column, "Amount exceeds the per-trade limit of 1,000,000,000.", line);
    if (grouped && amountFormat === "plain") {
      fail("groupedAmount", "Choose the thousands-comma amount format for this ledger to read grouped amounts.", line);
    }
    return negative && cents !== 0 ? -cents : cents;
  }

  function newLedger() {
    return { peak: 0, totals: { count: 0, wins: 0, gross: 0, fees: 0, net: 0, drawdown: 0 } };
  }

  function record(ledger, gross, fees) {
    const { totals } = ledger;
    const net = gross - fees;
    totals.count++;
    if (net > 0) totals.wins++;
    totals.gross += gross;
    totals.fees += fees;
    totals.net += net;
    ledger.peak = Math.max(ledger.peak, totals.net);
    totals.drawdown = Math.max(totals.drawdown, ledger.peak - totals.net);
  }

  function* readTrades(csvText, requireIds, columns) {
    checkInput(csvText);
    const amountFormat = requireIds ? checkAmountFormat(columns?.amountFormat) : undefined;
    const { rows, header, namedHeaders } = readHeader(csvText, columns?.delimiter ?? ",", columns?.headerLine, requireIds && columns !== undefined);
    const names = header.fields;
    const required = requireIds ? ["trade_id", "gross", "fees"] : ["gross", "fees", "kept"];
    const mapping = columns === undefined ? { trade_id: "trade_id", gross: "gross", fees: "fees", kept: "kept" }
      : mappedNames(namedHeaders, columns?.mapping, header.line);
    if (required.some(name => !names.includes(mapping[name]))) {
      fail("header", requireIds ? "Use unique column names and include trade_id, gross and fees."
        : "The CSV needs unique column names and must include gross, fees and kept.", header.line);
    }

    const grossIndex = names.indexOf(mapping.gross);
    const feeIndex = names.indexOf(mapping.fees);
    const keptIndex = mapping.kept ? names.indexOf(mapping.kept) : -1;
    const idIndex = names.indexOf(mapping.trade_id);
    const ids = requireIds ? new Map() : null;
    let count = 0;
    for (const { fields, starts, rowEnd, line } of rows) {
      count++;
      if (count > maxTrades) fail("tooMany", "The CSV exceeds 10,000 trades.", line);
      if (fields.length !== names.length) fail("shape", "The row has a different number of fields than the header.", line);
      try {
        const gross = readCents(fields[grossIndex], "gross", line, amountFormat);
        const fees = readCents(fields[feeIndex], "fees", line, amountFormat);
        const selection = keptIndex === -1 ? "1" : fields[keptIndex];
        if (selection !== "0" && selection !== "1") fail("kept", "Kept must be 0 or 1.", line);
        const id = fields[idIndex];
        if (ids) {
          if (!id || id !== id.trim()) fail("tradeId", "Trade IDs must be nonempty and have no surrounding whitespace.", line);
          if (ids.has(id)) fail("duplicateId", "Use each trade ID only once in this run.", line);
          ids.set(id, line);
        }
        yield { id, gross, fees, included: selection === "1" };
      } catch (error) {
        if (requireIds) {
          const field = { gross: "gross", fees: "fees", kept: "kept", tradeId: "trade_id", duplicateId: "trade_id" }[error.code];
          if (field) {
            const index = names.indexOf(mapping[field]);
            error.cell = { field, start: starts[index], end: index + 1 < starts.length ? starts[index + 1] - 1 : rowEnd };
            if (error.code === "duplicateId") error.firstLine = ids.get(fields[idIndex]);
          }
        }
        throw error;
      }
    }
  }

  function review(csvText, { includeCurve = false } = {}) {
    const all = newLedger();
    const kept = newLedger();
    const curve = includeCurve ? { all: [0], kept: [0] } : null;
    let missedGains = 0;
    let avoidedLosses = 0;
    for (const { gross, fees, included } of readTrades(csvText, false)) {
      record(all, gross, fees);
      if (included) {
        record(kept, gross, fees);
      } else {
        const net = gross - fees;
        missedGains += Math.max(0, net);
        avoidedLosses += Math.max(0, -net);
      }
      if (curve) {
        curve.all.push(all.totals.net);
        curve.kept.push(kept.totals.net);
      }
    }
    if (!all.totals.count) fail("empty", "The CSV needs at least one trade.");
    const result = { trades: all.totals.count, all: all.totals, kept: kept.totals, missedGains, avoidedLosses };
    if (curve) result.curve = curve;
    return result;
  }

  function readRun(csvText, side, columns, includePath) {
    const ledger = newLedger();
    const byId = new Map();
    const path = includePath ? {
      ids: [null], equity: [0], fees: [0], periods: [], peak: null, trough: null, recovery: null
    } : null;
    let period = null, deepest = null, worst = 0;
    try {
      for (const trade of readTrades(csvText, true, columns)) {
        if (!trade.included) continue;
        record(ledger, trade.gross, trade.fees);
        byId.set(trade.id, trade);
        if (!path) continue;
        const { count, net } = ledger.totals;
        path.ids.push(trade.id);
        path.equity.push(net);
        path.fees.push(trade.fees);
        const depth = ledger.peak - net;
        if (period) period.span++;
        if (depth === 0) {
          if (period) period.recovery = count;
          period = null;
          continue;
        }
        if (!period) {
          worst = count;
          period = { peak: count - 1, trough: count, recovery: null, depth, span: 1, worst };
          path.periods.push(period);
        } else {
          // A loss during a rebound only counts if the period reaches a new low.
          if (trade.gross - trade.fees < path.equity[worst] - path.equity[worst - 1]) worst = count;
          if (depth > period.depth) {
            period.trough = count;
            period.depth = depth;
            period.worst = worst;
          }
        }
        if (!deepest || period.depth > deepest.depth) deepest = period;
      }
    } catch (error) {
      error.side = side;
      throw error;
    }
    if (deepest) {
      path.peak = deepest.peak;
      path.trough = deepest.trough;
      path.recovery = deepest.recovery;
    }
    return { totals: ledger.totals, byId, path };
  }

  function newAttribution() {
    return {
      added: { count: 0, impact: 0 },
      removed: { count: 0, impact: 0 },
      matched: { count: 0, impact: 0 }
    };
  }

  function recordImpact(attribution, kind, impact) {
    attribution[kind].count++;
    attribution[kind].impact += impact;
  }

  function byImpact(a, b) {
    const difference = Math.abs(b.impact) - Math.abs(a.impact);
    if (difference !== 0 || a.id === b.id) return difference;
    return a.id < b.id ? -1 : 1;
  }

  function compareDecline(source, period, target) {
    if (!source?.periods?.includes(period)) fail("period", "Select a drawdown period from the source run.");
    const positions = new Map();
    for (let i = 1; i < target.ids.length; i++) positions.set(target.ids[i], i);
    const rows = [], outside = [];
    let matchedCount = 0, matchedImpact = 0, missingImpact = 0;
    let selectedBefore = 0, selectedAfter = 0, outsideImpact = 0;

    function recordChange(id, beforeIndex, afterIndex) {
      const before = beforeIndex === null ? null : source.equity[beforeIndex] - source.equity[beforeIndex - 1];
      const after = afterIndex === null ? null : target.equity[afterIndex] - target.equity[afterIndex - 1];
      const impact = (after ?? 0) - (before ?? 0);
      const row = { id, beforeIndex, afterIndex, before, after, impact };
      // Only source closes after the high through the low define the selection.
      if (beforeIndex !== null && beforeIndex > period.peak && beforeIndex <= period.trough) {
        rows.push(row);
        selectedBefore += before;
        if (afterIndex === null) {
          missingImpact += impact;
        } else {
          selectedAfter += after;
          matchedCount++;
          matchedImpact += impact;
        }
      } else if (impact !== 0) {
        outside.push(row);
        outsideImpact += impact;
      }
    }

    for (let i = 1; i < source.ids.length; i++) {
      const id = source.ids[i];
      recordChange(id, i, positions.get(id) ?? null);
      positions.delete(id);
    }
    for (const [id, index] of positions) recordChange(id, null, index);
    outside.sort(byImpact);
    const impact = selectedAfter - selectedBefore;
    return {
      rows, outside, matchedCount, missingCount: rows.length - matchedCount, matchedImpact, missingImpact,
      selectedBefore, selectedAfter, impact, outsideImpact, totalImpact: impact + outsideImpact
    };
  }

  function revisionColumns(csvText, template) {
    const expected = new Set(template?.headers);
    const matches = columns => columns.headers.length === expected.size && columns.headers.every(name => expected.has(name));
    let columns;
    if (template?.headerLine) {
      // A preamble is safe to skip only if the selected line has the same named columns.
      try {
        const atLine = inspectColumns(csvText, { headerLine: template.headerLine });
        if (matches(atLine)) columns = atLine;
      } catch (error) {
        if (!["headerLine", "header", "delimiter", "syntax"].includes(error.code)) throw error;
      }
    }
    columns ??= inspectColumns(csvText);
    if (template && matches(columns)) {
      columns.mapping = { ...template.mapping };
      if (checkAmountFormat(template.amountFormat) === "grouped") columns.amountFormat = template.amountFormat;
      return columns;
    }
    // A batch has no interactive mapping step. Never silently switch an existing
    // custom field to a different column, even if the latter has a canonical name.
    for (const field of Object.keys(columnAliases)) {
      const previous = template?.mapping[field];
      if (matchingColumns(columns.headers, field).length > 1
          || (previous && columns.headers.includes(previous) && columns.mapping[field] !== previous)) {
        fail("mapping", "Check the column choices for this revision.");
      }
    }
    return columns;
  }

  // Positions refer to the named headers in inspectColumns, including when an
  // export has empty spacer columns. A saved layout never needs header text.
  function revisionLayout({ headers, mapping, headerLine = 0, delimiter, amountFormat }) {
    checkHeaderLine(headerLine);
    checkDelimiter(delimiter);
    mappedNames(headers, mapping, headerLine || 1);
    const positions = {};
    for (const field of Object.keys(columnAliases)) positions[field] = headers.indexOf(mapping[field]);
    return { positions, headerLine, delimiter, amountFormat: checkAmountFormat(amountFormat) };
  }

  function restoreRevisionColumns(csvText, layout) {
    const { positions, headerLine, delimiter, amountFormat } = layout ?? {};
    if (!positions || headerLine === undefined || delimiter == null || amountFormat === undefined) {
      fail("mapping", "A complete saved column layout is required.");
    }
    const columns = inspectColumns(csvText, { headerLine, delimiter, amountFormat });
    const mapping = {};
    for (const field of Object.keys(columnAliases)) {
      const index = positions[field];
      if (!Number.isInteger(index) || index < (field === "kept" ? -1 : 0) || index >= columns.headers.length) {
        fail("mapping", "The saved column position is invalid.");
      }
      mapping[field] = index === -1 ? "" : columns.headers[index];
    }
    columns.mapping = mappedNames(columns.headers, mapping, headerLine || 1);
    return columns;
  }

  function evaluateRevision(source, period, csvText, { template, layout } = {}) {
    // Only new files need detection. A verified original may require a manual delimiter.
    const columns = layout ? restoreRevisionColumns(csvText, layout) : revisionColumns(csvText, template);
    const run = readRun(csvText, "candidate", columns, true);
    const change = compareDecline(source, period, run.path);
    const summary = {
      coverage: change.matchedCount, absent: change.missingCount, impact: change.impact,
      matched: change.matchedImpact, missing: change.missingImpact, outside: change.outsideImpact,
      total: change.totalImpact, depth: run.totals.drawdown
    };
    return { columns, summary };
  }

  function summarizeRevision(source, period, csvText, template) {
    return evaluateRevision(source, period, csvText, { template }).summary;
  }

  function compareRuns(baselineCsv, candidateCsv, {
    includeTrades = false, includeBreakdown = false, includePaths = false, columns = {}
  } = {}) {
    const baseline = readRun(baselineCsv, "baseline", columns.baseline, includePaths);
    const candidate = readRun(candidateCsv, "candidate", columns.candidate, includePaths);
    const result = {
      baseline: baseline.totals,
      candidate: candidate.totals,
      netDelta: candidate.totals.net - baseline.totals.net,
      attribution: newAttribution()
    };
    if (includePaths) result.paths = { baseline: baseline.path, candidate: candidate.path };
    if (includeTrades) result.trades = [];
    if (includeBreakdown) {
      result.breakdown = {
        gross: { trades: [], attribution: newAttribution() },
        fees: { trades: [], attribution: newAttribution() }
      };
    }
    const ids = new Set([...baseline.byId.keys(), ...candidate.byId.keys()]);
    for (const id of ids) {
      const before = baseline.byId.get(id);
      const after = candidate.byId.get(id);
      const baselineNet = before ? before.gross - before.fees : null;
      const candidateNet = after ? after.gross - after.fees : null;
      const kind = !before ? "added" : !after ? "removed" : "matched";
      const impact = (candidateNet ?? 0) - (baselineNet ?? 0);
      recordImpact(result.attribution, kind, impact);
      if (includeTrades && impact !== 0) result.trades.push({ id, kind, baselineNet, candidateNet, impact });
      if (!includeBreakdown) continue;
      for (const metric of ["gross", "fees"]) {
        const part = result.breakdown[metric];
        const baselineValue = before?.[metric] ?? null;
        const candidateValue = after?.[metric] ?? null;
        const change = (candidateValue ?? 0) - (baselineValue ?? 0);
        // Increased fees reduce net P&L, even when the gross change offsets them exactly.
        const contribution = metric === "fees" ? -change : change;
        recordImpact(part.attribution, kind, contribution);
        if (contribution !== 0) part.trades.push({ id, kind, baselineValue, candidateValue, impact: contribution });
      }
    }
    if (includeTrades) result.trades.sort(byImpact);
    if (includeBreakdown) {
      result.breakdown.gross.trades.sort(byImpact);
      result.breakdown.fees.trades.sort(byImpact);
    }
    return result;
  }

  globalThis.LEDGER_AUDIT = {
    review, compareRuns, compareDecline, summarizeRevision, evaluateRevision, revisionLayout, restoreRevisionColumns,
    inspectColumns, headerLineOptions, headerOffset, cellValue, replaceCell
  };
})();
