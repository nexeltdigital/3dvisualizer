import sharp from "sharp";
const photo = sharp("assets/loft.png");
await photo.clone().webp({ quality: 95 }).toFile("public/rooms/loft.webp");
await photo.clone().resize(480).webp().toFile("public/rooms/loft-small.webp");
const paths = {
  floor:
    "M0 646 H38 L42 684 L54 683 L57 628 L161 583 L161 594 L172 593 L172 578 L227 553 L230 588 L238 588 L239 544 L260 535 L260 522 L317 522 Q318 548 327 548 L341 549 L341 555 L546 555 L546 573 Q546 583 599 592 L599 613 C619 640 904 636 933 608 L933 592 Q984 582 984 571 L984 555 L1147 555 L1147 550 L1166 548 L1172 533 L1182 533 L1187 538 L1200 539 L1197 546 L1204 554 L1200 609 L1213 610 L1219 569 L1327 590 L1327 638 L1341 638 L1346 587 L1363 587 L1365 602 L1378 602 L1377 588 L1462 591 L1470 626 L1483 625 L1481 565 L1536 578 V1024 H0 Z",
  back: "M265 0 H1269 L1266 420 L1233 421 L1231 357 L1268 303 L1269 114 L1220 89 L1137 125 L1094 164 L1052 266 L1094 308 L1176 317 L1213 369 L1205 421 L1174 422 L1174 434 L1169 434 Q1163 411 1073 404 L1054 397 L1059 373 L1001 380 L945 372 L946 396 L780 397 L524 397 L522 374 L474 384 L413 376 L418 405 Q337 406 322 423 Q315 440 316 519 L265 519 Z M495 69 H995 V358 H495 Z",
  left: "M0 0 H265 V438 L213 441 Q231 414 217 416 L145 416 L145 391 Q145 373 127 363 L127 352 L78 352 L78 363 Q50 379 76 449 L0 460 Z",
};
const raw = await photo.clone().raw().toBuffer();
for (const [k, d] of Object.entries(paths)) {
  const shape = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1024"><rect width="100%" height="100%" fill="black"/><path fill-rule="evenodd" fill="white" d="' +
      d +
      '"/></svg>',
  );
  const mask = await sharp(shape).removeAlpha().greyscale().raw().toBuffer();
  for (let i = 0; i < mask.length; i++) {
    const x = i % 1536,
      y = Math.floor(i / 1536),
      r = raw[i * 3];
    if (k === "left" && y > 190 && y < 365)
      mask[i] = Math.min(mask[i], Math.max(0, (r - 129) * 7));
    if (k === "back" && x >= 1040 && x < 1267 && y > 85 && y < 360)
      mask[i] = Math.min(255, Math.max(0, (r - 141) * 8));
  }
  await sharp(mask, { raw: { width: 1536, height: 1024, channels: 1 } })
    .blur(0.55)
    .webp({ lossless: true })
    .toFile("public/rooms/" + k + ".webp");
}
for (let i = 0; i < 18; i++) {
  const index = [0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 2, 1, 4, 5, 2, 7, 2, 0][i];
  const detail = { 4: "oak", 6: "verde" }[i];
  const img = detail
    ? sharp("assets/" + detail + ".png")
    : sharp("assets/swatches.png").extract({
        left: (index % 3) * 418 + 4,
        top: Math.floor(index / 3) * 418 + 4,
        width: 410,
        height: 410,
      });
  const tint = [
    [0.46, [106, 107, 107]],
    [1, 0],
    [0.85, 18],
    [1, 0],
    [1, 0],
    [1, 0],
    [1, 0],
    [1, 0],
    [1, 0],
    [1, 0],
    [0.7, -28],
    [0.7, [18, 32, 26]],
    [0.72, -28],
    [0.9, 18],
    [0.2, [85, 108, 84]],
    [0.38, [150, 142, 135]],
    [0.26, [125, 121, 118]],
    [0.65, 38],
  ][i];
  const [m, b] = tint;
  img.linear([m, m, m], Array.isArray(b) ? b : [b, b, b]);
  await img
    .clone()
    .webp({ quality: 96 })
    .toFile("public/tiles/" + i + ".webp");
  await img
    .clone()
    .resize(280)
    .webp({ quality: 87 })
    .toFile("public/tiles/" + i + "-small.webp");
}
