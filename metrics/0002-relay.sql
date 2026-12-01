CREATE TABLE IF NOT EXISTS monthly_relay_totals (
  month TEXT PRIMARY KEY NOT NULL,
  relay_opened INTEGER NOT NULL CHECK (relay_opened >= 0)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS monthly_relay_receipts (
  month TEXT NOT NULL,
  receipt TEXT NOT NULL,
  PRIMARY KEY (month, receipt)
) WITHOUT ROWID;
