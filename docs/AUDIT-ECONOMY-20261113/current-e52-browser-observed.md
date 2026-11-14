# Browser E52 — bản ghi từ lần chạy đã quan sát

Đã chạy python backend/test/npc-replay-browser.py với fixture localhost8797 và production Net/Worker/D1. Python exit0,7ca PASS, gồm các ca upgrade/retry-before-send/task/refinement/gold/goods cũ và ca mới:

    PASS Chromium lost crystal ACK and reload preserve exact success/failure result and one material debit

Ca mới bắt outcome từ route.fetch200 trước abort và kiểm ok+xit=3, debitHT9=2×ok+xit, creditHT10=ok, gold/xu giữ nguyên. Sau reload bắt exact packet, replay ACK, dong cũ, canonical DB không đổi và pending0. Fixture handle11647 đã terminal exit0 sau cleanup. Đây là bản ghi output tool, không phải stdout tự động chuyển hướng. Python reviewer đã duyệt.
