# Training map guidance correction

Evidence: published map-luyen-cap.json has46rows/26unique maps, stale web ranges including Dược Vương Cốc1–10 and Dương Trung190–200. Runtime Xa phu already aligns to native15 and85. The documented generator is absent. QC labels still advertise a flat percentage despite current Worker rewarding individual contribution EXP and source loot without such a multiplier.

Fix with a shared pure trainingMapGuide helper, copied/aligned native map levels, every accessible training map once, and a deterministic checked publisher. Help uses already loaded boot map authority, eliminating stale fallback. Preserve compact geometry, spawns, drop rates, access gates and reward calculations. Replace misleading QC percentage labels with actual contribution policy in Xa phu, arrival and auto assistant.

Tests first: complete map coverage/uniqueness/source levels, no mutation, published parity, real HuongDan loader/desktop render; reward label regressions. Verify native map/menu tests and local browser help desktop/mobile plus Xa phu/assistant labels. Independent review, commit, staging parity and handoff; keep overall goal active.
