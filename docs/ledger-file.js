(() => {
  "use strict";

  const maxBytes = 1_000_000;

  function fail(code, message) {
    const error = new Error(message);
    error.code = code;
    throw error;
  }

  function invalidText() {
    fail("invalidText", "Export the ledger as CSV or tab-separated text in UTF-8 or UTF-16 with a byte order mark.");
  }

  let koreanPairs;

  function makeKoreanPairs() {
    const pairs = new Uint16Array(65536);
    const ksHangul = new Uint8Array(0xd7a3 - 0xac00 + 1);
    let decoder;
    try {
      decoder = new TextDecoder("euc-kr");
    } catch {
      invalidText();
    }
    const pair = new Uint8Array(2);

    // The KS X 1001 grid is shared by browser and ICU decoders. ICU versions
    // differ on the euro and registered signs and on two unassigned rows.
    for (let lead = 0xa1; lead <= 0xfd; lead++) {
      if (lead === 0xc9) continue;
      pair[0] = lead;
      for (let trail = 0xa1; trail <= 0xfe; trail++) {
        pair[1] = trail;
        const decoded = decoder.decode(pair);
        if (decoded.length !== 1 || decoded === "\ufffd") continue;
        const point = decoded.charCodeAt(0);
        pairs[(lead << 8) | trail] = point;
        if (point >= 0xac00 && point <= 0xd7a3) ksHangul[point - 0xac00] = 1;
      }
    }
    pairs[0xa2e6] = 0x20ac;
    pairs[0xa2e7] = 0x00ae;
    pairs.fill(0, 0xa2e8, 0xa2ff);

    // Windows-949 assigns the remaining Hangul syllables in Unicode order.
    // https://encoding.spec.whatwg.org/#index-euc-kr
    let point = 0xac00;
    for (let lead = 0x81; lead <= 0xc6; lead++) {
      const lastTrail = lead < 0xa1 ? 0xfe : 0xa0;
      for (let trail = 0x41; trail <= lastTrail; trail++) {
        if ((trail > 0x5a && trail < 0x61) || (trail > 0x7a && trail < 0x81)) continue;
        while (ksHangul[point - 0xac00]) point++;
        if (point > 0xd7a3) return pairs;
        pairs[(lead << 8) | trail] = point++;
      }
    }
    return pairs;
  }

  function decodeKorean(bytes) {
    koreanPairs ??= makeKoreanPairs();
    const block = new Uint16Array(Math.min(bytes.length, 8192));
    const chunks = [];
    let length = 0;
    for (let i = 0; i < bytes.length; i++) {
      let point = bytes[i];
      if (point >= 0x80) {
        if (++i >= bytes.length) invalidText();
        point = koreanPairs[(point << 8) | bytes[i]];
        if (!point) invalidText();
      }
      block[length++] = point;
      if (length === block.length) {
        chunks.push(String.fromCharCode(...block));
        length = 0;
      }
    }
    if (length) chunks.push(String.fromCharCode(...block.subarray(0, length)));
    return chunks.join("");
  }

  function hasBinaryControl(byte) {
    return (byte < 0x20 && byte !== 9 && byte !== 10 && byte !== 13) || byte === 0x7f;
  }

  function decode(input, { allowKorean = false } = {}) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const starts = (...prefix) => prefix.every((value, index) => bytes[index] === value);
    if (starts(0x50, 0x4b, 3, 4) || starts(0x50, 0x4b, 5, 6) || starts(0x50, 0x4b, 7, 8)
        || starts(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)) {
      fail("spreadsheetFile", "Export the worksheet as a CSV or tab-separated text file first.");
    }
    if (starts(0xff, 0xfe, 0, 0) || starts(0, 0, 0xfe, 0xff)) invalidText();

    let encoding = "utf-8";
    if (starts(0xff, 0xfe)) encoding = "utf-16le";
    else if (starts(0xfe, 0xff)) encoding = "utf-16be";
    const marked = encoding !== "utf-8" || starts(0xef, 0xbb, 0xbf);
    let text;
    try {
      text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
    } catch {
      if (marked || bytes.some(hasBinaryControl)) invalidText();
      if (!allowKorean) fail("fileEncoding", "This file is not valid UTF-8. Try Korean Windows CSV (CP949) or export as UTF-8.");
      encoding = "euc-kr";
      text = decodeKorean(bytes);
    }
    if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/u.test(text)) invalidText();
    return { text, encoding };
  }

  function encodeCopy(text) {
    if (typeof text !== "string" || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\uD800-\uDFFF]/u.test(text)) {
      fail("copyText", "The working copy contains text that cannot be reopened as a ledger file.");
    }
    if (text.length > maxBytes) fail("copySize", "The working copy exceeds the 1,000,000-byte file limit.");
    let bytes = new TextEncoder().encode("\ufeff" + text);
    let encoding = "utf-8";
    if (bytes.length > maxBytes) {
      if (bytes.length - 3 <= maxBytes && !text.startsWith("\ufeff")) {
        bytes = bytes.subarray(3);
      } else {
        if (2 + text.length * 2 > maxBytes) {
          fail("copySize", "The working copy exceeds the 1,000,000-byte file limit.");
        }
        bytes = new Uint8Array(2 + text.length * 2);
        bytes.set([0xff, 0xfe]);
        for (let index = 0; index < text.length; index++) {
          const unit = text.charCodeAt(index);
          bytes[2 + index * 2] = unit & 0xff;
          bytes[3 + index * 2] = unit >> 8;
        }
        encoding = "utf-16le";
      }
    }
    let decoded;
    try {
      decoded = decode(bytes).text;
    } catch {
      fail("copyText", "The working copy cannot be reopened as a ledger file.");
    }
    if (decoded !== text) fail("copyText", "The working copy cannot be reopened without changing its text.");
    return { bytes, encoding };
  }

  globalThis.LEDGER_FILE = { decode, encodeCopy, maxBytes };
})();
