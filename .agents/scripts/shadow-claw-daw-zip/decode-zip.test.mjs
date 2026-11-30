import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createResourceProvider } from "./create-resource-provider.js";
import { decodeZip } from "./decode-zip.js";
import { encodeZip } from "./encode-zip.js";

describe("decodeZip & createResourceProvider", () => {
  it("covers createResourceProvider has/list/missing, decodeZip errors, encodeZip", async () => {
    const zipped = await encodeZip([
      { name: "dir/file.txt", data: new TextEncoder().encode("hi") },
    ]);
    const entries = await decodeZip(zipped);
    const prov = createResourceProvider(entries);
    assert.equal(prov.has("dir\\file.txt"), true);
    assert.deepEqual(prov.list(), ["dir/file.txt"]);
    assert.throws(() => prov.fromPath("missing.txt"), /Resource not found/);

    await assert.rejects(
      () => decodeZip(new Uint8Array(30)),
      /End of Central Directory/,
    );
  });
});
