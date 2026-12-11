-- Ledger invariants enforced by the database, not just the app.

-- 1. Every journal entry balances: its lines sum to zero and there are at least two.
--    Checked at commit (deferred), so an entry's lines can be inserted one by one.
CREATE OR REPLACE FUNCTION journal_entry_must_balance() RETURNS trigger AS $$
DECLARE
  total bigint;
  n int;
BEGIN
  SELECT coalesce(sum(amount), 0), count(*) INTO total, n FROM journal_lines WHERE entry_id = NEW.entry_id;
  IF total <> 0 OR n < 2 THEN
    RAISE EXCEPTION 'journal entry % does not balance (sum %, % lines)', NEW.entry_id, total, n;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER journal_lines_balanced
  AFTER INSERT ON journal_lines
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION journal_entry_must_balance();
--> statement-breakpoint

-- 2. The ledger is append-only: corrections are new entries, never edits.
CREATE OR REPLACE FUNCTION journal_lines_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'journal_lines is append-only';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER journal_lines_no_update BEFORE UPDATE ON journal_lines
  FOR EACH ROW EXECUTE FUNCTION journal_lines_append_only();
--> statement-breakpoint

-- 3. The single shared external account (other side of pay-ins and settled payouts).
INSERT INTO ledger_accounts (user_id, kind) VALUES (NULL, 'external');
