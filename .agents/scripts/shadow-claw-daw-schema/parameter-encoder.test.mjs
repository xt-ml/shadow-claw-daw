import { test } from "node:test";
import assert from "node:assert/strict";
import { DAWPROJECT_UNITS } from "./dawproject-units.js";
import { DEVICE_ROLES } from "./device-roles.js";
import { CHANNEL_ROLES } from "./channel-roles.js";
import { ParameterEncoder } from "./parameter-encoder.js";
import { ParameterDecoder } from "./parameter-decoder.js";

test("shadow-claw-daw-schema: exports DAWproject enums and ParameterEncoder/Decoder", () => {
  assert.equal(DAWPROJECT_UNITS.LINEAR, "linear");
  assert.equal(DAWPROJECT_UNITS.NORMALIZED, "normalized");
  assert.equal(DAWPROJECT_UNITS.BPM, "bpm");
  assert.equal(DEVICE_ROLES.INSTRUMENT, "instrument");
  assert.equal(CHANNEL_ROLES.REGULAR, "regular");

  const linParam = ParameterEncoder.linear("vol_1", 0.75, 0, 1.5, "Volume");
  assert.equal(linParam.id, "vol_1");
  assert.equal(linParam.value, 0.75);
  assert.equal(linParam.unit, "linear");
  assert.equal(ParameterDecoder.readValue(linParam), 0.75);

  const normParam = ParameterEncoder.normalized("pan_1", 0.5, 0, 1, "Pan");
  assert.equal(normParam.unit, "normalized");
  assert.equal(ParameterDecoder.readValue(normParam), 0.5);
});
