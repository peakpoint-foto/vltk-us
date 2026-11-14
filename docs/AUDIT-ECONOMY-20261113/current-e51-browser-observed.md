# Browser E51 — bản ghi lần chạy đã quan sát

Đã chạy python backend/test/npc-replay-browser.py với fixture localhost8797, production Net/Worker/D1. Output gồm6PASS:

    PASS Chromium lost upgrade ACK then reload replays exact saved intent once
    PASS Chromium reload preserves an intent that failed before reaching the Worker
    PASS Chromium lost task reward ACK then reload preserves task completion and reward
    PASS Chromium lost refinement ACK and reload preserve rolled attributes, coins and materials
    PASS Chromium lost gold purchase ACK and reload preserve exact rolled item and one coin debit
    PASS Chromium lost goods ACK and reload preserve one item and one separate Tong Kim point debit

Python exit0. Fixture handle6544 đã trả terminal exit0 qua cleanup. Đây là bản ghi từ output tool đã quan sát, không phải stdout được tự động chuyển hướng. Python reviewer đã duyệt assertion mới và cleanup không đổi.
