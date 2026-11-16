-- Atomic wallet observation. Each deployment has its own DB/realm.
-- Baseline is migration-time opening balance, not newly created money.
-- Unclassified is deliberate: reconcile totals before attributing faucets.
CREATE TABLE wallet_journal (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL, character_id INTEGER NOT NULL, slot INTEGER NOT NULL,
 currency TEXT NOT NULL CHECK(currency IN ('gold','xu')),
 kind TEXT NOT NULL CHECK(kind IN ('baseline','insert','update','delete')),
 source TEXT NOT NULL DEFAULT 'unclassified',
 before_balance INTEGER NOT NULL, after_balance INTEGER NOT NULL,
 delta INTEGER NOT NULL CHECK(delta=after_balance-before_balance),
 created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX wallet_journal_account ON wallet_journal(user_id,character_id,id);
CREATE INDEX wallet_journal_day ON wallet_journal(created_at,currency);
CREATE TABLE wallet_validation_guard(x INTEGER NOT NULL);
INSERT INTO wallet_validation_guard SELECT NULL FROM characters AS c WHERE (coalesce(json_extract(c.data,'$.gold'),0) < 0 OR coalesce(json_extract(c.data,'$.gold'),0) > 9007199254740991 OR (json_type(c.data,'$.gold') IS NOT NULL AND json_type(c.data,'$.gold') != 'integer')) OR (coalesce(json_extract(c.data,'$.xu'),0) < 0 OR coalesce(json_extract(c.data,'$.xu'),0) > 9007199254740991 OR (json_type(c.data,'$.xu') IS NOT NULL AND json_type(c.data,'$.xu') != 'integer'));
DROP TABLE wallet_validation_guard;
INSERT INTO wallet_journal(user_id,character_id,slot,currency,kind,before_balance,after_balance,delta) SELECT user_id,id,slot,'gold','baseline',0,coalesce(json_extract(c.data,'$.gold'),0),coalesce(json_extract(c.data,'$.gold'),0) FROM characters AS c;
INSERT INTO wallet_journal(user_id,character_id,slot,currency,kind,before_balance,after_balance,delta) SELECT user_id,id,slot,'xu','baseline',0,coalesce(json_extract(c.data,'$.xu'),0),coalesce(json_extract(c.data,'$.xu'),0) FROM characters AS c;
CREATE TRIGGER wallet_validate_insert BEFORE INSERT ON characters WHEN (coalesce(json_extract(NEW.data,'$.gold'),0) < 0 OR coalesce(json_extract(NEW.data,'$.gold'),0) > 9007199254740991 OR (json_type(NEW.data,'$.gold') IS NOT NULL AND json_type(NEW.data,'$.gold') != 'integer')) OR (coalesce(json_extract(NEW.data,'$.xu'),0) < 0 OR coalesce(json_extract(NEW.data,'$.xu'),0) > 9007199254740991 OR (json_type(NEW.data,'$.xu') IS NOT NULL AND json_type(NEW.data,'$.xu') != 'integer')) BEGIN SELECT RAISE(ABORT,'wallet-balance'); END;
CREATE TRIGGER wallet_validate_update BEFORE UPDATE OF data ON characters WHEN (coalesce(json_extract(NEW.data,'$.gold'),0) < 0 OR coalesce(json_extract(NEW.data,'$.gold'),0) > 9007199254740991 OR (json_type(NEW.data,'$.gold') IS NOT NULL AND json_type(NEW.data,'$.gold') != 'integer')) OR (coalesce(json_extract(NEW.data,'$.xu'),0) < 0 OR coalesce(json_extract(NEW.data,'$.xu'),0) > 9007199254740991 OR (json_type(NEW.data,'$.xu') IS NOT NULL AND json_type(NEW.data,'$.xu') != 'integer')) BEGIN SELECT RAISE(ABORT,'wallet-balance'); END;
CREATE TRIGGER wallet_journal_insert AFTER INSERT ON characters BEGIN
 INSERT INTO wallet_journal(user_id,character_id,slot,currency,kind,before_balance,after_balance,delta) SELECT NEW.user_id,NEW.id,NEW.slot,'gold','insert',0,coalesce(json_extract(NEW.data,'$.gold'),0),coalesce(json_extract(NEW.data,'$.gold'),0)-0 WHERE coalesce(json_extract(NEW.data,'$.gold'),0)!=0;
 INSERT INTO wallet_journal(user_id,character_id,slot,currency,kind,before_balance,after_balance,delta) SELECT NEW.user_id,NEW.id,NEW.slot,'xu','insert',0,coalesce(json_extract(NEW.data,'$.xu'),0),coalesce(json_extract(NEW.data,'$.xu'),0)-0 WHERE coalesce(json_extract(NEW.data,'$.xu'),0)!=0;
END;
CREATE TRIGGER wallet_journal_update AFTER UPDATE OF data ON characters BEGIN
 INSERT INTO wallet_journal(user_id,character_id,slot,currency,kind,before_balance,after_balance,delta) SELECT NEW.user_id,NEW.id,NEW.slot,'gold','update',coalesce(json_extract(OLD.data,'$.gold'),0),coalesce(json_extract(NEW.data,'$.gold'),0),coalesce(json_extract(NEW.data,'$.gold'),0)-coalesce(json_extract(OLD.data,'$.gold'),0) WHERE coalesce(json_extract(NEW.data,'$.gold'),0)!=coalesce(json_extract(OLD.data,'$.gold'),0);
 INSERT INTO wallet_journal(user_id,character_id,slot,currency,kind,before_balance,after_balance,delta) SELECT NEW.user_id,NEW.id,NEW.slot,'xu','update',coalesce(json_extract(OLD.data,'$.xu'),0),coalesce(json_extract(NEW.data,'$.xu'),0),coalesce(json_extract(NEW.data,'$.xu'),0)-coalesce(json_extract(OLD.data,'$.xu'),0) WHERE coalesce(json_extract(NEW.data,'$.xu'),0)!=coalesce(json_extract(OLD.data,'$.xu'),0);
END;
CREATE TRIGGER wallet_journal_delete AFTER DELETE ON characters BEGIN
 INSERT INTO wallet_journal(user_id,character_id,slot,currency,kind,before_balance,after_balance,delta) SELECT OLD.user_id,OLD.id,OLD.slot,'gold','delete',coalesce(json_extract(OLD.data,'$.gold'),0),0,0-coalesce(json_extract(OLD.data,'$.gold'),0) WHERE 0!=coalesce(json_extract(OLD.data,'$.gold'),0);
 INSERT INTO wallet_journal(user_id,character_id,slot,currency,kind,before_balance,after_balance,delta) SELECT OLD.user_id,OLD.id,OLD.slot,'xu','delete',coalesce(json_extract(OLD.data,'$.xu'),0),0,0-coalesce(json_extract(OLD.data,'$.xu'),0) WHERE 0!=coalesce(json_extract(OLD.data,'$.xu'),0);
END;
CREATE TRIGGER wallet_journal_no_update BEFORE UPDATE ON wallet_journal BEGIN SELECT RAISE(ABORT,'journal-immutable'); END;
CREATE TRIGGER wallet_journal_no_delete BEFORE DELETE ON wallet_journal BEGIN SELECT RAISE(ABORT,'journal-immutable'); END;
