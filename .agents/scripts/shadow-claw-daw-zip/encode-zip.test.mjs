import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeZip } from "./encode-zip.js";
import { decodeZip } from "./decode-zip.js";
import { createResourcePacker } from "./create-resource-packer.js";
import { createResourceProvider } from "./create-resource-provider.js";

test("encodeZip and decodeZip: packages and extracts multiple files with CRC-32 integrity", async () => {
  const textContent = "Hello ShadowClaw DAW";
  const jsonContent = JSON.stringify({ name: "Test Project", bpm: 128 });
  const binaryBuffer = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0xfe, 0xff]);

  const files = [
    { name: "readme.txt", data: textContent },
    { name: "project.json", data: jsonContent },
    { name: "samples/kick.raw", data: binaryBuffer },
  ];

  const zipBuffer = encodeZip(files);
  assert.ok(zipBuffer instanceof ArrayBuffer);
  assert.ok(zipBuffer.byteLength > 100);

  const decoded = await decodeZip(zipBuffer);
  assert.equal(decoded.length, 3);

  const txtEntry = decoded.find((e) => e.name === "readme.txt");
  assert.ok(txtEntry);
  assert.equal(new TextDecoder().decode(txtEntry.data), textContent);

  const jsonEntry = decoded.find((e) => e.name === "project.json");
  assert.ok(jsonEntry);
  assert.deepEqual(JSON.parse(new TextDecoder().decode(jsonEntry.data)), {
    name: "Test Project",
    bpm: 128,
  });

  const binEntry = decoded.find((e) => e.name === "samples/kick.raw");
  assert.ok(binEntry);
  assert.deepEqual(
    Array.from(binEntry.data),
    [0x01, 0x02, 0x03, 0x04, 0xfe, 0xff],
  );

  // Test ResourceProvider / ResourcePacker interfaces
  const provider = createResourceProvider(decoded);
  const pTxt = provider.fromPath("readme.txt");
  assert.equal(pTxt.name, "readme.txt");
  assert.equal(new TextDecoder().decode(pTxt.buffer), textContent);

  const packer = createResourcePacker();
  packer.write("metadata.xml", "<meta></meta>");
  packer.write("samples/01.wav", new Uint8Array([1, 2, 3]));
  const packedZip = packer.toZip();
  const decodedPacked = await decodeZip(packedZip);
  assert.equal(decodedPacked.length, 2);
});
