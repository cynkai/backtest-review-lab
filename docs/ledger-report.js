(() => {
  "use strict";

  const labels = {
    en: {
      title: "Trade ledger review",
      units: "Amounts use the account currency in the ledger. Wins have positive net P&L after fees.",
      measure: "Measure", all: "All trades", kept: "Kept trades",
      count: "Trades", winRate: "Win rate", gross: "Gross P&L", fees: "Fees", net: "Net P&L",
      drawdown: "Maximum drawdown",
      exclusions: "Excluded trades", amount: "Amount",
      missedGains: "Gains given up", avoidedLosses: "Losses avoided",
      compareTitle: "Backtest run comparison", baseline: "Baseline", candidate: "Candidate",
      source: "Trades by ID", impact: "Impact on net P&L", added: "Added", removed: "Removed", matched: "In both runs",
      unmatchedIds: ["No trade IDs matched across the included trades.", "A different prefix or leading zero can place the same trade in both the added and removed groups."],
      inclusion: "When an inclusion column is used, rows marked 1 are counted. Otherwise all rows are counted.",
      netChange: "Change in net P&L", changeNote: "The impacts sum to candidate net P&L minus baseline net P&L. Both runs use the same account currency.",
      note: "Maximum drawdown is the largest drop from a prior peak in cumulative net P&L, starting at zero and following closed-trade row order."
    },
    ko: {
      title: "거래 원장 검토",
      units: "금액은 원장에 사용한 통화 단위입니다. 승률은 수수료를 뺀 뒤 이익이 난 거래의 비율입니다.",
      measure: "항목", all: "전체 거래", kept: "포함 거래",
      count: "거래 수", winRate: "승률", gross: "수수료 차감 전 손익", fees: "수수료", net: "순손익",
      drawdown: "최대 낙폭",
      exclusions: "제외 거래", amount: "금액",
      missedGains: "제외한 이익", avoidedLosses: "피한 손실",
      compareTitle: "백테스트 실행 결과 비교", baseline: "기준", candidate: "수정 후",
      source: "거래 ID 기준", impact: "순손익에 미친 영향", added: "추가 거래", removed: "제거 거래", matched: "공통 거래",
      unmatchedIds: ["비교에 포함된 거래 중 공통 거래 ID가 없습니다.", "같은 거래라도 ID의 접두사나 앞자리 0이 달라지면 추가와 제외에 각각 한 건씩 잡힙니다."],
      inclusion: "포함 여부를 지정한 열을 사용하면 값이 1인 거래만 집계합니다. 해당 열을 사용하지 않으면 모든 거래를 집계합니다.",
      netChange: "순손익 변화", changeNote: "각 항목의 영향을 합하면 수정 후 순손익에서 기준 순손익을 뺀 값이 됩니다. 두 원장은 같은 통화 단위를 사용합니다.",
      note: "누적 순손익은 0에서 시작해 원장의 청산 순서대로 더합니다. 최대 낙폭은 누적 순손익이 앞선 고점에서 가장 크게 떨어진 금액입니다."
    }
  };

  function amount(cents) {
    const magnitude = Math.abs(cents);
    const whole = Math.floor(magnitude / 100);
    const fraction = String(magnitude % 100).padStart(2, "0");
    return (cents < 0 ? "-" : "") + whole + "." + fraction;
  }

  function winRate({ wins, count }) {
    if (!count) return "—";
    const tenths = Math.round((wins * 1000) / count);
    return (tenths / 10).toFixed(1) + "%";
  }

  function totalsTable(terms, leftHeading, rightHeading, left, right) {
    return [
      `| ${terms.measure} | ${leftHeading} | ${rightHeading} |`,
      "| --- | ---: | ---: |",
      `| ${terms.count} | ${left.count} | ${right.count} |`,
      `| ${terms.winRate} | ${winRate(left)} | ${winRate(right)} |`,
      `| ${terms.gross} | ${amount(left.gross)} | ${amount(right.gross)} |`,
      `| ${terms.fees} | ${amount(left.fees)} | ${amount(right.fees)} |`,
      `| ${terms.net} | ${amount(left.net)} | ${amount(right.net)} |`,
      `| ${terms.drawdown} | ${amount(left.drawdown)} | ${amount(right.drawdown)} |`
    ];
  }

  function toMarkdown(result, language = "en") {
    const terms = language === "ko" ? labels.ko : labels.en;
    const { all, kept, missedGains, avoidedLosses } = result;
    return [
      "# " + terms.title,
      "",
      terms.units,
      "",
      ...totalsTable(terms, terms.all, terms.kept, all, kept),
      "",
      `| ${terms.exclusions} | ${terms.amount} |`,
      "| --- | ---: |",
      `| ${terms.missedGains} | ${amount(missedGains)} |`,
      `| ${terms.avoidedLosses} | ${amount(avoidedLosses)} |`,
      "",
      terms.note,
      ""
    ].join("\n");
  }

  function idMatchNote(result, language = "en") {
    if (result.baseline.count > 0 && result.candidate.count > 0 && result.attribution?.matched.count === 0) {
      return labels[language === "ko" ? "ko" : "en"].unmatchedIds;
    }
    return [];
  }

  function compareMarkdown(result, language = "en") {
    const terms = language === "ko" ? labels.ko : labels.en;
    const { baseline, candidate, netDelta, attribution } = result;
    const note = idMatchNote(result, language);
    const impacts = ["added", "removed", "matched"].map(kind =>
      `| ${terms[kind]} | ${attribution[kind].count} | ${amount(attribution[kind].impact)} |`);
    return [
      "# " + terms.compareTitle,
      "",
      terms.inclusion,
      "",
      ...totalsTable(terms, terms.baseline, terms.candidate, baseline, candidate),
      "",
      `| ${terms.source} | ${terms.count} | ${terms.impact} |`,
      "| --- | ---: | ---: |",
      ...impacts,
      `| **${terms.netChange}** | | **${amount(netDelta)}** |`,
      "",
      ...(note.length ? [note.join(" "), ""] : []),
      terms.changeNote,
      "",
      terms.note,
      ""
    ].join("\n");
  }

  globalThis.LEDGER_REPORT = { toMarkdown, compareMarkdown, idMatchNote };
})();
