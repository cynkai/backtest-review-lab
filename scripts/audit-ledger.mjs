import { createReadStream } from "node:fs";
import { parseArgs } from "node:util";
import "../docs/ledger-file.js";
import "../docs/ledger-core.js";
import "../docs/ledger-report.js";

function usage(language = "en") {
  const command = "node scripts/audit-ledger.mjs [--format markdown|json] [--lang en|ko] [--allow-cp949] [--compare CANDIDATE] FILE";
  const lines = language === "ko" ? [
    "사용법: " + command,
    "CSV 파일을 읽습니다. 표준 입력은 파일 이름 대신 - 를 쓰세요. UTF-8과 BOM이 있는 UTF-16을 지원합니다.",
    "한글 CSV는 --allow-cp949 옵션을 쓰세요. UTF-8로 읽을 수 없는 입력만 CP949로 다시 읽습니다.",
    "--compare 사용 시 FILE은 기준 파일입니다. 두 입력에 trade_id, gross, fees 열이 있어야 하며 통화가 같아야 합니다.",
    "기본 출력은 영어 Markdown입니다. JSON 금액 단위는 원본 통화의 1/100입니다."
  ] : [
    "Usage: " + command,
    "Read a UTF-8 or BOM-marked UTF-16 CSV. Pass - to read standard input.",
    "For Korean CSVs, use --allow-cp949 to try CP949 on each input if UTF-8 decoding fails.",
    "With --compare, FILE is the baseline. Both inputs need trade_id, gross and fees in the same currency.",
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
      compare: { type: "string" },
      help: { type: "boolean", short: "h" }
    }
  });
  if (!["en", "ko"].includes(values.lang)) throw new Error("Choose en or ko for --lang.");
  if (values.help) return { help: true, language: values.lang };
  if (positionals.length !== 1) throw new Error("Provide one CSV file or - for standard input.");
  if (!["markdown", "json"].includes(values.format)) throw new Error("Choose markdown or json for --format.");
  if (values.compare === "") throw new Error("Provide a candidate file or - for --compare.");
  if (positionals[0] === "-" && values.compare === "-") {
    throw new Error("Only one comparison input can read from standard input.");
  }
  return {
    filename: positionals[0], compare: values.compare, format: values.format,
    language: values.lang, allowKorean: values["allow-cp949"]
  };
}

async function readCsv(filename, allowKorean) {
  const input = filename === "-" ? process.stdin : createReadStream(filename);
  const chunks = [];
  let bytes = 0;
  try {
    for await (const chunk of input) {
      bytes += chunk.length;
      if (bytes > fileLimit) break;
      chunks.push(chunk);
    }
  } catch (error) {
    throw new Error("Could not read the CSV (" + (error.code ?? "read error") + ").", { cause: error });
  }
  if (bytes > fileLimit) throw new Error("CSV exceeds the 1,000,000-byte limit.");
  try {
    return globalThis.LEDGER_FILE.decode(Buffer.concat(chunks, bytes), { allowKorean }).text;
  } catch (error) {
    const messages = {
      fileEncoding: "CSV is not valid UTF-8. For a Korean CSV, try --allow-cp949. Otherwise export a UTF-8 CSV.",
      invalidText: "Could not decode the input as text. Export a valid UTF-8 CSV and try again.",
      spreadsheetFile: "This is a spreadsheet workbook. Export the sheet as a CSV and try again."
    };
    throw new Error(messages[error.code] ?? "Could not decode the CSV.", { cause: error });
  }
}

async function readRun(filename, side, allowKorean) {
  try {
    return await readCsv(filename, allowKorean);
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
    process.stderr.write(error.message + "\n\n" + usage());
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
    const baseline = await readRun(options.filename, "baseline", options.allowKorean);
    const candidate = await readRun(options.compare, "candidate", options.allowKorean);
    result = globalThis.LEDGER_AUDIT.compareRuns(baseline, candidate);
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
  process.stderr.write(side + line + error.message + "\n");
  process.exitCode = 1;
});
