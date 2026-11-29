# Shared-link pilot measurements

Use **카톡용 링크 복사 / Copy KakaoTalk link** in the comparison's share panel. The regular link, sender preview and worked examples stay unmeasured. The operator opens their private bookmark to see monthly opens, completed comparisons and the percentage that completed. The dashboard requires a read key to show numbers.

An open is a valid, visible result reached with the KakaoTalk link marker. A completion requires following its own-files button in the same tab and successfully submitting two selected local files within an hour and the same UTC month. Reopening, changing languages or resubmitting counts once per browser per month. The sample button, pasted inputs, invalid files and direct comparison visits are excluded. The source app is not detected. Forwarded links count wherever they open. Separate browsers, storage resets, tracking protection and offline use affect the estimate of people.

Measurement sends an event name, the UTC month and a random 128-bit monthly browser receipt to one fixed endpoint. The response has no body. Requests omit credentials and referrers. Neither the results in the URL fragment nor trade amounts, rows, column names or filenames enter the event. The app does not fingerprint devices, log request bodies or record IP addresses in the database. Monthly receipts expire on the next accepted event or authorized report read in a later month. Only aggregate monthly counts remain. The recipient can exclude this browser on the result screen; earlier aggregate counts remain. The client also honors Do Not Track and Global Privacy Control. Browsers without the storage and locking needed to deduplicate comparisons skip measurement.

## Operator setup

The project uses a Worker with a D1-compatible SQLite binding named `DB`. Apply [the initial schema](schema.sql) as a migration and set `REPORT_KEY` to a secret, random 64-character lowercase hexadecimal value. [The entry point](index.mjs) serves the dashboard at `/`, accepts eligible events at `POST /v1/event`, and serves authenticated monthly aggregates at `GET /v1/report`. An operator bookmark may supply the read key as `/#key=<read key>`. The dashboard removes the fragment and sends the key only in the authorization header to the same origin. Keep the bookmark outside shared files and repositories.

For a fork, configure its Pages origin and deployment path in the client and its allowed origin in the Worker. Use a separate database and read key. Integration tests intercept every measurement request before it can reach the deployed collector.

Run `node tests/metrics-worker.mjs` with Node 22.13 or newer to exercise the SQLite tables, atomic updates and input validation.
