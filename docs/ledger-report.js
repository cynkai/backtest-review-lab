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

  function toMarkdown(result, language = "en") {
    const terms = language === "ko" ? labels.ko : labels.en;
    const { all, kept, missedGains, avoidedLosses } = result;
    return [
      "# " + terms.title,
      "",
      terms.units,
      "",
      `| ${terms.measure} | ${terms.all} | ${terms.kept} |`,
      "| --- | ---: | ---: |",
      `| ${terms.count} | ${all.count} | ${kept.count} |`,
      `| ${terms.winRate} | ${winRate(all)} | ${winRate(kept)} |`,
      `| ${terms.gross} | ${amount(all.gross)} | ${amount(kept.gross)} |`,
      `| ${terms.fees} | ${amount(all.fees)} | ${amount(kept.fees)} |`,
      `| ${terms.net} | ${amount(all.net)} | ${amount(kept.net)} |`,
      `| ${terms.drawdown} | ${amount(all.drawdown)} | ${amount(kept.drawdown)} |`,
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

  globalThis.LEDGER_REPORT = { toMarkdown };
})();
