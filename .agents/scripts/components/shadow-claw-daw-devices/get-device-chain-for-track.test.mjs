import test from "node:test";
import assert from "node:assert/strict";
import { getDeviceChainForTrack } from "./get-device-chain-for-track.js";

test("getDeviceChainForTrack builds ordered chain for all instrument & FX configurations", () => {
  assert.deepEqual(getDeviceChainForTrack(null), []);

  const full = getDeviceChainForTrack({
    id: "t1",
    kind: "synth",
    instrument: "808",
    params: { decay: 2 },
    midiFx: [{ id: "m1", type: "arpeggio" }],
    fx: [{ id: "f1", type: "reverb" }],
  });
  assert.equal(full.length, 3);
  assert.equal(full[0].role, "midi-fx");
  assert.equal(full[1].role, "instrument");
  assert.equal(full[1].name, "808 Sub Bass");
  assert.equal(full[2].role, "audio-fx");

  // Default instrument inferred from track.kind
  const drumsDefault = getDeviceChainForTrack({ id: "t2", kind: "drums" });
  assert.equal(drumsDefault[0].type, "drums");
  assert.equal(drumsDefault[0].name, "Playfield (12-Drum Kit)");

  const synthDefault = getDeviceChainForTrack({ id: "t3", kind: "synth" });
  assert.equal(synthDefault[0].type, "synth");

  // instrument: "none" or empty string -> no instrument in chain
  assert.equal(
    getDeviceChainForTrack({ id: "t4", instrument: "none" }).length,
    0,
  );
  assert.equal(getDeviceChainForTrack({ id: "t5", instrument: "" }).length, 0);

  // Custom unknown instrument name fallback
  const custom = getDeviceChainForTrack({
    id: "t6",
    instrument: "theremin",
  });
  assert.equal(custom[0].name, "THEREMIN (Instrument)");
});
