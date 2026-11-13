import sys, os, json, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
j = json.load(open(os.path.join(ROOT, "assets", "web", "map", "full", "index.json"), encoding="utf-8"))["jmo"]["c53"]
gw, gh = j["gw"], j["gh"]
obs = np.frombuffer(base64.b64decode(j["obs"]), np.uint8)
anb = np.frombuffer(base64.b64decode(j["an"]), np.uint8)
B = np.unpackbits(obs)[: gw * gh].reshape(gh, gw)
A = np.unpackbits(anb)[: gw * gh].reshape(gh, gw)
print("ô", gw * gh, "chặn", B.sum(), "an toàn", A.sum(), "an & chặn", (A & B).sum())
img = np.zeros((gh, gw, 3), np.uint8)
img[B == 0] = (245, 245, 245)
img[B == 1] = (40, 40, 40)
img[A == 1] = (60, 220, 90)
Image.fromarray(img).resize((gw, gh)).save(os.path.join(ROOT, "_giai-ma-map", "kiem", "an-c53.png"))
# c37
j2 = json.load(open(os.path.join(ROOT, "assets", "web", "map", "full", "index.json"), encoding="utf-8"))["jmo"]["c37"]
gw2, gh2 = j2["gw"], j2["gh"]
B2 = np.unpackbits(np.frombuffer(base64.b64decode(j2["obs"]), np.uint8))[: gw2 * gh2].reshape(gh2, gw2)
A2 = np.unpackbits(np.frombuffer(base64.b64decode(j2["an"]), np.uint8))[: gw2 * gh2].reshape(gh2, gw2)
print("c37: chặn", B2.sum(), "an toàn", A2.sum(), "an & chặn", (A2 & B2).sum())
img2 = np.zeros((gh2, gw2, 3), np.uint8)
img2[B2 == 0] = (245, 245, 245)
img2[B2 == 1] = (40, 40, 40)
img2[A2 == 1] = (60, 220, 90)
Image.fromarray(img2).save(os.path.join(ROOT, "_giai-ma-map", "kiem", "an-c37.png"))
print("ảnh: _giai-ma-map/kiem/an-c53.png, an-c37.png")
