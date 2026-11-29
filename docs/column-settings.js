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
    const keys = version === 1 ? ["delimiter", "mapping"] : ["delimiter", "mapping", "amountFormat"];
    if (!exactKeys(value, keys) || ![",", "\t", ";"].includes(value.delimiter)
      || !exactKeys(value.mapping, fields)) fail();
    if (version === 2 && !["plain", "grouped"].includes(value.amountFormat)) fail();
    const names = fields.map(field => value.mapping[field]);
    if (names.some((name, index) => typeof name !== "string" || (index < 3 || name !== "") && !name.trim())) fail();
    const selectedNames = names.filter(name => name !== "");
    if (new Set(selectedNames).size !== selectedNames.length) fail();
    const selected = {
      delimiter: value.delimiter,
      mapping: { trade_id: names[0], gross: names[1], fees: names[2], kept: names[3] }
    };
    if (version === 2) selected.amountFormat = value.amountFormat;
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
    if (!exactKeys(value, ["version", "baseline", "candidate"]) || ![1, 2].includes(value.version)) fail();
    return { version: value.version, baseline: definition(value.baseline, value.version),
      candidate: definition(value.candidate, value.version) };
  }

  function selectedDefinition(columns) {
    if (!columns || typeof columns !== "object" || !columns.mapping || typeof columns.mapping !== "object") fail();
    return definition({
      delimiter: columns.delimiter,
      amountFormat: columns.amountFormat === undefined ? "plain" : columns.amountFormat,
      mapping: {
        trade_id: columns.mapping.trade_id, gross: columns.mapping.gross,
        fees: columns.mapping.fees, kept: columns.mapping.kept
      }
    }, 2);
  }

  function stringify(baselineColumns, candidateColumns) {
    const baseline = selectedDefinition(baselineColumns);
    const candidate = selectedDefinition(candidateColumns);
    const version = baseline.amountFormat === "grouped" || candidate.amountFormat === "grouped" ? 2 : 1;
    if (version === 1) {
      delete baseline.amountFormat;
      delete candidate.amountFormat;
    }
    const text = JSON.stringify({ version, baseline, candidate }, null, 2) + "\n";
    checkSize(text);
    return text;
  }

  function resolve(text, sideDefinition, side) {
    let columns;
    try {
      columns = definition(sideDefinition, Object.hasOwn(sideDefinition ?? {}, "amountFormat") ? 2 : 1);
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
