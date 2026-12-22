import { test, expect } from "@playwright/test";
import rooms from "../lib/rooms.json";

test.use({ viewport: { width: 1920, height: 975 } });
const points: Record<number, { floor: number[][]; objects: number[][] }> = {
  0: {
    floor: [
      [380, 613],
      [601, 642],
      [1210, 641],
    ],
    objects: [
      [314, 596],
      [906, 655],
    ],
  },
  1: {
    floor: [
      [404, 660],
      [935, 725],
      [1298, 655],
    ],
    objects: [
      [510, 676],
      [825, 674],
    ],
  },
  2: {
    floor: [
      [640, 663],
      [1305, 721],
      [1506, 733],
    ],
    objects: [
      [190, 667],
      [1285, 677],
      [1437, 710],
    ],
  },
  3: {
    floor: [
      [566, 724],
      [806, 726],
      [974, 726],
    ],
    objects: [
      [517, 732],
      [849, 737],
      [940, 725],
    ],
  },
  6: {
    floor: [
      [522, 501],
      [918, 550],
      [720, 580],
    ],
    objects: [
      [648, 551],
      [854, 500],
    ],
  },
  9: {
    floor: [
      [460, 625],
      [762, 661],
      [1442, 625],
    ],
    objects: [
      [343, 622],
      [425, 640],
      [556, 637],
    ],
  },
  10: {
    floor: [
      [308, 616],
      [555, 677],
      [1298, 625],
    ],
    objects: [
      [256, 608],
      [401, 666],
      [1125, 663],
    ],
  },
  11: {
    floor: [
      [271, 709],
      [784, 694],
      [1290, 720],
    ],
    objects: [
      [227, 684],
      [1334, 689],
    ],
  },
  12: {
    floor: [
      [243, 574],
      [607, 618],
      [1279, 618],
    ],
    objects: [
      [268, 595],
      [759, 598],
    ],
  },
  15: {
    floor: [
      [99, 512],
      [263, 500],
      [862, 589],
    ],
    objects: [
      [79, 512],
      [514, 559],
    ],
  },
  16: {
    floor: [
      [464, 527],
      [659, 530],
      [796, 536],
      [1125, 590],
    ],
    objects: [
      [822, 518],
      [1017, 538],
      [1134, 555],
    ],
  },
  5: {
    floor: [
      [735, 649],
      [819, 660],
      [1380, 635],
      [459, 676],
      [1149, 699],
      [380, 701],
    ],
    objects: [
      [770, 608],
      [788, 668],
      [420, 647],
      [1490, 631],
    ],
  },
  8: {
    floor: [
      [605, 556],
      [733, 548],
      [1065, 557],
      [1105, 560],
      [902, 609],
      [538, 590],
    ],
    objects: [
      [643, 557],
      [1009, 545],
      [860, 560],
      [433, 595],
    ],
  },
  4: {
    floor: [
      [320, 675],
      [617, 689],
      [875, 700],
    ],
    objects: [
      [453, 688],
      [1064, 701],
    ],
  },
  7: {
    floor: [
      [284, 493],
      [1500, 560],
      [766, 600],
    ],
    objects: [
      [719, 523],
      [1266, 505],
    ],
  },
  13: {
    floor: [
      [382, 635],
      [630, 650],
      [870, 672],
    ],
    objects: [
      [517, 621],
      [990, 649],
    ],
  },
  14: {
    floor: [
      [814, 646],
      [896, 648],
      [1102, 650],
    ],
    objects: [
      [865, 664],
      [535, 645],
    ],
  },
  17: {
    floor: [
      [478, 525],
      [937, 527],
      [905, 560],
    ],
    objects: [
      [840, 542],
      [332, 538],
    ],
  },
};
for (const [i, room] of rooms.entries()) {
  test(
    room.name + " renders a full-resolution floor and preserves furniture",
    async ({ page }, info) => {
      const oak = i === 5;
      await page.goto(
        "/visualizer?room=" +
          room.id +
          "&product=" +
          (oak ? "FM-1005" : "FM-1007"),
        { waitUntil: "domcontentloaded" },
      );
      const photo = page.locator(".viewport img.photo");
      await expect(photo).toHaveAttribute("src", room.image, {
        timeout: 30000,
      });
      await expect(page.locator("footer")).toContainText(
        oak ? "Nordic Oak" : "Verde Alpi",
      );
      const layer = page.locator(".viewport canvas[data-engine]");
      await expect(layer).toHaveAttribute("width", "1536", { timeout: 30000 });
      await expect(layer).toHaveAttribute("height", "1024");
      await expect(page.locator(".viewport .notice")).toHaveCount(0);
      expect(
        await photo.evaluate((e) => [
          (e as HTMLImageElement).naturalWidth,
          (e as HTMLImageElement).naturalHeight,
        ]),
      ).toEqual([1536, 1024]);
      const floor = [[4, 963], [760, 903], [1531, 963], ...points[i].floor];
      const objects = [[745, 320], ...points[i].objects];
      const alpha = await layer.evaluate((e, probes) => {
        const c = e as HTMLCanvasElement,
          gl = c.getContext("webgl2")!;
        return probes.map(([x, y]) => {
          const out = new Uint8Array(4);
          gl.readPixels(
            x,
            c.height - y - 1,
            1,
            1,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            out,
          );
          return out[3];
        });
      }, floor.concat(objects));
      if (i === 5 || i === 8)
        await page.screenshot({ path: info.outputPath(room.id + ".png") });
      floor.forEach((p, j) =>
        expect(alpha[j], "floor at " + p).toBeGreaterThan(200),
      );
      objects.forEach((p, j) =>
        expect(alpha[j + floor.length], "occlusion at " + p).toBeLessThan(55),
      );
    },
  );
}
