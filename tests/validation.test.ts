import { test } from "node:test";
import assert from "node:assert/strict";
import {
  configSchema,
  productSchema,
  roomSchema,
  shareSchema,
} from "../lib/validation";
import { loft, products } from "../lib/sample";
import scenes from "../lib/rooms.json";
import { finishFor } from "../lib/types";
import { existsSync } from "node:fs";
import { hash, verify } from "../lib/password";
test("assets resolve and all samples validate", () => {
  for (const r of [loft, ...scenes]) {
    roomSchema.parse(r);
    assert.ok(existsSync("public" + r.image));
  }
  for (const p of products) {
    productSchema.parse(p);
    assert.ok(p.textures.every((path) => existsSync("public" + path)));
  }
  shareSchema.parse({ room: loft, design: { floor: finishFor(products[0]) } });
});
test("reject unsafe sources, invalid sizes and wildcard embedding", () => {
  for (const src of [
    "javascript:alert(1)",
    "//example.org/foo",
    "data:image/svg+xml;base64,Qw==",
  ]) {
    assert.equal(roomSchema.safeParse({ ...loft, image: src }).success, false);
  }
  assert.equal(
    productSchema.safeParse({ ...products[0], width: -1 }).success,
    false,
  );
  for (const origin of [
    "*",
    "https://example.org/path",
    "https://example.org;",
  ]) {
    assert.equal(
      configSchema.safeParse({
        brand: "Forma",
        retention: 7,
        uploadMB: 12,
        origins: [origin],
      }).success,
      false,
    );
  }
});
test("passwords are salted and checked", () => {
  const saved = hash("test-passphrase");
  assert.notEqual(saved, hash("test-passphrase"));
  assert.ok(verify("test-passphrase", saved));
  assert.ok(!verify("other", saved));
});
