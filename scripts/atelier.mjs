// Original Forma modular interiors. Coordinates are metres, Y up, +Z toward the entry.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { writeFileSync, mkdirSync } from "node:fs";
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const root = "assets/atelier";
mkdirSync(root, { recursive: true });
const black = 0x242628,
  brass = 0xc19356,
  ivory = 0xf7f0e3,
  wood = 0xb27d4c,
  green = 0x536655,
  stone = 0xe3d8c8;
let scene, n;
const paints = new Map(),
  shapes = new Map();
function mesh(geometry, color, x, y, z, id = "", tag, group, area, sku) {
  if (!paints.has(color))
    paints.set(
      color,
      new T.MeshStandardMaterial({
        color,
        metalness: color === brass ? 0.84 : color === black ? 0.42 : 0,
        roughness: color === brass ? 0.28 : 0.61,
      }),
    );
  const m = new T.Mesh(geometry, paints.get(color));
  m.position.set(x, y, z);
  m.name = id || "detail_" + ++n;
  if (tag) m.userData = { tag, group, area, sku };
  scene.add(m);
  return m;
}
function box(x, y, z, w, h, d, c, id, tag, group, sku, r = 0.005) {
  const key = [w, h, d, r].join();
  if (!shapes.has(key)) {
    const g = r
      ? new RoundedBoxGeometry(w, h, d, 1, r)
      : new T.BoxGeometry(w, h, d);
    g.clearGroups();
    // One UV unit per metre. Align grain across doors in the same run.
    const uv = g.attributes.uv,
      p = g.attributes.position,
      a = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const top = Math.abs(a.getY(i)) > 0.68,
        side = Math.abs(a.getX(i)) > 0.68;
      uv.setXY(i, side ? p.getZ(i) : p.getX(i), top ? -p.getZ(i) : p.getY(i));
    }
    shapes.set(key, g);
  }
  return mesh(
    shapes.get(key),
    c,
    x,
    y,
    z,
    id,
    tag,
    group,
    tag === "Floor" || (tag === "Countertop" && h < 0.2)
      ? w * d
      : h * Math.max(w, d),
    sku,
  );
}
function round(x, y, z, r, h, c, top = r) {
  return mesh(new T.CylinderGeometry(top, r, h, 32), c, x, y, z);
}
function ball(x, y, z, w, h, d, c) {
  const m = mesh(new T.SphereGeometry(1, 18, 12), c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
function plant(x, y, z, k) {
  round(x, y + 0.12 * k, z, 0.11 * k, 0.24 * k, ivory, 0.155 * k);
  for (let i = 0; i < 16; i++) {
    const f = i * 2.4,
      h = (0.33 + 0.12 * Math.sin(i * 3)) * k;
    const m = ball(
      x + 0.105 * k * Math.sin(f),
      y + 0.18 * k + h * 0.52,
      z + 0.105 * k * Math.cos(f),
      0.053 * k,
      h * 0.64,
      0.023 * k,
      [0x334d27, 0x677c3e, 0x839953][i % 3],
    );
    m.rotation.order = "YXZ";
    m.rotation.y = f;
    m.rotation.x = 0.32 + i * 0.047;
  }
}
function lamp(x, z, y) {
  round(x, (3 + y) / 2, z, 0.008, 3 - y, black);
  round(x, y, z, 0.045, 0.15, brass);
  round(x, y - 0.11, z, 0.215, 0.17, black, 0.08);
  round(x, y - 0.197, z, 0.21, 0.008, brass);
  ball(x, y - 0.2, z, 0.068, 0.05, 0.068, 0xffefca);
}
function shell() {
  scene = new T.Scene();
  n = 0;
  box(
    0,
    -0.06,
    0,
    5.8,
    0.12,
    5,
    stone,
    "floor_main",
    "Floor",
    "Floor",
    "FM-1001",
    0,
  );
  box(0, 1.5, -2.55, 5.8, 3, 0.1, ivory, "wall_back", "Wall", "Walls", "", 0);
  box(-2.95, 1.5, 0, 0.1, 3, 5, ivory, "wall_left", "Wall", "Walls", "", 0);
  for (const z of [-2, 2])
    box(
      2.95,
      1.5,
      z,
      0.1,
      3,
      1,
      ivory,
      z < 0 ? "wall_right" : "wall_entry",
      "Wall",
      "Walls",
      "",
      0,
    );
  for (const z of [-1.5, -0.5, 0.5, 1.5]) box(2.9, 1.5, z, 0.1, 3, 0.04, black);
  for (const y of [0.06, 2.5, 2.97]) box(2.9, y, 0, 0.1, 0.055, 3, black);
  box(3.06, 1.52, 0, 0.015, 3, 3.1, 0xddeeff, "sky");
  for (const side of [-1, 1]) box(2.82, 1.5, 1.55 * side, 0.12, 3, 0.21, stone);
  box(-2.875, 0.06, 0, 0.04, 0.12, 5, 0xbfb7a3);
}
function kitchen() {
  shell();
  box(0, 0.08, -2.24, 5.64, 0.16, 0.48, black);
  box(0, 0.5, -2.21, 5.72, 0.73, 0.57, 0x463629);
  box(-2.11, 1.49, -2.2, 1.52, 2.76, 0.6, 0x664e37);
  for (let i = 0; i < 2; i++) {
    const x = -2.5 + i * 0.77;
    box(
      x,
      1.5,
      -1.88,
      0.761,
      2.74,
      0.052,
      wood,
      "pantry_" + i,
      "Cabinet",
      "Pantry",
      "FM-1019",
    );
    if (i === 0) box(x + 0.29, 1.24, -1.825, 0.018, 0.69, 0.034, brass);
    else
      for (const y of [1.03, 1.65]) {
        box(x, y, -1.84, 0.68, 0.57, 0.052, black);
        box(x, y - 0.035, -1.81, 0.56, 0.38, 0.012, 0x111213);
        box(x, y + 0.158, -1.79, 0.51, 0.02, 0.03, brass);
        for (const off of [-0.23, 0.23])
          round(x + off, y + 0.222, -1.8, 0.028, 0.025, 0x888888).rotation.x =
            Math.PI / 2;
      }
  }
  for (let i = 0; i < 7; i++) {
    const x = -1.04 + 0.6 * i;
    box(
      x,
      0.5,
      -1.89,
      0.59,
      0.71,
      0.053,
      green,
      "base_door_" + (i + 1),
      "Cabinet",
      "Base cabinets",
      "",
    );
    box(x, 0.78, -1.838, 0.18, 0.012, 0.034, brass);
    box(
      x,
      2.275,
      -2.29,
      0.594,
      1.16,
      0.41,
      wood,
      "upper_door_" + (i + 1),
      "Cabinet",
      "Wall cabinets",
      "FM-1019",
    );
  }
  box(
    0.756,
    0.902,
    -2.173,
    4.226,
    0.072,
    0.685,
    ivory,
    "countertop_main",
    "Countertop",
    "Worktops",
    "FM-1002",
  );
  box(
    0.756,
    1.317,
    -2.475,
    4.226,
    0.765,
    0.038,
    stone,
    "backsplash_main",
    "Kitchen Backsplash",
    "Backsplash",
    "FM-1010",
  );
  box(0.756, 1.684, -2.172, 4.185, 0.017, 0.17, 0xffe3ae, "underlight");
  box(0.39, 0.95, -2.14, 0.8, 0.017, 0.48, black);
  for (const x of [0.16, 0.61])
    for (const z of [-2.24, -2.04]) round(x, 0.965, z, 0.093, 0.009, 0x444443);
  box(0.4, 1.665, -2.19, 0.9, 0.05, 0.56, black);
  for (let i = 0; i < 3; i++)
    round(-1.14 + i * 0.165, 1.05, -2.27, 0.066, 0.223, ivory);
  plant(2.46, 0.94, -2.2, 1.08);
  for (let i = 0; i < 2; i++) {
    box(
      1.8 + i * 0.19,
      1.14,
      -2.412 - i * 0.031,
      0.29,
      0.42 - i * 0.06,
      0.04,
      wood,
      undefined,
      undefined,
      undefined,
      "",
      0.025,
    ).rotation.z = i ? 0.16 : -0.13;
  }
  box(0.18, 0.443, 0.14, 2.67, 0.876, 0.87, 0x62422e);
  for (let i = 0; i < 5; i++)
    box(
      -0.89 + i * 0.534,
      0.49,
      0.59,
      0.528,
      0.8,
      0.034,
      wood,
      "island_panel_" + i,
      "Cabinet",
      "Island",
      "FM-1019",
    );
  box(
    0.18,
    0.92,
    0.255,
    2.8,
    0.081,
    1.215,
    stone,
    "island_top",
    "Countertop",
    "Worktops",
    "FM-1002",
  );
  for (const x of [-1.18, 1.54])
    box(
      x,
      0.448,
      0.255,
      0.08,
      0.897,
      1.215,
      stone,
      x < 0 ? "island_left" : "island_right",
      "Countertop",
      "Worktops",
      "FM-1002",
    );
  box(-0.5, 0.965, 0.045, 0.6, 0.012, 0.395, black);
  round(-0.5, 1.145, -0.184, 0.021, 0.37, brass);
  round(-0.5, 1.33, -0.08, 0.018, 0.24, brass).rotation.x = Math.PI / 2;
  round(-0.5, 1.29, 0.027, 0.022, 0.1, brass);
  round(0.89, 0.99, 0.28, 0.12, 0.062, 0xb08050, 0.25);
  for (let i = 0; i < 8; i++)
    ball(
      0.89 + 0.14 * Math.sin(i * 2.4),
      1.061 + 0.03 * Math.sin(i),
      0.28 + 0.13 * Math.cos(i * 2.4),
      0.066,
      0.062,
      0.066,
      i % 2 ? 0x9aab4a : 0xe4b140,
    );
  for (const x of [-0.62, 0.18, 0.98]) {
    lamp(x, 0.23, 2.22);
    round(x, 0.638, 1.16, 0.229, 0.071, wood);
    round(x, 0.607, 1.16, 0.215, 0.038, black);
    for (const dx of [-1, 1])
      for (const dz of [-1, 1]) {
        const pole = round(
          x + dx * 0.133,
          0.3,
          1.16 + dz * 0.133,
          0.014,
          0.604,
          black,
        );
        pole.rotation.z = dx * 0.108;
        pole.rotation.x = -dz * 0.108;
      }
    mesh(
      new T.TorusGeometry(0.2, 0.011, 6, 32),
      brass,
      x,
      0.21,
      1.16,
    ).rotation.x = Math.PI / 2;
  }
  plant(-2.4, 0, -0.7, 2.1);
}
async function output(slug, create) {
  if (process.argv[2] && process.argv[2] !== slug) return;
  create();
  const file = await new GLTFExporter().parseAsync(scene, { binary: true });
  writeFileSync(root + "/" + slug + ".glb", new Uint8Array(file));
  console.log(slug, scene.children.length, "objects", file.byteLength, "bytes");
}
await output("kitchen", kitchen);

function painting(x, y, z, w, h) {
  box(x, y, z, w, h, 0.047, brass);
  box(x, y, z + 0.03, w - 0.05, h - 0.05, 0.021, ivory);
  ball(
    x - 0.1 * w,
    y + 0.09 * h,
    z + 0.045,
    w * 0.28,
    h * 0.33,
    0.008,
    0xb76941,
  );
  box(x + 0.15 * w, y - 0.22 * h, z + 0.054, w * 0.39, h * 0.37, 0.01, green);
}
function textile(x, y, z, w, h, d, c, id, group) {
  return box(x, y, z, w, h, d, c, id, "Fabric", group, "", 0.105);
}
function bedroom() {
  shell();
  box(
    -0.83,
    0.19,
    -0.95,
    2.22,
    0.37,
    2.52,
    wood,
    "bed_frame",
    "Cabinet",
    "Bed",
    "FM-1019",
    0.04,
  );
  textile(
    -0.83,
    0.78,
    -2.26,
    2.45,
    1.47,
    0.22,
    0xb6a38e,
    "headboard",
    "Upholstery",
  );
  for (let i = -5; i < 6; i++)
    box(-0.83 + i * 0.205, 0.85, -2.14, 0.014, 1.18, 0.014, 0x9a8770);
  textile(-0.83, 0.48, -0.96, 2.13, 0.24, 2.41, ivory, "mattress", "Bedding");
  textile(-0.83, 0.619, -0.58, 2.24, 0.203, 1.76, 0xf7f7ed, "duvet", "Bedding");
  textile(-0.83, 0.726, -0.14, 2.24, 0.055, 0.65, green, "throw", "Bedding");
  for (const sign of [-1, 1]) {
    textile(
      -0.83 + sign * 0.52,
      0.826,
      -1.83,
      0.94,
      0.52,
      0.31,
      ivory,
      "pillow_" + (sign + 1),
      "Bedding",
    ).rotation.x = -0.45;
    const x = -0.83 + sign * 1.52;
    box(
      x,
      0.306,
      -1.91,
      0.62,
      0.6,
      0.57,
      wood,
      "nightstand_" + (sign + 1),
      "Cabinet",
      "Bed",
      "FM-1019",
    );
    lamp(x, -1.86, 1.53);
  }
  for (let i = 0; i < 3; i++) {
    const x = 1.35 + i * 0.594;
    box(
      x,
      1.42,
      -2.096,
      0.59,
      2.84,
      0.76,
      wood,
      "wardrobe_door_" + i,
      "Wardrobe",
      "Wardrobe",
      "FM-1019",
    );
    box(x - 0.213, 1.18, -1.69, 0.019, 0.83, 0.024, brass);
  }
  painting(-0.83, 2.16, -2.455, 1.51, 0.93);
  plant(2.23, 0, 0.12, 2.45);
  box(-0.83, 0.016, 0.42, 3.02, 0.03, 1.43, 0xc7b392);
}
function living() {
  shell();
  box(
    -0.35,
    0.235,
    -1.47,
    3.11,
    0.39,
    1.08,
    0x79563b,
    "sofa_frame",
    "Cabinet",
    "Sofa",
    "FM-1019",
    0.055,
  );
  for (let i = 0; i < 3; i++) {
    const x = -1.31 + i * 0.96;
    textile(x, 0.472, -1.35, 0.966, 0.28, 0.93, 0xe0c8a9, "seat_" + i, "Sofa");
    textile(
      x,
      0.793,
      -1.883,
      0.978,
      0.76,
      0.39,
      0xd9c3a1,
      "sofa_back_" + i,
      "Sofa",
    ).rotation.x = -0.17;
  }
  for (const sign of [-1, 1]) {
    textile(
      -0.35 + sign * 1.55,
      0.526,
      -1.46,
      0.29,
      0.68,
      1.125,
      0xdac5aa,
      "arm_" + (sign + 1),
      "Sofa",
    );
    textile(
      -0.35 + sign * 1.061,
      0.802,
      -1.463,
      0.55,
      0.48,
      0.23,
      sign === 1 ? green : 0xba623f,
      "cushion_" + (sign + 1),
      "Cushions",
    ).rotation.z = sign * -0.22;
  }
  box(-0.35, 0.017, -0.155, 3.71, 0.03, 2.338, 0xccbaa1);
  box(
    -0.35,
    0.24,
    0.015,
    0.83,
    0.42,
    0.53,
    wood,
    "table_base",
    "Cabinet",
    "Table",
    "FM-1019",
  );
  box(
    -0.35,
    0.469,
    0.015,
    1.65,
    0.103,
    0.84,
    stone,
    "table_top",
    "Countertop",
    "Tabletop",
    "FM-1002",
    0.045,
  );
  plant(-0.7, 0.521, 0, 0.75);
  for (let i = 0; i < 3; i++)
    box(
      0.08,
      0.54 + i * 0.048,
      0,
      0.45,
      0.048,
      0.288,
      [black, ivory, wood][i],
    ).rotation.y = i * 0.14;
  for (let i = 0; i < 3; i++)
    painting(-1.266 + i * 0.916, 1.961, -2.45, 0.81, 1.156);
  for (let i = 0; i < 6; i++)
    box(
      1.978,
      0.41 + i * 0.42,
      -2.2,
      1.09,
      0.054,
      0.53,
      wood,
      "shelf_" + i,
      "Cabinet",
      "Shelves",
      "FM-1019",
    );
  for (let i = 0; i < 4; i++) {
    round(
      1.8,
      0.57 + i * 0.42,
      -2.2,
      0.104,
      0.245,
      i % 2 ? green : ivory,
      0.066,
    );
    for (let j = 0; j < 5; j++)
      box(
        2.03 + j * 0.071,
        0.575 + i * 0.42,
        -2.19,
        0.063,
        0.27,
        0.21,
        j % 2 ? 0xb08f78 : ivory,
      );
  }
  lamp(-0.32, 0.125, 2.33);
  plant(-2.364, 0, -0.676, 2.25);
}
await output("living", living);
await output("bedroom", bedroom);

// Cove is a freestanding breakfast nook facing a full-width galley.
// Shutters are separate, metric UV meshes. Keep their handles attached for picking.
function cove() {
  shell();
  // The plaster soffit is open from above for the plan view.
  mesh(
    new T.PlaneGeometry(5.82, 5.08),
    0xf6f0e8,
    0,
    3.003,
    0,
    "soffit",
  ).rotation.x = Math.PI / 2;
  const oak = 0xcda679,
    teal = 0x345755,
    clay = 0xb96340,
    cream = 0xf4ebd9;
  const front = (x, y, w, h, z, id, group, sku, color, side = 0) => {
    box(
      x,
      y,
      z,
      w - 0.009,
      h - 0.009,
      0.035,
      color,
      id,
      "Cabinet",
      group,
      sku,
      0.004,
    );
    const px = x + side * (w / 2 - 0.067),
      py = side ? 1.19 : y + (y > 1.6 ? -1 : 1) * (h / 2 - 0.06);
    for (const t of [-1, 1]) {
      const a = box(
        px + (side ? 0 : 0.076 * t),
        py + (side ? 0.14 * t : 0),
        z + 0.032,
        0.011,
        0.011,
        0.038,
        brass,
      );
      a.userData.handleFor = id;
    }
    const pull = box(
      px,
      py,
      z + 0.05,
      side ? 0.016 : 0.189,
      side ? 0.32 : 0.016,
      0.018,
      brass,
    );
    pull.userData.handleFor = id;
  };
  // Recessed kick, shadow gaps, six matching base doors.
  box(-0.62, 0.072, -2.24, 4.45, 0.14, 0.43, black);
  box(-0.62, 0.49, -2.2, 4.45, 0.75, 0.55, 0x242321);
  for (let i = 0; i < 6; i++)
    front(
      -2.47 + i * 0.74,
      0.49,
      0.74,
      0.75,
      -1.899,
      "lower_" + (i + 1),
      "Lower doors",
      "FM-L01",
      teal,
    );
  box(
    -0.62,
    0.9,
    -2.155,
    4.49,
    0.07,
    0.687,
    ivory,
    "stone_counter",
    "Countertop",
    "Worktops",
    "FM-1002",
  );
  box(
    -0.62,
    1.695,
    -2.464,
    4.46,
    1.52,
    0.038,
    ivory,
    "marble_splash",
    "Kitchen Backsplash",
    "Backsplash",
    "FM-1002",
  );
  // Paired tall cupboards to the right, with recessed frame and brass grips.
  box(2.23, 1.44, -2.2, 1.294, 2.8, 0.6, 0x433328);
  for (let i = 0; i < 2; i++)
    front(
      1.918 + i * 0.628,
      1.465,
      0.628,
      2.66,
      -1.876,
      "larder_" + (i + 1),
      "Tall doors",
      "FM-L02",
      oak,
      i ? -1 : 1,
    );
  box(-0.62, 2.815, -2.266, 4.47, 0.105, 0.469, oak);
  box(-0.143, 2.218, -2.28, 3.48, 1.081, 0.38, 0x463328);
  for (let i = 0; i < 6; i++)
    front(
      -1.593 + i * 0.58,
      2.218,
      0.58,
      1.079,
      -2.064,
      "upper_" + (i + 1),
      "Upper doors",
      "FM-L03",
      cream,
    );
  box(-0.155, 1.667, -2.257, 3.45, 0.03, 0.417, oak);
  box(-0.155, 1.65, -2.179, 3.4, 0.012, 0.094, 0xffe5b0, "underlight");
  // Open coffee shelves, a glazed pot, a stack of plates and striped spines.
  box(-2.37, 2.2, -2.43, 0.95, 1.14, 0.093, oak);
  for (let i = 0; i < 3; i++) {
    const y = 1.55 + 0.399 * i;
    box(-2.368, y, -2.256, 0.948, 0.042, 0.428, oak);
    for (let k = 0; k < 4; k++)
      round(-2.58, y + 0.04 + k * 0.029, -2.205, 0.122, 0.024, cream, 0.142);
    if (i === 2) plant(-2.137, y + 0.02, -2.22, 0.63);
    else
      for (let k = 0; k < 3; k++)
        round(
          -2.285 + 0.137 * k,
          y + 0.095,
          -2.199,
          0.057,
          0.142,
          i === 0 ? clay : teal,
          0.066,
        );
  }
  box(-2.47, 1.122, -2.2, 0.398, 0.38, 0.369, black);
  box(-2.47, 1.17, -2.011, 0.366, 0.202, 0.03, 0x595957);
  box(-2.47, 1.235, -1.946, 0.315, 0.05, 0.137, brass);
  round(-2.47, 1.037, -1.977, 0.069, 0.117, cream, 0.073);
  // Dark inset basin and a swan-neck tap.
  box(-0.91, 0.941, -2.151, 0.812, 0.012, 0.439, black);
  for (const x of [-1.307, -0.513])
    box(x, 0.947, -2.151, 0.018, 0.01, 0.438, brass);
  round(-0.91, 1.103, -2.391, 0.018, 0.334, brass);
  const spout = mesh(
    new T.TorusGeometry(0.113, 0.017, 10, 32, Math.PI),
    brass,
    -0.91,
    1.265,
    -2.278,
  );
  spout.rotation.y = Math.PI / 2;
  round(-0.91, 1.23, -2.165, 0.017, 0.076, brass);
  for (let i = 0; i < 3; i++) {
    box(
      0.28 + i * 0.18,
      1.148,
      -2.405 - i * 0.013,
      0.276,
      0.422 - i * 0.059,
      0.027,
      i === 0 ? oak : wood,
      "board_" + i,
      undefined,
      undefined,
      undefined,
      0.04,
    ).rotation.z = 0.17 - i * 0.15;
  }
  plant(1.274, 0.934, -2.263, 1.17);
  round(0.68, 0.988, -2.073, 0.103, 0.105, cream, 0.218);
  for (let i = 0; i < 5; i++)
    ball(
      0.68 + 0.105 * Math.sin(i * 2),
      1.066 + 0.02 * (i % 2),
      -2.073 + 0.09 * Math.cos(i * 2),
      0.062,
      0.057,
      0.056,
      i % 2 ? 0xeeb04d : 0xda9b30,
    );
  // Breakfast table and bentwood stools, off center for a clear sightline.
  const tx = -1.48,
    tz = 0.55;
  round(tx, 0.737, tz, 0.707, 0.074, oak);
  round(tx, 0.355, tz, 0.294, 0.686, 0x804b35, 0.175);
  for (let i = 0; i < 38; i++) {
    const a = (i * Math.PI) / 19;
    const rib = round(
      tx + 0.23 * Math.sin(a),
      0.358,
      tz + 0.23 * Math.cos(a),
      0.014,
      0.673,
      wood,
    );
    rib.rotation.order = "YXZ";
    rib.rotation.y = a;
    rib.rotation.x = -0.17;
  }
  for (const [x, z] of [
    [-2.25, 0.155],
    [-1.55, 1.394],
    [-0.64, 0.719],
  ]) {
    round(x, 0.453, z, 0.243, 0.064, 0xc4774d);
    for (const dx of [-1, 1])
      for (const dz of [-1, 1]) {
        const leg = round(
          x + 0.146 * dx,
          0.21,
          z + 0.146 * dz,
          0.017,
          0.433,
          0x573d30,
        );
        leg.rotation.z = dx * 0.14;
        leg.rotation.x = -dz * 0.14;
      }
  }
  round(tx, 0.878, tz, 0.084, 0.225, cream, 0.124);
  round(tx, 1.037, tz, 0.124, 0.097, cream, 0.047);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const stem = round(
      tx + 0.078 * Math.sin(a),
      1.247,
      tz + 0.078 * Math.cos(a),
      0.004,
      0.408,
      green,
    );
    stem.rotation.order = "YXZ";
    stem.rotation.y = a;
    stem.rotation.x = 0.412;
    ball(
      tx + 0.16 * Math.sin(a),
      1.433,
      tz + 0.16 * Math.cos(a),
      0.046,
      0.056,
      0.043,
      i % 2 ? ivory : clay,
    );
  }
  for (const [x, z, y, r] of [
    [-1.73, 0.56, 2.1, 0.189],
    [-1.301, 0.38, 2.323, 0.148],
    [-1.275, 0.765, 1.956, 0.113],
  ]) {
    round(x, (3 + y) / 2, z, 0.006, 3 - y, black);
    round(x, y + r, z, 0.041, 0.085, brass);
    ball(x, y, z, r, r, r, 0xfff1cd);
  }
  plant(2.201, 0, 0.24, 2.47);
  // Soft plaster arch with an inset print on the dining wall.
  const niche = new T.Shape();
  niche.moveTo(-0.86, 0);
  niche.lineTo(0.86, 0);
  niche.lineTo(0.86, 1.72);
  niche.absarc(0, 1.72, 0.86, 0, Math.PI, false);
  niche.lineTo(-0.86, 0);
  mesh(new T.ShapeGeometry(niche), 0xd7ad8e, -2.893, 0.006, 0.303).rotation.y =
    Math.PI / 2;
  box(-2.863, 1.46, 0.31, 0.046, 1.012, 0.729, wood);
  box(-2.837, 1.46, 0.31, 0.009, 0.948, 0.67, cream);
  ball(-2.825, 1.589, 0.32, 0.009, 0.206, 0.206, clay);
  box(-2.817, 1.252, 0.31, 0.009, 0.163, 0.509, teal);
}
await output("cove", cove);
