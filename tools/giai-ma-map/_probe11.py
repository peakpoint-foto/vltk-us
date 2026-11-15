import sys, os, json, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
meta = json.load(open(os.path.join(ROOT, "assets", "web", "map", "full", "index.json"), encoding="utf-8"))
for key in ("c53", "c37"):
    j = meta["jmo"][key]
    gw, gh, cw, ch = j["gw"], j["gh"], j["cw"], j["ch"]
    B = np.unpackbits(np.frombuffer(base64.b64decode(j["obs"]), np.uint8))[: gw * gh].reshape(gh, gw).astype(bool)
    A = np.unpackbits(np.frombuffer(base64.b64decode(j["an"]), np.uint8))[: gw * gh].reshape(gh, gw).astype(bool)
    ys, xs = np.nonzero(A)
    cx, cy = xs.mean(), ys.mean()
    print("\n%s: an=%d ô, tâm=(%.0f, %.0f) px=(%.0f, %.0f)" % (key, A.sum(), cx, cy, cx * cw, cy * ch))
    # bán kính theo ô (tính cả hệ số 2 trục y như ldist)
    d = np.hypot((xs - cx) * cw, (ys - cy) * ch * 2)
    print("  bán kính: min %.0f, p50 %.0f, max %.0f (px logic)" % (d.min(), np.percentile(d, 50), d.max()))
    free = ~B
    yy, xx = np.mgrid[0:gh, 0:gw]
    dd = np.hypot((xx - cx) * cw, (yy - cy) * ch * 2)
    best = None
    for R in range(200, 4000, 50):
        pred = free & (dd <= R)
        inter = (pred & A).sum()
        union = (pred | A).sum()
        iou = inter / max(1, union)
        if best is None or iou > best[0]:
            best = (iou, R, pred.sum(), inter / max(1, A.sum()))
    print("  tốt nhất: R=%d px -> IoU %.3f, recall %.3f, diện tích %d ô" % (best[1], best[0], best[3], best[2]))
