CREATE TABLE weekly_totals (
 realm_id TEXT NOT NULL CHECK(realm_id IN ('ctc','phlt')), user_id INTEGER NOT NULL,
 week TEXT NOT NULL, marks INTEGER NOT NULL DEFAULT 0 CHECK(marks BETWEEN 0 AND 12 AND marks%2=0),
 PRIMARY KEY(realm_id,user_id,week)
);
CREATE TABLE weekly_sources (
 realm_id TEXT NOT NULL, user_id INTEGER NOT NULL, week TEXT NOT NULL,
 source TEXT NOT NULL CHECK(source IN ('verified-kill-objective','verified-npc-objective')),
 marks INTEGER NOT NULL DEFAULT 0 CHECK(marks BETWEEN 0 AND 8 AND marks%2=0),
 PRIMARY KEY(realm_id,user_id,week,source)
);
CREATE TABLE weekly_kills (
 realm_id TEXT NOT NULL, user_id INTEGER NOT NULL, week TEXT NOT NULL,
 earned INTEGER NOT NULL DEFAULT 0 CHECK(earned BETWEEN 0 AND 9007199254740991),
 spent INTEGER NOT NULL DEFAULT 0 CHECK(spent BETWEEN 0 AND earned),
 PRIMARY KEY(realm_id,user_id,week)
);
CREATE TABLE weekly_receipts (
 realm_id TEXT NOT NULL, user_id INTEGER NOT NULL, run_id TEXT NOT NULL,
 character_id INTEGER NOT NULL, week TEXT NOT NULL, intent_hash TEXT NOT NULL,
 result TEXT NOT NULL CHECK(json_valid(result)), created_at INTEGER NOT NULL,
 PRIMARY KEY(realm_id,user_id,run_id)
);
