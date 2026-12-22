import { ensure } from "../tenant";
import { z } from "zod";
const index = z.number().int().min(0).max(2048),
  num = z.number().min(-1000).max(1000),
  vec = (size: number) => z.array(num).length(size);
const tree = z.object({
  asset: z.object({ version: z.literal("2.0") }),
  scene: z.literal(0).optional(),
  scenes: z
    .array(z.object({ nodes: z.array(index).min(1).max(512) }))
    .length(1),
  buffers: z
    .array(
      z
        .object({
          byteLength: index.or(z.number().int().positive().max(16000000)),
          uri: z.string().optional(),
        })
        .strict(),
    )
    .length(1),
  bufferViews: z
    .array(
      z
        .object({
          buffer: z.literal(0),
          byteOffset: z.number().int().nonnegative().default(0),
          byteLength: z.number().int().positive(),
          byteStride: z.number().int().min(4).max(252).optional(),
          target: z.number().optional(),
        })
        .strict(),
    )
    .max(2048),
  accessors: z
    .array(
      z.object({
        bufferView: index,
        componentType: z.union([
          z.literal(5123),
          z.literal(5125),
          z.literal(5126),
        ]),
        count: z.number().int().positive().max(600000),
        byteOffset: z.number().int().nonnegative().default(0),
        type: z.enum(["SCALAR", "VEC2", "VEC3", "VEC4"]),
        min: z.array(num).max(4).optional(),
        max: z.array(z.number()).max(4).optional(),
      }),
    )
    .max(2048),
  nodes: z
    .array(
      z.object({
        name: z.string().max(100).optional(),
        children: z.array(index).max(512).optional(),
        mesh: index.optional(),
        translation: vec(3).optional(),
        rotation: vec(4).optional(),
        scale: vec(3).optional(),
        matrix: vec(16).optional(),
      }),
    )
    .max(512),
  meshes: z
    .array(
      z.object({
        primitives: z
          .array(
            z.object({
              attributes: z.object({
                POSITION: index,
                NORMAL: index,
                TEXCOORD_0: index,
              }),
              indices: index.optional(),
              material: index.optional(),
              mode: z.literal(4).optional(),
            }),
          )
          .min(1)
          .max(20),
      }),
    )
    .max(512),
  materials: z
    .array(
      z.object({
        pbrMetallicRoughness: z
          .object({
            baseColorFactor: vec(4).optional(),
            roughnessFactor: num.optional(),
            metallicFactor: num.optional(),
          })
          .optional(),
      }),
    )
    .max(512)
    .optional(),
  images: z.never().optional(),
  textures: z.never().optional(),
  extensionsRequired: z.never().optional(),
  extensionsUsed: z.never().optional(),
  animations: z.never().optional(),
  skins: z.never().optional(),
});
// Restrict uploads to geometry-only glTF. Re-serialize whitelisted data before browser delivery.
export function cleanModel(bytes: Buffer) {
  let json: unknown, bin: Buffer;
  if (bytes.toString("ascii", 0, 4) === "glTF") {
    ensure(
      bytes.length >= 28 &&
        bytes.readUInt32LE(4) === 2 &&
        bytes.readUInt32LE(8) === bytes.length &&
        bytes.readUInt32LE(16) === 0x4e4f534a,
      "Bad GLB header",
    );
    const end = 20 + bytes.readUInt32LE(12);
    ensure(
      end + 8 <= bytes.length &&
        end < 2000000 &&
        bytes.readUInt32LE(end + 4) === 0x004e4942 &&
        end + 8 + bytes.readUInt32LE(end) === bytes.length,
      "Invalid binary chunk",
    );
    json = JSON.parse(bytes.toString("utf8", 20, end));
    bin = bytes.subarray(end + 8);
  } else {
    const raw = JSON.parse(bytes.toString("utf8"));
    const url = raw?.buffers?.[0]?.uri;
    ensure(
      typeof url === "string" &&
        /^data:application\/(octet-stream|gltf-buffer);base64,[a-zA-Z0-9+/=]+$/.test(
          url,
        ),
      "Use a GLB or embed the geometry buffer",
    );
    bin = Buffer.from(url.split(",")[1], "base64");
    delete raw.buffers[0].uri;
    json = raw;
  }
  const d = tree.parse(json);
  ensure(
    !d.buffers[0].uri &&
      bin.length >= d.buffers[0].byteLength &&
      bin.length - d.buffers[0].byteLength < 4,
    "Invalid buffer",
  );
  let budget = 0;
  for (const a of d.accessors) {
    const v = d.bufferViews[a.bufferView],
      size = a.componentType === 5123 ? 2 : 4,
      lanes = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const stride = v?.byteStride || size * lanes;
    budget += a.count * lanes;
    ensure(
      budget <= 4500000 &&
        v &&
        stride >= size * lanes &&
        stride % size === 0 &&
        (v.byteOffset + a.byteOffset) % size === 0 &&
        v.byteOffset + v.byteLength <= bin.length &&
        a.byteOffset + (a.count - 1) * stride + lanes * size <= v.byteLength,
      "Geometry exceeds buffer or complexity budget",
    );
    if (a.componentType === 5126)
      for (let i = 0; i < a.count; i++)
        for (let j = 0; j < lanes; j++)
          ensure(
            Math.abs(
              bin.readFloatLE(v.byteOffset + a.byteOffset + i * stride + j * 4),
            ) < 10000,
            "Invalid vertex",
          );
  }
  const seen = new Set<number>();
  let vertices = 0,
    draws = 0;
  function walk(i: number, depth: number) {
    const a = d.nodes[i];
    ensure(a && depth < 24 && !seen.has(i), "Invalid hierarchy");
    seen.add(i);
    a.name =
      "part_" +
      i +
      "_" +
      (a.name || "mesh").replace(/[^A-Za-z0-9_]/g, "_").slice(0, 48);
    if (a.mesh !== undefined) {
      const mesh = d.meshes[a.mesh];
      ensure(mesh, "Missing mesh");
      for (const p of mesh.primitives) {
        const attrs = p.attributes,
          count = d.accessors[attrs.POSITION]?.count;
        for (const k of ["POSITION", "NORMAL", "TEXCOORD_0"] as const) {
          const acc = d.accessors[attrs[k]];
          ensure(
            acc &&
              acc.count === count &&
              acc.type === (k === "TEXCOORD_0" ? "VEC2" : "VEC3") &&
              acc.componentType === 5126,
            "UVs and normals required",
          );
        }
        ensure(
          p.material === undefined || d.materials?.[p.material],
          "Missing material",
        );
        const idx =
          p.indices === undefined ? undefined : d.accessors[p.indices];
        vertices += idx?.count ?? count;
        ensure(++draws <= 512 && vertices <= 900000, "Too many triangles");
        if (p.indices !== undefined) {
          ensure(
            idx?.type === "SCALAR" && idx.componentType !== 5126,
            "Invalid indices",
          );
          const view = d.bufferViews[idx.bufferView],
            size = idx.componentType === 5123 ? 2 : 4;
          for (let j = 0; j < idx.count; j++)
            ensure(
              bin.readUIntLE(
                view.byteOffset +
                  idx.byteOffset +
                  j * (view.byteStride || size),
                size,
              ) < count,
              "Index out of range",
            );
        }
      }
    }
    a.children?.forEach((k) => walk(k, depth + 1));
  }
  d.scenes[0].nodes.forEach((i) => walk(i, 0));
  ensure(
    draws > 0 && seen.size === d.nodes.length,
    "No visible geometry or orphan nodes",
  );
  const body = Buffer.from(JSON.stringify(d)),
    length = Math.ceil(body.length / 4) * 4,
    binary = Math.ceil(bin.length / 4) * 4;
  const result = Buffer.alloc(28 + length + binary);
  [0x46546c67, 2, result.length, length, 0x4e4f534a].forEach((v, i) =>
    result.writeUInt32LE(v, i * 4),
  );
  result.fill(32, 20, 20 + length);
  body.copy(result, 20);
  result.writeUInt32LE(binary, 20 + length);
  result.writeUInt32LE(0x004e4942, 24 + length);
  bin.copy(result, 28 + length);
  return result;
}
