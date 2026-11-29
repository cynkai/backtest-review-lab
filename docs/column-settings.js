(() => {
  "use strict";

  const maxBytes = 65_536;
  const fields = ["trade_id", "gross", "fees", "kept"];

  function fail(code = "columnSettings", side) {
    const error = new Error(code === "columnSettingsSize" ? "Column settings exceed the size limit."
      : code === "columnSettingsMismatch" ? "Column settings do not match the current ledger headers."
      : "Invalid or unsupported column settings.");
    error.code = code;
    if (side !== undefined) error.side = side;
    throw error;
  }

  function exactKeys(value, keys) {
    return value !== null && typeof value === "object" && !Array.isArray(value)
      && Object.keys(value).length === keys.length
      && keys.every(key => Object.hasOwn(value, key));
  }

  function definition(value, version) {
    const keys = ["delimiter", "mapping"];
    if (version >= 2) keys.push("amountFormat");
    if (version >= 3) keys.push("headerLine");
    if (!exactKeys(value, keys) || ![",", "\t", ";"].includes(value.delimiter)
      || !exactKeys(value.mapping, fields)) fail();
    if (version >= 2 && !["plain", "grouped"].includes(value.amountFormat)) fail();
    if (version >= 3 && (!Number.isInteger(value.headerLine) || value.headerLine < 0 || value.headerLine > 50)) fail();
    const names = fields.map(field => value.mapping[field]);
    if (names.some((name, index) => typeof name !== "string" || (index < 3 || name !== "") && !name.trim())) fail();
    const selectedNames = names.filter(name => name !== "");
    if (new Set(selectedNames).size !== selectedNames.length) fail();
    const selected = {
      delimiter: value.delimiter,
      mapping: { trade_id: names[0], gross: names[1], fees: names[2], kept: names[3] }
    };
    if (version >= 2) selected.amountFormat = value.amountFormat;
    if (version >= 3) selected.headerLine = value.headerLine;
    return selected;
  }

  function checkSize(text) {
    if (typeof text !== "string") fail();
    if (new TextEncoder().encode(text).byteLength > maxBytes) fail("columnSettingsSize");
  }

  function parse(text) {
    checkSize(text);
    let value;
    try {
      value = JSON.parse(text);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      fail();
    }
    if (!exactKeys(value, ["version", "baseline", "candidate"]) || ![1, 2, 3].includes(value.version)) fail();
    return { version: value.version, baseline: definition(value.baseline, value.version),
      candidate: definition(value.candidate, value.version) };
  }

  function selectedDefinition(columns) {
    if (!columns || typeof columns !== "object" || !columns.mapping || typeof columns.mapping !== "object") fail();
    return definition({
      delimiter: columns.delimiter,
      amountFormat: columns.amountFormat === undefined ? "plain" : columns.amountFormat,
      headerLine: columns.headerLine === undefined ? 0 : columns.headerLine,
      mapping: {
        trade_id: columns.mapping.trade_id, gross: columns.mapping.gross,
        fees: columns.mapping.fees, kept: columns.mapping.kept
      }
    }, 3);
  }

  function stringify(baselineColumns, candidateColumns) {
    const baseline = selectedDefinition(baselineColumns);
    const candidate = selectedDefinition(candidateColumns);
    let version = 3;
    if (baseline.headerLine === 0 && candidate.headerLine === 0) {
      delete baseline.headerLine;
      delete candidate.headerLine;
      version = baseline.amountFormat === "grouped" || candidate.amountFormat === "grouped" ? 2 : 1;
      if (version === 1) {
        delete baseline.amountFormat;
        delete candidate.amountFormat;
      }
    }
    const text = JSON.stringify({ version, baseline, candidate }, null, 2) + "\n";
    checkSize(text);
    return text;
  }

  function resolve(text, sideDefinition, side) {
    let columns;
    try {
      const keys = sideDefinition ?? {};
      const version = Object.hasOwn(keys, "headerLine") ? 3 : Object.hasOwn(keys, "amountFormat") ? 2 : 1;
      columns = definition(sideDefinition, version);
    } catch (error) {
      error.side = side;
      throw error;
    }
    try {
      return globalThis.LEDGER_AUDIT.inspectColumns(text, columns);
    } catch (error) {
      if (!error.code) throw error;
      fail("columnSettingsMismatch", side);
    }
  }

  globalThis.COLUMN_SETTINGS = { maxBytes, stringify, parse, resolve };
})();
