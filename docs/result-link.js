(() => {
  "use strict";

  const currencies = Object.freeze(["", "KRW", "USD", "EUR", "JPY", "GBP", "USDT"]);
  const maxTrades = 10_000;
  // ledger-core limits each gross and fee amount to 100 billion hundredths.
  const maxAmount = 100_000_000_000;
  const integerPattern = /^(?:0|-?[1-9][0-9]*)$/;

  function invalid() {
    throw new Error("Invalid comparison result link.");
  }

  function count(value) {
    if (!Number.isSafeInteger(value) || value < 0 || value > maxTrades) invalid();
    return value;
  }

  function amount(value, size, lower = -2, upper = 1) {
    if (!Number.isSafeInteger(value) || value < lower * maxAmount * size || value > upper * maxAmount * size) invalid();
    return value;
  }

  function project(result, currency, includeGroups) {
    if (!currencies.includes(currency) || !result || !result.baseline || !result.candidate) invalid();
    const baseline = { count: count(result.baseline.count), net: result.baseline.net };
    const candidate = { count: count(result.candidate.count), net: result.candidate.net };
    amount(baseline.net, baseline.count);
    amount(candidate.net, candidate.count);
    const netDelta = candidate.net - baseline.net;
    if (result.netDelta !== netDelta) invalid();
    let attribution = null;
    if (includeGroups) {
      const groups = result.attribution;
      if (!groups || !groups.added || !groups.removed || !groups.matched) invalid();
      attribution = {
        added: { count: count(groups.added.count), impact: groups.added.impact },
        removed: { count: count(groups.removed.count), impact: groups.removed.impact },
        matched: { count: count(groups.matched.count), impact: groups.matched.impact },
      };
      const { added, removed, matched } = attribution;
      amount(added.impact, added.count);
      amount(removed.impact, removed.count, -1, 2);
      amount(matched.impact, matched.count, -3, 3);
      if (added.count + matched.count !== candidate.count || removed.count + matched.count !== baseline.count) invalid();
      if (added.impact + removed.impact + matched.impact !== netDelta) invalid();
      amount(baseline.net + removed.impact, matched.count);
      amount(candidate.net - added.impact, matched.count);
    }
    return { currency, baseline, candidate, netDelta, attribution };
  }

  // Explicit aggregate projection only; amounts are integer hundredths, never trade rows.
  // Groups require an explicit true. The fragment is public to anyone holding the link.
  function encode(result, currency = "", includeGroups = false) {
    if (typeof includeGroups !== "boolean") invalid();
    const value = project(result, currency, includeGroups);
    const fields = ["v1", currency || "-", value.baseline.count, value.baseline.net, value.candidate.count, value.candidate.net];
    if (value.attribution) {
      for (const name of ["added", "removed", "matched"]) {
        fields.push(value.attribution[name].count, value.attribution[name].impact);
      }
    }
    return `#${fields.join(".")}.end`;
  }

  function projectDirection(direction, baselineCount, candidateCount, groupCounts) {
    const baseline = { count: count(baselineCount) };
    const candidate = { count: count(candidateCount) };
    if (!["up", "down", "flat"].includes(direction)) invalid();
    if (!baseline.count && !candidate.count && direction !== "flat") invalid();
    let attribution = null;
    if (groupCounts) {
      const [added, removed, matched] = groupCounts.map(count);
      if (added + matched !== candidate.count || removed + matched !== baseline.count) invalid();
      attribution = { added: { count: added }, removed: { count: removed }, matched: { count: matched } };
    }
    return { mode: "direction", direction, baseline, candidate, attribution };
  }

  function encodeDirection(result, includeGroups = false) {
    const delta = result?.netDelta;
    if (typeof includeGroups !== "boolean" || !Number.isSafeInteger(delta)) invalid();
    const direction = delta === 0 ? "flat" : delta > 0 ? "up" : "down";
    const groupCounts = includeGroups
      ? ["added", "removed", "matched"].map(name => result.attribution?.[name]?.count)
      : null;
    const value = projectDirection(direction, result.baseline?.count, result.candidate?.count, groupCounts);
    const fields = ["v2", "counts", direction, value.baseline.count, value.candidate.count];
    if (groupCounts) fields.push(...groupCounts);
    return `#${fields.join(".")}.end`;
  }

  function parseInteger(field) {
    if (!integerPattern.test(field)) invalid();
    const number = Number(field);
    if (!Number.isSafeInteger(number)) invalid();
    return number;
  }

  // Accept only the complete canonical fragment for each supported format.
  function decode(fragment) {
    if (typeof fragment !== "string" || fragment.length > 256 || fragment[0] !== "#") invalid();
    const fields = fragment.slice(1).split(".");
    if (fields.pop() !== "end") invalid();
    if (fields[0] === "v2") {
      if (fields[1] !== "counts" || (fields.length !== 5 && fields.length !== 8)) invalid();
      const [baselineCount, candidateCount, ...groupCounts] = fields.slice(3).map(parseInteger);
      return projectDirection(fields[2], baselineCount, candidateCount, groupCounts.length ? groupCounts : null);
    }
    if ((fields.length !== 6 && fields.length !== 12) || fields[0] !== "v1") invalid();
    const currency = fields[1] === "-" ? "" : fields[1];
    if (!fields[1] || !currencies.includes(currency)) invalid();
    const numbers = fields.slice(2).map(parseInteger);
    const [baselineCount, baselineNet, candidateCount, candidateNet, addedCount, addedImpact, removedCount, removedImpact, matchedCount, matchedImpact] = numbers;
    return project({
      baseline: { count: baselineCount, net: baselineNet },
      candidate: { count: candidateCount, net: candidateNet },
      netDelta: candidateNet - baselineNet,
      attribution: fields.length === 12 ? {
        added: { count: addedCount, impact: addedImpact },
        removed: { count: removedCount, impact: removedImpact },
        matched: { count: matchedCount, impact: matchedImpact },
      } : null,
    }, currency, fields.length === 12);
  }

  globalThis.RESULT_LINK = Object.freeze({ encode, encodeDirection, decode, currencies });
})();
