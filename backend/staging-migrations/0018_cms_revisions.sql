-- Additive CMS migration. Rollback: disable PORTAL_CMS_V2_ENABLED; retain tables/history.
-- Do not reapply older manually-run migrations; reconcile the ledger first.
CREATE TABLE portal_roles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  role TEXT NOT NULL CHECK(role = 'editor')
);
CREATE TABLE portal_post_state (
  post_id INTEGER PRIMARY KEY REFERENCES portal_posts(id),
  revision INTEGER NOT NULL CHECK(revision > 0),
  token TEXT NOT NULL UNIQUE
);
CREATE TABLE portal_post_revisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES portal_posts(id),
  revision INTEGER NOT NULL CHECK(revision >= 0),
  snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),
  actor_id INTEGER NOT NULL REFERENCES users(id),
  token TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(post_id, revision)
);
CREATE TABLE portal_post_entities (
  post_id INTEGER NOT NULL REFERENCES portal_posts(id),
  entity_key TEXT NOT NULL,
  PRIMARY KEY(post_id,entity_key)
);
CREATE INDEX portal_entities_lookup ON portal_post_entities(entity_key,post_id);
CREATE TRIGGER portal_revision_immutable_update BEFORE UPDATE ON portal_post_revisions
BEGIN SELECT RAISE(ABORT,'CMS history is immutable'); END;
CREATE TRIGGER portal_revision_immutable_delete BEFORE DELETE ON portal_post_revisions
BEGIN SELECT RAISE(ABORT,'CMS history is immutable'); END;
ALTER TABLE portal_posts ADD COLUMN starts_at TEXT NOT NULL DEFAULT '';
ALTER TABLE portal_posts ADD COLUMN ends_at TEXT NOT NULL DEFAULT '';
