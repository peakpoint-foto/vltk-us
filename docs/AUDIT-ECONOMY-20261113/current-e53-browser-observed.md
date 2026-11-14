# Browser E53 — bản ghi lần chạy đã quan sát

Đã chạy python backend/test/npc-replay-browser.py, Python exit0,8ca PASS. Ca mới:

    PASS Chromium lost seasonal purchase ACK and reload preserve one currency debit and exact inventory

Production Net/Worker/D1 cục bộ: quote và giá từ menu thật, route.fetch200/ACK commit rồi abort, pending1. Reload gửi exact packet, nhận replayed ACK, NV/DB không đổi, xu giảm đúng giá×2, gold giữ nguyên, có đúng2HổCốt và pending0. Bảy ca trước cùng đạt. Fixture tháng11 không sửa config production; server handle45076 đã terminal exit0. Đây là bản ghi output đã quan sát, không phải stdout tự động chuyển hướng. Python reviewer đã duyệt.
