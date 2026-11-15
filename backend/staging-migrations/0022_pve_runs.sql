CREATE TABLE pve_daily (
 realm_id TEXT NOT NULL CHECK(realm_id IN ('ctc','phlt')),user_id INTEGER NOT NULL,
 activity TEXT NOT NULL CHECK(activity IN ('va','vd')),day TEXT NOT NULL,
 used INTEGER NOT NULL DEFAULT 0 CHECK(used>=0 AND ((activity='va' AND used<=4) OR (activity='vd' AND used<=2))),
 PRIMARY KEY(realm_id,user_id,activity,day)
);
CREATE TABLE pve_runs (
 realm_id TEXT NOT NULL,run_id TEXT NOT NULL,user_id INTEGER NOT NULL,slot INTEGER NOT NULL CHECK(slot BETWEEN 0 AND 2),
 character_id INTEGER NOT NULL,activity TEXT NOT NULL CHECK(activity IN ('va','vd')),request_id TEXT NOT NULL,
 intent_hash TEXT NOT NULL,policy_version INTEGER NOT NULL,cap INTEGER NOT NULL,day TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('active','settled')),data TEXT NOT NULL CHECK(json_valid(data)),
 ver INTEGER NOT NULL DEFAULT 0,result TEXT CHECK(result IS NULL OR json_valid(result)),
 created_at INTEGER NOT NULL,settled_at INTEGER,
 PRIMARY KEY(realm_id,run_id),UNIQUE(realm_id,user_id,request_id)
);
CREATE UNIQUE INDEX pve_one_active_account ON pve_runs(realm_id,user_id) WHERE status='active';
CREATE INDEX pve_run_owner ON pve_runs(realm_id,user_id,character_id,created_at);
CREATE TABLE pve_awards (
 realm_id TEXT NOT NULL,run_id TEXT NOT NULL,sequence INTEGER NOT NULL,wave INTEGER NOT NULL,
 character_id INTEGER NOT NULL,source TEXT NOT NULL,base_exp INTEGER NOT NULL CHECK(base_exp>=0),
 awarded_exp INTEGER NOT NULL CHECK(awarded_exp>=0),policy_version INTEGER NOT NULL,created_at INTEGER NOT NULL,
 PRIMARY KEY(realm_id,run_id,sequence),FOREIGN KEY(realm_id,run_id) REFERENCES pve_runs(realm_id,run_id)
);
