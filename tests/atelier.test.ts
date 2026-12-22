import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Mesh, Box3, Vector3 } from "three";
import { rooms3 } from "../lib/atelier/model";
for (const room of rooms3)
  test(room.slug + " is a metric GLB with editable UVs", async () => {
    const src = readFileSync("assets/atelier/" + room.slug + ".glb");
    const { scene } = await new GLTFLoader().parseAsync(
      new Uint8Array(src).buffer,
      "",
    );
    const names = new Set<string>(),
      tags = new Set<string>();
    scene.updateMatrixWorld(true);
    scene.traverse((m) => {
      if (!(m instanceof Mesh) || !m.userData.tag) return;
      assert.ok(
        m.geometry.attributes.uv.count === m.geometry.attributes.position.count,
      );
      assert(!names.has(m.name));
      names.add(m.name);
      tags.add(m.userData.tag);
      assert(m.userData.area > 0);
      if (m.name === "floor_main") {
        const v = new Box3().setFromObject(m).getSize(new Vector3());
        assert(Math.abs(v.x * v.z - 29) < 0.001);
      }
    });
    if (room.slug === "cove") {
      const doors = scene.children.filter((n) => n.userData.tag === "Cabinet");
      assert.equal(doors.length, 14);
      assert.equal(new Set(doors.map((d) => d.userData.group)).size, 3);
      for (const child of scene.children)
        if (child.userData.handleFor)
          assert(names.has(child.userData.handleFor));
    }
    for (const tag of ["kitchen", "cove"].includes(room.slug)
      ? ["Cabinet", "Countertop", "Kitchen Backsplash", "Wall", "Floor"]
      : ["Wall", "Floor"])
      assert(tags.has(tag));
    console.log(room.slug, src.length, "bytes", names.size, "targets");
  });

test("model ingestion rejects truncated geometry and external files", async () => {
  const { cleanModel } = await import("../lib/atelier/validate");
  const src = readFileSync("assets/atelier/bedroom.glb");
  assert.throws(() => cleanModel(src.subarray(0, src.length - 1)), /header/i);
  const external = { buffers: [{ uri: "https://example.test/model.bin" }] };
  assert.throws(
    () => cleanModel(Buffer.from(JSON.stringify(external))),
    /embed/i,
  );
});

test("geometry import strips scene metadata and rejects out-of-range views", async () => {
  const { cleanModel } = await import("../lib/atelier/validate");
  const src = readFileSync("assets/atelier/bedroom.glb");
  const end = 20 + src.readUInt32LE(12);
  const model = JSON.parse(src.toString("utf8", 20, end));
  model.buffers[0].uri =
    "data:application/octet-stream;base64," +
    src.subarray(end + 8).toString("base64");
  model.nodes[0].extras = { tag: "Untrusted" };
  const convert = () => cleanModel(Buffer.from(JSON.stringify(model)));
  const result = convert();
  assert.equal(result.toString("ascii", 0, 4), "glTF");
  assert.equal(result.includes("Untrusted"), false);
  model.bufferViews[0].byteOffset = src.length;
  assert.throws(convert, /budget/i);
});
