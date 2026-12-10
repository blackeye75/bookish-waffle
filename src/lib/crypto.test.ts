import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

process.env.APP_ENCRYPTION_KEY = randomBytes(32).toString("base64");
const { encrypt, decrypt } = await import("./crypto.ts");

test("round trip, random IV each time", () => {
  const a = encrypt("sk-ant-secret");
  assert.notEqual(a, encrypt("sk-ant-secret"));
  assert.equal(decrypt(a), "sk-ant-secret");
});

test("tampered ciphertext is rejected", () => {
  const [iv, tag, ct] = encrypt("sk-ant-secret").split(".");
  const bad = Buffer.from(ct, "base64");
  bad[0] ^= 1;
  assert.throws(() => decrypt([iv, tag, bad.toString("base64")].join(".")));
});
