export const outboxLockId = 7_406_001

export const captureFunctionSql = `
  CREATE OR REPLACE FUNCTION warp_capture() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    PERFORM pg_advisory_xact_lock(${outboxLockId});
    INSERT INTO warp_changes (txid, tbl, op, old, new) VALUES (
      pg_current_xact_id()::text,
      TG_TABLE_NAME,
      lower(TG_OP),
      CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END,
      CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END
    );
    RETURN NULL;
  END $$`
