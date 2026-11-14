# Bằng chứng browser E50 đã quan sát

Lệnh đã chạy: python backend/test/npc-replay-browser.py với fixture localhost8797, production Net/Worker/D1. Output quan sát từ tool:

    PASS Chromium lost upgrade ACK then reload replays exact saved intent once
    PASS Chromium reload preserves an intent that failed before reaching the Worker
    PASS Chromium lost task reward ACK then reload preserves task completion and reward
    PASS Chromium lost refinement ACK and reload preserve rolled attributes, coins and materials
    PASS Chromium lost gold purchase ACK and reload preserve exact rolled item and one coin debit

Python exit0. Fixture server đã dừng qua cleanup, handle51534 trả terminal exit0. Đây là bản ghi từ lần chạy đã quan sát, không phải log stdout được tự động chuyển hướng. Python reviewer đã duyệt ca bổ sung và cleanup.
