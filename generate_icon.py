import os, zlib, struct, math

def write_png(path, size):
    raw = bytearray()
    cx = cy = (size - 1) / 2.0
    r_max = size * 0.34
    r_min = size * 0.08
    for y in range(size):
        raw.append(0)
        for x in range(size):
            nx = (x - cx) / (size / 2.0)
            ny = (y - cy) / (size / 2.0)
            t = max(0.0, min(1.0, (nx + ny + 2.0) / 4.0))
            bg_r = int(15 + (14 - 15) * t + 35 * (1.0 - min(1.0, math.hypot(nx, ny))))
            bg_g = int(23 + (165 - 23) * t * 0.72)
            bg_b = int(60 + (233 - 60) * t * 0.85)
            r, g, b = max(0, min(255, bg_r)), max(0, min(255, bg_g)), max(0, min(255, bg_b))
            d = math.hypot(x - cx, y - cy) / (size / 2.0)
            if 0.72 < d < 0.80:
                glow = 1.0 - abs(d - 0.76) / 0.04
                r = int(r + (56 - r) * glow * 0.55)
                g = int(g + (189 - g) * glow * 0.55)
                b = int(b + (248 - b) * glow * 0.55)
            ax, ay = abs(x - cx), abs(y - cy)
            star_d = (ax / r_max) ** 0.55 + (ay / r_max) ** 0.55 if (ax > 0 or ay > 0) else 0.0
            if star_d <= 0.92:
                blend = max(0.0, min(1.0, (0.92 - star_d) / 0.08))
                r = int(r + (240 - r) * blend)
                g = int(g + (249 - g) * blend)
                b = int(b + (255 - b) * blend)
            if math.hypot(ax, ay) < r_min * 0.85:
                r, g, b = 56, 189, 248
            raw.extend((max(0, min(255, r)), max(0, min(255, g)), max(0, min(255, b)), 255))

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xffffffff)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 6)) + chunk(b"IEND", b"")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(png)

res_root = "android/app/src/main/res"
for folder, sz in {"mipmap-mdpi": 48, "mipmap-hdpi": 72, "mipmap-xhdpi": 96, "mipmap-xxhdpi": 144, "mipmap-xxxhdpi": 192}.items():
    for fname in ("ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png"):
        write_png(os.path.join(res_root, folder, fname), sz)
print("OK: Generated custom SathiAI icons!")
