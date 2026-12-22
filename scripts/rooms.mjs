import sharp from "sharp";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { floors } from "./floors.mjs";
const rooms = JSON.parse(readFileSync("lib/rooms.json", "utf8"));
const requested = process.argv.slice(2).map(Number);
for (const [i, room] of rooms.entries()) {
  if (requested.length && !requested.includes(i)) continue;
  const {
    edge,
    offset = 0,
    objects = [],
    wheels = [],
    far,
    horizon,
    span,
    depth,
    light,
    vanish = 768,
  } = floors[i];
  const base = "/rooms/scene-" + i,
    src = "assets/scenes/" + i + ".png";
  const image = base + "-hd.webp",
    thumbnail = base + "-small.webp",
    mask = base + "-hd-floor.webp";
  if (!existsSync("public" + image) || process.env.REFRESH_PHOTOS === "1") {
    const original = sharp(src);
    const meta = await original.metadata();
    if (meta.width !== 1536 || meta.height !== 1024)
      throw Error("Check scene " + i + " dimensions");
    await original
      .clone()
      .webp({ quality: 96, smartSubsample: true })
      .toFile("public" + image);
    await original
      .clone()
      .resize(480)
      .webp({ quality: 88 })
      .toFile("public" + thumbnail);
  }
  const vector =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1024"><rect width="100%" height="100%"/><g transform="translate(0 ' +
    offset +
    ')"><path fill="white" d="' +
    edge +
    ' V1024 H0Z"/>' +
    objects.map((d) => '<path d="' + d + '"/>').join("") +
    wheels
      .map(
        ([x, y, r]) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>',
      )
      .join("") +
    "</g></svg>";
  await sharp(Buffer.from(vector), { density: 144 })
    .resize(1536, 1024)
    .greyscale()
    .blur(0.48)
    .webp({ lossless: true })
    .toFile("public" + mask);
  const vx = vanish / 1536,
    t = far / 1024,
    k = (1024 - horizon) / (far - horizon);
  const near = (x) => vx + (x - vx) * k;
  room.image = image;
  room.thumbnail = thumbnail;
  room.surfaces = [
    {
      id: "floor",
      name: "Floor",
      polygon: [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      quad: [
        [0.18, t],
        [0.82, t],
        [near(0.82), 1],
        [near(0.18), 1],
      ],
      width: span,
      height: depth,
      light,
      angle: 0,
      pin: [0.5, 0.776],
      vp: [vx, horizon / 1024],
      mask,
    },
  ];
  console.log(room.id, room.name);
}
writeFileSync("lib/rooms.json", JSON.stringify(rooms) + "\n");
