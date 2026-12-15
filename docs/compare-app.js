(() => {
  "use strict";

  const copy = {
    en: {
      skip: "Skip to comparison", back: "← Audit one ledger", title: "Compare backtest runs",
      intro: "Match trades by ID to see where net P&L changed. Both files are processed in this tab.",
      hiddenIntro: "Choose your two files. You can review the amounts here. Your new result link hides them by default.",
      format: "File format and sample downloads", offlineFormat: "File format and sample locations",
      offlineKoreanExampleHelp: "In the file chooser, start in the folder containing compare.html and select the files at the paths below. For the Korean pair, choose “Reopen as CP949” for the baseline. Net P&L falls from 39.00 to 34.00 (−5.00).",
      columns: "Check columns and amount format", columnsNeeded: "Choose columns to continue", separator: "Column separator",
      chooseHeader: "Choose the header line", headerLabel: "Header line", firstNonblank: "First nonblank line", headerNumber: n => "Header line " + n,
      previewLine: (n, preview) => "Line " + n + " · " + preview,
      skipBefore: n => n === 2 ? "Line 1 is skipped." : "Lines 1–" + (n - 1) + " are skipped.",
      headerRecovery: "Choose the line with the column names, then check the separator.",
      headerLine: "Choose a nonblank header line within the first 50 lines.",
      headerGuide: "If a file starts with a title or export notes, open its column settings and choose the line with the column names. You can choose a nonblank line within the first 50 lines. The comparison skips everything above it.",
      headerExample: "Practice choosing a header line", headerPractice: "Example report · The column names are on line 4.",
      auto: "Detect automatically", comma: "Comma", tab: "Tab (spreadsheet)", semicolon: "Semicolon",
      amountFormat: "Amount format", plain: "No grouping", grouped: "Comma grouping",
      groupedAmount: "Choose “Comma grouping” if 1,234 means 1234. Use a dot for decimals.",
      groupedSyntax: "In grouped amounts such as 1,234.56, each comma starts a group of three digits. Use a dot for decimals.",
      idColumn: "Trade ID", grossColumn: "P&L before fees", feesColumn: "Total fees", keptColumn: "Include trade (optional)",
      keptRequired: "Include trade",
      selectColumn: "Choose a column", includeAll: "All trades",
      mappingHelp: "Match each field to a different column. Use P&L before fees and a total fee amount. The original file stays as it is.",
      columnSettingsTitle: "Load saved column settings",
      columnSettingsHelp: "Choose both ledgers, then load backtest-columns.json. You can save this file beside the Markdown report after a comparison.",
      columnSettingsPrivacy: "The settings file contains each ledger’s selected column names, separator and amount format. Selecting a header line also saves its line number.",
      columnSettingsLoad: "Load column settings (.json)", columnSettingsSave: "Save local column settings (.json)",
      columnSettingsReading: "Reading column settings…",
      columnSettingsReady: "Column settings applied to both ledgers. Choose Compare runs to see the result.",
      columnSettingsSaved: "Saved backtest-columns.json.",
      columnSettings: "Choose a valid backtest-columns.json saved from this page.",
      columnSettingsSize: "Use a settings JSON no larger than 64 KiB. Shorten unusually long selected column names and save again.",
      columnSettingsMismatch: "Check the saved header line, column names and separator. Choose the matching ledger, or map its columns manually.",
      columnSettingsEncoding: "Save the settings JSON as UTF-8 and select it again.",
      columnSettingsRead: "Download the settings JSON to this device and select it again.",
      columnSettingsInputs: "Select or paste both ledgers and wait for them to finish loading, then choose the settings JSON again.",
      columnSettingsRetry: "Compare again to use your current column choices.",
      mapping: "Choose distinct columns for trade ID, P&L before fees, fees, and any existing include/exclude column.",
      delimiter: "Choose the separator used in this file.",
      wideColumns: "This file has more than 500 columns. Remove unused columns to choose mappings here. Recognized columns can still be compared.",
      guide: "Use the same account currency and list closed trades in closing order. Each file can contain up to 10,000 trades (1 MB). Use comma, tab or semicolon separators, or paste cells from a spreadsheet.",
      formats: "UTF-8 and UTF-16 with a byte-order mark open automatically. For a Korean Windows CSV (CP949), choose “Reopen as CP949” when prompted. For an Excel workbook (.xlsx), open the trade sheet and use Save As → CSV UTF-8.",
      amountGuide: 'For amounts like 1,234.56, open that ledger’s column settings and choose “Comma grouping”. A comma separates thousands (1,234 means 1234), and a dot marks decimals. In comma-separated CSV, quote the whole amount as "1,234.56". In tab- or semicolon-separated files, enter 1,234.56 directly.',
      idField: "Use one unique ID per row. A trade shared across runs must have the same ID in both files.",
      grossField: "Profit or loss before fees, up to two decimal places.",
      feesField: "Total fees for the trade, zero or more.",
      keptField: "Optional. Enter 1 to include a trade or 0 to exclude it. Without this column, all trades are included.",
      koreanBaseDownload: "Korean baseline CSV (CP949)", koreanRevisionDownload: "Korean revision TXT (UTF-16)",
      koreanExampleHelp: "Download both Korean example files and select each in its matching field. Choose “Reopen as CP949” for the baseline. The revision opens automatically. Net P&L falls from 39.00 to 34.00 (−5.00).",
      baseDownload: "Baseline CSV", candDownload: "Candidate CSV", baseline: "Baseline", candidate: "Candidate",
      nextFile: side => "Choose the " + side.toLowerCase() + " file, or paste its table.",
      file: "Choose a CSV or TSV file", paste: "Or paste a table with column names", compare: "Compare runs", sample: "Try the example", sampleTab: "Open example in new tab", clear: "Clear",
      pairFile: "Choose trade files", pairNext: side => "Choose the " + side.toLowerCase() + " file", pairReplace: "Replace both trade files",
      pairHelp: "Pick the baseline file first. If you choose two together, the first file listed becomes the baseline.",
      pairContinueHelp: "Choose the remaining file here, even from another folder. Selecting two files replaces both ledgers in baseline–candidate order.",
      pairReplaceHelp: "Choose two files here. To replace one, use that ledger’s file picker below.",
      pairReviewLabel: "Review file roles", pairChange: "Change", pairEmpty: "No file selected", pairRetry: side => "Replace the " + side.toLowerCase() + " file",
      pairRecoveryHelp: "Choose one file to replace the failed file, or change either side below.",
      pairStale: "The ledgers changed while the chooser was open. Choose the file again.",
      pairCount: "Choose up to two files at a time.", pairFull: "To replace one file, tap Change next to its name.",
      pairDraft: "Table in this tab", pairEdited: "Edited in this tab",
      pairAssigned: "Check the filenames below. If their roles are reversed, use Swap baseline and candidate before comparing.",
      pairUnavailable: "Use the individual file controls below. Your current inputs and comparison have been kept.",
      swap: "Swap baseline and candidate", swapped: "Baseline and candidate swapped.",
      swappedResult: delta => "Baseline and candidate swapped. Net P&L change is now " + delta + ".",
      netChange: "Change in net P&L", direction: "Candidate minus baseline, after fees.",
      replaceCandidate: "Replace candidate file",
      previousCandidate: "Previous candidate", previousRun: "Previous", currentRun: "Current",
      revisionExample: "Try two revisions against one baseline", startOwn: "Compare my own files",
      demoBase: "Sample baseline", demoA: "Sample A", demoB: "Sample B", demoC: "Sample C", demoD: "Sample D",
      restorePrevious: "Use previous candidate", forgetPrevious: "Forget previous",
      previousNote: "This tab keeps one previous candidate. Sharing includes only the current comparison.",
      previousPending: "Kept in this tab only. If you switch back, check the filenames and compare again.",
      previousUnavailable: "The browser couldn’t restore the file. Use the candidate file picker to reopen it.",
      sameFiles: "Both files have the same contents. Check whether you picked the same export twice.",
      attribution: "Where the change came from", measure: "Measure", group: "Group", count: "Trades", impact: "Impact",
      added: "Added", removed: "Removed", matched: "In both",
      idExample: "Practice matching trade IDs across exports", matchHelp: "Choose a unique ID column whose values stay the same across both exports.",
      matchPractice: "In this example, choose fill_ref in both ledgers to match the two fills.",
      reviewIds: "Review ID columns", baselineId: "Baseline ID column", candidateId: "Candidate ID column", applyIds: "Compare with these IDs",
      matchWide: "To change the ID column in a file with over 500 columns, remove unused columns and reopen the file.",
      matchNoChoice: "Each ledger has only one available ID column. To compare using another identifier, include it in the export.",
      chooseOtherId: "Choose a different ID column",
      attrNote: "Added trades contribute their candidate net P&L. Removed trades reverse their baseline net P&L. Trades in both runs contribute the difference.",
      summary: "Run totals", winRate: "Win rate", gross: "Gross P&L", fees: "Fees", net: "Net P&L", drawdown: "Max drawdown",
      ddNote: "Drawdown follows each run’s closing order, starting from zero.",
      drawdownExample: "See why closing order changes drawdown", traceDrawdown: "Trace max drawdown",
      periodsExample: "Explore three drawdowns and the trades behind them",
      followExample: "Follow the same trades into the next revision",
      shortlistExample: "Compare saved revisions for the same decline",
      boardExample: "Sort revisions by net change or drawdown",
      reopenExample: "Reopen a saved revision and share it",
      cumulative: "Cumulative net P&L", currentDepth: "Drawdown", tradeNet: "Trade net",
      ddPeak: "Peak", ddTrough: "Low", sameId: "Same trade ID",
      drawdownGuide: "Each tab shows that run’s maximum drawdown. Tap the chart or move the slider to highlight the selected trade’s period. Each step is one included trade in file order.",
      contributors: "Trade P&L and fees",
      feeExample: "See how fees can offset a gain", inspectFees: "Inspect fees",
      metricLabel: "Choose a measure to inspect trades", grossShort: "Gross change", feeImpact: "Fee impact", netShort: "Net change",
      grossHint: "Gross P&L shows the change before fees.",
      feeHint: "Fees saved (+) or extra fees paid (−).",
      netHint: "Gross change + fee impact = net change.",
      offsetGain: n => "Gross P&L and fees both rose by " + n + ". Net P&L was unchanged.",
      offsetLoss: n => "The " + n + " saved on fees offset the fall in gross P&L.",
      feeShift: "Individual fee changes offset each other.",
      feeTurn: (gross, fees) => "Gross P&L changed by " + gross + ". Fees contributed " + fees + " to the net change.",
      tradeMetric: {net: "net P&L", gross: "gross P&L", fees: "fees"},
      tradeSides: {contributor: ["Baseline", "Candidate"], revision: ["Previous", "Current"]},
      revisionTitle: "Trades by revision", previousNet: "Previous net", currentNet: "Current net",
      revisionScope: "Shares and reports compare the current run with the baseline.",
      revisionWarning: "No trade IDs match between revisions. Check the ID columns before interpreting added and removed trades.",
      revisionFilter: "Counts include zero impact. Tap again to clear.",
      groupSize: n => "(" + n + ")", filteredImpact: "Total impact",
      orderNote: "The same trades have identical net amounts, but their closing order differs. This changes the maximum drawdown.",
      searchId: "Trade ID (case-sensitive)", allGroups: "All groups", previousPage: "Previous", nextPage: "Next",
      baselineNet: "Baseline net", candidateNet: "Candidate net",
      contributorRange: (measure, start, end, total) => start + "–" + end + " of " + total + " trades with changed " + measure,
      contributorCount: (measure, n) => n + (n === 1 ? " trade" : " trades") + " with changed " + measure,
      contributorNote: "Largest absolute impact first. A dash (—) means the trade is absent from that run.",
      noMatches: "No changed trades match these filters.",
      noChanges: measure => "No individual trade changed " + measure + ".",
      report: "Download report (.md)", reportNote: "The report contains aggregate figures only.", feedback: "Send feedback",
      reading: "Reading file…", ready: "File loaded.", line: n => "Line " + n + ".",
      tooLarge: "Use a file up to 1 MB or paste up to one million characters.",
      tooMany: "Use at most 10,000 trades per run.", empty: "Add CSV headers. A header-only file represents a run with zero trades.",
      header: "Give the trade ID, gross P&L and fee columns distinct names. Remove or rename duplicate headers.",
      shape: "Check the number of fields.", syntax: "Check the CSV quoting or line endings.",
      grossError: "Gross must be between −1,000,000,000 and 1,000,000,000 with up to two decimal places.",
      feesError: "Fees must be between 0 and 1,000,000,000 with up to two decimal places.",
      kept: "Use 1 or 0 for kept.", tradeId: "Enter a trade ID without leading or trailing whitespace.",
      duplicateId: "The trade ID appears more than once in this file.",
      fileRead: "The file could not be opened. Download it to this device and select it again, or paste its table.",
      fileEncoding: "This file could not be read as UTF-8. If it is a Korean Windows CSV, reopen it as CP949.",
      repairTitle: (side, line) => "Edit " + side.toLowerCase() + " line " + line,
      repairValue: "Replacement value", repairApply: "Apply and compare",
      repairScope: "Changes apply to this tab’s copy. Your original file stays on your device.",
      repairColumn: name => "Column “" + name + "”",
      repairDuplicate: n => "This ID first appears on line " + n + ".",
      repairUnchanged: "Enter a different value to apply a correction.",
      edited: "Using a corrected copy in this tab. The original file is unchanged.",
      restoreLedger: "Discard corrections", restoredLedger: "Restored the text from before the corrections.",
      editNote: names => names + " · Results use the copy corrected in this tab.",
      copyTitle: "Keep your corrected file",
      copyScope: "Each file contains all trade rows and extra columns from this tab’s copy.",
      copySettings: "To reuse this layout, save the column settings with your file.",
      copyDownload: (side, extension) => "Save corrected " + side.toLowerCase() + " (." + extension + ")",
      copyReady: (name, encoding) => "Download requested · " + name + " · " + encoding,
      copySize: "This copy exceeds the 1 MB file limit in both supported encodings. Your comparison is still available in this tab.",
      copyText: "This copy contains characters that cannot be reopened as a ledger file. Check the source text before saving.",
      copyFailed: "The file could not be prepared. Try saving it again.",
      repairExample: "Practice correcting a value",
      repairPractice: "Practice ledger · Replace the question mark with 11.",
      retryKorean: "Reopen as CP949",
      invalidText: "The file could not be read as text. Save the source table as a UTF-8 CSV and choose it again.",
      spreadsheetFile: "Open the trade sheet in Excel, choose Save As → CSV UTF-8, then select the saved CSV.",
      unknown: "The comparison could not run. Reload the page and try again."
    },
    ko: {
      skip: "비교로 건너뛰기", back: "← 거래 원장 검토", title: "두 백테스트 비교",
      intro: "거래 ID를 맞춰 어떤 거래에서 순손익 차이가 생겼는지 살펴봅니다. 두 파일은 이 탭에서 처리합니다.",
      hiddenIntro: "내 파일 두 개를 선택하세요. 금액은 여기서 확인하고, 새 결과 링크는 기본으로 금액을 숨깁니다.",
      format: "파일 형식과 예제 다운로드", offlineFormat: "파일 형식과 예제 위치",
      offlineKoreanExampleHelp: "파일 선택기에서 compare.html이 있는 폴더를 열고 아래 경로의 파일을 고르세요. 한글 기준 파일은 ‘CP949로 다시 열기’를 누르세요. 한글 예제의 순손익은 39.00에서 34.00으로 줄어듭니다(−5.00).",
      columns: "연결된 열과 금액 형식 확인", columnsNeeded: "비교할 열을 선택하세요", separator: "열 구분 문자",
      chooseHeader: "열 이름이 있는 줄을 선택하세요", headerLabel: "열 이름이 있는 줄", firstNonblank: "첫 번째 내용이 있는 줄", headerNumber: n => "열 이름 " + n + "행",
      previewLine: (n, preview) => n + "행 · " + preview,
      skipBefore: n => n === 2 ? "1행은 건너뜁니다." : "1~" + (n - 1) + "행은 건너뜁니다.",
      headerRecovery: "거래 열 이름이 있는 줄을 선택한 뒤 열 구분 문자를 확인하세요.",
      headerLine: "처음 50줄 중 열 이름이 있는 줄을 선택하세요.",
      headerGuide: "파일 앞에 제목이나 내보내기 메모가 있으면 해당 원장의 열 설정에서 열 이름이 있는 줄을 선택하세요. 처음 50줄 중 내용이 있는 줄을 고를 수 있습니다. 선택한 줄보다 앞에 있는 내용은 비교에서 건너뜁니다.",
      headerExample: "열 이름이 있는 줄 선택 연습", headerPractice: "예제 원장입니다. 열 이름은 4행에 있습니다.",
      auto: "자동 감지", comma: "쉼표", tab: "탭 (스프레드시트)", semicolon: "세미콜론",
      amountFormat: "금액 형식", plain: "쉼표 없음", grouped: "천 단위 쉼표",
      groupedAmount: "1,234가 1234를 뜻하면 ‘천 단위 쉼표’를 선택하세요. 소수점은 마침표로 표시하세요.",
      groupedSyntax: "1,234.56처럼 쉼표 뒤에는 숫자 세 자리를 쓰고, 소수점은 마침표(.)로 표시하세요.",
      idColumn: "거래 ID", grossColumn: "수수료 차감 전 손익", feesColumn: "총수수료", keptColumn: "거래 포함 여부 (선택)",
      keptRequired: "거래 포함 여부",
      selectColumn: "열 선택", includeAll: "모든 거래 포함",
      mappingHelp: "각 항목에 서로 다른 열을 연결하세요. 수수료 차감 전 손익과 수수료 금액을 사용합니다. 원본 파일은 그대로 유지합니다.",
      columnSettingsTitle: "저장한 열 설정 불러오기",
      columnSettingsHelp: "두 원장을 고른 뒤 backtest-columns.json을 불러오세요. 설정은 비교 결과 아래에서 저장할 수 있습니다.",
      columnSettingsPrivacy: "설정 파일에는 각 원장에서 선택한 열 이름, 열 구분 문자, 금액 형식이 담깁니다. 열 이름이 있는 줄을 직접 선택하면 줄 번호도 저장합니다.",
      columnSettingsLoad: "열 설정 불러오기 (.json)", columnSettingsSave: "로컬 열 설정 저장 (.json)",
      columnSettingsReading: "열 설정을 읽는 중…",
      columnSettingsReady: "두 원장에 열 설정을 적용했습니다. ‘두 원장 비교’를 눌러 결과를 확인하세요.",
      columnSettingsSaved: "backtest-columns.json을 저장했습니다.",
      columnSettings: "이 페이지에서 저장한 올바른 backtest-columns.json을 선택하세요.",
      columnSettingsSize: "64KiB 이하의 설정 JSON을 사용하세요. 선택한 열 이름이 지나치게 길면 줄인 뒤 다시 저장하세요.",
      columnSettingsMismatch: "저장한 줄 번호, 열 이름과 구분 문자를 확인하세요. 설정에 맞는 원장을 선택하거나 열을 직접 연결하세요.",
      columnSettingsEncoding: "설정 JSON을 UTF-8로 저장한 뒤 다시 선택하세요.",
      columnSettingsRead: "설정 JSON을 기기에 내려받은 뒤 다시 선택하세요.",
      columnSettingsInputs: "두 원장을 선택하거나 붙여넣고 읽기가 끝나면 설정 JSON을 다시 선택하세요.",
      columnSettingsRetry: "현재 선택한 열로 진행하려면 다시 비교하세요.",
      mapping: "거래 ID, 수수료 차감 전 손익, 수수료에 서로 다른 열을 선택하세요. 포함·제외 열이 있으면 함께 선택하세요.",
      delimiter: "이 파일에서 열을 나누는 문자를 선택하세요.",
      wideColumns: "이 파일에는 열이 500개 넘게 있습니다. 열을 직접 연결하려면 사용하지 않는 열을 줄여 주세요. 자동으로 연결된 열은 바로 비교할 수 있습니다.",
      guide: "두 원장의 통화를 맞추고 거래를 청산 순서로 적으세요. 파일 하나당 최대 1MB, 거래 10,000건까지 읽습니다. 쉼표·탭·세미콜론으로 나눈 파일이나 스프레드시트에서 복사한 표를 넣으세요.",
      formats: "UTF-8과 바이트 순서 표시(BOM)가 있는 UTF-16은 자동으로 읽습니다. 한글 Windows에서 저장한 CSV(CP949)는 안내가 뜨면 ‘CP949로 다시 열기’를 누르세요. Excel 통합 문서(.xlsx)는 거래가 있는 시트를 열고 ‘다른 이름으로 저장’에서 ‘CSV UTF-8’을 고르세요.",
      amountGuide: '금액이 1,234.56처럼 표시되면 해당 원장의 열 설정을 열고 ‘천 단위 쉼표’를 선택하세요. 이 형식에서 1,234는 1234를 뜻하며 소수점은 마침표(.)를 씁니다. 쉼표로 나눈 CSV에서는 "1,234.56"처럼 금액 전체를 큰따옴표로 묶으세요. 탭이나 세미콜론으로 나눈 표에는 1,234.56을 그대로 적으세요.',
      idField: "원장 안에서는 행마다 고유한 ID를 씁니다. 두 원장에서 같은 거래에는 같은 ID를 쓰세요.",
      grossField: "수수료 차감 전 손익. 소수점 아래 두 자리까지 입력합니다.",
      feesField: "거래에 든 총수수료. 0 이상입니다.",
      keptField: "선택 열입니다. 1이면 거래를 포함하고 0이면 제외합니다. 열을 생략하면 모든 거래를 포함합니다.",
      koreanBaseDownload: "한글 기준 CSV (CP949)", koreanRevisionDownload: "한글 수정 TXT (UTF-16)",
      koreanExampleHelp: "한글 예제 두 개를 내려받아 각각 기준 원장과 수정 원장에 넣으세요. 기준 파일을 선택한 뒤 ‘CP949로 다시 열기’를 누르세요. 수정 파일은 바로 열립니다. 비교하면 순손익이 39.00에서 34.00으로 줄어듭니다(−5.00).",
      baseDownload: "기준 CSV", candDownload: "수정 CSV", baseline: "기준 원장", candidate: "수정 원장",
      nextFile: side => side + " 파일을 선택하거나 표를 붙여넣으세요.",
      file: "CSV 또는 TSV 파일 선택", paste: "또는 열 이름을 포함한 표 붙여넣기", compare: "두 원장 비교", sample: "예제로 비교", sampleTab: "새 탭에서 예제 보기", clear: "지우기",
      pairFile: "거래 파일 선택", pairNext: side => side + " 파일 선택", pairReplace: "두 원장 파일 교체",
      pairHelp: "하나씩 열 때는 기준 원장부터 선택하세요. 두 파일을 함께 열면 목록의 첫 파일이 기준입니다.",
      pairContinueHelp: "나머지 파일이 다른 폴더에 있어도 여기서 이어서 선택하세요. 두 개를 함께 고르면 기준·수정 순서로 두 원장을 교체합니다.",
      pairReplaceHelp: "두 파일을 함께 고르세요. 하나만 바꾸려면 아래에서 해당 원장의 파일을 선택하세요.",
      pairReviewLabel: "파일 역할 확인", pairChange: "바꾸기", pairEmpty: "선택한 파일 없음", pairRetry: side => side + " 파일 다시 선택",
      pairRecoveryHelp: "파일 하나를 고르면 실패한 파일을 교체합니다. 아래에서 각 원장을 바꿀 수도 있습니다.",
      pairStale: "파일 선택 중 원장이 변경되었습니다. 파일을 다시 선택하세요.",
      pairCount: "파일은 한 번에 두 개까지 선택하세요.", pairFull: "한쪽만 교체하려면 파일명 옆 ‘바꾸기’를 누르세요.",
      pairDraft: "탭에 입력한 표", pairEdited: "탭에서 수정한 원장",
      pairAssigned: "아래 파일명을 확인하세요. 순서가 반대면 비교하기 전에 ‘기준·수정 바꾸기’를 누르세요.",
      pairUnavailable: "아래에서 해당 원장의 파일을 선택하세요. 기존 입력과 비교 결과는 유지됩니다.",
      swap: "기준·수정 바꾸기", swapped: "기준 원장과 수정 원장을 바꿨습니다.",
      swappedResult: delta => "기준 원장과 수정 원장을 바꿨습니다. 순손익 변화는 " + delta + "입니다.",
      netChange: "순손익 변화", direction: "수정 원장의 순손익에서 기준 원장의 순손익을 뺀 값입니다.",
      replaceCandidate: "수정 파일만 교체",
      previousCandidate: "이전 수정본", previousRun: "이전 수정본", currentRun: "현재 수정본",
      revisionExample: "기준 하나로 수정본 두 개 비교해 보기", startOwn: "내 파일로 비교하기",
      demoBase: "연습용 기준", demoA: "연습용 A", demoB: "연습용 B", demoC: "연습용 C", demoD: "연습용 D",
      restorePrevious: "이전 수정본으로 교체", forgetPrevious: "이전 기록 지우기",
      previousNote: "이전 수정본 하나만 이 탭에 보관합니다. 공유할 때는 현재 비교 결과만 담깁니다.",
      previousPending: "이전 수정본은 이 탭에만 남습니다. 교체 후 파일명을 확인하고 다시 비교하세요.",
      previousUnavailable: "브라우저에서 이전 파일을 복원하지 못했습니다. 수정 원장에서 파일을 다시 선택하세요.",
      sameFiles: "두 파일의 내용이 같습니다. 같은 파일을 두 번 골랐는지 확인하세요.",
      attribution: "차이가 생긴 거래", measure: "항목", group: "구분", count: "거래 수", impact: "손익 기여",
      added: "추가", removed: "제외", matched: "공통",
      idExample: "두 원장의 거래 ID 연결 연습", matchHelp: "같은 거래를 연결하려면 두 파일에서 같은 값을 쓰고 원장 안에서는 중복되지 않는 ID 열을 선택하세요.",
      matchPractice: "이 예제에서는 양쪽 모두 fill_ref를 선택하면 두 체결을 연결할 수 있습니다.",
      reviewIds: "거래 ID 열 확인", baselineId: "기준 원장의 ID 열", candidateId: "수정 원장의 ID 열", applyIds: "이 ID로 다시 비교",
      matchWide: "열이 500개가 넘는 파일의 ID 열을 바꾸려면 사용하지 않는 열을 줄인 뒤 파일을 다시 열어 주세요.",
      matchNoChoice: "각 원장에서 ID로 쓸 수 있는 열은 하나씩입니다. 다른 식별자로 비교하려면 그 열을 포함해 파일을 내보내세요.",
      chooseOtherId: "다른 ID 열 선택",
      attrNote: "추가 거래는 수정 원장의 순손익을 더하고, 제외 거래는 기준 원장의 순손익을 뺍니다. 공통 거래는 두 원장의 차액을 반영합니다.",
      summary: "원장별 집계", winRate: "승률", gross: "수수료 차감 전 손익", fees: "수수료", net: "순손익", drawdown: "최대 낙폭",
      ddNote: "최대 낙폭은 각 원장의 누적 순손익을 0에서 시작해 청산 순서대로 계산합니다.",
      drawdownExample: "청산 순서에 따라 최대 낙폭이 달라지는 예제 보기", traceDrawdown: "최대 낙폭 구간 보기",
      periodsExample: "낙폭 구간 세 곳과 구간별 거래 내역 살펴보기",
      followExample: "수정본을 바꾸고 같은 구간의 거래 비교하기",
      shortlistExample: "같은 구간에서 여러 수정본의 결과 비교하기",
      boardExample: "여러 수정본을 손익과 낙폭 순으로 비교하기",
      reopenExample: "저장해 둔 수정본을 다시 열고 공유하기",
      cumulative: "누적 순손익", currentDepth: "현재 낙폭", tradeNet: "거래 순손익",
      ddPeak: "고점", ddTrough: "저점", sameId: "같은 거래 ID",
      drawdownGuide: "각 탭에는 원장별 최대 낙폭이 표시됩니다. 차트를 누르거나 슬라이더를 움직이면 선택한 거래의 낙폭 구간이 강조됩니다. 포함된 거래만 파일 순서대로 한 건씩 셉니다.",
      contributors: "거래별 손익과 수수료",
      feeExample: "수수료로 손익 증가분이 사라진 예제 보기", inspectFees: "거래별 수수료 보기",
      metricLabel: "거래별로 살펴볼 항목", grossShort: "차감 전 변화", feeImpact: "수수료 영향", netShort: "순손익 변화",
      grossHint: "수수료를 빼기 전의 손익 차이입니다.",
      feeHint: "수수료를 아끼면 양수(+), 더 내면 음수(−)입니다.",
      netHint: "차감 전 손익 변화 + 수수료 영향 = 순손익 변화",
      offsetGain: n => "수수료 차감 전 손익과 수수료가 각각 " + n + " 늘어 순손익은 그대로입니다.",
      offsetLoss: n => "수수료를 " + n + " 아껴 차감 전 손익 감소분을 모두 만회했습니다.",
      feeShift: "거래별 수수료 증감이 서로 상쇄됐습니다.",
      feeTurn: (gross, fees) => "수수료 차감 전 손익 변화는 " + gross + ", 수수료 영향은 " + fees + "입니다.",
      tradeMetric: {net: "순손익", gross: "차감 전 손익", fees: "수수료"},
      tradeSides: {contributor: ["기준", "수정"], revision: ["이전", "현재"]},
      revisionTitle: "수정본 간 거래 차이", previousNet: "이전 순손익", currentNet: "현재 순손익",
      revisionScope: "공유와 리포트는 기준 원장과 현재 수정본을 비교합니다.",
      revisionWarning: "두 수정본에 공통 거래 ID가 없습니다. 추가·제외 거래를 해석하기 전에 ID 열을 확인하세요.",
      revisionFilter: "차액 0인 거래도 집계합니다. 다시 눌러 해제하세요.",
      groupSize: n => n + "건", filteredImpact: "손익 기여 합계",
      orderNote: "같은 거래의 순손익은 각각 그대로지만 청산 순서가 달라 최대 낙폭이 바뀌었습니다.",
      searchId: "거래 ID (대소문자 구분)", allGroups: "모든 구분", previousPage: "이전", nextPage: "다음",
      baselineNet: "기준 순손익", candidateNet: "수정 순손익",
      contributorRange: (measure, start, end, total) => measure + " 차이가 있는 거래 " + total + "건 중 " + start + "–" + end + "번",
      contributorCount: (measure, n) => measure + " 차이가 있는 거래 " + n + "건",
      contributorNote: "손익 기여의 절댓값이 큰 순서입니다. 대시(—)는 해당 원장에 거래가 없다는 뜻입니다.",
      noMatches: "차이가 있는 거래 중 검색 조건에 맞는 거래가 없습니다.",
      noChanges: measure => measure + " 차이가 있는 거래가 없습니다.",
      report: "리포트 다운로드 (.md)", reportNote: "리포트에는 집계 수치만 담깁니다.", feedback: "의견 보내기",
      reading: "파일 읽는 중…", ready: "파일을 불러왔습니다.", line: n => n + "행.",
      tooLarge: "파일은 1MB 이하, 붙여넣는 텍스트는 100만 자 이하로 줄여 주세요.",
      tooMany: "원장당 거래 10,000건까지 입력해 주세요.", empty: "열 이름을 입력하세요. 열 이름만 있으면 거래 0건으로 계산합니다.",
      header: "거래 ID·손익·수수료 열에 서로 다른 이름을 붙이고 중복된 열 이름을 확인하세요.",
      shape: "행의 열 개수를 확인하세요.", syntax: "CSV의 따옴표와 줄바꿈을 확인하세요.",
      grossError: "수수료 차감 전 손익은 −10억부터 10억까지 소수점 아래 두 자리 이내로 입력하세요.",
      feesError: "수수료는 0부터 10억까지 소수점 아래 두 자리 이내로 입력하세요.",
      kept: "kept에는 1 또는 0을 입력하세요.", tradeId: "앞뒤 공백 없이 거래 ID를 입력하세요.",
      duplicateId: "같은 원장에서 거래 ID가 중복됩니다.",
      fileRead: "파일을 열지 못했습니다. 기기에 내려받아 다시 선택하거나 표를 붙여넣으세요.",
      fileEncoding: "이 파일을 UTF-8로 읽을 수 없습니다. 한글 Windows에서 저장한 CSV라면 CP949로 다시 열어 보세요.",
      repairTitle: (side, line) => side + " " + line + "행 수정",
      repairValue: "바꿀 값", repairApply: "수정하고 다시 비교",
      repairScope: "수정은 이 탭의 사본에 적용합니다. 기기에 있는 원본 파일은 그대로입니다.",
      repairColumn: name => "‘" + name + "’ 열",
      repairDuplicate: n => "같은 ID가 처음 나온 곳은 " + n + "행입니다.",
      repairUnchanged: "수정할 값을 다르게 입력하세요.",
      edited: "이 탭에서 수정한 사본입니다. 원본 파일은 그대로입니다.",
      editNote: names => names + " · 이 탭에서 수정한 사본으로 계산한 결과입니다.",
      restoreLedger: "수정 취소", restoredLedger: "수정 전 원장 텍스트를 복원했습니다.",
      copyTitle: "수정본 보관",
      copyScope: "저장 파일에는 이 탭의 거래 행과 추가 열이 모두 들어갑니다.",
      copySettings: "다음에도 같은 열 연결을 쓰려면 설정 파일도 함께 저장하세요.",
      copyDownload: (side, extension) => side + " 사본 저장 (." + extension + ")",
      copyReady: (name, encoding) => "다운로드 요청 · " + name + " · " + encoding,
      copySize: "수정본이 두 인코딩 모두에서 파일당 1 MB 한도를 넘습니다. 비교 결과는 이 탭에서 계속 볼 수 있습니다.",
      copyText: "원장 파일로 다시 읽을 수 없는 문자가 있습니다. 원본 텍스트를 확인한 뒤 저장하세요.",
      copyFailed: "파일을 준비하지 못했습니다. 다시 저장해 보세요.",
      repairExample: "잘못된 값 수정 연습",
      repairPractice: "연습용 원장입니다. 물음표를 11로 바꿔 보세요.",
      retryKorean: "CP949로 다시 열기",
      invalidText: "파일을 텍스트로 읽을 수 없습니다. 원본 표를 UTF-8 CSV로 다시 저장한 뒤 선택하세요.",
      spreadsheetFile: "Excel에서 거래가 있는 시트를 열고 ‘다른 이름으로 저장’에서 ‘CSV UTF-8’을 고른 뒤 저장한 CSV를 선택하세요.",
      unknown: "비교를 실행하지 못했습니다. 페이지를 다시 열고 시도하세요."
    }
  };

  const samples = {
    baseline: "trade_id,gross,fees\nA,11,1\nB,21,1\nC,-4,1\nD,5,1\n",
    candidate: "trade_id,gross,fees\nA,10,3\nC,-4,1\nD,5,1\nE,9,1\n"
  };
  const revisionSamples = {
    demoA: "trade_id,gross,fees\nA,21,1\nB,26,1\nC,-4,1\nD,5,1\n",
    demoB: "trade_id\tgross\tfees\nA\t-22\t1\nB\t-2\t1\n"
  };
  const feeSamples = {
    baseline: "trade_id,gross,fees\nA,100,10\nB,40,6\n",
    candidate: "trade_id,gross,fees\nA,125,35\nB,35,1\n"
  };
  const drawdownSamples = {
    baseline: "trade_id,gross,fees\nA,21,1\nB,-5,1\nC,10,1\nD,-6,1\nE,9,1\nF,-4,1\nG,13,1\nH,-1,1\nI,5,1\nJ,4,1\n",
    candidate: "trade_id,gross,fees\nA,21,1\nC,10,1\nB,-5,1\nD,-6,1\nF,-4,1\nE,9,1\nI,5,1\nG,13,1\nH,-1,1\nJ,4,1\n"
  };
  const periodSamples = {
    baseline: "trade_id,gross,fees\nA,31,1\nB,-11,1\nE,21,1\nD,-6,1\nC,5,1\nF,-3,1\nK,7,1\nG,2,1\nH,-2,1\nI,2,1\nJ,2,1\nM,6,1\nL,-6,1\nN,0,1\n",
    candidate: "trade_id,gross,fees\nA,31,1\nB,-11,1\nC,5,1\nD,-6,1\nE,21,1\nF,-3,1\nG,2,1\nH,-2,1\nI,2,1\nJ,2,1\nK,7,1\nL,-6,1\nM,6,1\nN,0,1\n"
  };
  const followSamples = {
    baseline: "trade_id,gross,fees\nA,31,1\nB,-11,1\nC,5,1\nD,-6,1\nE,21,1\nF,-7,1\nG,18,1\n",
    demoA: "trade_id,gross,fees\nA,31,1\nB,-11,1\nC,5,1\nD,-6,1\nE,21,1\nF,-15,1\nG,18,1\n",
    demoB: "trade_id,gross,fees\nA,31,1\nD,-2,1\nX,-19,1\nC,6,1\nE,21,1\nF,-15,1\nG,18,1\n",
    demoC: "trade_id,gross,fees\nA,31,1\nB,-6,1\nC,5,1\nD,-3,1\nE,21,1\nF,-9,1\nG,18,1\n",
    demoD: "trade_id,gross,fees\nA,31,1\nB,-3,1\nC,5,1\nD,-2,1\nE,6,1\nF,-3,1\nG,18,1\n"
  };
  const idSamples = {
    baseline: "trade_id,fill_ref,gross,fees\nRUN-A-1,F-001,101,1\nRUN-A-2,F-002,-19,1\n",
    candidate: "trade_id,fill_ref,gross,fees\nRUN-B-1,F-001,111,1\nRUN-B-2,F-002,-19,1\n"
  };
  // Keep these decoded texts in sync with the downloadable examples; the browser
  // journey uploads the actual files so a changed download cannot silently drift.
  const officialExamples = [
    ...Object.values(samples), ...Object.values(idSamples), ...Object.values(revisionSamples), ...Object.values(feeSamples),
    ...Object.values(drawdownSamples), ...Object.values(periodSamples), ...Object.values(followSamples),
    followSamples.demoB.replace("\nX,", "\nY,"), // 06-same-totals.csv
    "거래번호,수수료 차감 전 손익,총수수료\n개인-갂,30,2\n개인-제외,12,1\n",
    "총수수료\t거래번호\t수수료 차감 전 손익\n3\t개인-갂\t42\n1\t개인-추가\t-4\n"
  ].map(text => text.replace(/\n+$/, ""));
  const maxExampleLength = Math.max(...officialExamples.map(example => example.length));

  function isOfficialExample(text, headerLine) {
    let end = text.length;
    while (end > 0 && (text[end - 1] === "\n" || text[end - 1] === "\r")) end--;
    function matchesAt(start) {
      if (text.charCodeAt(start) === 0xfeff) start++;
      // Even with CRLF, an example is at most twice the length of its LF text.
      return end - start <= 2 * maxExampleLength && officialExamples.includes(text.slice(start, end).replace(/\r\n?/g, "\n"));
    }
    return matchesAt(0) || (headerLine > 0 && matchesAt(globalThis.LEDGER_AUDIT.headerOffset(text, headerLine)));
  }
  const get = id => document.getElementById(id);
  let shareSeed = globalThis.COMPARE_SHARE.hidesAmounts() ? "&share=direction" : "";
  const languageQuery = lang => `?lang=${lang}${shareSeed}`;
  function updateSharingLinks() {
    get("compare-start-own").href = "compare.html" + languageQuery(language);
    get("trade-start-own").href = get("compare-start-own").href;
    get("drawdown-start-own").href = get("compare-start-own").href;
    get("follow-start-own").href = get("compare-start-own").href;
    get("shortlist-start-own").href = get("compare-start-own").href;
    get("shortlist-example").href = "compare.html" + languageQuery(language) + "&example=shortlist#shortlist-panel";
    get("board-example").href = "compare.html" + languageQuery(language) + "&example=board#revision-board";
    get("reopen-example").href = "compare.html?lang=" + language + "&example=reopen&share=direction#shortlist-detail";
    get("follow-example").href = "compare.html" + languageQuery(language) + "&example=follow#follow-review";
    get("drawdown-example").href = "compare.html" + languageQuery(language) + "&example=drawdown#drawdown-review";
    get("periods-example").href = "compare.html" + languageQuery(language) + "&example=periods#drawdown-review";
    get("fees-example").href = "compare.html" + languageQuery(language) + "&example=fees#compare-contributors";
    for (const [id, example] of [["compare-sample-tab", "1"], ["header-example", "header"], ["ids-example", "ids"], ["repair-example", "repair"], ["revisions-example", "revisions"]]) {
      get(id).href = "compare.html" + languageQuery(language) + "&example=" + example;
    }
    for (const link of document.querySelectorAll("[data-language]")) link.href = languageQuery(link.dataset.language);
  }
  function preserveHiddenSharing() {
    shareSeed = "&share=direction";
    try {
      const url = new URL(location.href);
      if (url.searchParams.get("share") !== "direction") {
        if (location.protocol === "file:") {
          if (!history.state?.compareShareHidden) history.replaceState({...history.state, compareShareHidden: true}, "");
        } else {
          url.searchParams.set("share", "direction");
          history.replaceState(history.state, "", url);
        }
      }
    } catch { /* Restricted history must not prevent hiding this document's shared amounts. */ }
    updateSharingLinks();
  }
  const sides = ["baseline", "candidate"];
  const inputs = Object.fromEntries(sides.map(side => [side, {
    file: get(side + "-file"), text: get(side + "-text"), status: "", fileLabel: "", revision: 0, failure: null,
    hasContent: false, columns: null, columnsFailure: null, headerLine: 0, headerLines: [], delimiter: "", successfulColumns: null,
    beforeRepairs: null, fileProof: null
  }]));
  const results = get("compare-results");
  const report = get("compare-report");
  const swapButton = get("compare-swap");
  let comparedCandidate = null, previousCandidate = null;
  // Stable only for the lifetime of the same inputs, including a restored revision.
  // Identical filenames or trade IDs do not make two uploads the same revision.
  const runKeys = {baseline: {}, candidate: {}};
  let showSwapNotice = false;
  const pairFile = get("compare-pair-file");
  let pairStatus = "", pairReview = false;
  function fileList(file) {
    const transfer = new DataTransfer();
    transfer.items.add(file);
    return transfer.files;
  }
  function matchesFiles(control, files) {
    return control.files.length === files.length && Array.from(files).every((file, index) => control.files[index] === file);
  }
  function supportsPairFiles() {
    try {
      const probe = document.createElement("input");
      probe.type = "file";
      const files = fileList(new File([""], "probe.csv"));
      probe.files = files;
      if (!matchesFiles(probe, files)) return false;
      probe.files = new DataTransfer().files;
      return probe.files.length === 0;
    } catch {
      return false;
    }
  }
  get("compare-pair").hidden = !supportsPairFiles();
  function hasLedgerInput(side) {
    const input = inputs[side];
    return Boolean(input.file.files.length || input.text.textLength || input.failure);
  }
  function ledgerName(side) {
    const input = inputs[side];
    if (!hasLedgerInput(side)) return terms.pairEmpty;
    if (isDemo(input.status)) return terms[input.status];
    return input.file.files[0]?.name ?? input.failure?.fileName
      ?? (input.status === "edited" ? terms.pairEdited : terms.pairDraft);
  }
  function pairMessages() {
    const empty = sides.filter(side => !hasLedgerInput(side));
    const failed = sides.filter(side => inputs[side].failure);
    let label = terms.pairFile, help = terms.pairHelp;
    let status = terms[pairStatus] ?? "";
    if (failed.length === 1) {
      label = terms.pairRetry(terms[failed[0]]);
      help = terms.pairRecoveryHelp;
    } else if (empty.length === 1) {
      label = terms.pairNext(terms[empty[0]]);
      help = terms.pairContinueHelp;
      if (pairStatus === "pairStarted") {
        const chosen = sides.find(hasLedgerInput);
        const input = inputs[chosen];
        if (input.file.files.length) status = terms[chosen] + " · " + input.file.files[0].name;
      }
    } else if (!empty.length) {
      label = terms.pairReplace;
      help = terms.pairReplaceHelp;
    }
    const review = pairReview && !result && (!failure || failed.length > 0)
      && (!empty.length || failed.length > 0);
    const showRoles = review || (result && sides.some(side => inputs[side].status === "ready"));
    get("compare-pair-ready").hidden = !showRoles;
    get("compare-pair-ready").setAttribute("aria-label", terms.pairReviewLabel);
    get("compare-pair-submit").hidden = !review || empty.length > 0 || failed.length > 0;
    const swapHome = review ? get("compare-pair-actions") : get("compare-submit").parentElement;
    if (swapButton.parentElement !== swapHome) {
      if (review) swapHome.append(swapButton);
      else get("compare-submit").after(swapButton);
      if (review) get("compare-pair-ready").append(get("compare-swap-status"));
      else get("compare-error").before(get("compare-swap-status"));
    }
    pairFile.setAttribute("aria-describedby", showRoles ? "compare-pair-roles compare-pair-status" : "compare-pair-help compare-pair-status");
    for (const side of sides) {
      const input = inputs[side];
      get("compare-pair-" + side + "-name").textContent = showRoles ? ledgerName(side) : "";
      get("compare-pair-" + side + "-error").textContent = input.failure ? terms[input.failure.code] ?? terms.unknown
        : input.status === "reading" ? terms.reading : "";
      const change = get("compare-pair-" + side + "-change");
      change.textContent = terms.pairChange;
      change.setAttribute("aria-label", terms[side] + " · " + terms.pairChange);
      const retry = get("compare-pair-" + side + "-retry");
      retry.hidden = input.failure?.code !== "fileEncoding";
      retry.setAttribute("aria-label", terms[side] + " · " + terms.retryKorean);
    }
    get("compare-pair-label").textContent = label;
    get("compare-pair-help").textContent = help;
    get("compare-pair-help").hidden = showRoles;
    if (!showRoles && pairStatus === "pairFull") status = terms.pairReplaceHelp;
    get("compare-pair-status").textContent = showRoles && ["pairAssigned", "pairStarted"].includes(pairStatus) ? "" : status;
    if (["pairCount", "pairFull", "pairUnavailable", "pairStale"].includes(pairStatus)) pairFile.setAttribute("aria-invalid", "true");
    else pairFile.removeAttribute("aria-invalid");
  }
  function focusPairReview() {
    const target = get("compare-pair-ready").hidden ? pairFile : get("compare-pair-ready");
    target.focus({preventScroll: true});
    target.scrollIntoView({block: "start"});
  }
  function assignPair(files, target, keepPrevious = false) {
    const previous = target.map(side => inputs[side].file.files);
    try {
      const selections = files.map(fileList);
      for (const [index, side] of target.entries()) {
        inputs[side].file.files = selections[index];
        if (!matchesFiles(inputs[side].file, selections[index])) throw new Error("File selection was not assigned");
      }
    } catch {
      for (const [index, side] of target.entries()) {
        if (!matchesFiles(inputs[side].file, previous[index])) inputs[side].file.files = previous[index];
      }
      pairStatus = "pairUnavailable";
      pairMessages();
      focusPairReview();
      return;
    }
    // A replacement requested from a pinned previous decline keeps that snapshot.
    // Drop the current snapshot only after the native file assignment succeeds.
    if (keepPrevious) comparedCandidate = null;
    for (const side of target) loadFile(side, false, true);
    pairStatus = sides.every(hasLedgerInput) ? "pairAssigned" : "pairStarted";
    pairMessages();
    focusPairReview();
  }
  function loadPair() {
    const files = Array.from(pairFile.files);
    pairFile.value = "";
    if (!files.length) return;
    const failed = sides.filter(side => inputs[side].failure);
    const target = files.length === 1
      ? failed.length === 1 ? failed : failed.length > 1 ? [] : sides.filter(side => !hasLedgerInput(side)).slice(0, 1)
      : sides;
    if (files.length !== target.length) {
      pairStatus = target.length ? "pairCount" : "pairFull";
      pairMessages();
      return;
    }
    assignPair(files, target);
  }
  const replacementFile = document.createElement("input");
  replacementFile.type = "file";
  replacementFile.accept = pairFile.accept;
  replacementFile.hidden = true;
  get("compare-pair").append(replacementFile);
  let pendingReplacement = null;
  replacementFile.addEventListener("change", () => {
    const request = pendingReplacement;
    pendingReplacement = null;
    const files = Array.from(replacementFile.files);
    replacementFile.value = "";
    if (!request || !files.length) return;
    if (sides.some((key, index) => inputs[key].revision !== request.revisions[index]) ||
        (request.keepKey && (request.keepKey !== previousCandidate?.key || get("follow-review").dataset.source !== "previous"))) {
      pairStatus = "pairStale";
      pairMessages();
      focusPairReview();
      return;
    }
    assignPair(files, [request.side], !!request.keepKey);
  });
  replacementFile.addEventListener("cancel", () => { pendingReplacement = null; });
  function chooseReplacement(side, keepKey) {
    if (!sides.includes(side)) return;
    replacementFile.value = "";
    pendingReplacement = {side, keepKey, revisions: sides.map(key => inputs[key].revision)};
    replacementFile.click();
  }
  for (const side of sides) {
    get("compare-pair-" + side + "-change").addEventListener("click", () => chooseReplacement(side));
    get("compare-pair-" + side + "-retry").addEventListener("click", () => {
      loadFile(side, true, true);
      focusPairReview();
    });
  }
  pairFile.addEventListener("change", loadPair);
  const details = get("compare-contributors");
  const pageSize = 10;
  const contributors = tradeList("contributor");
  const revisionPanel = get("revision-impact");
  const revisionTrades = tradeList("revision");
  let revisionReport = null;
  let language, terms, amount, result, reportUrl, failure;
  let repair = null, repairPractice = false;
  const copies = Object.fromEntries(sides.map(side => [side, {url: null, name: "", encoding: "", error: ""}]));
  let settingsRevision = 0, settingsStatus = "", settingsFailure = null, settingsUrl = null;

  function clearCopies() {
    for (const copy of Object.values(copies)) {
      if (copy.url) URL.revokeObjectURL(copy.url);
      copy.url = null;
      copy.name = "";
      copy.encoding = "";
      copy.error = "";
    }
  }

  function renderCopies() {
    const panel = get("compare-copies");
    panel.hidden = !result || !sides.some(side => inputs[side].status === "edited");
    const settingsParent = panel.hidden ? results : panel;
    const settingsRow = get("settings-download-row");
    if (settingsRow.parentElement !== settingsParent) settingsParent.append(settingsRow);
    for (const side of sides) {
      const input = inputs[side];
      const copy = copies[side];
      get(side + "-copy").hidden = !result || input.status !== "edited";
      const extension = input.columns?.delimiter === "\t" ? "tsv" : "csv";
      get(side + "-copy-download").textContent = terms.copyDownload(terms[side], extension);
      get(side + "-copy-status").textContent = copy.name ? terms.copyReady(copy.name, copy.encoding) : "";
      get(side + "-copy-error").textContent = terms[copy.error] ?? "";
    }
  }

  function downloadCopy(side) {
    const input = inputs[side];
    if (!result || input.status !== "edited" || !input.columns) return;
    const copy = copies[side];
    if (copy.url) URL.revokeObjectURL(copy.url);
    copy.url = null;
    copy.name = "";
    copy.encoding = "";
    copy.error = "";
    let link;
    try {
      const {bytes, encoding} = globalThis.LEDGER_FILE.encodeCopy(input.text.value);
      const tabSeparated = input.columns.delimiter === "\t";
      const name = "backtest-" + side + "-corrected." + (tabSeparated ? "tsv" : "csv");
      const type = (tabSeparated ? "text/tab-separated-values" : "text/csv") + ";charset=" + encoding;
      copy.url = URL.createObjectURL(new Blob([bytes], {type}));
      link = document.createElement("a");
      link.href = copy.url;
      link.download = name;
      document.body.append(link);
      link.click();
      copy.name = name;
      copy.encoding = encoding.toUpperCase();
    } catch (error) {
      if (copy.url) URL.revokeObjectURL(copy.url);
      copy.url = null;
      copy.error = ["copySize", "copyText"].includes(error.code) ? error.code : "copyFailed";
    } finally {
      link?.remove();
    }
    renderCopies();
  }

  function settingsMessages() {
    const saved = settingsStatus === "columnSettingsSaved";
    const errorText = settingsFailure ? terms[settingsFailure.code] ?? terms.columnSettings : "";
    const prefix = settingsFailure?.side ? terms[settingsFailure.side] + " · " : "";
    get("column-settings-status").textContent = saved ? "" : terms[settingsStatus] ?? "";
    get("column-settings-error").textContent = settingsFailure?.import ? prefix + errorText + " " + terms.columnSettingsRetry : "";
    get("column-settings-save-status").textContent = saved ? terms.columnSettingsSaved : settingsFailure?.import ? "" : errorText;
    if (settingsFailure?.import) get("column-settings-file").setAttribute("aria-invalid", "true");
    else get("column-settings-file").removeAttribute("aria-invalid");
  }

  function mappingIssue(columns) {
    if (!columns) return "trade_id";
    const selected = new Set();
    for (const field of ["trade_id", "gross", "fees", "kept"]) {
      const name = columns.mapping[field];
      if (!name && (field !== "kept" || columns.requiresKept)) return field;
      if (name && selected.has(name)) return field;
      if (name) selected.add(name);
    }
    return null;
  }

  function addSelect(container, id, label, entries, selected, onChange) {
    const field = document.createElement("div");
    const caption = document.createElement("label");
    caption.htmlFor = id;
    caption.textContent = label;
    const select = document.createElement("select");
    select.id = id;
    for (const [value, text] of entries) select.add(new Option(text, value));
    select.value = selected;
    select.title = select.selectedOptions[0]?.textContent ?? "";
    select.addEventListener("change", () => {
      select.title = select.selectedOptions[0]?.textContent ?? "";
      onChange(select.value);
    });
    field.append(caption, select);
    container.append(field);
    return select;
  }

  function renderColumnsTitle(side) {
    const columns = inputs[side].columns;
    const labels = [needsHeaderHelp(inputs[side]) ? terms.chooseHeader : mappingIssue(columns) ? terms.columnsNeeded : terms.columns];
    if (inputs[side].headerLine) labels.push(terms.headerNumber(inputs[side].headerLine));
    if (columns?.amountFormat === "grouped") labels.push(terms.grouped);
    get(side + "-columns-title").textContent = labels.join(" · ");
  }

  function needsHeaderHelp(input) {
    return input.columns?.headers.length < 3 || ["header", "syntax", "headerLine"].includes(input.columnsFailure?.code);
  }

  function renderColumns(side) {
    const input = inputs[side];
    const disclosure = get(side + "-columns");
    const container = get(side + "-column-options");
    disclosure.hidden = !input.text.textLength;
    container.replaceChildren();
    const mapping = input.columns?.mapping;
    renderColumnsTitle(side);
    if (disclosure.hidden) return;
    const headerChoices = [["0", terms.firstNonblank], ...input.headerLines.map(({line, preview}) =>
      [String(line), terms.previewLine(line, preview)])];
    const headerSelect = addSelect(container, side + "-header-line", terms.headerLabel, headerChoices, String(input.headerLine), value => {
      input.headerLine = Number(value);
      input.delimiter = "";
      input.successfulColumns = null;
      inspectColumns(side);
      invalidate(side);
      get(side + "-header-line").focus({preventScroll: true});
    });
    const hint = document.createElement("p");
    hint.className = "fine header-hint";
    hint.id = side + "-header-hint";
    const hints = [];
    if (input.headerLine > 1) hints.push(terms.skipBefore(input.headerLine));
    if (input.columnsFailure && ["header", "syntax"].includes(input.columnsFailure.code)) hints.push(terms[input.columnsFailure.code]);
    if (needsHeaderHelp(input)) hints.push(terms.headerRecovery);
    hint.textContent = hints.join(" ");
    headerSelect.setAttribute("aria-describedby", hint.id);
    headerSelect.after(hint);
    const detected = {",": terms.comma, "\t": terms.tab, ";": terms.semicolon}[input.columns?.delimiter];
    const autoLabel = detected ? terms.auto + " · " + detected : terms.auto;
    addSelect(container, side + "-delimiter", terms.separator,
      [["", autoLabel], [",", terms.comma], ["\t", terms.tab], [";", terms.semicolon]], input.delimiter, value => {
        input.delimiter = value;
        input.successfulColumns = null;
        inspectColumns(side, {previous: input.columns});
        invalidate(side);
      });
    const wide = input.columns?.headers.length > 500;
    get(side + "-columns-note").textContent = wide ? terms.wideColumns : mapping && !needsHeaderHelp(input) ? terms.mappingHelp : "";
    if (!mapping || needsHeaderHelp(input)) return;
    const amountSelect = addSelect(container, side + "-amount-format", terms.amountFormat,
      [["plain", terms.plain + " (1234.56)"], ["grouped", terms.grouped + " (1,234.56)"]], input.columns.amountFormat ?? "plain", value => {
        if (value === "grouped") input.columns.amountFormat = value;
        else delete input.columns.amountFormat;
        input.successfulColumns = null;
        renderColumnsTitle(side);
        invalidate(side);
      });
    const amountError = document.createElement("p");
    amountError.id = side + "-amount-error";
    amountError.className = "ledger-error";
    amountSelect.setAttribute("aria-describedby", amountError.id);
    amountSelect.after(amountError);
    if (wide) return;
    for (const [key, label] of [["trade_id", "idColumn"], ["gross", "grossColumn"], ["fees", "feesColumn"], ["kept", "keptColumn"]]) {
      const optional = key === "kept" && !input.columns.requiresKept;
      const choices = [["", optional ? terms.includeAll : terms.selectColumn], ...input.columns.headers.map(name => [name, name])];
      const caption = key === "kept" && !optional ? terms.keptRequired : terms[label];
      addSelect(container, side + "-column-" + key, caption, choices, mapping[key], value => {
        input.columns.mapping[key] = value;
        input.successfulColumns = null;
        renderColumnsTitle(side);
        invalidate(side);
      });
    }
  }

  function applyLayout(columns, previous) {
    if (!previous || columns.headerLine !== previous.headerLine || columns.delimiter !== previous.delimiter
        || columns.headers.length !== previous.headers.length || columns.headers.some((name, i) => name !== previous.headers[i])) return false;
    columns.mapping = {...previous.mapping};
    if (previous.amountFormat === "grouped") columns.amountFormat = previous.amountFormat;
    return true;
  }

  function matchingLayout(text, previous) {
    if (!previous) return null;
    let columns;
    try {
      columns = globalThis.LEDGER_AUDIT.inspectColumns(text, {headerLine: previous.headerLine, delimiter: previous.delimiter});
    } catch (error) {
      if (!error.code) throw error;
      return null;
    }
    return applyLayout(columns, previous) ? columns : null;
  }

  function inspectColumns(side, {newText = false, previous, separator = ""} = {}) {
    const input = inputs[side];
    const text = input.text.value;
    input.columns = null;
    input.columnsFailure = null;
    if (newText) {
      input.hasContent = /\S/.test(text);
      input.headerLines = [];
      input.headerLine = 0;
      input.delimiter = "";
    }
    if (text) {
      try {
        if (newText) {
          input.headerLines = globalThis.LEDGER_AUDIT.headerLineOptions(text);
          input.columns = matchingLayout(text, previous);
          if (input.columns) {
            input.headerLine = input.columns.headerLine ?? 0;
            input.delimiter = separator;
          }
        }
        input.columns ??= globalThis.LEDGER_AUDIT.inspectColumns(text, {
          headerLine: input.headerLine, delimiter: input.delimiter || undefined
        });
        if (!newText) applyLayout(input.columns, previous);
      } catch (error) {
        error.side = side;
        input.columnsFailure = error;
      }
    }
    const unresolved = mappingIssue(input.columns);
    if (text && unresolved) get(side + "-columns").open = true;
    renderColumns(side);
  }

  function renderRepair(problem) {
    const editable = ["gross", "fees", "kept", "tradeId", "duplicateId"].includes(problem?.code)
      && problem.cell && inputs[problem.side]?.columns;
    const panel = get("compare-repair");
    panel.hidden = !editable;
    if (!editable) {
      repair = null;
      get("repair-value").value = "";
      get("repair-context").textContent = "";
      get("repair-error").textContent = "";
      get("repair-practice").textContent = "";
      return;
    }
    const input = inputs[problem.side];
    if (repair?.problem !== problem) {
      repair = {problem, source: input.text.value, revision: input.revision, error: ""};
      get("repair-value").value = globalThis.LEDGER_AUDIT.cellValue(repair.source, problem.cell);
    }
    const field = input.columns.mapping[problem.cell.field];
    get("repair-id-column").hidden = problem.cell.field !== "trade_id" || !get(problem.side + "-column-trade_id");
    get("repair-title").textContent = terms.repairTitle(terms[problem.side], problem.line);
    get("repair-context").textContent = terms.repairColumn(field)
      + (problem.firstLine ? " " + terms.repairDuplicate(problem.firstLine) : "");
    get("repair-error").textContent = terms[repair.error] ?? "";
    get("repair-value").setAttribute("aria-invalid", "true");
    get("repair-practice").textContent = repairPractice ? terms.repairPractice : "";
  }

  function applyRepair() {
    if (!repair || failure !== repair.problem) return;
    const {problem, source, revision} = repair;
    const input = inputs[problem.side];
    if (input.revision !== revision || input.text.value !== source) {
      invalidate(problem.side);
      return;
    }
    const value = get("repair-value").value;
    if (value === globalThis.LEDGER_AUDIT.cellValue(source, problem.cell)) {
      repair.error = "repairUnchanged";
      messages();
      return;
    }
    let corrected;
    try {
      corrected = globalThis.LEDGER_AUDIT.replaceCell(source, problem.cell, value, input.columns.delimiter);
    } catch (error) {
      repair.error = error.code ?? "unknown";
      messages();
      return;
    }
    input.beforeRepairs ??= source;
    input.text.value = corrected;
    input.revision++;
    input.fileProof = null;
    input.file.value = "";
    input.fileLabel = "";
    input.failure = null;
    input.status = "edited";
    input.successfulColumns = null;
    inspectColumns(problem.side, {newText: true, previous: input.columns, separator: input.delimiter});
    repairPractice = false;
    invalidate(problem.side);
    compare();
  }

  function restoreLedger(side) {
    const input = inputs[side];
    if (input.beforeRepairs === null) return;
    input.text.value = input.beforeRepairs;
    input.beforeRepairs = null;
    input.revision++;
    input.status = "restoredLedger";
    inspectColumns(side, {newText: true, previous: input.columns, separator: input.delimiter});
    invalidate(side);
    compare();
  }

  function messages() {
    const problem = inputs.baseline.failure ?? inputs.candidate.failure ?? failure;
    const shortHeader = problem?.code === "mapping" && needsHeaderHelp(inputs[problem.side]);
    const messageKey = shortHeader ? "headerRecovery" : { gross: "grossError", fees: "feesError" }[problem?.code] ?? problem?.code;
    const prefix = problem?.side ? terms[problem.side] + " · " : "";
    const line = problem?.line ? terms.line(problem.line) + " " : "";
    const groupedField = ["gross", "fees"].includes(problem?.code) && inputs[problem.side]?.columns?.amountFormat === "grouped";
    const problemText = problem ? prefix + line + (terms[messageKey] ?? terms.unknown) + (groupedField ? " " + terms.groupedSyntax : "") : "";
    const missingFile = problem?.code === "empty" && problem.side && !inputs[problem.side].hasContent && !get(problem.side + "-paste").open;
    get("compare-error").textContent = missingFile ? terms.nextFile(terms[problem.side])
      : problemText;
    for (const side of sides) {
      const input = inputs[side];
      const status = get(side + "-status");
      if (input.failure) status.textContent = terms[input.failure.code] ?? terms.unknown;
      else if (input.status === "ready") status.textContent = input.fileLabel + " · " + terms.ready;
      else status.textContent = terms[input.status] ?? "";
      get(side + "-retry-cp949").hidden = input.failure?.code !== "fileEncoding";
      get(side + "-restore-ledger").hidden = input.beforeRepairs === null;
      if (input.failure) input.file.setAttribute("aria-invalid", "true");
      else input.file.removeAttribute("aria-invalid");
      const amountControl = get(side + "-amount-format");
      const groupedProblem = problem?.side === side && problem.code === "groupedAmount";
      if (amountControl) {
        get(side + "-amount-error").textContent = groupedProblem ? problemText : "";
        if (groupedProblem) amountControl.setAttribute("aria-invalid", "true");
        else amountControl.removeAttribute("aria-invalid");
      }
      if (!input.failure && problem?.side === side && !groupedProblem) input.text.setAttribute("aria-invalid", "true");
      else input.text.removeAttribute("aria-invalid");
    }
    renderRepair(problem);
    renderCopies();
    const editedSides = sides.filter(side => inputs[side].status === "edited");
    get("compare-edit-note").textContent = editedSides.length ? terms.editNote(editedSides.map(side => terms[side]).join(" · ")) : "";
    const reading = sides.some(side => inputs[side].status === "reading");
    const busy = reading || settingsStatus === "columnSettingsReading";
    get("compare-submit").disabled = busy;
    get("compare-pair-submit").disabled = busy;
    swapButton.disabled = busy;
    const hasInput = sides.some(hasLedgerInput);
    swapButton.hidden = !hasInput;
    get("compare-sample").hidden = hasInput;
    get("compare-sample-tab").hidden = !hasInput;
    get("compare-swap-status").textContent = showSwapNotice
      ? result ? terms.swappedResult(signed(result.netDelta)) : terms.swapped
      : "";
    settingsMessages();
    const present = sides.filter(side => inputs[side].hasContent);
    const missing = sides.find(side => !inputs[side].hasContent);
    pairMessages();
    renderPrevious();
    get("compare-next-file").textContent = !reading && !problem && present.length === 1 ? terms.nextFile(terms[missing]) : "";
  }

  function row(tableBody, label, ...values) {
    const tr = tableBody.insertRow();
    const th = document.createElement("th");
    th.scope = "row";
    th.textContent = label;
    tr.append(th);
    for (const value of values) tr.insertCell().textContent = value;
    return tr;
  }

  function money(cents) {
    return amount.format(cents / 100);
  }

  function signed(cents) {
    return (cents > 0 ? "+" : "") + money(cents);
  }

  function feeInsight(comparison) {
    if (!comparison?.breakdown.fees.trades.length) return "";
    const gross = comparison.candidate.gross - comparison.baseline.gross;
    const fees = comparison.baseline.fees - comparison.candidate.fees;
    if (!comparison.netDelta) {
      if (!gross) return terms.feeShift;
      return gross > 0 ? terms.offsetGain(money(gross)) : terms.offsetLoss(money(-gross));
    }
    return Math.sign(gross) !== Math.sign(comparison.netDelta) ? terms.feeTurn(signed(gross), signed(fees)) : "";
  }

  // Each comparison owns its measure, search, group, page and displayed rows.
  function tradeList(prefix) {
    const part = name => get(prefix + "-" + name);
    const search = part("search");
    const select = part("kind");
    const prev = part("prev"), next = part("next");
    const rows = part("rows");
    const subtotal = part("subtotal");
    const metrics = part("metrics").querySelectorAll("button");
    const groups = part("groups")?.querySelectorAll("button") ?? [];
    let source = null, page = 0, kind = "", metric = "net";

    function renderMeasures(view) {
      const deltas = source && {
        net: source.netDelta,
        gross: source.candidate.gross - source.baseline.gross,
        fees: source.baseline.fees - source.candidate.fees
      };
      for (const button of metrics) {
        const key = button.dataset.metric;
        button.setAttribute("aria-pressed", String(key === metric));
        button.querySelector("strong").textContent = deltas ? signed(deltas[key]) : "";
      }
      part("explanation").textContent = !source ? "" : metric === "net" ? feeInsight(source) || terms.netHint
        : metric === "fees" ? terms.feeHint : terms.grossHint;
      const headings = part("table").tHead.rows[0].cells;
      terms.tradeSides[prefix].forEach((side, index) => {
        headings[index + 2].textContent = side + " " + terms.tradeMetric[metric];
      });
      headings[4].textContent = metric === "fees" ? terms.feeImpact : terms.impact;
      for (const button of groups) {
        const key = button.dataset.kind;
        const group = view?.attribution[key];
        button.setAttribute("aria-pressed", String(kind === key));
        button.querySelector(".group-count").textContent = group ? terms.groupSize(group.count.toLocaleString(language)) : "";
        button.querySelector("strong").textContent = group ? signed(group.impact) : "";
        button.disabled = !group?.count || (!view.trades.length && !kind);
      }
      if (groups.length) part("filter-help").hidden = !view?.trades.length && !kind;
    }

    function render(comparison) {
      source = comparison;
      const view = metric === "net" ? source : source?.breakdown[metric];
      renderMeasures(view);
      const trades = view?.trades ?? [];
      const query = search.value;
      const matches = trades.filter(trade => (!kind || trade.kind === kind) && trade.id.includes(query));
      const start = page * pageSize;
      const end = Math.min(start + pageSize, matches.length);
      prev.disabled = page === 0;
      next.disabled = end >= matches.length;
      part("navigation").hidden = matches.length <= pageSize;
      part("controls").hidden = !trades.length && !query && !kind;
      part("table").hidden = part("note").hidden = !matches.length;
      rows.replaceChildren();
      const count = part("count");
      subtotal.parentElement.hidden = !matches.length;
      subtotal.textContent = matches.length ? signed(matches.reduce((sum, trade) => sum + trade.impact, 0)) : "";
      const measure = terms.tradeMetric[metric];
      if (!matches.length) {
        count.textContent = !source ? "" : trades.length ? terms.noMatches : terms.noChanges(measure);
        return;
      }
      count.textContent = matches.length <= pageSize ? terms.contributorCount(measure, matches.length)
        : terms.contributorRange(measure, ...[start + 1, end, matches.length].map(n => n.toLocaleString(language)));
      const headings = Array.from(part("table").tHead.rows[0].cells).slice(2).map(cell => cell.textContent);
      renderTradeRows(rows, matches.slice(start, end), headings);
    }

    function filter(group) {
      kind = group;
      page = 0;
      render(source);
    }
    function chooseMetric(key) {
      metric = key;
      filter(kind);
    }
    function reset() {
      search.value = "";
      if (select) select.value = "";
      page = 0;
      kind = "";
      metric = "net";
      render(null);
    }
    for (const button of metrics) button.addEventListener("click", () => chooseMetric(button.dataset.metric));
    for (const button of groups) {
      button.addEventListener("click", () => filter(kind === button.dataset.kind ? "" : button.dataset.kind));
    }
    search.addEventListener("input", () => filter(kind));
    select?.addEventListener("change", () => filter(select.value));
    for (const [button, step, other] of [[prev, -1, next], [next, 1, prev]]) {
      button.addEventListener("click", () => {
        const hadFocus = document.activeElement === button;
        page += step;
        render(source);
        if (button.disabled && hadFocus) other.focus({preventScroll: true});
      });
    }
    return {render, chooseMetric, reset};
  }

  function renderTradeRows(rows, trades, headings) {
    for (const trade of trades) {
      const {baselineValue = trade.baselineNet, candidateValue = trade.candidateNet} = trade;
      const tr = row(rows, trade.id, terms[trade.kind], baselineValue === null ? "—" : money(baselineValue),
        candidateValue === null ? "—" : money(candidateValue), signed(trade.impact));
      tr.setAttribute("role", "row");
      tr.cells[0].setAttribute("role", "rowheader");
      for (let index = 1; index < tr.cells.length; index++) {
        const cell = tr.cells[index];
        cell.setAttribute("role", "cell");
        if (index > 1) {
          const mobileLabel = document.createElement("span");
          mobileLabel.className = "contributor-cell-label";
          mobileLabel.setAttribute("aria-hidden", "true");
          mobileLabel.dataset.labelText = headings[index - 2];
          cell.prepend(mobileLabel);
        }
      }
    }
  }

  function drawdownChangedByOrder(comparison) {
    return comparison && !comparison.trades.length
      && !comparison.attribution.added.count && !comparison.attribution.removed.count
      && comparison.baseline.drawdown !== comparison.candidate.drawdown;
  }

  function resetRevisionImpact() {
    revisionPanel.open = false;
    revisionPanel.hidden = true;
    revisionReport = null;
    revisionTrades.reset();
    for (const id of ["revision-from", "revision-to", "revision-delta"]) get(id).textContent = "";
    get("revision-warning").hidden = get("revision-order").hidden = true;
  }

  function resetContributors() {
    contributors.reset();
    details.open = false;
    resetRevisionImpact();
  }

  function renderRevisionImpact() {
    if (!previousCandidate || !result) {
      if (!revisionPanel.hidden) resetRevisionImpact();
      return;
    }
    revisionPanel.hidden = false;
    get("revision-delta").textContent = signed(result.candidate.net - previousCandidate.totals.net);
    if (!revisionPanel.open) return;

    // Re-read only on first expansion. Keep the main result as the sole export source.
    revisionReport ??= globalThis.LEDGER_AUDIT.compareRuns(previousCandidate.value, inputs.candidate.text.value, {
      includeTrades: true, includeBreakdown: true,
      columns: {baseline: previousCandidate.ledger.columns, candidate: inputs.candidate.columns}
    });
    get("revision-from").textContent = get("previous-name").textContent;
    get("revision-to").textContent = ledgerName("candidate");
    get("revision-warning").hidden = !globalThis.LEDGER_REPORT.idMatchNote(revisionReport, language).length;
    get("revision-order").hidden = !drawdownChangedByOrder(revisionReport);
    revisionTrades.render(revisionReport);
  }

  function renderIdReview(keepChoices) {
    const notice = get("compare-id-review");
    const note = result ? globalThis.LEDGER_REPORT.idMatchNote(result, language) : [];
    notice.hidden = !note.length;
    get("match-title").textContent = note[0] ?? "";
    get("match-explain").textContent = note[1] ?? "";
    if (keepChoices) return;
    get("match-options").open = false;
    get("match-practice").hidden = true;
    get("compare-match-apply").disabled = true;
    let wide = false;
    let hasChoice = false;
    for (const side of sides) {
      const select = get(side + "-match-id");
      select.replaceChildren();
      select.removeAttribute("title");
      if (notice.hidden) continue;
      const {headers, mapping} = inputs[side].columns;
      const isWide = headers.length > 500;
      const names = isWide ? [mapping.trade_id] : headers.filter(name => ![mapping.gross, mapping.fees, mapping.kept].includes(name));
      for (const name of names) select.add(new Option(name, name));
      select.value = mapping.trade_id;
      select.title = select.value;
      select.disabled = names.length === 1;
      wide ||= isWide;
      hasChoice ||= !select.disabled;
    }
    get("match-wide").hidden = !wide;
    get("match-no-choice").hidden = notice.hidden || wide || hasChoice;
  }

  function applyIdColumns() {
    if (get("compare-id-review").hidden || get("compare-match-apply").disabled) return;
    if (inputs.baseline.columns.mapping.trade_id !== get("baseline-match-id").value) previousCandidate = null;
    globalThis.COMPARE_FOLLOW.clear();
    globalThis.COMPARE_SHARE.inputsChanged();
    for (const side of sides) {
      const input = inputs[side];
      input.columns.mapping.trade_id = get(side + "-match-id").value;
      input.successfulColumns = null;
      renderColumns(side);
    }
    compare();
  }

  function sameFileInputs() {
    const {baseline, candidate} = inputs;
    const a = baseline.columns, b = candidate.columns;
    return baseline.status === "ready" && candidate.status === "ready" && a && b
      && a.headerLine === b.headerLine && a.delimiter === b.delimiter && a.amountFormat === b.amountFormat
      && ["trade_id", "gross", "fees", "kept"].every(field => a.mapping[field] === b.mapping[field])
      && baseline.text.value === candidate.text.value;
  }

  function isDemo(status) {
    return ["demoBase", "demoA", "demoB", "demoC", "demoD"].includes(status);
  }

  function canReviewCandidate() {
    return isDemo(inputs.candidate.status) || ["ready", "edited"].includes(inputs.candidate.status);
  }

  function renderRunFiles() {
    const visible = result && canReviewCandidate();
    const demo = sides.every(side => isDemo(inputs[side].status));
    get("compare-replace-candidate").hidden = demo;
    get("compare-start-own").hidden = !demo;
    get("trade-start-own").hidden = !demo;
    get("drawdown-start-own").hidden = !demo;
    get("compare-run-files").hidden = !visible;
    for (const side of sides) {
      get("compare-result-" + side + "-name").textContent = visible ? ledgerName(side) : "";
    }
    const sameFiles = visible && sameFileInputs();
    get("compare-same-files").hidden = !sameFiles;
    if (sameFiles) get("result-title").setAttribute("aria-describedby", "compare-same-files");
    else get("result-title").removeAttribute("aria-describedby");
  }

  function previousName() {
    const status = previousCandidate.ledger.status;
    return isDemo(status) ? terms[status] : previousCandidate.file?.name ?? terms.pairEdited;
  }

  function renderDrawdown() {
    // A failed read can hide the results while the pinned source is still available.
    if (!result) globalThis.COMPARE_FOLLOW.retain([runKeys.baseline, runKeys.candidate, previousCandidate?.key]);
    const runs = result && {
      baseline: {key: runKeys.baseline, path: result.paths.baseline, name: ledgerName("baseline"), depth: result.baseline.drawdown},
      candidate: {key: runKeys.candidate, path: result.paths.candidate, name: ledgerName("candidate"), depth: result.candidate.drawdown},
      previous: previousCandidate && {key: previousCandidate.key, path: previousCandidate.path, name: previousName(), depth: previousCandidate.totals.drawdown}
    };
    if (runs) {
      runs.candidate.columns = inputs.candidate.successfulColumns;
      for (const [side, run] of Object.entries(runs)) {
        if (!run) continue;
        const ledger = side === "previous" ? previousCandidate.ledger : inputs[side];
        const {status, fileProof, successfulColumns} = ledger;
        if (status === "ready" && fileProof && successfulColumns) {
          run.verification = {...fileProof, layout: globalThis.LEDGER_AUDIT.revisionLayout(successfulColumns)};
        }
        if (isDemo(status)) {
          run.names = {en: copy.en[status], ko: copy.ko[status]};
          const value = side === "previous" ? previousCandidate.value : ledger.text.value;
          if (value === followSamples[status]) run.sample = status;
        }
      }
    }
    globalThis.COMPARE_DRAWDOWN.render(runs, language, amount);
    globalThis.COMPARE_FOLLOW.render(runs, language, amount, !!comparedCandidate, sides.every(side => isDemo(inputs[side].status)));
  }

  function renderResult(keepIdChoices = false) {
    renderRunFiles();
    renderIdReview(keepIdChoices);
    results.hidden = !result;
    get("column-settings-download").hidden = !result;
    renderDrawdown();
    // The share and report views only need aggregate values.
    const summary = result && {
      baseline: result.baseline, candidate: result.candidate, netDelta: result.netDelta, attribution: result.attribution
    };
    globalThis.COMPARE_SHARE.render(summary, language, preserveHiddenSharing);
    const totals = get("totals-rows");
    const attribution = get("attr-rows");
    totals.replaceChildren();
    attribution.replaceChildren();
    contributors.render(result);
    const insight = feeInsight(result);
    get("fee-insight").hidden = !insight;
    get("fee-insight-text").textContent = insight;
    get("comparison-order").hidden = !drawdownChangedByOrder(result);
    const delta = results.querySelector("[data-net-delta]");
    delta.textContent = "";
    if (reportUrl) URL.revokeObjectURL(reportUrl);
    reportUrl = null;
    report.removeAttribute("href");
    if (!result) return;
    const percent = new Intl.NumberFormat(language, {style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1});
    const winRate = run => run.count ? percent.format(run.wins / run.count) : "—";
    delta.textContent = signed(result.netDelta);
    for (const key of ["added", "removed", "matched"]) {
      const group = result.attribution[key];
      row(attribution, terms[key], group.count.toLocaleString(language), signed(group.impact)).dataset.kind = key;
    }
    for (const key of ["count", "winRate", "gross", "fees", "net", "drawdown"]) {
      const values = sides.map(side => {
        const run = result[side];
        if (key === "count") return run.count.toLocaleString(language);
        if (key === "winRate") return winRate(run);
        return money(run[key]);
      });
      row(totals, terms[key], ...values).dataset.metric = key;
    }
    const markdown = globalThis.LEDGER_REPORT.compareMarkdown(summary, language);
    reportUrl = URL.createObjectURL(new Blob([markdown], {type: "text/markdown;charset=utf-8"}));
    report.href = reportUrl;
  }

  function clearSettingsFeedback() {
    settingsRevision++;
    settingsStatus = "";
    settingsFailure = null;
    if (settingsUrl) URL.revokeObjectURL(settingsUrl);
    settingsUrl = null;
  }

  function invalidate(changedSide, candidateKey = {}) {
    comparedCandidate = null;
    runKeys.candidate = candidateKey;
    if (changedSide !== "candidate") {
      previousCandidate = null;
      runKeys.baseline = {};
      globalThis.COMPARE_FOLLOW.clear();
    }
    globalThis.COMPARE_SHARE.inputsChanged();
    globalThis.PILOT_METRICS?.qualify?.(false);
    showSwapNotice = false;
    clearCopies();
    repairPractice = false;
    resetContributors();
    clearSettingsFeedback();
    result = null;
    failure = null;
    renderResult();
    messages();
  }

  function ownFileResult() {
    return Boolean(result) && sides.every(side => inputs[side].status === "ready" && inputs[side].file.files.length === 1
      && !isOfficialExample(inputs[side].text.value, inputs[side].headerLine));
  }

  function compare(focusResult = true) {
    showSwapNotice = false;
    clearCopies();
    resetContributors();
    clearSettingsFeedback();
    failure = null;
    result = null;
    if (!sides.some(side => inputs[side].failure || inputs[side].status === "reading")) {
      try {
        for (const side of sides) {
          const input = inputs[side];
          if (input.text.textLength && !input.columns && !input.columnsFailure) inspectColumns(side, {newText: true});
          if (input.columnsFailure) throw input.columnsFailure;
        }
        const columns = Object.fromEntries(sides.map(side => [side, inputs[side].columns ?? undefined]));
        result = globalThis.LEDGER_AUDIT.compareRuns(inputs.baseline.text.value, inputs.candidate.text.value,
          {includeTrades: true, includeBreakdown: true, includePaths: true, columns});
        for (const side of sides) {
          const selected = inputs[side].columns;
          inputs[side].successfulColumns = selected ? {
            ...selected, headers: [...selected.headers], mapping: {...selected.mapping}
          } : null;
        }
      } catch (error) {
        failure = error;
      }
    }
    const ownFiles = ownFileResult();
    comparedCandidate = null;
    if (result && canReviewCandidate() && (!get("compare-pair").hidden || isDemo(inputs.candidate.status))) {
      const {net, drawdown, count} = result.candidate;
      // Clearing a native picker can empty its live FileList, even in an older snapshot.
      const {files, ...state} = snapshot("candidate");
      comparedCandidate = {...state, key: runKeys.candidate, file: files[0], totals: {net, drawdown, count}, path: result.paths.candidate};
    }
    globalThis.PILOT_METRICS?.qualify?.(ownFiles);
    renderResult();
    messages();
    if (focusResult) {
      const fileProblem = inputs.baseline.failure ?? inputs.candidate.failure;
      if (result) {
        get("result-title").focus({preventScroll: true});
        results.scrollIntoView({block: "start"});
      }
      else if (fileProblem) {
        const control = fileProblem.code === "fileEncoding" ? get(fileProblem.side + "-retry-cp949") : inputs[fileProblem.side].file;
        control.focus();
      } else if (failure?.side) {
        const side = failure.side;
        if (repair) {
          get("repair-title").focus();
        } else if (failure.code === "groupedAmount") {
          get(side + "-columns").open = true;
          const format = get(side + "-amount-format");
          format.focus({preventScroll: true});
          format.parentElement.scrollIntoView({block: "nearest"});
        } else if (needsHeaderHelp(inputs[side])) {
          get(side + "-columns").open = true;
          const control = get(side + "-header-line");
          control.focus({preventScroll: true});
          control.parentElement.scrollIntoView({block: "nearest"});
        } else if (["mapping", "delimiter"].includes(failure.code)) {
          get(side + "-columns").open = true;
          const field = failure.column ?? mappingIssue(inputs[side].columns) ?? "trade_id";
          const control = get(side + (failure.code === "delimiter" ? "-delimiter" : "-column-" + field));
          if (!control) get(side + "-paste").open = true;
          (control ?? inputs[side].text).focus();
        } else if (failure.code === "empty" && !inputs[side].hasContent && !get(side + "-paste").open) {
          inputs[side].file.focus();
        } else {
          get(side + "-paste").open = true;
          inputs[side].text.focus();
        }
      }
    }
    return ownFiles;
  }

  async function loadSettings() {
    const control = get("column-settings-file");
    const file = control.files[0];
    if (!file) return;
    control.value = "";
    invalidate();
    const revision = settingsRevision;
    settingsStatus = "columnSettingsReading";
    messages();
    try {
      if (sides.some(side => !inputs[side].hasContent || inputs[side].failure || inputs[side].status === "reading")) {
        throw {code: "columnSettingsInputs"};
      }
      if (file.size > globalThis.COLUMN_SETTINGS.maxBytes) throw {code: "columnSettingsSize"};
      let bytes;
      try { bytes = await file.arrayBuffer(); }
      catch { throw {code: "columnSettingsRead"}; }
      if (revision !== settingsRevision) return;
      if (bytes.byteLength > globalThis.COLUMN_SETTINGS.maxBytes) throw {code: "columnSettingsSize"};
      let text;
      try { text = new TextDecoder("utf-8", {fatal: true}).decode(bytes); }
      catch { throw {code: "columnSettingsEncoding"}; }
      const settings = globalThis.COLUMN_SETTINGS.parse(text);
      const resolved = Object.fromEntries(sides.map(side => [side,
        globalThis.COLUMN_SETTINGS.resolve(inputs[side].text.value, settings[side], side)]));
      for (const side of sides) {
        inputs[side].columns = resolved[side];
        inputs[side].headerLine = resolved[side].headerLine ?? 0;
        inputs[side].delimiter = resolved[side].delimiter;
        inputs[side].columnsFailure = null;
        inputs[side].successfulColumns = null;
        renderColumns(side);
      }
      settingsStatus = "columnSettingsReady";
    } catch (error) {
      if (revision !== settingsRevision) return;
      settingsStatus = "";
      settingsFailure = {code: error.code, side: error.side, import: true};
    }
    messages();
  }

  function downloadSettings() {
    if (!result) return;
    settingsFailure = null;
    settingsStatus = "";
    try {
      const text = globalThis.COLUMN_SETTINGS.stringify(inputs.baseline.columns, inputs.candidate.columns);
      if (settingsUrl) URL.revokeObjectURL(settingsUrl);
      settingsUrl = URL.createObjectURL(new Blob([text], {type: "application/json;charset=utf-8"}));
      const link = document.createElement("a");
      link.href = settingsUrl;
      link.download = "backtest-columns.json";
      document.body.append(link);
      link.click();
      link.remove();
      settingsStatus = "columnSettingsSaved";
    } catch (error) {
      settingsFailure = {code: error.code, side: error.side};
    }
    settingsMessages();
  }

  function snapshot(side) {
    const {file, text, revision, ...ledger} = inputs[side];
    return {ledger, files: file.files, value: text.value, pasteOpen: get(side + "-paste").open,
      columnsOpen: get(side + "-columns").open};
  }

  function applySnapshot(side, source) {
    const input = inputs[side];
    input.revision++;
    Object.assign(input, source.ledger);
    input.text.value = source.value;
    if (input.failure) input.failure.side = side;
    if (input.columnsFailure) input.columnsFailure.side = side;
    get(side + "-paste").open = source.pasteOpen;
    get(side + "-columns").open = source.columnsOpen;
    renderColumns(side);
  }

  function renderPrevious() {
    const panel = get("compare-previous");
    const table = get("previous-totals");
    const body = table.tBodies[0];
    body.replaceChildren();
    panel.hidden = !previousCandidate;
    table.hidden = !previousCandidate || !result;
    get("previous-name").textContent = "";
    get("previous-error").hidden = true;
    if (!previousCandidate) {
      renderRevisionImpact();
      return;
    }
    get("previous-name").textContent = previousName();
    renderRevisionImpact();
    get("previous-note").textContent = result ? terms.previousNote : terms.previousPending;
    if (result) {
      for (const key of ["net", "drawdown", "count"]) {
        const values = [previousCandidate.totals, result.candidate].map(run =>
          key === "count" ? run.count.toLocaleString(language) : money(run[key]));
        row(body, terms[key], ...values).dataset.metric = key;
      }
    }
    const anchor = result ? get("compare-run-files") : !get("compare-pair-ready").hidden
      ? get("compare-pair-actions") : failure ? get("compare-error") : get("candidate-retry-cp949");
    if (anchor.nextElementSibling !== panel) anchor.after(panel);
  }

  function assignCandidate(file) {
    const control = inputs.candidate.file;
    const original = control.files;
    // A WebView may accept the picker probe and still reject a saved selection.
    try {
      if (file) control.files = fileList(file);
      else control.value = "";
      if (matchesFiles(control, file ? [file] : [])) return true;
    } catch { /* Keep the existing ledger and its results. */ }
    try { control.files = original; } catch { /* The original selection may be read-only. */ }
    return false;
  }

  function restorePrevious() {
    if (!previousCandidate) return;
    const restored = previousCandidate;
    if (!assignCandidate(restored.file)) {
      get("previous-error").hidden = false;
      return;
    }
    applySnapshot("candidate", restored);
    previousCandidate = comparedCandidate;
    pairReview = !get("compare-pair").hidden;
    pairStatus = "pairAssigned";
    invalidate("candidate", restored.key);
    // Keep a restored, already verified file reversible until the next edit.
    comparedCandidate = restored;
    if (pairReview) focusPairReview();
    else get("compare-submit").focus();
  }

  function swapInputs() {
    if (swapButton.hidden || swapButton.disabled) return;
    globalThis.COMPARE_FOLLOW.clear();
    previousCandidate = comparedCandidate = null;
    globalThis.COMPARE_SHARE.inputsChanged();
    const incoming = {baseline: snapshot("candidate"), candidate: snapshot("baseline")};
    const failedSide = failure?.side;
    for (const side of sides) {
      inputs[side].file.files = incoming[side].files;
      applySnapshot(side, incoming[side]);
    }
    if (failedSide) failure.side = failedSide === "baseline" ? "candidate" : "baseline";
    if (repair) repair.revision = inputs[repair.problem.side].revision;
    if (result) compare(false);
    else clearSettingsFeedback();
    showSwapNotice = true;
    messages();
    swapButton.focus({preventScroll: true});
  }

  function setText(side, value, status, verified) {
    const input = inputs[side];
    input.revision++;
    input.status = status;
    input.fileLabel = verified ? fileLabel(verified.file, verified.encoding) : "";
    input.fileProof = verified?.proof ?? null;
    input.failure = null;
    if (!verified) input.file.value = "";
    input.text.value = value;
    input.beforeRepairs = null;
    get(side + "-paste").open = !matchMedia("(max-width: 43rem)").matches;
    input.successfulColumns = null;
    get(side + "-columns").open = false;
    if (!verified) return inspectColumns(side, {newText: true});
    const {columns} = verified;
    Object.assign(input, {
      columns, columnsFailure: null, hasContent: true, headerLine: columns.headerLine ?? 0,
      headerLines: globalThis.LEDGER_AUDIT.headerLineOptions(value), delimiter: columns.delimiter
    });
    renderColumns(side);
  }

  function reopenMode(entry) {
    if (entry.key === runKeys.candidate) return "active";
    if (entry.key === runKeys.baseline) return "baseline";
    if (entry.key === previousCandidate?.key) return "previous";
    if (entry.sample && sides.every(side => isDemo(inputs[side].status))) return "demo";
    if (entry.verification && comparedCandidate && !get("compare-pair").hidden) return "file";
    return "unavailable";
  }

  function reopenCandidate(entry, verified) {
    const mode = reopenMode(entry);
    if (mode === "previous") {
      restorePrevious();
      if (runKeys.candidate !== entry.key) return false;
    } else {
      const keepPin = get("follow-review").dataset.source === "previous";
      if (mode === "demo") {
        setText("candidate", followSamples[entry.sample], entry.sample);
      } else if (mode === "file" && verified && assignCandidate(verified.file)) {
        const {digest, allowKorean} = entry.verification;
        setText("candidate", verified.text, "ready", {...verified, proof: {digest, allowKorean}});
      } else return false;
      // The previous slot may own the pinned trades that define all saved summaries.
      if (!keepPin) previousCandidate = comparedCandidate;
      pairReview = false;
      pairStatus = "";
      invalidate("candidate", entry.key);
    }
    compare();
    return true;
  }

  function fileLabel(file, encoding) {
    return file.name + " · " + (encoding === "euc-kr" ? "CP949" : encoding.toUpperCase());
  }

  function setBoth(values, baselineStatus = "", candidateStatus = "") {
    pairStatus = "";
    pairReview = false;
    repairPractice = false;
    setText("baseline", values.baseline, baselineStatus);
    setText("candidate", values.candidate, candidateStatus);
    invalidate();
  }

  async function loadFile(side, allowKorean = false, keepPairReview = false) {
    const input = inputs[side];
    const file = input.file.files[0];
    if (allowKorean && (!file || input.failure?.code !== "fileEncoding")) return;
    if (side === "candidate" && file && comparedCandidate) previousCandidate = comparedCandidate;
    if (allowKorean && !keepPairReview) input.file.focus({preventScroll: true});
    pairReview = keepPairReview;
    if (!keepPairReview) pairStatus = "";
    repairPractice = false;
    const revision = ++input.revision;
    input.fileProof = null;
    input.text.value = "";
    input.beforeRepairs = null;
    input.fileLabel = "";
    inspectColumns(side, {newText: true});
    input.failure = null;
    input.status = file ? "reading" : "";
    invalidate(side);
    if (!file) return;
    if (file.size > globalThis.LEDGER_FILE.maxBytes) {
      input.failure = {code: "tooLarge", side};
    } else {
      let bytes;
      try {
        bytes = await file.arrayBuffer();
      } catch {
        if (revision !== input.revision) return;
        input.failure = {code: "fileRead", side};
      }
      if (revision !== input.revision) return;
      if (!input.failure) {
        try {
          const decoded = globalThis.LEDGER_FILE.decode(new Uint8Array(bytes), {allowKorean});
          const proof = await globalThis.COMPARE_REOPEN.proof(bytes, decoded.encoding);
          if (revision !== input.revision) return;
          input.fileProof = proof;
          input.text.value = decoded.text;
          input.fileLabel = fileLabel(file, decoded.encoding);
        } catch (error) {
          input.failure = {code: error.code ?? "unknown", side};
        }
      }
    }
    if (input.failure) input.failure.fileName = file.name;
    if (input.failure && input.failure.code !== "fileEncoding") input.file.value = "";
    input.status = input.failure ? "" : "ready";
    if (!input.failure && matchMedia("(max-width: 43rem)").matches) get(side + "-paste").open = false;
    if (!input.failure) {
      inspectColumns(side, {newText: true, previous: input.successfulColumns, separator: input.successfulColumns?.delimiter});
    }
    messages();
  }

  function setLanguage(next) {
    language = next;
    terms = copy[language];
    amount = new Intl.NumberFormat(language, {minimumFractionDigits: 2, maximumFractionDigits: 2});
    document.documentElement.lang = language;
    document.title = terms.title + " · Backtest Review Lab";
    get("compare-languages").setAttribute("aria-label", language === "ko" ? "언어" : "Language");
    get("compare-home").href = "index.html?lang=" + language;
    get("compare-back").href = "ledger.html?lang=" + language;
    updateSharingLinks();
    get("contributor-table").setAttribute("aria-label", terms.contributors);
    get("revision-table").setAttribute("aria-label", terms.revisionTitle);
    const offline = location.protocol === "file:";
    get("compare-intro").dataset.label = shareSeed ? "hiddenIntro" : "intro";
    for (const node of document.querySelectorAll("[data-label]")) {
      node.textContent = terms[offline && node.dataset.offlineLabel ? node.dataset.offlineLabel : node.dataset.label];
    }
    for (const node of document.querySelectorAll("[data-example-downloads]")) node.hidden = offline;
    get("offline-example-paths").hidden = !offline;
    for (const link of document.querySelectorAll("[data-language]")) {
      if (link.dataset.language === language) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    for (const side of sides) renderColumns(side);
    messages();
    renderResult(true);
  }

  for (const side of sides) {
    const input = inputs[side];
    get(side + "-paste").open = input.text.textLength > 0 || !matchMedia("(max-width: 43rem)").matches;
    get(side + "-match-id").addEventListener("change", event => {
      event.target.title = event.target.value;
      get("compare-match-apply").disabled = sides.every(key => get(key + "-match-id").value === inputs[key].columns.mapping.trade_id);
    });
    input.file.addEventListener("change", () => loadFile(side));
    get(side + "-copy-download").addEventListener("click", () => downloadCopy(side));
    get(side + "-retry-cp949").addEventListener("click", () => loadFile(side, true));
    get(side + "-restore-ledger").addEventListener("click", () => restoreLedger(side));
    input.text.addEventListener("input", () => {
      pairStatus = "";
      repairPractice = false;
      input.revision++;
      input.file.value = "";
      input.fileProof = null;
      input.fileLabel = "";
      input.failure = null;
      input.beforeRepairs = null;
      if (input.status !== "edited") input.status = "";
      inspectColumns(side, {newText: true, previous: input.columns, separator: input.delimiter});
      invalidate();
    });
  }
  get("compare-match-apply").addEventListener("click", applyIdColumns);
  get("repair-id-column").addEventListener("click", () => {
    const side = repair.problem.side;
    get(side + "-columns").open = true;
    get(side + "-column-trade_id").focus();
  });
  get("repair-apply").addEventListener("click", applyRepair);
  get("compare-form").addEventListener("submit", event => {
    event.preventDefault();
    if (compare()) {
      globalThis.PILOT_METRICS?.completed();
    }
  });
  swapButton.addEventListener("click", swapInputs);
  get("compare-sample").addEventListener("click", () => {
    setBoth(samples);
    compare();
  });
  get("compare-clear").addEventListener("click", () => {
    setBoth({baseline: "", candidate: ""});
    inputs.baseline.file.focus();
  });
  get("compare-share-jump").addEventListener("click", () => globalThis.COMPARE_SHARE.open());
  get("previous-restore").addEventListener("click", restorePrevious);
  get("follow-replace").addEventListener("click", () => {
    if (get("follow-review").dataset.source === "previous") chooseReplacement("candidate", previousCandidate.key);
    else get("compare-replace-candidate").click();
  });
  get("previous-forget").addEventListener("click", () => {
    previousCandidate = null;
    renderPrevious();
    renderDrawdown();
    if (result) get("result-title").focus();
    else if (!get("compare-pair-ready").hidden) focusPairReview();
    else inputs.candidate.file.focus();
  });
  get("compare-replace-candidate").addEventListener("click", () => {
    if (!get("compare-pair").hidden) chooseReplacement("candidate");
    else {
      inputs.candidate.file.focus();
      inputs.candidate.file.click();
    }
  });
  revisionPanel.addEventListener("toggle", () => {
    if (!revisionPanel.open || revisionPanel.hidden) return;
    renderRevisionImpact();
    revisionPanel.scrollIntoView({block: "start"});
  });
  function inspectFees() {
    details.open = true;
    contributors.chooseMetric("fees");
    get("contributor-metrics").querySelector('[data-metric="fees"]').focus({preventScroll: true});
    details.scrollIntoView({block: "start"});
  }
  get("inspect-fees").addEventListener("click", inspectFees);
  get("column-settings-file").addEventListener("change", loadSettings);
  get("column-settings-download").addEventListener("click", downloadSettings);
  window.addEventListener("pagehide", () => {
    clearCopies();
    renderCopies();
  });
  const fromUrl = () => new URLSearchParams(location.hash.startsWith("#?") ? location.hash.slice(2) : location.search).get("lang") === "ko" ? "ko" : "en";
  for (const link of document.querySelectorAll("[data-language]")) {
    link.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const next = link.dataset.language;
      if (language === next) return;
      history.pushState(history.state, "", location.protocol === "file:" ? "#?lang=" + next : languageQuery(next));
      setLanguage(next);
    });
  }
  window.addEventListener("popstate", () => setLanguage(fromUrl()));
  globalThis.COMPARE_REOPEN.setup({mode: reopenMode, activate: reopenCandidate, name: () => ledgerName("candidate")});
  setLanguage(fromUrl());
  const example = new URLSearchParams(location.search).get("example");
  const enteredSides = sides.filter(side => inputs[side].file.files.length || inputs[side].text.textLength);
  if (enteredSides.length) {
    for (const side of enteredSides) {
      if (inputs[side].file.files.length) loadFile(side);
      else inspectColumns(side, {newText: true});
    }
    messages();
  } else if (example === "drawdown" || example === "periods") {
    setBoth(example === "periods" ? periodSamples : drawdownSamples, "demoBase", "demoA");
    compare(false);
    if (location.hash === "#drawdown-review") globalThis.COMPARE_DRAWDOWN.open(example === "periods" ? "decline" : undefined);
    else results.scrollIntoView({block: "start"});
  } else if (example === "fees") {
    setBoth(feeSamples, "demoBase", "demoA");
    compare(false);
    if (location.hash === "#compare-contributors") inspectFees();
    else results.scrollIntoView({block: "start"});
  } else if (["revisions", "follow", "shortlist", "board", "reopen"].includes(example)) {
    const revisions = example === "revisions" ? revisionSamples : followSamples;
    const baseline = revisions.baseline ?? samples.baseline;
    setBoth({baseline, candidate: revisions.demoA}, "demoBase", "demoA");
    compare(false);
    const first = comparedCandidate;
    setBoth({baseline, candidate: revisions.demoB}, "demoBase", "demoB");
    previousCandidate = first;
    compare(false);
    if (example !== "revisions") {
      globalThis.COMPARE_FOLLOW.pin("previous", first.path.periods[0]);
      const extras = ["board", "reopen"].includes(example) ? ["demoC", "demoD"] : example === "shortlist" ? ["demoC"] : [];
      for (const key of extras) {
        globalThis.COMPARE_SHORTLIST.save();
        setText("candidate", revisions[key], key);
        invalidate("candidate");
        compare(false);
      }
      if (example === "reopen") {
        globalThis.COMPARE_SHORTLIST.save();
        get("shortlist-picker").focus({preventScroll: true});
        get("shortlist-detail").scrollIntoView({block: "start"});
      } else if (extras.length) get("shortlist-jump").click();
    } else if (location.hash === "#revision-impact") revisionPanel.open = true;
    else results.scrollIntoView({block: "start"});
  } else if (example === "ids") {
    setBoth(idSamples);
    compare();
    get("match-practice").hidden = false;
  } else if (example === "repair") {
    setBoth({...samples, baseline: samples.baseline.replace("A,11,", "A,?,")});
    repairPractice = true;
    compare();
  } else if (example === "header") {
    const preamble = language === "ko" ? "백테스트 거래 내역\n2026-01-01 ~ 2026-01-31\n\n" : "Backtest export\n2026-01-01 – 2026-01-31\n\n";
    setBoth({...samples, baseline: preamble + samples.baseline}, "headerPractice");
    get("baseline-header-line").focus();
  } else if (example === "1") {
    setBoth(samples);
    compare(false);
    if (result && location.hash === "#compare-contributors") {
      details.open = true;
      details.scrollIntoView();
    }
  }
})();
