(() => {
  "use strict";

  const maxInputLength = 1_000_000;
  const maxTrades = 10_000;
  const maxCents = 100_000_000_000;
  const amountPattern = /^-?[0-9]+(?:\.[0-9]{1,2})?$/;

  function fail(code, message, line) {
    const error = new Error(message);
    error.code = code;
    if (line !== undefined) error.line = line;
    throw error;
  }

  function* csvRows(csv) {
    let offset = csv.charCodeAt(0) === 0xFEFF ? 1 : 0;
    let line = 1;

    function consumeLineEnding() {
      if (csv[offset] === "\n") offset++;
      else if (csv[offset] === "\r" && csv[offset + 1] === "\n") offset += 2;
      else return false;
      line++;
      return true;
    }

    function readField(rowLine) {
      if (csv[offset] !== '"') {
        const start = offset;
        while (offset < csv.length && !",\r\n".includes(csv[offset])) {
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
        } else {
          if (csv[offset] === "\n") line++;
          offset++;
        }
      }
      fail("syntax", "Unclosed quote in CSV field.", rowLine);
    }

    while (offset < csv.length) {
      if (consumeLineEnding()) continue;
      const rowLine = line;
      const fields = [readField(rowLine)];
      while (csv[offset] === ",") {
        offset++;
        fields.push(readField(rowLine));
      }
      if (offset < csv.length && !consumeLineEnding()) {
        fail("syntax", "Expected a comma or line ending after the CSV field.", rowLine);
      }
      yield { fields, line: rowLine };
    }
  }

  function readCents(value, column, line) {
    const negative = value.startsWith("-");
    const message = column === "gross" ? "Gross must be a signed decimal amount with up to two decimal places."
      : "Fees must be a nonnegative decimal amount with up to two decimal places.";
    if (!amountPattern.test(value) || (column === "fees" && negative)) fail(column, message, line);
    const [whole, fraction = ""] = (negative ? value.slice(1) : value).split(".");
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    if (cents > maxCents) fail(column, "Amount exceeds the per-trade limit of 1,000,000,000.", line);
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

  function* readTrades(csvText, requireIds) {
    if (typeof csvText !== "string") fail("empty", "Provide the ledger as CSV text.");
    if (csvText.length > maxInputLength) fail("tooLarge", "CSV text exceeds 1,000,000 characters.");
    const rows = csvRows(csvText);
    const header = rows.next().value;
    if (!header) fail("empty", requireIds ? "The CSV needs a header row." : "The CSV needs a header and at least one trade.");
    const names = header.fields;
    const required = requireIds ? ["trade_id", "gross", "fees"] : ["gross", "fees", "kept"];
    if (required.some(name => !names.includes(name)) || names.some(name => !name.trim()) || new Set(names).size !== names.length) {
      fail("header", requireIds ? "Use unique column names and include trade_id, gross and fees."
        : "The CSV needs unique column names and must include gross, fees and kept.", header.line);
    }

    const grossIndex = names.indexOf("gross");
    const feeIndex = names.indexOf("fees");
    const keptIndex = names.indexOf("kept");
    const idIndex = names.indexOf("trade_id");
    const ids = requireIds ? new Set() : null;
    let count = 0;
    for (const { fields, line } of rows) {
      count++;
      if (count > maxTrades) fail("tooMany", "The CSV exceeds 10,000 trades.", line);
      if (fields.length !== names.length) fail("shape", "The row has a different number of fields than the header.", line);
      const gross = readCents(fields[grossIndex], "gross", line);
      const fees = readCents(fields[feeIndex], "fees", line);
      const selection = keptIndex === -1 ? "1" : fields[keptIndex];
      if (selection !== "0" && selection !== "1") fail("kept", "Kept must be 0 or 1.", line);
      const id = fields[idIndex];
      if (ids) {
        if (!id || id !== id.trim()) fail("tradeId", "Trade IDs must be nonempty and have no surrounding whitespace.", line);
        if (ids.has(id)) fail("duplicateId", "Use each trade ID only once in this run.", line);
        ids.add(id);
      }
      yield { id, gross, fees, included: selection === "1" };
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

  function readRun(csvText, side) {
    const ledger = newLedger();
    const byId = new Map();
    try {
      for (const { id, gross, fees, included } of readTrades(csvText, true)) {
        if (!included) continue;
        record(ledger, gross, fees);
        byId.set(id, gross - fees);
      }
    } catch (error) {
      error.side = side;
      throw error;
    }
    return { totals: ledger.totals, byId };
  }

  function compareRuns(baselineCsv, candidateCsv, { includeTrades = false } = {}) {
    const baseline = readRun(baselineCsv, "baseline");
    const candidate = readRun(candidateCsv, "candidate");
    const attribution = {
      added: { count: 0, impact: 0 },
      removed: { count: 0, impact: 0 },
      matched: { count: 0, impact: 0 }
    };
    const result = {
      baseline: baseline.totals,
      candidate: candidate.totals,
      netDelta: candidate.totals.net - baseline.totals.net,
      attribution
    };
    if (includeTrades) result.trades = [];
    const ids = new Set([...baseline.byId.keys(), ...candidate.byId.keys()]);
    for (const id of ids) {
      const baselineNet = baseline.byId.get(id) ?? null;
      const candidateNet = candidate.byId.get(id) ?? null;
      const kind = baselineNet === null ? "added" : candidateNet === null ? "removed" : "matched";
      const impact = (candidateNet ?? 0) - (baselineNet ?? 0);
      attribution[kind].count++;
      attribution[kind].impact += impact;
      if (includeTrades && impact !== 0) result.trades.push({ id, kind, baselineNet, candidateNet, impact });
    }
    if (includeTrades) {
      result.trades.sort((a, b) => {
        const difference = Math.abs(b.impact) - Math.abs(a.impact);
        if (difference !== 0 || a.id === b.id) return difference;
        return a.id < b.id ? -1 : 1;
      });
    }
    return result;
  }

  globalThis.LEDGER_AUDIT = { review, compareRuns };
})();
