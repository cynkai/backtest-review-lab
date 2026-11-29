CREATE TABLE monthly_totals (
  month TEXT PRIMARY KEY NOT NULL,
  opened INTEGER NOT NULL CHECK (opened >= 0),
  completed INTEGER NOT NULL CHECK (completed >= 0 AND completed <= opened)
);
--> statement-breakpoint
CREATE TABLE monthly_receipts (
  month TEXT NOT NULL,
  receipt TEXT NOT NULL,
  completed INTEGER NOT NULL CHECK (completed IN (0, 1)),
  PRIMARY KEY (month, receipt)
) WITHOUT ROWID;
