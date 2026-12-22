// Deterministic, periodic sheet patterns. All artwork is computed from the palette.
import sharp from "sharp";
import { readFileSync } from "node:fs";
const palette = JSON.parse(readFileSync("lib/atelier/decors.json", "utf8"));
const W = 768,
  H = 1536,
  tau = 2 * Math.PI;
for (const [code, , , family, hex] of palette) {
  const rgb = hex.match(/../g).map((s) => parseInt(s, 16));
  const out = Buffer.alloc(W * H * 3);
  let state = +code;
  const rand = () =>
    (state = (1664525 * state + 1013904223) >>> 0) / 4294967296;
  const grain = Array.from({ length: W }, () => rand() - 0.5);
  for (let y = 0; y < H; y++) {
    const v = (tau * y) / H;
    for (let x = 0; x < W; x++) {
      const u = (tau * x) / W;
      let tint = (rand() - 0.5) * 6;
      if (family === "Cut timber") {
        const a =
          u +
          0.011 * Math.sin(2 * v + 3 * u) +
          0.006 * Math.cos(v - 9 * u) +
          0.002 * Math.sin(6 * v + u);
        const axis =
          52 * a + 4 * Math.sin(11 * a) + 2 * Math.cos(3 * v + 6 * a);
        const ring = Math.pow(0.5 + 0.5 * Math.sin(axis), 7);
        tint +=
          9 * Math.cos(7 * a) +
          6 * Math.sin(20 * a) +
          4 * Math.sin(117 * a) +
          3 * Math.sin(220 * a) -
          14 * ring +
          15 * grain[(W + Math.floor((a * W) / tau)) % W] +
          (rand() - 0.5) * 13;
      } else if (family === "Woven") {
        tint +=
          7 * Math.sin(175 * u) +
          7 * Math.sin(350 * v) +
          13 * Math.sin(175 * u) * Math.cos(350 * v) +
          9 * grain[x] +
          8 * grain[y % W];
      } else if (family === "Silk satin")
        tint += 2 * Math.cos(6 * u) + grain[x] * 4;
      for (let c = 0; c < 3; c++)
        out[3 * (y * W + x) + c] = Math.min(255, Math.max(0, rgb[c] + tint));
    }
  }
  const sheet = sharp(out, { raw: { width: W, height: H, channels: 3 } });
  const path = "public/tiles/cove-" + code;
  await sheet
    .clone()
    .webp({ quality: 91 })
    .toFile(path + ".webp");
  await sheet
    .resize(320, 320, { fit: "cover" })
    .webp({ quality: 91 })
    .toFile(path + "-small.webp");
}
