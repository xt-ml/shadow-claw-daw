import test from "node:test";
import assert from "node:assert/strict";
import { parseMotif } from "./parse-motif.js";

test("parseMotif edge cases", () => {
  assert.deepEqual(parseMotif(null), []);
  const motif = parseMotif(
    "C4:32 D4:16 E4:16. F4:8 G4:8. A4:4 B4:4. C5:2 D5:2. E5:1 F5:4t G5:8t A5:16t 60:240 r:4 _:8 rest:16 badToken C",
  );
  assert.ok(motif.length >= 14);
});
