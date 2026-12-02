# Makes public/assets/textures/water/water_normal.webp: a 512 px tiling ripple normal map,
# built from summed sine waves (no photo or scan). Run: python3 tools/build-water-normal.py
import numpy as np
from PIL import Image
N = 512
rng = np.random.default_rng(7)
y, x = np.mgrid[0:N, 0:N] / N * 2 * np.pi
h = np.zeros((N, N))
for _ in range(14):
    fx, fy = rng.integers(2, 14, 2) * rng.choice([-1, 1], 2)
    h += rng.uniform(0.4, 1) / (abs(fx) + abs(fy)) * np.sin(fx * x + fy * y + rng.uniform(0, 6.28))
gy, gx = np.gradient(h, axis=(0, 1))
k = 6.0
n = np.dstack([-gx * k, -gy * k, np.ones((N, N))])
n /= np.linalg.norm(n, axis=2, keepdims=True)
Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8)).save('public/assets/textures/water/water_normal.webp', quality=85)
