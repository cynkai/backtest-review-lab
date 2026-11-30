import { createReadStream } from "node:fs";
import { parseArgs } from "node:util";
import "../docs/ledger-file.js";
import "../docs/ledger-core.js";
import "../docs/ledger-report.js";
import "../docs/column-settings.js";

function usage(language = "en") {
  const command = "node scripts/audit-ledger.mjs [--format markdown|json] [--lang en|ko] [--allow-cp949] [--auto-columns | --column-settings FILE] [--compare CANDIDATE] FILE";
  const lines = language === "ko" ? [
    "사용법: " + command,
    "CSV 파일을 읽습니다. 표준 입력은 파일 이름 대신 - 를 쓰세요. UTF-8과 BOM이 있는 UTF-16을 지원합니다.",
    "한글 CSV는 --allow-cp949 옵션을 쓰세요. UTF-8로 읽을 수 없는 입력만 CP949로 다시 읽습니다.",
    "--compare 사용 시 FILE은 기준 파일입니다. 두 원장 모두 거래 ID, 수수료 차감 전 손익, 총수수료가 필요하며 통화가 같아야 합니다.",
    "비교 모드에서는 각 파일의 쉼표·탭·세미콜론 구분자와 알려진 영문·한글 열 이름을 자동 인식합니다. 인식하지 못한 열은 브라우저에서 선택하세요.",
    "쉼표 CSV에 trade_id, gross, fees가 모두 있으면 기본적으로 kept 열만 포함 여부에 사용합니다. 두 입력에 브라우저의 자동 열 선택을 적용하려면 --auto-columns를 더하세요.",
    "--column-settings FILE로 브라우저에서 저장한 UTF-8 JSON 설정을 비교에 적용합니다. 파일별 열 이름, 구분 문자, 금액 형식을 사용합니다.",
    "제목이나 조회 기간이 표 위에 있으면 브라우저에서 열 이름이 있는 줄(파일의 첫 50줄 이내)을 고른 뒤 설정을 저장하세요.",
    "1,234.50처럼 천 단위 쉼표가 있는 금액은 브라우저에서 해당 원장의 금액 형식을 선택한 뒤 설정을 저장하세요. 소수점은 마침표입니다.",
    "설정 파일은 최대 65,536바이트이며 - 를 사용할 수 없습니다. --compare가 필요하며 --auto-columns와 함께 사용할 수 없습니다.",
    "기본 출력은 영어 Markdown입니다. JSON 금액 단위는 원본 통화의 1/100입니다."
  ] : [
    "Usage: " + command,
    "Read a UTF-8 or BOM-marked UTF-16 CSV. Pass - to read standard input.",
    "For Korean CSVs, use --allow-cp949 to try CP949 on each input if UTF-8 decoding fails.",
    "With --compare, FILE is the baseline. Both runs need trade IDs, P&L before fees and total fees in the same currency.",
    "Comparison recognizes comma, tab or semicolon separators and known English/Korean column aliases per file. Choose unrecognized columns in the browser.",
    "Comma CSVs with trade_id, gross and fees use only kept for inclusion by default. Add --auto-columns to use the browser's automatic column choices for both inputs.",
    "Use --column-settings FILE with the UTF-8 JSON saved in the browser to apply each ledger's column names, separator and amount format.",
    "If a report title comes before the table, choose the header line (within the first 50 lines) in the browser and save the settings.",
    "For amounts such as 1,234.50, select comma grouping for that ledger in the browser and save the settings. The decimal separator is a period.",
    "Settings are limited to 65,536 bytes and cannot use -. This option requires --compare and cannot be combined with --auto-columns.",
    "Markdown in English is the default. JSON reports amounts in integer hundredths."
  ];
  return lines.join("\n") + "\n";
}
const fileLimit = 1_000_000;

function readOptions(args) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      format: { type: "string", default: "markdown" },
      lang: { type: "string", default: "en" },
      "allow-cp949": { type: "boolean", default: false },
      "auto-columns": { type: "boolean", default: false },
      "column-settings": { type: "string" },
      compare: { type: "string" },
      help: { type: "boolean", short: "h" }
    }
  });
  if (!["en", "ko"].includes(values.lang)) throw new Error("Choose en or ko for --lang.");
  if (values.help) return { help: true, language: values.lang };
  if (positionals.length !== 1) throw new Error("Provide one CSV file or - for standard input.");
  if (!["markdown", "json"].includes(values.format)) throw new Error("Choose markdown or json for --format.");
  if (values.compare === "") throw new Error("Provide a candidate file or - for --compare.");
  if (values["auto-columns"] && values.compare === undefined) throw new Error("Use --auto-columns with --compare.");
  if (values["column-settings"] !== undefined) {
    if (!values["column-settings"].trim() || values["column-settings"] === "-") {
      throw new Error("Provide a settings file path for --column-settings; standard input (-) is reserved for a ledger.");
    }
    if (values.compare === undefined) throw new Error("Use --column-settings with --compare.");
    if (values["auto-columns"]) throw new Error("Choose either --column-settings or --auto-columns.");
  }
  if (positionals[0] === "-" && values.compare === "-") {
    throw new Error("Only one comparison input can read from standard input.");
  }
  return {
    filename: positionals[0], compare: values.compare, format: values.format,
    language: values.lang, allowKorean: values["allow-cp949"], autoColumns: values["auto-columns"],
    columnSettings: values["column-settings"]
  };
}

async function readAtMost(stream, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > limit) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

async function readColumnSettings(filename) {
  const { maxBytes, parse } = globalThis.COLUMN_SETTINGS;
  let bytes;
  try {
    bytes = await readAtMost(createReadStream(filename), maxBytes);
  } catch {
    throw new Error("Could not read the column settings file. Check that the file exists and is readable.");
  }
  if (bytes === null) throw new Error("Column settings exceed the 65,536-byte limit. Export a smaller settings file.");
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("Column settings must be valid UTF-8 JSON. Export the settings again from the browser.");
  }
  return parse(text);
}

async function readCsv(filename, allowKorean) {
  const input = filename === "-" ? process.stdin : createReadStream(filename);
  let bytes;
  try {
    bytes = await readAtMost(input, fileLimit);
  } catch (error) {
    throw new Error("Could not read the CSV (" + (error.code ?? "read error") + ").", { cause: error });
  }
  if (bytes === null) throw new Error("CSV exceeds the 1,000,000-byte limit.");
  try {
    return globalThis.LEDGER_FILE.decode(bytes, { allowKorean }).text;
  } catch (error) {
    const messages = {
      fileEncoding: "CSV is not valid UTF-8. For a Korean CSV, try --allow-cp949. Otherwise export a UTF-8 CSV.",
      invalidText: "Could not decode the input as text. Export a valid UTF-8 CSV and try again.",
      spreadsheetFile: "This is a spreadsheet workbook. Export the sheet as a CSV and try again."
    };
    throw new Error(messages[error.code] ?? "Could not decode the CSV.", { cause: error });
  }
}

function comparisonColumns(text, autoColumns) {
  const { inspectColumns } = globalThis.LEDGER_AUDIT;
  if (!autoColumns) {
    try {
      const { headers } = inspectColumns(text, { delimiter: "," });
      // The legacy format ignores metadata columns, even those named "included".
      if (["trade_id", "gross", "fees"].every(name => headers.includes(name))) return undefined;
    } catch (error) {
      // A valid tab- or semicolon-separated header can fail the comma parser.
      if (error.code !== "syntax" && error.code !== "header") throw error;
    }
  }
  return inspectColumns(text);
}

async function readRun(filename, side, options, settings) {
  try {
    const decoded = await readCsv(filename, options.allowKorean);
    // Saved mappings use the browser textarea's normalized headers and trade IDs.
    const text = settings ? decoded.replace(/\r\n?/g, "\n") : decoded;
    const columns = settings
      ? globalThis.COLUMN_SETTINGS.resolve(text, settings[side], side)
      : comparisonColumns(text, options.autoColumns);
    return { text, columns };
  } catch (error) {
    error.side = side;
    throw error;
  }
}

async function main() {
  let options;
  try {
    options = readOptions(process.argv.slice(2));
  } catch (error) {
    const usesSettings = process.argv.slice(2).some(arg => arg === "--column-settings" || arg.startsWith("--column-settings="));
    const message = usesSettings && error.code?.startsWith("ERR_PARSE_ARGS")
      ? "Invalid command-line options. Check the option names and values in the usage below."
      : error.message;
    process.stderr.write(message + "\n\n" + usage());
    process.exitCode = 2;
    return;
  }
  if (options.help) {
    process.stdout.write(usage(options.language));
    return;
  }
  let result;
  let toMarkdown;
  if (options.compare !== undefined) {
    const settings = options.columnSettings === undefined ? undefined : await readColumnSettings(options.columnSettings);
    const baseline = await readRun(options.filename, "baseline", options, settings);
    const candidate = await readRun(options.compare, "candidate", options, settings);
    result = globalThis.LEDGER_AUDIT.compareRuns(baseline.text, candidate.text, {
      columns: { baseline: baseline.columns, candidate: candidate.columns }
    });
    toMarkdown = globalThis.LEDGER_REPORT.compareMarkdown;
  } else {
    result = globalThis.LEDGER_AUDIT.review(await readCsv(options.filename, options.allowKorean));
    toMarkdown = globalThis.LEDGER_REPORT.toMarkdown;
  }
  const report = options.format === "json"
    ? JSON.stringify(result, null, 2) + "\n"
    : toMarkdown(result, options.language);
  process.stdout.write(report);
}

main().catch(error => {
  const side = { baseline: "Baseline. ", candidate: "Candidate. " }[error.side] ?? "";
  const line = error.line === undefined ? "" : "Line " + error.line + ". ";
  const firstOccurrence = error.code === "duplicateId" && Number.isInteger(error.firstLine)
    ? " First occurrence on line " + error.firstLine + "." : "";
  const settingsGuidance = {
    columnSettings: " Export a version 1, 2 or 3 column settings JSON file from the comparison page and try again.",
    columnSettingsSize: " Export a settings file no larger than 65,536 bytes.",
    columnSettingsMismatch: " Check this input's header line, separator and exact column names in the comparison page, then export updated settings.",
    groupedAmount: " Save the settings from the comparison page and pass them to --column-settings FILE."
  };
  const guidance = settingsGuidance[error.code] ?? (["mapping", "delimiter"].includes(error.code)
    ? " Open the comparison page in the browser and choose the separator and columns for this input." : "");
  process.stderr.write(side + line + error.message + firstOccurrence + guidance + "\n");
  process.exitCode = 1;
});
