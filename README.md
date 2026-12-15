# Backtest Review Lab

An entry filter takes a strategy’s win rate from 60.0% to 66.7%. The author says it made more money. Would you approve the change?

[Try the five-trade case](https://cynkai.github.io/backtest-review-lab/?case=filter&lang=en) · [Audit your own CSV](https://cynkai.github.io/backtest-review-lab/ledger.html) · [Compare two runs](https://cynkai.github.io/backtest-review-lab/compare.html) · [한국어로 풀기](https://cynkai.github.io/backtest-review-lab/?case=filter&lang=ko)

[![Backtest Review Lab question card. The win rate went up. Did the profit?](docs/cards/filter-en.png)](https://cynkai.github.io/backtest-review-lab/?case=filter&lang=en)

## The case files

| Case | What you get to inspect |
| --- | --- |
| [The higher win rate](https://cynkai.github.io/backtest-review-lab/?case=filter&lang=en) | Five trades, including the two the filter skipped |
| [Two orders, one candle](https://cynkai.github.io/backtest-review-lab/?case=candle&lang=en) | A five-minute bar, a stop order and a take-profit order |
| [The round-trip receipt](https://cynkai.github.io/backtest-review-lab/?case=fees&lang=en) | Two fills and the commission on each |
| [The closing-price signal](https://cynkai.github.io/backtest-review-lab/?case=lookahead&lang=en) | An order deadline and the official closing price |

Each case uses synthetic records. Inspect the evidence and choose **approve**, **request changes**, or **request more evidence**. The review opens after your first call. In the candle review, switch between two price paths to see which exit triggers first. A downloadable question card includes a QR code that opens the unsolved case in the same language.

## Change the assumptions

After your first verdict, try these two experiments with the same source records.

- **Trade filter.** Keep or skip each of the five trades. Watch the win rate alongside net profit and see how much each skipped winner or loser contributes to the change. Keeping no trades gives zero profit and an undefined win rate.
- **Commissions.** Change the exit commission on a single round trip. The entry fee stays at $1.25. Jump to the break-even exit fee or increase it further to turn a gross gain into a net loss.

The code panel follows the controls. Download the source and copy the current command. For example, in the filter directory, `go run check.go 11110` keeps A through D. In the fees directory, `zig run check.zig -- 675` uses a $6.75 exit fee. Running a file without an argument reproduces the original case. Changing an experiment keeps your first verdict and the session export intact.

## Audit your own ledger

Paste a CSV or select a file to compare every closed trade with the trades your filter kept. The audit shows win rate, net P&L, fees, closed-trade drawdown, gains given up and losses avoided. It runs in the current tab and keeps the input in memory for that page. [Download a synthetic sample](docs/sample-ledger.csv)

| Required column | What to enter |
| --- | --- |
| `gross` | Signed realized P&L before fees |
| `fees` | Nonnegative total fees for the trade |
| `kept` | `1` if the filter would keep the trade, `0` if it would skip it |

Use one account currency and order rows by closing time. Header order is flexible. Amounts use a decimal point and up to two decimal places. A win has strictly positive net P&L after fees. Drawdown is the largest drop from a prior peak on cumulative closed-trade net P&L, with the initial peak set to zero. The comparison uses the supplied trades and inclusion flags as recorded. You can enter up to 10,000 trades, select a CSV file up to 1 MB, or paste up to one million characters. An amount can be at most 1,000,000,000 currency units in magnitude.

To use the audit offline, open `docs/ledger.html` from a local copy of the repository.

### Inspect and save a comparison

The chart aligns both cumulative net P&L series on the same closed-trade index. The filtered series stays flat at skipped rows. Move the chart's slider or use the arrow keys to inspect the values after any trade. The Markdown download contains the aggregate metrics and their definitions. It can be attached to a pull request or kept with your research notes. The downloaded report contains financial totals.

From a local clone with Node.js 20 or later, reproduce the Markdown report or get integer-valued JSON for a script. Both the browser and command line use the same calculation.

```sh
node scripts/audit-ledger.mjs docs/sample-ledger.csv > audit.md
node scripts/audit-ledger.mjs --format json docs/sample-ledger.csv
node scripts/audit-ledger.mjs --lang ko - < docs/sample-ledger.csv
```

In JSON, monetary fields are in hundredths of the account currency. Counts and wins are numbers of trades. Both file paths and standard input (`-`) accept UTF-8 or UTF-16 with a byte order mark (BOM), up to 1 MB per input. For a Korean Windows export, add `--allow-cp949`. The CLI and browser prefer UTF-8 when an unmarked file is valid in both encodings. If an ID looks wrong, re-export the original worksheet as CSV UTF-8.

## Compare two backtest runs

The sample revision earns 14 after fees. The baseline earns 29. A new trade adds 8, a missing winner costs 20, and a trade present in both earns 3 less. Together these account for the entire change of −15. [Explore the worked example](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en&example=1) · [Baseline CSV](docs/sample-baseline.csv) · [Candidate CSV](docs/sample-candidate.csv)

To trace the sample’s largest change, open **Trade P&L and fees** and search for `B`. It earned 20.00 in the baseline and is absent from the revision, contributing −20.00 to the total change. You can search by part of a case-sensitive ID, filter by trade group, or page through all trades with a nonzero impact, ten at a time. Searches and individual rows stay in the local comparison. [Inspect the sample trades](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en&example=1#compare-contributors)

**Same trades, different drawdown.** [Trace the ten-trade example](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en&example=drawdown&share=direction#drawdown-review). Both runs finish at 36.00. Reordering the closes increases max drawdown from 7.00 to 18.00. In the candidate, cumulative net P&L peaks at 29.00 after C, falls to 11.00 after F and first recovers to 35.00 after G. Choose **Baseline #6** under **Same trade ID** to see why the same loss on F left the baseline only 5.00 below its peak.

Sort each export by closing time before you load it. Open **Trace max drawdown** and pick a run. Each curve starts at zero and uses the same vertical scale. Each tab shows the run’s largest drop. Tap the chart to inspect a different period. [Download the ten-trade CSVs](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.27/compare-drawdown-example.zip)

**Which trades drove the decline?** [Open the three-period example](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en&example=periods&share=direction#drawdown-review). Both runs finish at 34.00. In the candidate’s **Breakdown**, B (−12.00), C (+4.00) and D (−7.00) explain the entire drop from A to D. Gross P&L of −12.00 and fees of 3.00 give a net change of −15.00. E recovers the peak. Use **Find ID** to jump to any included trade, even one whose P&L is identical in both files. Searches, trade IDs and the chart stay in this tab.

Open **Periods** and compare the deepest drop with the longest stretch below a peak. From E through the low at H to recovery at K, the drop is only 6.00 but recovery takes six trades from E. The last period bottoms at L and ends at N, still 3.00 below K. A period counts included trades in file order from the first close after the peak through the first close at or above it, or through the last trade if it never recovers. For equal highs we use the last one before the decline. For equal lows we use the first one. [Download both practice CSVs](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.28/compare-periods-example.zip)

**Did the losing trades improve?** [Follow the same IDs across revisions](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en&example=follow&share=direction#follow-review). Choose **Pin these trades** under **Breakdown** to follow a decline. The example pins B (−12.00), C (+4.00) and D (−7.00) from the first revision’s A–D decline. Their net contribution goes from −15.00 to +2.00 in the next revision. C and D improve by 5.00 together. B drops out of the included trades, accounting for the other 12.00. If no IDs match, check the ID columns before interpreting the change.

**Other changes** reveals a new loss of 20.00 on X. The pinned set gains 17.00, yet overall net P&L falls from 36.00 to 33.00 and max drawdown grows from 16.00 to 23.00. Shared results still compare the baseline (44.00) with the current run (33.00).

The pin stays in this tab. After replacing the candidate, choose **Replace current and keep pin** in the pinned section to try more files against the same previous revision. Undo then brings back the pinned file. The regular replacement button keeps the most recent candidate instead. A baseline pin survives candidate replacements. Forgetting or displacing the source, swapping sides or clearing the form removes the pin. [Download all three practice CSVs](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.29/compare-follow-example.zip)

**Which revision held up across the whole run?** [Compare two revisions side by side](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en&example=shortlist&share=direction#shortlist-panel). Of the three trades pinned in revision A, two appear in B and all three in C. The pinned set gains 17.00 in B and 8.00 in C. Across the whole run, B loses 3.00 relative to A while C gains 14.00. Max drawdown falls from 23.00 in B to 10.00 in C.

[Download the four CSVs](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.30/compare-shortlist-example.zip). Compare `01-baseline.csv` with `02-first.csv` (A), pin the decline from trade A to D, then replace the candidate with `03-revised.csv` (B). Choose **Save comparison**, then **Replace current and keep pin** and load `04-balanced.csv` (C). Select a saved result to compare it with the current one.

The list holds up to six comparisons in this tab. Unpinning, changing the pinned trades, losing the source run or reloading the page clears the list. Reports and shares still compare C with the baseline (+6.00). Sharing from the example hides amounts by default.

**Which revision had the smallest drawdown?** [Review B, C and D together](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en&example=board&share=direction#revision-board). Sort by change on the pinned trades and B leads (+17.00), but it matches only two of three IDs. Keep only runs with all three IDs and sort by whole-run net change. C leads with a gain of 14.00 over A. Sort by smallest drawdown and D comes first (4.00), with a net gain of 9.00.

[Download the five CSVs](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.31/compare-revisions-board.zip). Compare 01 with 02 and pin the first A–D decline in 02. Use **Add multiple files** to select `03-revised.csv` and `04-balanced.csv` together. Choose **Compare another candidate** and load `05-steady.csv`. Adding files to the list stays local and records no comparison or share events.

Compare saved B and C without replacing D. Select **Current** to bring back the share shortcut. The shared result compares D with 01 (+1.00).

**Want to share a saved revision?** [Reopen B from the list](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en&example=reopen&share=direction#shortlist-detail). B, C and D are saved. D is current (+1.00 against 01). The list shows B against pinned A (−3.00). Choose **Use #1 as candidate**. B becomes current (−11.00 against 01) and the shared link shows a decline with the amount hidden. Apply C to see a gain of 6.00 against 01.

[Try the six practice CSVs](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.32/compare-reopen-example.zip). Follow the five-file exercise above, select B and choose **Find file for #1**. Pick up to six files at once. Try `06-same-totals.csv` alone first. It matches B’s totals but changes an ID outside the pin, so D stays current. Retry with `03-revised.csv`. The browser checks the file contents. A renamed copy works if every byte matches.

The list keeps names, summaries and, for verifiable files, a SHA-256 fingerprint and the original column and number settings in this tab. It stores no source files or extra trade rows. Reopening supports CP949 and requires a browser with Web Crypto and file assignment support. Pasted or edited data cannot be verified. If the original is missing, the current comparison stays in place.

**Where did the extra profit go?** In [the fee example](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en&example=fees&share=direction#compare-contributors), gross P&L rises by 20.00 and net P&L stays at 124.00. Trade A costs 25.00 more in fees and trade B saves 5.00. Choose **Fee impact** to see the actual fees paid on each side and their effect on net P&L. A positive impact means a saving. A negative impact means extra cost. Switch to **Gross change** or **Net change** to inspect the same IDs and group. Each list shows only trades that affect the selected measure.

The same controls are available under **Trades by revision**. Filters and individual fee amounts stay in this tab. The result link still summarizes the current run against the baseline. [Download both fee example files](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.26/compare-fees-example.zip)

**When no trade IDs match.** If both runs contain included trades and all are listed as added or removed, open **Review ID columns** in the result. Select the column in each file that identifies the same trade across runs, then compare again. In the example, both files have two trades and the revised run earns 10.00 more. Selecting `fill_ref` in both files changes the attribution from two additions and two removals to two matched trades. The 10.00 difference stays the same. [Try the ID-matching example](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en&example=ids)

**Try it with your own exports**

1. Choose the baseline and candidate together, or use the same picker twice if the files are in different folders. With one ledger already filled, the next single file fills the other side. Check the filenames next to their roles and tap **Compare runs** directly below them. You can also use each ledger’s own picker or paste cells with the header row. Each side accepts comma-, tab- or semicolon-separated text. UTF-8 and UTF-16 with a BOM open directly. If a Korean Windows export prompts for an encoding, tap **Reopen as CP949** on that file. For an Excel workbook (.xlsx or .xls), export the worksheet as CSV first. Keep both runs in the same currency and each run in closing order. Extra columns with no header, including an index exported by pandas, can stay in the file. Give the trade ID, gross P&L and fee columns distinct names.
2. Check which columns supply the trade ID, profit or loss before fees, and total fees. Each file can have its own column names and order. IDs are case-sensitive and unique within a run. The same trade needs the same ID in both runs. A mapped inclusion column uses `1` for included trades and `0` for excluded trades.
3. If the filenames appear in reverse order, tap **Swap baseline and candidate** beside **Compare runs**. Each file keeps its column settings and any cell corrections. A finished comparison updates immediately. Tap **Compare runs** for a new pair, then **Share this result** beside the net change. If you want to check the worked example while you have a ledger open, choose **Open example in new tab**. Your files, edits and comparison stay in the original tab. Check the two net totals and trade counts, then copy the result link into a chat. To share only whether net P&L increased, decreased or stayed the same, select **Hide amounts**. If you already copied a link with amounts, copy the updated link before pasting it into the chat. Earlier copies keep their original figures. The link, copied summary and PNG then show the direction and trade counts. You can include counts of added, removed and matched trades. The separate Markdown audit report includes amounts.

**Compare another revision.** Choose **Replace candidate file**, check the filenames, then tap **Compare runs**. The baseline and its edits stay in place. Cancelling keeps your result. If a file fails to open, change that file or retry its encoding beside the filename.

**Go back one revision.** On browsers with the two-file picker, you can compare net P&L, maximum drawdown and trade count for the previous and current candidates. The headline still compares the current candidate with the baseline. Select **Use previous candidate** and compare again to inspect the earlier trades or share that result. This also works when the new file fails to open. Only the current comparison goes into exports and links. Copy again after changing the inputs or sharing options.

The previous candidate and its column settings are held in this tab’s memory. **Forget previous** removes that copy and keeps the current report. Changing the baseline, swapping the two sides, clearing the form or reloading also resets the comparison history.

**Which trades changed between revisions?** Open [Trades by revision](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en&example=revisions&share=direction#revision-impact). In the example, net P&L fell by 70.00 from A to B. Trades in both runs contributed −71.00 and removed trades contributed +1.00. Select **In both** and search for `A` to isolate −43.00. The subtotal covers every page of matching trades. Group counts include trades with zero impact. The list shows only trades with a nonzero impact. The headline and report compare B with the baseline (−55.00). With amounts hidden, the link shows the direction and trade counts.

[Try switching between two revisions](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en&example=revisions&share=direction) · [Download the three practice files](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.25/compare-revisions-example.zip)

Anyone with the link can read the selected figures and forward it. The figures are encoded after the `#` and are read in the recipient’s browser. Filenames, trade IDs and source rows stay on the sender’s device. Choose **Compare my files** on a received result to start a fresh comparison. If the sender hid amounts, you can see your own exact totals locally. Choose **Preview my link with amounts hidden** to check what you will send. Reloading the comparison or opening a practice example keeps amounts hidden by default. Review your own figures in **Preview of your comparison** before sharing to KakaoTalk. You can turn off **Hide amounts** to include exact totals. [View an exact-amount example](https://cynkai.github.io/backtest-review-lab/result.html?lang=en#v1.-.4.2900.4.1400.end) · [View an example with amounts hidden](https://cynkai.github.io/backtest-review-lab/result.html?lang=en#v2.counts.down.4.4.1.1.3.end)

To measure a pilot, choose **Share KakaoTalk link…** and select KakaoTalk in the phone’s share sheet, or choose **Copy KakaoTalk link** and paste it into the chat. If the share sheet fails, use **Copy KakaoTalk link**. If copying is unavailable, the page selects the address for manual copying. The private report counts browsers that opened a valid result and those that followed the button and successfully compared two local files within one hour. Comparing an unchanged practice file in either slot skips the completion count, even when the file has been renamed. The **Reshared link opens** column counts browsers that opened a new KakaoTalk result link made by one of those recipients. Opening several such links or reloading one counts once per UTC month. The report measures links prepared for KakaoTalk wherever they are opened. [How the count works](metrics/README.md)

For example, if your export contains `Ticket`, `Before costs` and `Execution cost`, select them for trade ID, gross P&L and fees respectively. Each file supports up to 10,000 trades and 1 MB. For manual column selection in an export wider than 500 columns, remove unused columns first.

**Reports with a title above the table.** Open the column settings for that ledger and choose **Header line**. The menu previews nonblank lines in the first 50 lines of the file. Count blank lines when locating the header. If the file starts with a report title, date range or `sep=;`, select the line containing the actual column names. Error messages keep the original line numbers. [Try it with a report whose headers are on line 4](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en&example=header)

**Amounts copied from a spreadsheet.** If one ledger uses amounts such as `1,234.50`, open its column settings and change **Amount format** to **Comma grouping (1,234.56)**. This reads `1,234` as 1234. Both formats use a decimal point and allow up to two decimal places. In a comma-separated CSV, a field containing a comma must be quoted (`"1,234.50"`). Cells pasted from a spreadsheet are usually tab-separated and need no extra quotes. The other ledger can use plain amounts.

**Correct a value in this tab.** If a trade ID, amount or inclusion flag fails validation, the comparison shows the affected field and its original line. A duplicate ID also shows where it first appeared. Edit the value and compare again. Use **Discard corrections** to restore the text before the first correction for that ledger. After a successful comparison, use **Save corrected baseline** or **Save corrected candidate** to download a separate file with all rows and columns. To repeat the comparison in a fresh tab, choose the saved copy and the other ledger. If you selected a header line, custom columns or grouped amounts, also save **local column settings (.json)** and load them in the new tab. [Try correcting and saving a ledger](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en&example=repair)

Saved copies keep the table as it appears in the browser, including its preamble, delimiter, quoted fields and LF line endings. Tab-separated copies use `.tsv`, others use `.csv`. The download uses UTF-8, or UTF-16LE if that is needed to fit the 1 MB import limit. The original file stays on your device.

**Reuse your column selections.** After a successful comparison, replacing a file on the same side with the same headers, order and separator reuses its column choices in that tab. To use them on another day, choose **Save local column settings (.json)** below the results to download `backtest-columns.json`. On a new comparison, choose both ledgers, load the JSON, then compare. The saved file matches columns by their exact names, so you can reorder them or add unrelated columns. If either ledger no longer matches, the page identifies which side needs attention.

The JSON contains the selected header names and separators for each ledger. When you choose comma grouping, it also records the amount format for each side. If you select a header line, the settings record its number for that ledger. When a future export moves the headers, select their new line and save the settings again. Files saved before this option keep their original behavior. Trade rows, monetary values, filenames and unused columns stay out of this file. Settings are loaded from your device and do not enter the shared result or pilot counter.

[![Example comparison card with four trades in each run and a net P&L change of minus 15.](docs/cards/comparison-example-en.png)](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en&example=1)

**Run the same comparison from a terminal.** The Korean practice files use different encodings, separators and column orders. The expected net change is −5.00, from 39.00 to 34.00. Download both files from the comparison page. To compare offline, extract the source ZIP, open `docs/compare.html`, and choose the two included files from `docs/examples/`. The recipient preview opens from the ZIP too. The link you copy for a chat opens the public result page. [Get the two Korean example files](https://cynkai.github.io/backtest-review-lab/compare.html?lang=en#korean-example-help)

With `--compare`, each file can use recognized English or Korean column names and a comma, tab or semicolon separator. Use `--auto-columns` to apply the browser’s automatic column choices to both inputs, including files with unnamed extra columns. Existing comma-separated files with the exact headers `trade_id`, `gross` and `fees` continue to use only `kept` for inclusion by default. For manually selected columns, pass the settings JSON you downloaded from the browser with `--column-settings`. This checks the saved names at the configured header line using each input’s separator. In this mode, line breaks inside quoted cells are read the same way as in the browser. A header-only file represents zero trades.

```sh
node scripts/audit-ledger.mjs docs/sample-baseline.csv --compare docs/sample-candidate.csv
node scripts/audit-ledger.mjs --format json docs/sample-baseline.csv --compare docs/sample-candidate.csv
node scripts/audit-ledger.mjs --allow-cp949 --auto-columns docs/examples/korean-baseline.csv --compare docs/examples/korean-revision.txt
node scripts/audit-ledger.mjs --column-settings backtest-columns.json baseline.csv --compare revised.tsv
```

## Reproduce a verdict

Open the code panel after a verdict. Choose a language and download its source file. Each file runs independently with the standard library. From the directory containing the downloaded file, use the command for your language.

| Language | Example | Run |
| --- | --- | --- |
| Go 1.21+ | [check.go](docs/checks/filter/check.go) | `go run check.go` |
| Rust | [check.rs](docs/checks/filter/check.rs) | `rustc check.rs -o check && ./check` |
| Dart 3 | [check.dart](docs/checks/filter/check.dart) | `dart run check.dart` |
| Zig 0.15.2 | [check.zig](docs/checks/filter/check.zig) | `zig run check.zig` |
| Python 3 | [check.py](docs/checks/filter/check.py) | `python3 check.py` |
| Java 17+ | [Check.java](docs/checks/filter/Check.java) | `java Check.java` |

On Apple Silicon with macOS 27, if Zig 0.15.2 reports missing system symbols, pass an explicit deployment target. For example, run `zig run -target aarch64-macos.13.0 check.zig -- 675` in the fees directory.

To run the entire set, clone the repository and run `node tests/check-cases.mjs all` with the six toolchains on your PATH. To run one language, replace `all` with `go`, `rust`, `dart`, `zig`, `python`, or `java`. The checks compare each program’s output with the evidence shown in the browser.

## Use it in a study group

Send a fresh case link or show the question card before discussing the verdict. To try it offline, open `docs/index.html` in a browser.

The case index shows how many cases you’ve answered. After answering every case, open the final review to compare your first verdict for each case with the reviewer’s. You can copy or download the full session as a spreadsheet-ready TSV with one row per case and the columns `case_id`, `first_verdict`, `reviewer_verdict`, `active_seconds`, and `evidence_opened`.

The pilot timer counts time while the case is selected and the page is visible. The site keeps results in memory for the current page session as you switch cases or languages. Copy or download your results when you’re ready to share them with a facilitator. The site sends no verdicts or timing data to the project.

If a case sparked a disagreement, or a real review gave you an idea for another one, [leave a note](https://github.com/cynkai/backtest-review-lab/issues/new?template=feedback.yml). GitHub issues are public.

## 한국어

[거래 원장](https://cynkai.github.io/backtest-review-lab/?case=filter&lang=ko), [5분봉과 두 주문](https://cynkai.github.io/backtest-review-lab/?case=candle&lang=ko), [체결 명세서](https://cynkai.github.io/backtest-review-lab/?case=fees&lang=ko), [종가로 낸 매수 신호](https://cynkai.github.io/backtest-review-lab/?case=lookahead&lang=ko) 중 하나를 고르세요. 판정 뒤에 Go·Rust·Dart·Zig·Python·Java 풀이를 골라 내려받을 수 있습니다. 5분봉 사례에서는 두 가격 경로를 바꿔 보며 어느 주문이 먼저 체결되는지 확인할 수 있습니다. 스터디에서는 화면 아래의 **문제 카드 저장 (PNG)** 으로 정답이 가려진 카드를 공유하세요.

거래 원장에서는 판정 뒤 A~E 거래를 직접 선택해 승률과 순손익을 비교할 수 있습니다. 체결 명세서에서는 매도 수수료를 조절해 순손익이 0이 되는 지점을 찾습니다. 선택한 값은 검산 코드의 실행 명령에도 반영되며, 기존 첫 판정과 세션 기록은 보존됩니다.

내 거래를 비교할 때는 청산 순서대로 `gross`(수수료 전 손익), `fees`(거래당 총수수료), `kept`(필터 통과 1, 제외 0)를 넣으세요. 전체 거래와 필터 통과 거래의 승률, 순손익, 실현 손익 기준 최대 낙폭을 비교할 수 있습니다. 계산은 브라우저에서 이루어집니다. [내 거래 원장 검토](https://cynkai.github.io/backtest-review-lab/ledger.html?lang=ko)

누적 순손익 차트에서 거래 순번을 움직이면 해당 거래까지의 전체 손익과 필터 적용 손익을 확인할 수 있습니다. 화면에서 집계 리포트를 Markdown으로 내려받거나, 로컬 저장소에서 `node scripts/audit-ledger.mjs --lang ko docs/sample-ledger.csv`로 같은 리포트를 만들 수 있습니다.

기준 파일과 수정 파일이 서로 다른 폴더에 있다면 상단의 **거래 파일 선택**에서 기준 파일을 먼저 고른 뒤, 같은 자리에서 수정 파일을 고르세요. 두 파일을 한 번에 선택할 수도 있습니다. 비교하기 전에 기준·수정 원장에 표시된 파일명을 확인하세요. 순서가 반대면 **기준·수정 바꾸기**를 누르세요. 파일을 하나씩 열거나 스프레드시트에서 머리글과 거래 행을 붙여넣을 수도 있습니다. 원장마다 거래 ID, 수수료 차감 전 손익, 총수수료에 해당하는 열을 고를 수 있습니다. pandas 인덱스처럼 머리글이 비어 있는 여분 열은 그대로 두세요. 브라우저와 CLI의 `--auto-columns`는 이름이 있는 열을 연결합니다. 파일을 열거나 값을 편집한 뒤 예제를 누르면 별도 탭에서 열려 작업 중인 원장을 보존합니다. 통화와 공통 거래의 ID는 양쪽에서 같아야 합니다. 비교 후 공유 미리보기에서 금액을 확인하고, 요약을 복사하거나 PNG를 내려받아 전달하세요. 개별 거래와 파일명은 공유물에서 빠집니다. [내 원장으로 비교](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko) · [예제 결과 보기](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko&example=1)

**같은 기준으로 수정본을 여러 개 비교할 때** 결과에서 **수정 파일만 교체**를 누르세요. 기준 원장과 고친 값은 그대로 남습니다. 파일명을 확인한 뒤 **두 원장 비교**를 누르면 이전 수정본과 현재 수정본의 순손익, 최대 낙폭, 거래 수가 나란히 표시됩니다. 맨 위의 순손익 변화는 현재 수정본과 기준 원장의 차이입니다.

새 파일이 열리지 않거나 이전 거래를 다시 살펴보고 싶다면 **이전 수정본으로 교체**를 누른 뒤 다시 비교하세요. 두 파일을 함께 고를 수 있는 브라우저에서 직전 수정본 하나와 열 설정을 현재 탭의 메모리에만 보관합니다. **이전 기록 지우기**는 현재 결과를 유지합니다. 기준 원장이나 기준 열 설정을 바꾸거나, 양쪽을 맞바꾸거나, 입력을 지우거나, 새로고침하면 이전 기록이 사라집니다. 링크와 보고서에는 현재 비교만 담깁니다. 파일이나 공유 옵션을 바꿨다면 링크를 다시 복사하세요.

**두 수정본 사이에서 어떤 거래가 달라졌을까요?** [수정본 간 거래 차이](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko&example=revisions&share=direction#revision-impact)를 펼쳐 보세요. 예제의 순손익은 수정본 A에서 B로 바꾸면 70.00 줄어듭니다. 공통 거래의 영향은 −71.00, 제외된 거래의 영향은 +1.00입니다. **공통**을 누르고 거래 ID `A`를 검색하면 이 거래의 영향인 −43.00만 남습니다. 합계에는 검색에 맞는 모든 페이지의 거래가 반영됩니다. 구분별 건수에는 차액이 0인 거래도 포함하고, 목록에는 차액이 있는 거래만 표시합니다. 맨 위 결과와 보고서에는 기준 원장과 B의 차이(−55.00)가 표시됩니다. 금액을 숨긴 링크에는 ‘감소’와 거래 수가 표시됩니다.

[예제로 수정본 A와 B 바꿔 보기](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko&example=revisions&share=direction) · [연습용 거래 파일 3개 받기](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.25/compare-revisions-example.zip)

예제의 **거래별 손익과 수수료**에서 거래 ID `B`를 검색해 보세요. 기준 원장에서 20.00을 벌었던 거래가 수정 원장에서 빠져 전체 차이에 −20.00을 기여했습니다. 손익 차이가 있는 거래는 10건씩 끝까지 넘겨 볼 수 있습니다. ID 일부로 검색하거나 추가·제외·공통 거래만 골라 보세요. 검색어와 개별 행은 내 비교 화면에만 표시됩니다. [예제 거래 살펴보기](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko&example=1#compare-contributors)

**같은 거래인데 최대 낙폭이 왜 다를까요?** [거래 10건으로 만든 예제](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko&example=drawdown&share=direction#drawdown-review)에서 두 원장의 최종 순손익은 36.00으로 같고 최대 낙폭은 7.00과 18.00입니다. 수정 원장에서는 누적 순손익이 거래 C에서 29.00까지 올랐다가 F에서 11.00까지 떨어집니다. G에서 35.00을 기록하며 고점을 회복합니다. F를 선택한 상태로 **같은 거래 ID** 옆의 **기준 원장 #6**을 누르면 같은 거래의 낙폭이 5.00이었던 시점으로 이동합니다.

내 파일을 열기 전에 청산 순서로 정렬하세요. **최대 낙폭 구간 보기**에서 원장을 선택하면 누적 순손익이 0에서 시작하고 두 원장의 세로축 눈금은 같습니다. 각 탭에는 원장별 최대 낙폭이 표시됩니다. 차트를 눌러 다른 구간도 살펴보세요. [거래 10건 예제 CSV 받기](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.27/compare-drawdown-example.zip)

**어떤 거래 때문에 손실이 커졌을까요?** [낙폭 구간이 세 개인 예제](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko&example=periods&share=direction#drawdown-review)에서 두 원장의 최종 순손익은 모두 34.00입니다. 수정 원장의 **하락 내역**을 보면 고점 A부터 저점 D까지 B(−12.00), C(+4.00), D(−7.00)가 차례로 반영됩니다. 수수료 차감 전 손익 −12.00에서 수수료 3.00을 빼면 순손익 변화는 −15.00입니다. E에서 고점을 회복합니다. **ID 찾기**에서는 두 파일의 손익이 같은 거래도 찾을 수 있습니다. 검색어와 거래 ID, 차트는 현재 탭에만 남습니다.

**낙폭 구간**을 열어 가장 깊게 떨어진 구간과 가장 오래 걸린 구간을 비교하세요. E에서 H까지 낙폭은 6.00이지만 K에서 고점을 회복하기까지 6건이 걸렸습니다. 마지막 구간은 L에서 저점을 찍고 마지막 거래 N까지도 고점 K에 3.00 못 미칩니다. 구간 길이는 고점 다음 거래부터 고점 이상으로 처음 회복한 거래까지 셉니다. 회복하지 못하면 마지막 거래까지 셉니다. 파일에 포함된 거래만 순서대로 반영하며, 같은 고점이 반복되면 하락 직전의 마지막 고점을, 같은 저점이 반복되면 첫 저점을 씁니다. [연습용 CSV 두 개 받기](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.28/compare-periods-example.zip)

**손실이 났던 거래가 다음 수정본에서 나아졌을까요?** [같은 거래 ID로 수정본 비교하기](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko&example=follow&share=direction#follow-review). 원하는 구간을 선택하고 **하락 내역**에서 **이 구간 거래 고정**을 누르세요. 예제에서는 첫 수정본의 A~D 구간에 있는 B(−12.00), C(+4.00), D(−7.00)를 고정했습니다. 세 거래의 순손익 기여분은 첫 수정본에서 −15.00, 다음 수정본에서 +2.00입니다. C와 D에서 합계 5.00이 늘고, 손실이 났던 B가 포함된 거래에서 빠져 12.00이 더해집니다. 일치하는 ID가 하나도 없다면 개선 여부를 판단하기 전에 거래 ID 열부터 확인하세요.

**그 외 변화**를 보면 새 거래 X에서 20.00을 잃었습니다. 고정한 거래의 기여분은 17.00 늘었지만 전체 순손익은 36.00에서 33.00으로 줄고 최대 낙폭은 16.00에서 23.00으로 커졌습니다. 공유 결과는 기준 원장(44.00)과 현재 수정본(33.00)을 비교합니다.

고정한 구간은 현재 탭에만 남습니다. 처음 수정 파일을 바꾼 뒤 **고정 유지하고 수정 파일 교체**를 누르면 여러 파일을 같은 이전 수정본과 비교할 수 있습니다. 이때 되돌리면 고정한 파일이 열립니다. 일반 교체 버튼은 가장 최근 수정본을 보관합니다. 기준 원장에 고정한 구간은 수정 파일을 여러 번 교체해도 유지됩니다. 고정한 원장을 지우거나 덮어쓰면 고정이 풀립니다. 두 원장을 맞바꾸거나 입력을 초기화해도 풀립니다. [연습용 CSV 세 개 받기](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.29/compare-follow-example.zip)

**전체 손익까지 보면 어느 수정본이 나을까요?** [수정본 두 개를 나란히 비교해 보세요.](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko&example=shortlist&share=direction#shortlist-panel) 수정본 A에서 고정한 거래 3건 중 B에는 2건, C에는 3건이 남았습니다. 고정한 거래에서 늘어난 순손익은 B가 17.00, C가 8.00입니다. 전체 순손익은 A에 비해 B에서 3.00 줄고 C에서 14.00 늘었습니다. 최대 낙폭은 B의 23.00에서 C의 10.00으로 줄었습니다.

[연습용 CSV 네 개](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.30/compare-shortlist-example.zip)를 받아 `01-baseline.csv`와 `02-first.csv`(수정본 A)를 비교하세요. 거래 A부터 D까지의 하락 구간을 고정하고 `03-revised.csv`(B)로 교체해 비교하세요. **비교 목록에 추가**를 누른 뒤 **고정 유지하고 수정 파일 교체**로 `04-balanced.csv`(C)를 여세요. 목록에서 이전 결과를 고르면 현재 결과와 나란히 볼 수 있습니다.

현재 탭의 목록에 비교 결과를 최대 6개까지 담을 수 있습니다. 고정을 풀거나 다른 구간을 고정하면 목록이 비워집니다. 고정한 원장을 지우거나 페이지를 새로고침해도 마찬가지입니다. 보고서와 공유 결과는 기준 원장과 현재 수정본 C를 비교합니다(+6.00). 예제에서는 금액 숨기기가 기본으로 켜져 있습니다.

**최대 낙폭이 가장 작은 수정본은 무엇일까요?** [수정본 B, C, D를 한눈에 비교해 보세요.](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko&example=board&share=direction#revision-board) 고정 구간의 손익 증가폭은 B가 가장 크지만(+17.00) 거래 ID는 3개 중 2개만 일치합니다. 세 거래가 모두 있는 수정본만 남기고 전체 순손익 변화로 정렬하면 A보다 14.00 늘어난 C가 맨 위에 옵니다. 최대 낙폭이 작은 순으로 정렬하면 D가 첫 번째입니다. D의 최대 낙폭은 4.00이고 전체 순손익은 9.00 늘었습니다.

[연습용 CSV 다섯 개](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.31/compare-revisions-board.zip)를 받아 01과 02를 비교하고 02에서 거래 A부터 D까지의 첫 하락 구간을 고정하세요. **여러 파일 추가**로 `03-revised.csv`와 `04-balanced.csv`를 함께 선택한 뒤 **수정 파일 바꿔 비교**로 `05-steady.csv`를 여세요. 목록에 파일을 추가하는 작업은 이 탭에서만 처리되며 비교·공유 통계에 잡히지 않습니다.

현재 파일 D를 그대로 두고 저장한 B와 C를 비교할 수 있습니다. **현재**를 다시 선택하면 공유 버튼이 나타납니다. 공유 결과는 기준 원장 01과 D의 차이(+1.00)입니다.

**저장해 둔 수정본을 공유하려면** [목록에서 B를 다시 열어 보세요.](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko&example=reopen&share=direction#shortlist-detail) 목록에는 B, C, D가 있습니다. 현재 수정본 D의 순손익은 기준 원장 01보다 1.00 늘었고, 목록에서 선택한 B의 순손익은 고정한 A보다 3.00 줄었습니다. **1번을 수정본으로 적용**을 누르면 B가 현재 수정본이 됩니다. 01보다 11.00 줄어 금액을 숨긴 공유 링크에도 감소로 표시됩니다. C를 적용하면 01보다 6.00 늘어납니다.

[연습용 CSV 여섯 개](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.32/compare-reopen-example.zip)를 받아 위의 다섯 파일 예제대로 01~05를 열고 목록에서 B를 선택하세요. **1번 원본 찾아 적용**을 누르면 한 번에 파일을 최대 6개까지 고를 수 있습니다. 먼저 `06-same-totals.csv`만 골라 보세요. B와 합계는 같아도 고정 구간 밖의 거래 ID가 달라 D가 유지됩니다. 다시 `03-revised.csv`를 고르면 B가 적용됩니다. 이름이 같아도 내용이 다르면 적용되지 않습니다. 이름을 바꾼 사본은 내용이 바이트 단위까지 같으면 됩니다.

이 탭의 목록에는 파일명과 요약 수치가 남습니다. 원본 확인이 가능한 파일은 SHA-256 지문과 열 배치, 숫자 형식도 기록합니다. 원본 파일이나 거래 행을 목록에 따로 저장하지 않습니다. CP949 파일도 다시 열 수 있습니다. 원본을 다시 적용하려면 브라우저가 Web Crypto와 파일 지정 기능을 지원해야 합니다. 붙여넣거나 편집한 데이터는 원본을 확인할 수 없습니다. 일치하는 파일이 없으면 현재 비교 결과가 유지됩니다.

**수익이 늘어도 순손익이 같은 이유가 궁금하다면** [수수료 예제](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko&example=fees&share=direction#compare-contributors)를 열어 보세요. 수수료 차감 전 손익은 20.00 늘었는데 순손익은 124.00으로 같습니다. **수수료 영향**을 누르면 거래 A에서 25.00을 더 내고(−25.00) 거래 B에서 5.00을 아낀(+5.00) 내역을 확인할 수 있습니다. **차감 전 변화**와 **순손익 변화**로 전환해도 거래 ID 검색어와 구분은 유지됩니다. 선택한 항목에 차이가 있는 거래만 표시됩니다.

**수정본 간 거래 차이**에서도 같은 방법으로 확인하세요. 검색어와 거래별 수수료는 현재 탭에만 남습니다. 공유 링크는 기준 원장과 현재 수정본의 비교 결과를 담습니다. [수수료 연습 파일 두 개 받기](https://github.com/cynkai/backtest-review-lab/releases/download/v0.1.0-beta.26/compare-fees-example.zip)

한글 엑셀에서 저장한 CSV를 열 때 인코딩 안내가 나오면 해당 파일 아래의 **CP949로 다시 열기**를 누르세요. 파일을 다시 선택할 필요가 없습니다. UTF-8 파일과 BOM이 있는 UTF-16 파일(엑셀의 유니코드 텍스트 등)은 바로 열립니다. 엑셀 통합 문서(.xlsx, .xls)는 워크시트를 CSV로 저장한 뒤 선택하세요. CLI에서도 `--allow-cp949`로 같은 방식으로 읽습니다. 두 인코딩으로 모두 읽히는 파일은 UTF-8이 우선입니다. 거래 ID가 다르게 보이면 원본 시트를 ‘CSV UTF-8’로 다시 저장하세요.

연습용 한글 기준·수정 파일은 휴대폰에서 각각 바로 내려받을 수 있습니다. 두 파일로 비교하면 순손익이 39.00에서 34.00으로 줄어듭니다. 오프라인에서는 소스 ZIP을 풀고 `docs/compare.html`을 연 뒤 `docs/examples/` 폴더에 들어 있는 두 파일을 선택하세요. 받는 사람 화면도 ZIP 안에서 미리 볼 수 있습니다. 카톡에 붙여넣는 링크는 공개 결과 화면을 엽니다. 저장소에서는 다음 명령으로 같은 한국어 리포트를 만들 수 있습니다. [한글 예제 파일 두 개 받기](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko#korean-example-help)

```sh
node scripts/audit-ledger.mjs --lang ko --allow-cp949 --auto-columns docs/examples/korean-baseline.csv --compare docs/examples/korean-revision.txt
```

표 위에 보고서 제목이나 조회 기간, `sep=;` 표시가 있다면 해당 원장의 열 설정을 열고 **열 이름이 있는 줄**을 고르세요. 첫 50줄 중 내용이 있는 줄의 미리보기가 표시됩니다. 줄 번호에는 빈 줄도 포함되며, 잘못된 금액이 있으면 원본 파일의 줄 번호로 안내합니다. [열 이름이 4행에 있는 보고서로 연습하기](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko&example=header)

금액에 `1,234.50`처럼 천 단위 쉼표가 있으면 해당 원장의 열 설정을 열고 **금액 형식**에서 **천 단위 쉼표 (1,234.56)**를 고르세요. 이 형식에서 `1,234`는 1234이며, 소수점은 마침표로 두 자리까지 입력합니다. 쉼표로 열을 나눈 CSV에서는 `"1,234.50"`처럼 금액을 큰따옴표로 감쌉니다. 엑셀에서 탭으로 나뉜 셀을 복사해 붙여넣을 때는 따옴표를 덧붙일 필요가 없습니다.

거래 ID·금액·포함 여부에 오류가 있으면 해당 값과 원본 줄 번호가 표시됩니다. 중복 ID는 처음 나온 줄도 확인할 수 있습니다. 값 하나를 고쳐 다시 비교하고, **수정 취소**를 누르면 해당 원장의 첫 수정 전 텍스트로 돌아갑니다. 비교가 끝나면 **기준 원장 사본 저장** 또는 **수정 원장 사본 저장**을 눌러 전체 거래 행과 추가 열이 담긴 파일을 기기에 보관할 수 있습니다. 새 탭에서 수정본과 상대 원장을 고르면 다시 비교할 수 있습니다. 열 이름이 있는 줄, 열 연결, 금액 형식을 직접 골랐다면 수정본 옆의 **로컬 열 설정 저장 (.json)**으로 설정도 보관한 뒤 함께 불러오세요. [예제로 값 하나 고치고 저장하기](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko&example=repair)

수정본에는 제목·메모, 구분 문자, 따옴표로 감싼 값이 유지됩니다. 줄바꿈은 브라우저의 LF 형식이며 탭 구분 파일은 `.tsv`, 나머지는 `.csv`로 저장합니다. 인코딩은 기본 UTF-8이며, 1 MB 안에 담기 위해 필요하면 UTF-16LE를 사용합니다.

거래 ID나 손익 열을 직접 골랐다면, 다음번에 같은 탭에서 열 이름·순서·구분 문자가 같은 파일로 바꿀 때 그 선택을 다시 씁니다. 다음 작업에도 쓰려면 비교 결과 아래의 **로컬 열 설정 저장 (.json)**을 눌러 `backtest-columns.json`을 저장하세요. 새 원장 두 개를 고르고 이 파일을 불러오면 열 순서가 달라져도 이름으로 연결합니다. 천 단위 쉼표를 사용하면 열 이름·구분 문자와 함께 원장별 금액 형식도 저장합니다. 열 이름이 있는 줄을 직접 골랐다면 그 번호도 저장합니다. 다음 보고서에서 표의 위치가 바뀌면 새 줄을 선택해 설정을 다시 저장하세요. 이전에 저장한 설정도 계속 쓸 수 있습니다. CLI에서도 다음과 같이 같은 설정으로 비교할 수 있습니다.

```sh
node scripts/audit-ledger.mjs --lang ko --column-settings backtest-columns.json baseline.csv --compare revised.tsv
```

두 원장에 거래가 있는데 모두 추가·제외로 표시되면 결과에서 **거래 ID 열 확인**을 여세요. 양쪽 파일에서 같은 거래를 가리키는 열을 각각 선택해 다시 비교할 수 있습니다. 예제에서는 두 파일 모두 `fill_ref`를 선택하면 공통 거래가 0건에서 2건으로 바뀌고 순손익 변화는 +10.00으로 유지됩니다. [거래 ID 열 바꿔보기](https://cynkai.github.io/backtest-review-lab/compare.html?lang=ko&example=ids)

휴대폰에서 선택한 파일명과 역할을 확인하고 바로 아래 **두 원장 비교**를 누르세요. 두 파일을 거꾸로 골랐다면 비교 버튼 옆의 **기준·수정 바꾸기**를 먼저 누르세요. 열 설정과 탭에서 고친 값도 해당 파일을 따라갑니다. 이미 비교했다면 결과가 바로 갱신됩니다. 새 파일 쌍은 **두 원장 비교 → 이 결과 공유**를 누르세요. 손익 규모를 공개하고 싶지 않으면 **금액 숨기기**를 선택하세요. 금액이 담긴 링크를 이미 복사했다면 카톡에 붙여넣기 전에 금액을 숨긴 링크를 다시 복사하세요. 앞서 복사한 주소에는 원래 금액이 남습니다. 결과 링크와 복사한 요약, PNG에는 순손익의 변화 방향과 두 원장의 거래 수가 표시됩니다. 추가·제외·공통 거래의 건수도 선택해 담을 수 있습니다. 별도로 저장하는 마크다운 검토 보고서에는 금액이 포함됩니다. 받은 링크에서 **내 파일로 비교하기**를 누르면 자기 파일 두 개로 새 비교를 시작합니다. 금액을 숨긴 링크에서 시작하면 내 화면에서는 정확한 손익을 보고, **금액 숨긴 내 링크 미리보기**에서 상대에게 보일 변화 방향과 거래 수를 확인할 수 있습니다. 비교 화면을 새로고침하거나 새 탭에서 연습 예제를 열어도 기본 공유 설정은 금액 숨김입니다. 정확한 손익을 보내려면 **금액 숨기기**를 해제하세요. [금액을 숨긴 예시](https://cynkai.github.io/backtest-review-lab/result.html?lang=ko#v2.counts.down.4.4.1.1.3.end) · [금액을 포함한 예시](https://cynkai.github.io/backtest-review-lab/result.html?lang=ko#v1.-.4.2900.4.1400.end)

파일럿 참여를 집계하려면 **카톡용 링크 공유…**를 눌러 휴대폰 공유창에서 카카오톡을 고르세요. 공유창이 열리지 않으면 **카톡용 링크 복사**를 눌러 채팅방에 붙여넣으세요. 복사가 차단된 브라우저에서는 직접 복사할 수 있도록 주소가 선택됩니다. 집계에는 유효한 결과를 연 브라우저와 거기서 **내 파일로 비교하기**를 눌러 한 시간 안에 파일 두 개를 성공적으로 비교한 브라우저가 표시됩니다. **재공유 링크 열람**에는 그 수신자가 자기 비교 결과를 다시 카톡용 링크로 공유했을 때 이를 연 브라우저 수가 표시됩니다. 같은 브라우저가 재공유 링크를 여러 번 또는 여러 개 열어도 UTC 기준 한 달에 한 번만 셉니다. 일반 링크와 미리보기는 집계에서 빠집니다. 예제 버튼을 누르거나, 배포된 예제 파일을 한쪽이라도 파일 선택기로 불러와 비교하면 자기 파일 비교 완료 수에 더하지 않습니다. 파일명을 바꿔도 같습니다. 월별 중복을 가리기 위한 임의 번호를 사용하며, 측정 요청에는 거래 정보나 금액이 들어가지 않습니다. [집계 방식](metrics/README.md)

문제 목록에서 답한 문제 수를 확인할 수 있습니다. 모든 문제에 답하면 최종 검토 화면에서 문제별 첫 판정과 검토자 판정을 비교할 수 있습니다. 전체 판정, 문제별 활동 시간, 판정 전 근거 열람 여부를 스프레드시트용 TSV로 복사하거나 내려받을 수 있습니다. 결과는 현재 페이지를 열어 둔 동안만 메모리에 남습니다.

<details>
<summary>Maintaining the static site</summary>

After editing files in `docs/checks/`, run `node scripts/bundle-checks.mjs` to refresh the offline source previews. CI verifies that they match the downloadable files.

To exercise the browser flow, install Playwright with `npm install --no-save --no-package-lock playwright`, run `npx playwright install chromium webkit`, and then run `MOBILE_WEBKIT=1 node tests/browser-review.mjs`. The phone checks tap the file choosers, load two synthetic files, open the share preview and download the PNG. Set `CHROMIUM_PATH` to use an existing Chromium binary.

The case question cards are ready-to-use PNGs under `docs/cards/`. To regenerate them, install Pillow and segno in a development environment. Run `python3 scripts/make-cards.py --serif PATH --sans PATH --korean PATH` with local font files. For the last argument use a font with Hangul glyphs. The comparison page generates its own result cards locally.

</details>

[MIT License](LICENSE)
