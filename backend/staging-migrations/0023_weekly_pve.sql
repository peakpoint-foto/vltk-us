CREATE TABLE weekly_sources_pve (
 realm_id TEXT NOT NULL, user_id INTEGER NOT NULL, week TEXT NOT NULL,
 source TEXT NOT NULL CHECK(source IN ('verified-kill-objective','verified-npc-objective','verified-pve-run')),
 marks INTEGER NOT NULL DEFAULT 0 CHECK(marks BETWEEN 0 AND 8 AND marks%2=0),
 PRIMARY KEY(realm_id,user_id,week,source)
);
INSERT INTO weekly_sources_pve SELECT realm_id,user_id,week,source,marks FROM weekly_sources;
DROP TABLE weekly_sources;
ALTER TABLE weekly_sources_pve RENAME TO weekly_sources;
