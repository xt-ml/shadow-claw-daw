import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getDefaultParams } from "./get-default-params.js";
import { migrateProject } from "./migrate-project.js";
import { normalizeFxParams } from "./normalize-fx-params.js";
import { ParameterDecoder } from "./parameter-decoder.js";
import { ParameterEncoder } from "./parameter-encoder.js";
import { validateAndFilterParams } from "./validate-and-filter-params.js";

describe("shadow-claw-daw-schema", () => {
  it("covers normalizeFxParams, validateAndFilterParams, ParameterEncoder, ParameterDecoder, getDefaultParams, migrateProject", () => {
    assert.deepEqual(normalizeFxParams("delay", null), {});
    const nEq = normalizeFxParams("revamp", {
      lowGain: 2,
      midGain: -1,
      highGain: 3,
      preDelay: 15,
      drive: 4,
      wet: 0.5,
      time: 3,
    });
    assert.equal(nEq.lowGainDb, 2);
    assert.equal(nEq.midGainDb, -1);
    assert.equal(nEq.highGainDb, 3);
    assert.equal(nEq.preDelayMs, 15);

    assert.equal(ParameterEncoder.bool("id", 1, "B").value, true);
    assert.equal(ParameterDecoder.readValue(null), 0);
    assert.equal(
      ParameterDecoder.readValue({ unit: "normalized", value: 0.5 }),
      0.5,
    );
    assert.equal(ParameterDecoder.readValue({ value: 0.25 }), 0.25);

    assert.deepEqual(
      validateAndFilterParams("unknown_schema", { a: 1 }).filtered,
      { a: 1 },
    );
    assert.equal(
      validateAndFilterParams({ x: { min: 10, max: 20 } }, { x: 5 }).x,
      10,
    );
    assert.equal(
      validateAndFilterParams({ x: { min: 10, max: 20 } }, { x: 50 }).x,
      20,
    );
    assert.deepEqual(getDefaultParams("nonexistent"), {});
    assert.ok(
      migrateProject(null) === null || typeof migrateProject(null) === "object",
    );
  });
});
