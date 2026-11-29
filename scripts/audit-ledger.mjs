import { createReadStream } from "node:fs";
import { parseArgs } from "node:util";
import "../docs/ledger-core.js";
import "../docs/ledger-report.js";

const usage = [
  "Usage: node scripts/audit-ledger.mjs [--format markdown|json] [--lang en|ko] [--compare CANDIDATE] FILE",
  "Read a UTF-8 CSV file or pass - to read standard input.",
  "With --compare, FILE is the baseline. Both inputs need trade_id, gross and fees in the same currency.",
  "Markdown in English is the default. JSON reports amounts in integer hundredths.",
  ""
].join("\n");
const fileLimit = 1_000_000;

function readOptions(args) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      format: { type: "string", default: "markdown" },
      lang: { type: "string", default: "en" },
      compare: { type: "string" },
      help: { type: "boolean", short: "h" }
    }
  });
  if (values.help) return { help: true };
  if (positionals.length !== 1) throw new Error("Provide one CSV file or - for standard input.");
  if (!["markdown", "json"].includes(values.format)) throw new Error("Choose markdown or json for --format.");
  if (!["en", "ko"].includes(values.lang)) throw new Error("Choose en or ko for --lang.");
  if (values.compare === "") throw new Error("Provide a candidate file or - for --compare.");
  if (positionals[0] === "-" && values.compare === "-") {
    throw new Error("Only one comparison input can read from standard input.");
  }
  return { filename: positionals[0], compare: values.compare, format: values.format, language: values.lang };
}

async function readCsv(filename) {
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
    return new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks, bytes));
  } catch (error) {
    throw new Error("CSV is not valid UTF-8. Save it as UTF-8 and try again.", { cause: error });
  }
}

async function readRun(filename, side) {
  try {
    return await readCsv(filename);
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
    process.stderr.write(error.message + "\n\n" + usage);
    process.exitCode = 2;
    return;
  }
  if (options.help) {
    process.stdout.write(usage);
    return;
  }
  let result;
  let toMarkdown;
  if (options.compare !== undefined) {
    const baseline = await readRun(options.filename, "baseline");
    const candidate = await readRun(options.compare, "candidate");
    result = globalThis.LEDGER_AUDIT.compareRuns(baseline, candidate);
    toMarkdown = globalThis.LEDGER_REPORT.compareMarkdown;
  } else {
    result = globalThis.LEDGER_AUDIT.review(await readCsv(options.filename));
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
