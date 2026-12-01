import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import "../docs/ledger-file.js";
import "../docs/ledger-core.js";

const { decode, encodeCopy } = globalThis.LEDGER_FILE;
const { inspectColumns, compareRuns } = globalThis.LEDGER_AUDIT;
const korean = { allowKorean: true };
const hex = (pairs) => Buffer.from(pairs.replaceAll(" ", ""), "hex");

function utf16(text, bigEndian = false) {
  const bytes = Buffer.from("\ufeff" + text, "utf16le");
  return bigEndian ? bytes.swap16() : bytes;
}

function rejects(bytes, code, options) {
  assert.throws(() => decode(bytes, options), { code });
}

const utf8Text = "거래번호,수수료\r\n다📊,1.00\r\n";
for (const options of [undefined, korean]) {
  assert.deepEqual(decode(Buffer.from(utf8Text), options), { text: utf8Text, encoding: "utf-8" });
  assert.deepEqual(decode(Buffer.from("\ufeff" + utf8Text), options), { text: utf8Text, encoding: "utf-8" });
  assert.deepEqual(decode(utf16(utf8Text), options), { text: utf8Text, encoding: "utf-16le" });
  assert.deepEqual(decode(utf16(utf8Text, true), options), { text: utf8Text, encoding: "utf-16be" });
}
const slice = new Uint8Array([0, 0x41, 9, 10, 13, 0]);
assert.equal(decode(slice.subarray(1, 5)).text, "A\t\n\r");
assert.equal(decode(slice.buffer.slice(1, 5)).text, "A\t\n\r");
assert.deepEqual(decode(new Uint8Array()), { text: "", encoding: "utf-8" });

// The fixture bytes are from Python's cp949 codec, including two UHC-only IDs.
const baseline = Buffer.concat([
  hex("b0c5b7a1b9f8c8a3"), Buffer.from("\tgross\t"), hex("bcf6bcf6b7e1"), Buffer.from("\r\n"),
  hex("8c63"), Buffer.from("\t10.00\t0.50\r\n"),
  hex("c652"), Buffer.from("\t-1.00\t0.25\r\n")
]);
rejects(baseline, "fileEncoding");
const decoded = decode(baseline, korean);
assert.deepEqual(decoded, {
  text: "거래번호\tgross\t수수료\r\n똠\t10.00\t0.50\r\n힣\t-1.00\t0.25\r\n",
  encoding: "euc-kr"
});
for (const bigEndian of [true, false]) {
  const candidate = decode(utf16("trade_id,gross,fees\n똠,12.00,1.00\n갂,3.00,0.25\n", bigEndian));
  const columns = { baseline: inspectColumns(decoded.text), candidate: inspectColumns(candidate.text) };
  const result = compareRuns(decoded.text, candidate.text, { includeTrades: true, columns });
  assert.equal(result.netDelta, 550);
  assert.deepEqual(result.attribution, {
    added: { count: 1, impact: 275 },
    removed: { count: 1, impact: 125 },
    matched: { count: 1, impact: 150 }
  });
  assert.deepEqual(result.trades.map(({ id }) => id), ["갂", "똠", "힣"]);
}

for (const data of [
  "efbbbf c328", // bad byte after UTF-8 BOM
  "fffe 41", "feff 00", // odd UTF-16
  "fffe 00d8 4100", "feff dc00", // unpaired surrogates
  "fffe0000 41000000", "0000feff 00000041", // UTF-32 BOM
  "41004200", "00c328", "417f42", "410142", "c285", "fffe 4100 0000", "feff 0001"
]) {
  rejects(hex(data), "invalidText");
  rejects(hex(data), "invalidText", korean);
}
for (const data of ["504b0304", "504b0506", "504b0708", "d0cf11e0a1b11ae1"]) {
  rejects(hex(data), "spreadsheetFile");
  rejects(hex(data), "spreadsheetFile", korean);
}
for (const data of ["81", "ff", "c328", "8160", "8141 c9a1", "fea1"]) {
  rejects(hex(data), "fileEncoding");
  rejects(hex(data), "invalidText", korean);
}
assert.equal(decode(hex("8141 a2e6 a2e7 c652"), korean).text, "갂€®힣");
const largeFile = Buffer.concat([hex("8141"), Buffer.alloc(999_998, 0x61)]);
assert.equal(decode(largeFile, korean).text, "갂" + "a".repeat(999_998));

function savedCopy(text, encoding, expectedBytes) {
  const saved = encodeCopy(text);
  assert.equal(saved.encoding, encoding);
  assert(saved.bytes instanceof Uint8Array);
  assert(saved.bytes.length <= 1_000_000);
  assert.deepEqual(Buffer.from(saved.bytes), expectedBytes);
  assert.deepEqual(decode(saved.bytes), { text, encoding });
  return saved.bytes;
}

for (const text of ["", utf8Text, decoded.text, "\ufeff" + utf8Text, "\ufeff\ufeff" + utf8Text,
  'Private report\r\n\ntrade_id;gross;fees;note\r\n"한글📊\nID";3.25;1;"line 1\r\n\"\"quoted\"\""\r\n']) {
  savedCopy(text, "utf-8", Buffer.from("\ufeff" + text));
}
const reopened = decode(encodeCopy(decoded.text).bytes).text;
assert.equal(compareRuns(decoded.text, reopened, {
  columns: { baseline: inspectColumns(decoded.text), candidate: inspectColumns(reopened) }
}).netDelta, 0);

const markedLimit = "x".repeat(999_997);
savedCopy(markedLimit, "utf-8", Buffer.from("\ufeff" + markedLimit));
for (const length of [999_998, 999_999, 1_000_000]) {
  const text = "x".repeat(length);
  savedCopy(text, "utf-8", Buffer.from(text));
}
for (const text of ["한".repeat(499_999), "\ufeff" + "한".repeat(333_332),
  "한".repeat(400_000) + "📊\r\n\"quoted\""]) {
  savedCopy(text, "utf-16le", Buffer.from("\ufeff" + text, "utf16le"));
}
for (const text of ["x".repeat(1_000_001), "한".repeat(500_000), "\ufeff" + "x".repeat(999_997)]) {
  assert.throws(() => encodeCopy(text), { code: "copySize" });
}
for (const text of [undefined, null, 1, {}, "PRIVATE_\ud800", "PRIVATE_\udc00", "PRIVATE_\ud800X",
  ...Array.from({ length: 160 }, (_, point) => point)
    .filter(point => (point < 32 && ![9, 10, 13].includes(point)) || point >= 127)
    .map(point => "PRIVATE_" + String.fromCharCode(point))]) {
  assert.throws(() => encodeCopy(text), error => {
    assert.equal(error.code, "copyText");
    assert.doesNotMatch(error.message, /PRIVATE_/);
    return true;
  });
}
console.log("Saved ledger copies passed exact Unicode/BOM/newline replay, UTF-8 byte boundaries, UTF-16 fallback, mixed-source comparison and private size/text failures.");

// Exhaust every double-byte candidate against a digest generated with Python:
// for lead in range(0x81,0xff), trail in range(0x41,0xff), hash the decoded
// codepoint (or zero for UnicodeDecodeError) as a big-endian unsigned short.
// The prefix forces the legacy path even for byte pairs also valid in UTF-8.
const hash = createHash("sha256");
const row = Buffer.alloc(2 * (0xff - 0x41));
const pair = Uint8Array.of(0x81, 0x41, 0, 0);
let assigned = 0;
for (let lead = 0x81; lead < 0xff; lead++) {
  pair[2] = lead;
  for (let trail = 0x41; trail < 0xff; trail++) {
    pair[3] = trail;
    let point = 0;
    try {
      const { text } = decode(pair, korean);
      assert.equal(text.length, 2);
      point = text.charCodeAt(1);
      assigned++;
    } catch (error) {
      if (error.code !== "invalidText") throw error;
    }
    row.writeUInt16BE(point, 2 * (trail - 0x41));
  }
  hash.update(row);
}
assert.equal(assigned, 17_048);
assert.equal(hash.digest("hex"), "8996ad7e47cf38d843b369f8be06cc2eba7c2880f7d0f1d3fc84cfb8096b6589");
console.log("Ledger text encodings, mixed-run attribution, binary rejection and all Windows-949 pairs passed.");
